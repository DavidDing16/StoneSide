"""Check the complete route from choosing a teacher to an actual game.
No mocked voice, lesson or game callbacks. Optional second argument is a preview URL.
"""
from functools import partial
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
import re
import shutil
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from ops.serve import Preview

ROLES = ('snow', 'gem', 'deep', 'yan', 'ye', 'zhou')


class Files(Preview):
    def log_message(self, *args):
        pass


def check_audio_ranges(server, site):
    clip = next((site/'assets'/'sound').glob('years.*.mp3'))
    data = clip.read_bytes()
    size = len(data)
    for requested, expected, span in [('0-1', data[:2], '0-1'), ('-20', data[-20:], f'{size-20}-{size-1}'),
                                      (f'{size-5}-', data[-5:], f'{size-5}-{size-1}'), (f'{size}-', b'', '*')]:
        client = HTTPConnection(*server.server_address, timeout=5)
        try:
            client.request('GET', '/'+clip.relative_to(site).as_posix(), headers={'Range':'bytes='+requested})
            response = client.getresponse()
            assert response.status == (206 if expected else 416)
            assert response.getheader('Content-Range') == f'bytes {span}/{size}'
            assert response.getheader('Accept-Ranges') == 'bytes'
            assert response.getheader('Content-Security-Policy') == "connect-src 'self'"
            assert response.read() == expected
        finally:
            client.close()


