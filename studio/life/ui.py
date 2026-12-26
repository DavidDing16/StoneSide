"""Score with a real browser, exercise an adversarial suggestion and resume safely."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import sys
from threading import Thread

from playwright.sync_api import sync_playwright


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


SAMPLE = """async () => {
  const diagram=['XXXXXXXXX','XOOOOOOOX','XOO...OOX','XOOOOOOOX','XXXXXXXXX',
                 'X.X.X.X.X','XXXXXXXXX','XXXXXXXXX','XO.XXXXXX'].join('')
  const queue=[[],[],[]]
  Array.from(diagram,(ch,i)=>queue['.XO'.indexOf(ch)].push(i))
  const g=newGame({n:9,mode:'go',color:1,two:true,level:'1'})
  while(queue[1].length||queue[2].length){
    const result=apply(g,queue[whoTurn(g)].shift()??-1)
    if(!result.ok||result.captured.length)throw Error('illegal test fixture')
  }
  enter(g,'start2')
  const original=engine
  try{
    engine=async action=>{
      if(action!=='dead')throw Error('unexpected engine action')
      return {dead:[0,10,73]} // Wall, straight three and sealed one-liberty stone.
    }
    await startCount()
  }finally{engine=original}
}"""


def check(browser, url, w, h, output):
    touch = min(w, h) < 560
    page = browser.new_page(viewport=dict(width=w, height=h), is_mobile=touch, has_touch=touch)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(18000)
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    page.goto(url)
    js = page.evaluate

    def click(action):
        item = page.locator('button[data-act="' + action + '"]:visible').first
        if touch:
            item.tap()
        else:
            item.click()

    def capture(stage):
        assert js("!sheet.open||sheet.scrollWidth<=sheet.clientWidth+1"), (w, h, stage)
        assert js("document.body.scrollWidth<=innerWidth+1"), (w, h, stage)
        if output:
            page.wait_for_timeout(280)
            page.screenshot(path=output / f'{w}-{stage}.png')

    def board(p):
        x, y = js("""p=>{
            const box=$('#board').getBoundingClientRect(),[x,y]=at(game.n,p)
            return [box.left+box.width*x/1000,box.top+box.height*y/1000]
        }""", p)
        if touch:
            page.touchscreen.tap(x, y)
        else:
            page.mouse.click(x, y)

    js("stopWarmup();opt.mute=true;opt.motion=false")
    js(SAMPLE)
    assert js("game.dead.length===1&&game.dead[0]===73&&game.proposal.join()==='73'")
    assert js("game.reviewGroups.join()==='0,10'&&read('active').reviewGroups.join()==='0,10'")
    capture('count')
    click('unmark')
    assert js('!game.dead.length&&game.proposal.length===1')
    board(10)
    assert js("game.dead.length===18")
    click('score')
    assert js("sheet.open&&!game.finished&&game.status==='count'")
    assert page.locator('[data-act="life:held"][aria-pressed="true"]').count() == 1
    assert page.locator('.lifeRead').count() == 2
    assert '全保留' in page.inner_text('.lifeCompare') and '全取下' in page.inner_text('.lifeCompare')
    capture('list')
    assert '有做活变化' in page.inner_text('.lifeList')
    click('life:toggle:10')
    assert js("!game.dead.length&&!read('active').dead.length")
    click('life:restore')
    assert js("game.dead.join()==='73'&&game.reviewGroups.join()==='0,10'")
    click('life:marked')
    assert page.locator('.lifeRead').count() == 1
    click('life:held')
    assert page.locator('.lifeRead').count() == 2
    click('life:all')
    click('life:view:10')
    click('life:first:1')
    assert '提掉' in page.inner_text('#lifeNote')
    original = js("JSON.stringify(pack(game))")
    if touch:
        click('life:step:1')
    else:
        page.locator('[data-act="life:step:1"]').press('Enter')
        assert js("document.activeElement.dataset.act==='life:step:2'")
    assert 'E7' in page.inner_text('#lifeNote')
    capture('attack')
    click('life:step:0')
    click('life:first:2')
    click('life:step:1')
    assert '两眼' in page.inner_text('#lifeNote')
    assert js("JSON.stringify(pack(game))") == original
    click('life:back')
    click('life:all')
    click('life:view:0')
    assert '眼区' in page.inner_text('#lifeNote')
    capture('eyes')
    click('life:back')
    click('life:toggle:0')
    click('life:end')
    assert js("!game.finished&&sheet.open")
    click('life:marked')
    click('life:toggle:0')
    expected = js("F.score(boardNow(game),game.dead).margin")
    click('life:end')
    assert js("!game.finished&&sheet.open")
    assert '按当前标记' in page.inner_text('#sheetBody')
    click('life:held')
    assert js("game.dead.join()==='73'")
    click('life:end')
    capture('decide')
    click('life:force')
    assert js("game.finished&&game.scoreDone&&!game.proposal&&!game.reviewGroups&&game.dead.join()==='73'")
    assert str(expected) in js('game.result')

    if w == 390:
        # A disputed ko with the real built-in estimator, reloaded
        # before the decision. The player can see the variation and resume.
        js('''() => {
          const g=newGame({n:9,mode:'go',color:1,two:true,level:'1'})
          for(const p of [80,71,70,67,78,59,0,51,9,52])if(!apply(g,p).ok)throw Error('illegal')
          enter(g,'start2');tryPoint(-1);tryPoint(-1)
        }''')
        page.wait_for_function("game.status==='count'&&!busy&&Array.isArray(game.proposal)")
        assert js("read('active').reviewGroups.join()==='80'&&game.dead.join()==='70,78'")
        js('home()')
        page.reload()
        js("stopWarmup();opt.mute=true;opt.motion=false")
        click('continue')
        click('score')
        assert page.locator('.lifeRead').count()==1
        assert '核对劫争' in page.inner_text('.lifeList')
        assert js("game.dead.join()==='70,78'")
        capture('ko')
        click('life:view:80')
        assert '劫争' in page.inner_text('#lifeNote')
        click('life:back')
        click('life:resume')
        assert js("!game.proposal&&!game.reviewGroups&&game.status==='play'&&!game.dead.length")
    # Double pass uses the real bundled engine. A resumed count must keep both
    # the original proposal and manual marks without touching the played moves.
    js("""() => {
      const g=newGame({n:9,mode:'go',color:1,two:true,level:'1'})
      for(const p of [20,60,21,61])if(!apply(g,p).ok)throw Error('illegal')
      enter(g,'start2');tryPoint(-1);tryPoint(-1)
    }""")
    page.wait_for_function("game.status==='count'&&!busy&&Array.isArray(game.proposal)")
    click('unmark')
    board(20)
    assert js("game.dead.length===2")
    page.reload()
    js("stopWarmup();opt.mute=true")
    click('continue')
    assert js("game.status==='count'&&game.dead.length===2&&Array.isArray(game.proposal)")
    click('score')
    click('life:resume')
    assert js("!sheet.open&&game.status==='play'&&!game.dead.length&&!game.proposal")
    assert js('game.moves') == [20, 60, 21, 61, -1, -1]
    assert js("game.countFrom===6&&read('active').countFrom===6")
    js("tryPoint(-1)")
    assert js("game.status==='play'&&game.moves.length===7")
    js("tryPoint(-1)")
    page.wait_for_function("game.status==='count'&&!busy")
    click('keep')
    assert js("game.status==='play'&&game.countFrom===8")
    js("undo()")
    assert js("game.countFrom===7&&game.moves.length===7")
    js("tryPoint(-1)")
    assert js("game.status==='play'&&game.moves.length===8")
    # A failed engine request must leave a manual editor, never a
    # "restore suggestion" button pointing to a previous board.
    js("game.failed=true;update()")
    click('more')
    click('askCount')
    js("""() => {
      const original=engine
      engine=async()=>{engine=original;throw Error('engine unavailable')}
    }""")
    click('count')
    page.wait_for_function("game.status==='count'&&!busy")
    assert js("!game.failed&&!game.proposal")
    board(20)
    click('score')
    assert js("game.dead.length===2&&!sheet.querySelector('[data-act=\"life:restore\"]')")
    assert '没有自动建议' in page.inner_text('#sheetBody')
    click('life:resume')
    assert js("game.status==='play'&&!game.dead.length")
    if w == 390:
        # A long list must permit inspecting the far end on a touch phone.
        js("""() => {
          const g=newGame({n:19,mode:'go',color:1,two:true,level:'1'})
          for(let y=0;y<19;y+=2)for(let x=0;x<19;x+=2){
            if(!apply(g,y*19+x).ok)throw Error('illegal')
          }
          enter(g,'start2')
          g.status='count';g.dead=Life.suggest(F,g,[]);update()
        }""")
        click('score')
        assert page.locator('.lifeRead').count() == 100
        click('life:view:360')
        assert '暂不判断' in page.inner_text('#lifeNote')
        click('life:back')
        click('life:toggle:360')
        assert js("game.dead.join()==='360'")
        click('life:resume')
        js("game.failed=true;update()")
        click('more')
        click('askResign')
        click('resign')
        assert js("game.finished&&!game.failed")
        assert page.locator('#actions [data-act="review"]').is_visible()
    assert not errors, errors
    page.close()
    print('PASS', w, h, 'dead groups, two-eye filter, reading, confirmation, storage and resumption')


if __name__ == '__main__':
    output = Path(sys.argv[2]) if len(sys.argv) > 2 else None
    if output:
        output.mkdir(parents=True, exist_ok=True)
    handler = partial(Quiet, directory=str(Path(sys.argv[1]).resolve()))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.environ.get('STONESIDE_BROWSER'))
        for size in [(1366, 768), (390, 844), (320, 568), (844, 390)]:
            check(browser, 'http://127.0.0.1:%d/' % server.server_port, *size, output)
        browser.close()
        server.shutdown()
