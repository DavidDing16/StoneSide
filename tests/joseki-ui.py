"""Local browser with synthetic opening sequences. No player's journal is touched."""
import os,sys
from pathlib import Path
from functools import partial
from threading import Thread
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
class Files(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
with ThreadingHTTPServer(('127.0.0.1',0),partial(Files,directory=str(Path(sys.argv[1]).resolve()))) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever,daemon=True).start()
    browser=pw.chromium.launch(headless=True,executable_path=os.getenv('STONESIDE_BROWSER'))
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(8000)
    page.goto('http://127.0.0.1:%d/'%server.server_port)
    def run(role,num,point='J3'):
        return page.evaluate("""([who,id,pt])=>{
          stopWarmup();opt.mute=true;hush();closeModal();opt.who=who
          game=newGame({id:'ui'+id,who,n:19,color:1,two:false,mode:'go',level:'1'})
          screenTo('game',gameTitle(game));boardLayout(game)
          for(const s of ['D4','F3',pt]){
            const p='ABCDEFGHJKLMNOPQRST'.indexOf(s[0])+19*(19-Number(s.slice(1)))
            if(!apply(game,p).ok)throw Error('illegal')
            lastSpeak=0;Baixi.move(game,game.moves.length%2===0)
          }
          update();return spoken
        }""",[role,num,point])
    for i in range(3):assert run('snow',i)=='bxJTwoLow'
    page.reload()
    assert run('snow',3)=='bxJTwoLowOften'
    assert '二间低夹' in page.inner_text('#subtitle')
    if len(sys.argv)>2:page.screenshot(path=sys.argv[2]+'/often.png')
    assert run('snow',4,'H3')=='bxJOneLowNew'
    assert run('gem',5)=='bxJTwoLow'
    assert run('deep',6)=='bxJTwoLow'
    page.evaluate("cover(true);stopWarmup();opt.who='snow';Baixi.action('diary')")
    assert '二间低夹 · 4 盘' in page.inner_text('.tideText')
    if len(sys.argv)>2:page.screenshot(path=sys.argv[2]+'/journal.png')
    page.evaluate("closeModal();theatre()")
    page.get_by_role('button',name='定式',exact=True).click()
    assert page.locator('.linePick').count()==33
    page.evaluate("opt.mute=false;opt.bgm=0;awakened=true")
    page.locator('[data-act="listen:bxJTwoLowOften"]').click()
    page.wait_for_function("spoken==='bxJTwoLowOften' && voice.currentTime>0 && !voice.error")
    assert not errors,errors
    print('Journal persists, new/often and character isolation, shelf and real MP3 playback passed')
    browser.close()
    server.shutdown()