def check(browser, url):
    page = browser.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
    page.set_default_timeout(15000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append('muted soundtrack') if '/assets/sound/qin.' in r.url else None)
    page.on('response', lambda r: errors.append((r.url, r.status)) if not r.ok else None)
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url)
               and '/api/' not in r.request.url and r.request.method == 'GET' else r.abort())
    page.goto(url, timeout=60000)
    assert page.evaluate('!reportUsage')
    page.evaluate("""() => {
      stopWarmup()
      opt.bgm=0
      // Keep a game with another companion. There must be no data collision.
      const g=newGame({id:'original',n:19,mode:'go',who:'gem',color:1,two:false,level:'1'})
      apply(g,60);apply(g,288)
      slot=pack(g);store('active',slot)
      window.beforeCourse=JSON.stringify([slot,read('active'),startCfg])
    }""")

    def tap(action):
        page.locator(f'button[data-act="{action}"]:visible').first.tap()

    def lesson(action):
        page.locator(f'#school button[data-school="{action}"]').tap()

    def point(index):
        page.locator(f'#school button[data-point="{index}"]').tap()

    def heard(role, cue):
        page.wait_for_function("""([role,cue])=>lessonVoice.currentSrc.includes('/'+role+'/'+cue+'.')
          && lessonVoice.currentTime>0 && lessonVoice.readyState>=2 && !lessonVoice.error
          && !activeVoice""", arg=[role, cue])

    # The five original auditions are a shortcut. New recordings must be
    # reachable there, without affecting the game or preloading the library.
    for role, category, cue in [('yan','书页','bxGood5'),('ye','岩点','bxFamiliar'),('zhou','琴音','bxTrick')]:
        tap('cast')
        tap('who:'+role)
        tap('theatre:sample')
        assert page.locator('.linePick').count()==5
        assert page.inner_text('.theatre .tabs button:nth-last-child(2)')==category
        assert page.get_attribute('.theatre .samples','aria-pressed')=='true'
        assert '205 句' in page.inner_text('.theatre h2')
        tap('shelf:6')
        assert page.locator('.linePick').count()==65
        tap('listen:'+cue)
        page.wait_for_function('''([r,c])=>comp()===r && spoken===c &&
            voice.currentSrc.endsWith(voiceBook()[c][2]) && voice.currentTime>0 && !voice.error &&
            !$('#listen').disabled && $('#subtitle').textContent===voiceBook()[c][1]''', arg=[role,cue])
        assert page.get_attribute('.linePick.on','data-act')=='listen:'+cue
        tap('shelf:-1')
        assert page.locator('.linePick').count()==5
        tap('cast')
        tap('who:snow')
        tap('close')
        assert not page.locator('.theatre .samples').count()
        assert page.locator('.linePick').count()==13
        tap('home')
    assert page.evaluate('beforeCourse===JSON.stringify([slot,read("active"),startCfg])')
    print('PASS: five-sample shortcuts, three new recordings and changing partners')

    tap('settings')
    tap('music')
    tap('theatre')
    assert page.locator('.linePick').count()==13
    assert '205 句' in page.inner_text('.theatre h2')
    tap('home')
    tap('settings')
    tap('about')
    assert '按日匿名汇总' not in page.inner_text('#sheetBody')
    tap('close')
    for role in ROLES:
        tap('cast')
        tap('who:'+role)
        tap('close')
        tap('school')
        # All six companions use the exact same diagram here.
        page.locator('button[data-step="0"]').tap()
        assert page.get_attribute('.ss-art img','data-pose')=='mini'+role
        point(0)
        heard(role,'wrong2')
        assert page.get_attribute('.ss-art img','data-pose')=='retry'+role
        lesson('reply')
        lesson('retry')
        point(17)
        heard(role,'right1')
        assert page.get_attribute('.ss-art img','data-pose')=='good'+role
        lesson('sound')
        assert page.evaluate('lessonVoice.paused')
        lesson('sound')
        lesson('exit')
        page.wait_for_selector('#school',state='detached')
        assert page.evaluate('music.paused && music.muted')
        assert page.evaluate('lessonVoice.paused && beforeCourse===JSON.stringify([slot,read("active"),startCfg])')

    tap('school')
    assert page.get_attribute('.ss-steps [aria-current=step]','data-step')=='1'
    for i, pt in enumerate([7,11,19]):
        point(pt)
        if i<2: lesson('next')
    lesson('match')
    page.wait_for_selector('.setup[open]')
    assert page.evaluate('startCfg.mode==="quick" && startCfg.n===9 && startCfg.level==="1"')
    assert page.input_value('#opponent')=='zhou'
    tap('close')
    page.wait_for_function('beforeCourse===JSON.stringify([slot,read("active"),startCfg])')
    tap('school')
    assert page.inner_text('.ss-count')=='3 / 9'
    page.locator('#school select').select_option('0')
    page.locator('#school [data-step="3"]').tap()
    point(19)
    lesson('match')
    tap('start')
    assert page.evaluate("""screen==='game' && game.n===9 && game.who==='zhou' && game.mode==='quick'
      && game.color===1 && !game.moves.length""")
    page.evaluate('tryPoint(40)')
    page.locator('.moveConfirm').tap()
    page.wait_for_function('game.moves.length===2 && !busy',timeout=30000)
    assert page.evaluate("""async()=>{
      const r=await Shelf.get('original')
      return game.moves[0]===40 && boardNow(game)[40]===1 && boardNow(game)[game.moves[1]]===2 &&
        r?.moves.join(',')==='60,288' && r.who==='gem' && !r.finished && read('school').results.join('')==='122000000'
    }""")
    assert not errors,errors
    print('PASS: six teachers, 12 real feedback clips, return after cancel, 9x9 play and prior 19x19 save')
    page.close()


if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Files,directory=sys.argv[1])) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        check_audio_ranges(server, Path(sys.argv[1]))
        url = f'http://127.0.0.1:{server.server_port}/'
        if len(sys.argv)==3:
            assert re.fullmatch(r'https://[a-z0-9-]+[.]stoneside[.]pages[.]dev/?', sys.argv[2])
            url = sys.argv[2].rstrip('/')+'/'
        browser=pw.chromium.launch(executable_path=os.getenv('STONESIDE_BROWSER') or shutil.which('chromium'))
        check(browser,url)
        browser.close()
        server.shutdown()
