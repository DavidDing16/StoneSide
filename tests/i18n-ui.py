"""Exercise the built five-language UI in isolated Chromium contexts, without telemetry."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
import re
import shutil
import sys

from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tools.i18n import catalogue

LANGS = ['zh-Hans', 'zh-Hant', 'ja', 'ko', 'en']
HAN = re.compile(r'[\u3400-\u9fff]')


class Files(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            # Navigation can interrupt large local asset requests.
            pass


def check(browser, url, table, width, height):
    page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=width < 900,
                            has_touch=width < 900, reduced_motion='reduce')
    page.set_default_timeout(12000)
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""localStorage.setItem('onemove.v1.setting',
          JSON.stringify({mute:true, motion:false, drift:false}))""")
    page.goto(url)
    page.evaluate('stopWarmup()')
    assert page.evaluate('I18n.lang') == 'zh-Hans'
    picker = page.locator('.langQuick select[data-locale]')
    labels = page.evaluate('Array.from(document.querySelectorAll(".langQuick option"),o=>o.value)')
    assert labels == LANGS
    choose = lambda lang: picker.select_option(lang)
    if width > 900:
        lines = page.evaluate('Object.values(voices).flatMap(book=>Object.values(book).map(line=>line[1]))')
        assert all(line in table for line in lines), set(lines).difference(table)
        for j, lang in enumerate(LANGS):
            choose(lang)
            rendered = page.evaluate('lines=>lines.map(I18n.t)', lines)
            assert rendered == [line if j == 0 else table[line][j-1] for line in lines]
            if lang in ('ko', 'en'):
                assert all(line.strip() and not HAN.search(line) for line in rendered)
        print(f'{len(lines)} subtitle cues checked in {len(LANGS)} languages')
    for lang in LANGS:
        choose(lang)
        assert page.evaluate('document.documentElement.lang') == lang
        for key, selector in [('学围棋', '.studyStart'), ('下围棋', '#startLabel')]:
            el = page.locator(selector)
            assert el.inner_text() == ([key] + table[key])[LANGS.index(lang)]
            assert el.evaluate('e=>e.scrollWidth<=e.clientWidth+2 && e.scrollHeight<=e.clientHeight+2')
    page.reload()
    page.evaluate('stopWarmup()')
    assert page.evaluate('I18n.lang') == 'en' and picker.input_value() == 'en'
    page.locator('[data-act=settings]').click()
    setting = page.locator('.langSetting select[data-locale]')
    for lang in reversed(LANGS):
        setting.select_option(lang)
        assert picker.input_value() == lang
        assert page.inner_text('#sheetTitle') == (['偏好设置'] + table['偏好设置'])[LANGS.index(lang)]
    setting.select_option('en')
    page.evaluate('closeModal()')
    assert page.evaluate("I18n.t('第 48 手 · D4')") == 'Move 48 · D4'
    assert not HAN.search(page.evaluate('I18n.t(inviteCopy)'))
    assert page.evaluate("""async()=>{
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.copied=value}}})
      sharePanel()
      await new Promise(queueMicrotask)
      await shareInvite('copy')
      return copied===document.querySelector('#inviteText').textContent
    }""")
    page.evaluate('closeModal()')
    if width > 900:
        # Imported text, notes and signatures may look exactly like UI text.
        assert page.evaluate("""async()=>{
          const before=JSON.stringify([opt,slot,game,progress,voices])
          modal('偏好设置','<textarea placeholder="搜索棋谱">下围棋</textarea>'+
            '<span translate="no">白汐</span><input value="黑棋">'+
            '<select><option value="棋伴与语音">棋伴与语音</option></select>')
          for(const lang of ['ko','zh-Hant','ja','zh-Hans','en']){
            I18n.select(lang)
            if(sheet.querySelector('textarea').value!=='下围棋'||sheet.querySelector('input').value!=='黑棋'||
               sheet.querySelector('select').value!=='棋伴与语音'||sheet.querySelector('span').textContent!=='白汐')return false
          }
          closeModal()
          return before===JSON.stringify([opt,slot,game,progress,voices])
        }""")
        for role in page.evaluate('Object.keys(people)'):
            page.evaluate('k=>{setCompanion(k);refreshName();castMenu()}', role)
            assert not HAN.search(page.inner_text('#sheetBody'))
            assert not HAN.search(page.locator('.castCard.on').get_attribute('aria-label'))
            page.evaluate("Baixi.action('diary')")
            assert not HAN.search(page.inner_text('#sheetBody'))
            page.evaluate("Baixi.action('wind')")
            assert not HAN.search(page.inner_text('#sheetBody'))
            page.evaluate("closeModal(); theatre()")
            assert not HAN.search(page.inner_text('.theatre'))
            assert page.evaluate("""()=>{
              const cues=[]
              for(let j=0;j<8;j++){
                document.querySelectorAll('.theatre .tabs button')[j].click()
                for(const el of document.querySelectorAll('.linePick'))cues.push(el.dataset.act.slice(7))
              }
              return cues.length===205 && new Set(cues).size===205 && cues.every(k=>voiceBook()[k][2])
            }"""), role
            page.evaluate("cover(true);stopWarmup()")
        assert page.evaluate("""()=>{
          const data={names:'黑棋',note:'白棋',years:'',games:[{n:9,moves:[10],captures:{}}],pages:[]}
          const html=Souvenir.make(data)
          return html.includes('lang="en"')&&html.includes('"note":"白棋"')&&html.includes('"names":"黑棋"')
        }""")
    page.evaluate("startCfg={mode:'go',two:true,n:9,color:1,level:'1'};begin();tryPoint(10,false,true)")
    before = page.evaluate('JSON.stringify([pack(game),slot])')
    assert page.evaluate('game.moves') == [10]
    assert not HAN.search(page.inner_text('#actions'))
    page.evaluate('settings()')
    for lang in ['ja', 'ko', 'zh-Hant', 'en']:
        setting.select_option(lang)
        assert before == page.evaluate('JSON.stringify([pack(game),slot])')
    page.evaluate('closeModal();goReplay(pack(game))')
    assert not HAN.search(page.inner_text('#actions') + page.inner_text('#status'))
    assert page.evaluate('review.idx===1 && review.record.moves[0]===10')
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    folder = Path(sys.argv[1] if len(sys.argv) > 1 else 'out/cloud/site').resolve()
    rows = catalogue()
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Files, directory=str(folder))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.getenv('STONESIDE_BROWSER') or shutil.which('chromium'))
        for size in [(1366, 768), (390, 844), (844, 390)]:
            check(browser, f'http://127.0.0.1:{server.server_port}/', rows, *size)
        browser.close()
        server.shutdown()
    print('Language switch, persistence, share, journals, private notes, game and review OK')
