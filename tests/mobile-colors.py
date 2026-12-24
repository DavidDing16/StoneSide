"""Play a local light-engine game and sample rendered colors, including browser theme overrides.
Run with Python, Playwright, Pillow and Chrome. Pass the built site's directory.
"""
import io
import os
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from PIL import Image
from playwright.sync_api import sync_playwright

CHROME = os.environ.get("STONESIDE_BROWSER", "C:/Program Files/Google/Chrome/Application/chrome.exe")


class LocalFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page, state, output):
    # getComputedStyle and getImageData both miss recoloring at composite time.
    centers = page.evaluate("""() => {
      const center = (el,x=.5,y=.5) => {
        const r=el.getBoundingClientRect()
        return [r.x+r.width*x,r.y+r.height*y]
      }
      const icons=Array.from(document.querySelectorAll('#status .bar .go'))
      const stones=game.moves.map(i=>center(document.querySelector('#board'),...at(19,i).map(v=>v/1000)))
      return {icons:icons.map(e=>center(e)), stones, active:icons.map(e=>e.parentNode.classList.contains('active')),
              colors:game.moves.map(i=>boardNow(game)[i]), labels:icons.map(e=>e.getAttribute('aria-label'))}
    }""")
    shot = page.screenshot()
    if output:
        (output / (state+'.png')).write_bytes(shot)
    image = Image.open(io.BytesIO(shot)).convert('RGB')
    scale = image.width/page.viewport_size['width']

    def samples(points):
        return [image.getpixel((round(x*scale), round(y*scale))) for x, y in points]
    icons, stones = samples(centers['icons']), samples(centers['stones'])
    print(state, icons, stones, flush=True)
    assert len(icons) == 2 and max(icons[0]) < 95 and min(icons[1]) > 205, (state, icons)
    assert centers['labels'] == ['黑棋', '白棋']
    assert centers['active'] == ([False, True] if len(stones) % 2 else [True, False])
    assert centers['colors'] == [1,2][:len(stones)]
    if stones:
        assert max(stones[0]) < 110
    if len(stones) == 2:
        assert min(stones[1]) > 205


def run(browser, url, output):
    page = browser.new_page(viewport={'width':360,'height':672}, device_scale_factor=3,
                            is_mobile=True, has_touch=True, color_scheme='dark')
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(url) else route.abort())
    page.goto(url)
    cdp = page.context.new_cdp_session(page)
    cdp.send('Emulation.setAutoDarkModeOverride', {'enabled':True})
    # Emulate browsers ignoring the page-level dark scheme.
    page.add_style_tag(content=':root{color-scheme:light!important}')
    page.evaluate("""() => {
      stopWarmup()
      opt.mute=true
      const real=engine
      const hold=new Promise(resolve=>window.releaseReply=resolve)
      engine=async(...args)=>{const r=await real(...args);await hold;return r}
      enter(newGame({n:19,mode:'go',who:'snow',color:1,two:false,level:'1'}),'startB')
      tryPoint(72)
    }""")
    page.locator('.moveConfirm').click()
    page.wait_for_function("game.moves.length===1 && busy")
    assert page.evaluate("game.moves[0]===72&&F.coord(19,72)==='Q16'")
    check(page, 'first', output)
    page.evaluate('releaseReply()')
    page.wait_for_function("game.moves.length===2 && !busy", timeout=15000)
    check(page, 'second', output)
    page.evaluate('resume(pack(game))')
    check(page, 'resume', output)
    page.emulate_media(forced_colors='active', color_scheme='dark')
    check(page, 'contrast', output)
    page.emulate_media(forced_colors='none', color_scheme='light')
    cdp.send('Emulation.setAutoDarkModeOverride', {'enabled':False})
    page.evaluate("""()=>{enter(newGame({n:19,mode:'go',who:'snow',color:2,two:false,level:'1'}),'startW')}""")
    page.wait_for_function('game.moves.length===1 && !busy', timeout=15000)
    assert '你' in page.locator('#status .bar').last.inner_text()
    check(page, 'swapped', output)
    assert not errors, errors
    page.close()


if __name__ == '__main__':
    site=Path(sys.argv[1]).resolve()
    assert (site/'index.html').is_file()
    output=Path(sys.argv[2]) if len(sys.argv)>2 else None
    if output:
        output.mkdir(parents=True,exist_ok=True)
    with ThreadingHTTPServer(('127.0.0.1',0),partial(LocalFiles,directory=str(site))) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=CHROME,headless=True)
            run(browser, 'http://127.0.0.1:%d/'%server.server_port, output)
            browser.close()
        server.shutdown()
    print('PASS: mobile colors, Q16, AI reply, resume, high contrast, player as White')

