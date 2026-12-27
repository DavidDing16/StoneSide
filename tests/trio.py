"""Six live companions, artwork, independent journals and a legacy save on local preview."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os, sys
from playwright.sync_api import sync_playwright

class Files(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

def compact_layout(page):
    page.evaluate("opt.motion=false;opt.drift=false;cover();stopWarmup()")
    style=page.add_style_tag(content='*{animation:none!important;transition:none!important}')
    for w,h in [(320,568),(414,736),(568,320),(768,1024)]:
        page.set_viewport_size(dict(width=w,height=h))
        for locale in ['zh-Hans','zh-Hant','en','ja','ko']:
            faults=page.evaluate("""async lang=>{
              const faults=[]
              I18n.select(lang)
              for(const role of Object.keys(people)){
                setCompanion(role)
                await Promise.resolve()
                const greeting=$('#talk').getBoundingClientRect(),menu=$('.menu').getBoundingClientRect()
                if(greeting.right>menu.left && menu.right>greeting.left &&
                  greeting.bottom>menu.top && menu.bottom>greeting.top)faults.push([role,'overlap'])
                castMenu()
                await Promise.resolve()
                if(sheet.scrollHeight>sheet.clientHeight+3)faults.push([role,'scroll'])
                for(const el of $$('.castCard>span')){
                  const text=el.getBoundingClientRect(),card=el.parentElement.getBoundingClientRect()
                  if(text.top<card.top-2||text.bottom>card.bottom+2)faults.push([role,'caption'])
                }
                closeModal()
              }
              return faults
            }""",locale)
            assert not faults,(w,h,locale,faults)
    page.evaluate("opt.who='zhou';theatre(true)")
    for w,h in [(320,568),(568,320),(680,650),(844,390)]:
        page.set_viewport_size(dict(width=w,height=h))
        for locale in ['zh-Hans','zh-Hant','en','ja','ko']:
            page.evaluate('l=>I18n.select(l)',locale)
            assert page.evaluate("""()=> {
              const reel=$('.theatre .reel')
              const labels=$$('.theatre h2,.theatre .tabs button,.theatre .samples,.linePick')
              return reel.clientHeight>68 && labels.every(e=>e.scrollWidth<=e.clientWidth+2)
                && $$('.linePick span').every(e=>e.clientHeight<27)
            }"""),(w,h,locale)
    style.evaluate('s=>s.remove()')
    print('PASS small phones and tablet, six cards, five languages, all actions visible')


def test(browser,url,output,w,h):
    page=browser.new_page(viewport=dict(width=w,height=h),is_mobile=w<500,has_touch=w<500)
    page.set_default_timeout(18000)
    errors=[]
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(url) else route.abort())
    page.goto(url)
    def click(key):
        page.locator('button[data-act="'+key+'"]:visible').first.click()
    def capture(name):
        page.wait_for_timeout(350)
        if output:page.screenshot(path=output/(str(w)+'-'+name+'.png'))
    page.evaluate("stopWarmup();opt.mute=true;opt.motion=true")
    assert page.evaluate("Object.keys(voices).join(',')==='snow,gem,deep,yan,ye,zhou' && Object.values(voices).every(b=>Object.keys(b).length===205)")
    for role,name in [('gem','双星'),('deep','大肥鱼'),('yan','沈砚'),('ye','陆野'),('zhou','闻舟'),('snow','白汐')]:
        click('cast')
        assert page.locator('.castCard').count()==6
        click('who:'+role)
        if role=='deep':capture('cast')
        click('close')
        page.wait_for_function('r=>liveStage?.role===r && liveStage.joints.mouth',arg=role)
        assert name in page.locator('#homeDiary').inner_text()
        capture(role)
        click('tide:diary')
        click('tide:wind')
        assert page.evaluate("spoken==='bxWind' && document.querySelector('.tideText').innerText.includes(voiceBook()[spoken][1])")
        capture(role+'-scene')
        click('tide:listen')
        page.locator('dialog .dialogHead button').first.click()
        page.evaluate("""role=>{
          enter(newGame({n:19,mode:'go',who:role,color:1,two:false,level:'1'}),'startB')
          showFace(({deep:'reflect',yan:'wink',ye:'grin'})[role]||'trace')
        }""",role)
        page.wait_for_function('''liveStage?.role===comp() && (comp()==='snow'||
          liveStage.joints[({gem:'tap',deep:'doze',yan:'fan',ye:'bump',zhou:'pencil'})[comp()]]?.x>.02)''')
        capture(role+'-play')
        assert page.evaluate("Baixi.active(game) && liveStage.role===game.who")
        page.evaluate("""()=>{
          apply(game,60);game.shore={seen:[1],probes:[],spoken:[],invasions:[]}
          game.finished=true;Baixi.finish(game)
          goReplay(pack(game));seek(1);Baixi.action('save')
        }""")
        assert page.evaluate("spoken==='bxKeep'")
        click('tide:sign')
        page.fill('#tideName',name)
        click('tide:signed')
        click('close')
        page.evaluate('cover()')
    assert page.evaluate("""()=>['gem04','deep04','yanJournal','yeJournal','zhouJournal','baixi03'].every((id,i)=>{
      const entry=read(id,{})
      return entry.wind && entry.page.who===['gem','deep','yan','ye','zhou','snow'][i] && entry.name===people[entry.page.who][0]
    })""")
    page.evaluate("""()=>{
        opt.who='claude';cover()
        const g=newGame({n:19,mode:'go',who:'claude',color:1,level:'1',two:false})
        apply(g,60);apply(g,288);resume(pack(g))
    }""")
    assert page.evaluate("game.moves.join(',')==='60,288' && comp()==='snow' && game.who==='snow'")
    if w==390:
        page.evaluate('slot=null;cover()')
        compact_layout(page)
    assert not errors,errors
    print('PASS',w,h,'six portraits, stages, journals, review and legacy continuation')
    page.close()

if __name__=='__main__':
    output=Path(sys.argv[2]) if len(sys.argv)>2 else None
    if output:output.mkdir(exist_ok=True,parents=True)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Files,directory=str(Path(sys.argv[1]).resolve()))) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=True,executable_path=os.getenv('STONESIDE_BROWSER','C:/Program Files/Google/Chrome/Application/chrome.exe'))
            for w,h in [(390,844),(1366,768)]:
                test(browser,'http://127.0.0.1:%d/'%server.server_port,output,w,h)
            browser.close()
        server.shutdown()
