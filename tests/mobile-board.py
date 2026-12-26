"""Run with Python, Playwright and Chrome. No server, model or network needed."""

import os
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright


SOURCE = Path(__file__).resolve().parents[1] / "web" / "board.js"
CHROME = os.environ.get("STONESIDE_BROWSER", "C:/Program Files/Google/Chrome/Application/chrome.exe")

SETUP = """
const compactBoard=matchMedia('(max-width:760px)'),opt={coords:true}
const F={coord:(n,i)=>'ABCDEFGHJKLMNOPQRST'[i%n]+(n-Math.floor(i/n))}
const detached=[],create=document.createElement.bind(document)
document.createElement=(...args)=>{
  const el=create(...args)
  if(el instanceof HTMLCanvasElement)detached.push(el)
  return el
}
const board=document.querySelector('#board'),stones=Array(361).fill(0)
// Four rows of 17 stones, alternating black and white. D7 is empty.
for(let i=0;i<68;i++)stones[20+i%17+Math.floor(i/17)*19]=1+i%2
function draw(move){boardDraw(board,stones,{last:93,pending:move,color:1})}
function sample(index){
  const [x,y]=at(19,index).map(v=>Math.round(v*board.width/1000))
  return Array.from(board.getContext('2d').getImageData(x,y,1,1).data)
}
function pixels(){return [20,21,180,230,231].map(sample)}
// Preserve dimensions just as a discarded canvas backing store would.
function discard(){for(const canvas of [board,...detached])canvas.width=canvas.width}
"""


def check(browser, source, mobile):
    page = browser.new_page(viewport={"width": 390 if mobile else 1440, "height": 844},
                            device_scale_factor=3 if mobile else 1, has_touch=mobile)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_content('<div class="slab"><canvas id="board" style="width:346px"></canvas></div>')
    page.add_script_tag(content=SETUP + "\n" + source)
    before = page.evaluate("draw(-1); pixels()")
    black, white, star, old, d7 = before
    assert black[0] < 70 and white[0] > 225 and star[0] < 100, before
    if mobile:
        page.evaluate("discard()")
    after = page.evaluate("draw(230); draw(232); draw(212); draw(231); pixels()")
    assert after[:4] == before[:4] and after[4] != d7, (before, after)
    if mobile:
        assert page.evaluate("detached.length") == 0
        for target, name in (("board", "contextrestored"), ("document", "visibilitychange"),
                             ("window", "pageshow")):
            page.evaluate("board.width=board.width")
            assert page.evaluate("sample(20)[3]") == 0
            page.evaluate(f"{target}.dispatchEvent(new Event('{name}'))")
            assert page.evaluate("pixels()") == after, name
        # The game can advance while the context is unavailable.
        page.evaluate("""const ctx=board.getContext('2d');ctx.isContextLost=()=>true
          board.width=board.width;stones[231]=1;draw(-1);delete ctx.isContextLost""")
        assert page.evaluate("sample(231)[3]") == 0
        page.evaluate("board.dispatchEvent(new Event('contextrestored'))")
        assert page.evaluate("sample(231)[0]") < 70 and page.evaluate("sample(231)[3]") == 255
    # A bookmark is only about 120 CSS pixels wide. A scaled copy of the full
    # board can lose all the horizontal grid lines, depending on the viewport.
    assert page.evaluate("""()=>{
      const c=create('canvas')
      c.id='memoryBoard';c.style.width='121px';document.body.append(c)
      boardDraw(c,Array(361).fill(0),{sketch:true})
      const w=c.width,ctx=c.getContext('2d')
      const test=(x,y)=>ctx.getImageData(x,y,1,1).data[0]<195
      function grid(){
        const mid=Math.floor((edge(19)+unit(19)*.5)*w/1000)
        for(let i=0;i<19;i++){
          const l=Math.floor(at(19,i)[0]*w/1000)
          if(![l-1,l,l+1].some(v=>test(v,mid))||![l-1,l,l+1].some(v=>test(mid,v)))return false
        }
        return ctx.getImageData(0,0,1,1).data[3]===255
      }
      if(w!==Math.round(121*devicePixelRatio)||!grid())return false
      c.width=w;window.dispatchEvent(new Event('pageshow'))
      return grid()
    }""")
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    source = Path(sys.argv[1] if len(sys.argv) > 1 else SOURCE).read_text(encoding="utf-8-sig")
    with sync_playwright() as driver:
        browser = driver.chromium.launch(executable_path=CHROME, headless=True)
        check(browser, source, True)
        check(browser, source, False)
        browser.close()
    print("PASS: 68 moves, lost offscreen pixels, D7 reselection, foreground/context recovery, desktop")
