"""Exercise the real built lesson view in disposable local browser contexts."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
import shutil
import sys
from playwright.sync_api import sync_playwright


class Files(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


def check(page, shots=None):
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.set_default_timeout(6500)
    page.evaluate("""()=>{
      if(typeof stopWarmup==='function')stopWarmup()
      opt.mute=false;opt.quiet=false;opt.voice=60
      window.testVoices=[]
      window.schoolVoice=cue=>testVoices.push(cue)
      window.schoolMatch=()=>{window.matchRequested=!document.querySelector('#school[open]')}
      I18n.select('zh-Hans')
      store('active',{id:'unplayed',moves:[50,51]})
      store('school',{at:9999,results:[-1,'5',7]})
      window.guard=JSON.stringify([read('active'),slot,progress,game,screen,opt])
      School.open();School.open()
    }""")
    def at(p): return page.locator('#school [data-point="%s"]'%p)
    def action(key): return page.locator('#school [data-school="%s"]'%key)
    def close():
        page.keyboard.press('Escape')
        page.wait_for_selector('#school',state='detached')
    def photo(label):
        if shots:
            page.screenshot(path=str(Path(shots)/(label+'.png')))
    def layout():
        faults=page.evaluate("""()=>{
          const root=document.querySelector('#school'), bad=[]
          if(root.scrollWidth>innerWidth+2||root.scrollHeight>innerHeight+2)bad.push('overflow')
          const boxes=['.ss-bar','.ss-speech','.ss-steps','.ss-board','.ss-goal','.ss-actions','.ss-art img']
          const rect=s=>root.querySelector(s).getBoundingClientRect()
          for(const [i,name] of boxes.entries()){
            const a=rect(name)
            if(a.left<0||a.top<0||a.right>innerWidth+2||a.bottom>innerHeight+2||a.height<15)bad.push(name)
            for(const prior of boxes.slice(0,i)){
              const b=rect(prior)
              if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 &&
                Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)bad.push([prior,name])
            }
          }
          const grid=rect('.ss-board')
          if(Math.abs(grid.width-grid.height)>1||grid.width<185)bad.push('board '+grid.width)
          if(/^(en|ko)$/.test(I18n.lang)){
            const text=[root.innerText,...Array.from(root.querySelectorAll('[aria-label]'),e=>e.ariaLabel)].join(' ')
            if(/[\\u4e00-\\u9fff]/.test(text))bad.push(text)
          }
          return bad
        }""")
        assert not faults,(page.viewport_size,faults)
    assert page.locator('#school').count()==1
    assert page.locator('#school [role=gridcell]').count()==25
    assert page.locator('.ss-count').inner_text()=='0 / 9'
    page.wait_for_function("document.querySelector('.ss-art img').naturalWidth>0")
    layout()
    photo('school-start')
    assert at(17).get_attribute('data-mark')=='star'
    at(12).click()
    assert '已经有' in page.inner_text('.ss-speech')
    assert at(12).get_attribute('data-stone')=='2'
    at(17).focus()
    page.keyboard.press('ArrowUp')
    assert at(12).evaluate('el=>el===document.activeElement')
    page.keyboard.press('ArrowDown')
    page.keyboard.press('Enter')
    assert at(12).get_attribute('data-stone')=='0'
    assert page.locator('.ss-art img').get_attribute('data-pose')=='goodsnow'
    assert page.evaluate("testVoices.at(-1)")== 'right1'
    action('next').click()
    assert page.locator('.ss-steps [aria-current=step]').get_attribute('data-step')=='1'
    at(6).tap()
    action('reply').get_by_text('看白 2').wait_for()
    page.wait_for_timeout(850)
    assert at(7).get_attribute('data-stone')=='0'
    assert '还有一口气' in page.inner_text('.ss-speech')
    action('reply').click()
    action('reply').get_by_text('看黑 1').wait_for()
    assert at(6).get_attribute('data-stone')=='1'
    assert at(7).get_attribute('data-stone')=='2'
    assert page.locator('.ss-art img').get_attribute('data-pose')=='retrysnow'
    assert page.evaluate("testVoices.at(-1)")== 'wrong1'
    photo('school-reply')
    action('reply').click()
    assert at(7).get_attribute('data-stone')=='0'
    action('reply').click()
    assert at(7).get_attribute('data-stone')=='2'
    action('retry').click()
    assert at(6).get_attribute('data-stone')=='0'
    action('sound').click()
    page.evaluate('testVoices.length=0')
    action('hint').click()
    assert not page.locator('[data-mark=star]').count()
    action('hint').click()
    assert at(7).get_attribute('data-mark')=='star'
    assert page.locator('.ss-count').inner_text()=='0 / 9'
    action('hint').click()
    at(6).tap()
    action('retry').click()
    action('demo').click()
    action('show').click()
    action('next').click()
    at(7).focus()
    page.keyboard.press('Space')
    assert page.locator('.ss-count').inner_text()=='1 / 9'
    assert page.evaluate("read('school').results[0]")==1
    close()
    assert page.evaluate('guard===JSON.stringify([read("active"),slot,progress,game,screen,opt])')
    page.evaluate('School.open()')
    assert page.locator('.ss-steps [aria-current=step]').get_attribute('data-step')=='2'
    action('demo').click()
    action('show').click()
    action('next').click()
    assert page.locator('.ss-steps [aria-current=step]').get_attribute('data-step')=='2'
    for w,h,lang in [(390,844,'ja'),(844,390,'ko'),(320,568,'en'),(568,320,'en'),(768,1024,'zh-Hant')]:
        page.set_viewport_size({'width':w,'height':h})
        page.evaluate('lang=>I18n.select(lang)',lang)
        layout()
        photo('school-'+lang+str(w))
    page.set_viewport_size({'width':390,'height':844})
    page.evaluate("I18n.select('zh-Hans')")
    for i,points in enumerate([[11,19],[17,7,18,1],[12,11,17,17]]):
        for j,pt in enumerate(points):
            if (i,j)==(2,3):
                # A tempting atari at E3 leaves C2 open. Let White cut and
                # show each target's last liberty before returning to Black 1.
                assert all(at(n).get_attribute('data-stone')=='2' for n in [3,8,13])
                at(13).tap()
                assert '已经有棋子' in page.inner_text('.ss-speech')
                at(14).tap()
                assert '打吃' in page.inner_text('.ss-speech') and '四口气' in page.inner_text('.ss-speech')
                assert at(17).get_attribute('data-stone')=='0'
                action('reply').tap()
                assert at(17).get_attribute('data-stone')=='2'
                assert '各只剩一口气' in page.inner_text('.ss-speech')
                assert all(at(n).get_attribute('data-mark')=='liberty' for n in [7,23])
                photo('school-cut')
                action('reply').tap()
                assert not page.locator('#school [data-mark=liberty]').count()
                action('retry').tap()
                at(16).tap()
                action('reply').tap()
                assert '能提掉它' in page.inner_text('.ss-speech')
                assert page.locator('.ss-count').inner_text()=='8 / 9'
                action('retry').tap()
            before=[page.locator(k).bounding_box()['y'] for k in ['.ss-board','.ss-actions']]
            at(pt).tap()
            assert page.locator('#school').get_attribute('data-mood')=='good',(i,j,pt)
            layout()
            if j==len(points)-1:
                assert action('match').count()==1
                after=[page.locator(k).bounding_box()['y'] for k in ['.ss-board','.ss-actions']]
                assert all(abs(a-b)<2 for a,b in zip(before,after)),(before,after)
            if (i,j)!=(2,3):
                action('next').click()
    assert page.locator('.ss-count').inner_text()=='9 / 9'
    assert page.locator('#school [data-mark=liberty]').count()==4
    assert '四口气' in page.inner_text('.ss-speech')
    assert page.evaluate("read('school').results")==[1,1]+[2]*7
    assert page.evaluate("testVoices.every(c=>c==='stop')")
    photo('school-finish')
    action('match').click()
    page.wait_for_selector('#school',state='detached')
    assert page.evaluate('matchRequested')
    assert page.evaluate('guard===JSON.stringify([read("active"),slot,progress,game,screen,opt])')
    for role in ['snow','gem','deep','yan','ye','zhou']:
        page.evaluate("k=>{opt.who=k; School.open(); document.querySelector('#school [data-step]').click()}",role)
        for mood,point in [('mini',None),('retry',0),('good',17)]:
            if mood=='good': action('retry').dispatch_event('click')
            if point is not None: at(point).dispatch_event('click')
            page.wait_for_function("""pose=>{
                const img=document.querySelector('.ss-art img')
                return img.dataset.pose===pose&&img.complete&&img.naturalWidth>0
            }""",arg=mood+role)
        close()
    page.evaluate("""()=>{
      const get=Storage.prototype.getItem
      Storage.prototype.getItem=function(key){
        if(key==='onemove.v1.school')throw new DOMException('Blocked','SecurityError')
        return get.call(this,key)
      }
      opt.mute=true
      School.open()
    }""")
    assert page.inner_text('.ss-session')=='仅本次'
    assert action('sound').is_disabled()
    close()
    assert not errors,errors
    print('Go school: 3 demos + 9 exercises, 5 locales, 18 poses, touch, keyboard, replay, mute, storage and match handoff OK')


def check_out_of_order(page):
    # Finishing with an atari and replaying it must never imply a capture.
    page.evaluate("""()=>{
      stopWarmup()
      opt.who='snow'; opt.mute=true
      I18n.select('zh-Hans')
      School.open()
    }""")
    page.locator('#school select').select_option('1')
    for step,pt,passed in [(2,18,False),(3,1,False),(1,7,True),(1,12,True),(2,18,True),(3,1,True)]:
        page.locator(f'#school [data-step="{step}"]').tap()
        page.locator(f'#school [data-point="{pt}"]').tap()
        assert page.locator('#school').get_attribute('data-mood')=='good'
        assert page.locator('#school [data-school=match]').count()==int(passed)
        cheer=page.locator('.ss-name span').text_content()
        assert cheer==('救回来了。' if passed and step==3 else ''),(step,pt,cheer)
        if step==1:
            assert '打吃' in page.inner_text('.ss-speech p')
            assert page.locator('#school [data-point="6"]').get_attribute('data-stone')=='2'
    assert page.locator('.ss-count').inner_text()=='3 / 9'
    print('Lesson two: out-of-order atari, replay, rescue and completion OK')


if __name__=='__main__':
    folder=Path(sys.argv[1] if len(sys.argv)>1 else 'out/cloud/site').resolve()
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Files,directory=str(folder))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('STONESIDE_BROWSER') or shutil.which('chromium'))
        page=browser.new_page(viewport={'width':1366,'height':760},has_touch=True)
        page.goto('http://127.0.0.1:%d/'%server.server_port)
        check(page,sys.argv[2] if len(sys.argv)>2 else None)
        replay=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
        replay.goto(page.url)
        check_out_of_order(replay)
        browser.close()
        server.shutdown()
