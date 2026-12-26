"""Exercise the standalone file without a network or a local server."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

folder = Path(__file__).resolve().parents[2] / '.proof' / 'recheck'
html = (folder / 'fieldbook.html').read_text(encoding='utf8')
output = Path(sys.argv[1]) if len(sys.argv) > 1 else None
if output:
    output.mkdir(exist_ok=True, parents=True)


def check(browser):
    context = browser.new_context(offline=True, viewport={'width': 1366, 'height': 860})
    page = context.new_page()
    page.set_default_timeout(6000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: errors.append(request.url))
    page.set_content(html)
    assert not errors, errors

    def press(key):
        page.locator('#' + key).click()

    def shot(name):
        if output:
            page.evaluate('scrollTo(0,0)')
            page.screenshot(path=output / ('field-' + name + '.png'))

    def visible():
        return page.evaluate('''() => {
            const box = document.querySelector('canvas').getBoundingClientRect()
            return [document.documentElement.scrollWidth-innerWidth,Math.abs(box.width-box.height),
              ...['#pick','.reading','.controls','.steps','.legend'].map(s=>{const e=document.querySelector(s);return e.scrollWidth-e.clientWidth})]
        }''')

    keys = page.evaluate('samples.map(s=>s.key)')
    assert len(keys) == len(set(keys)) == 18
    assert page.locator('#prev').is_disabled()
    press('auto')
    expect(page.locator('#prev')).to_be_enabled()
    press('auto')
    assert page.locator('#auto').get_attribute('aria-pressed') == 'false'
    press('end')
    assert '18 子' in page.text_content('#holes')
    assert page.locator('#next').is_disabled()
    press('start')
    page.keyboard.press('ArrowRight')
    assert 'D14' in page.text_content('#location')
    press('prev')
    shot('wide')
    page.get_by_role('button', name='引征', exact=True).click()
    press('end')
    assert '3 气' in page.text_content('#count')
    press('compare')
    assert '2 气' in page.text_content('#count')
    assert '47 / 56' in page.text_content('#progress')
    press('end')
    assert '30 子' in page.text_content('#holes')
    press('compare')
    assert '47 / 47' in page.text_content('#progress')
    press('zoom')
    shot('zoom')
    assert page.locator('#zoom').get_attribute('aria-pressed') == 'true'
    press('zoom')
    page.get_by_role('button', name='倒扑', exact=True).click()
    for key, why in [('ko', '全局同形'), ('suicide', '无气')]:
        page.select_option('#pick', key)
        press('end')
        assert why in page.text_content('#holes')
    # Draw each step, including both the full board and a moving local crop.
    page.evaluate('''() => {
       for (const s of samples) {
           openKey(s.key)
           for (const crop of [false,true]){
               zoom=crop
               for(let j=0;j<s.frames.length;j++) {
                 render(j)
                 if(index!==j||/undefined|NaN/.test($('.reading').textContent))throw Error(s.key+' '+j)
               }
           }
           zoom=false
           $('#compare').click()
           if(current.key!==s.compare[0])throw Error('pair')
       }
    }''')
    for w,h in [(1366,860),(390,844),(320,568),(844,390),(768,1024),(568,320)]:
        page.set_viewport_size({'width':w,'height':h})
        for key in keys:
            page.evaluate('k=>openKey(k)',key)
            size=visible()
            assert max(size)<=1,(w,h,key,size)
        page.evaluate("openKey('c4',47)")
        shot(str(w))
        page.locator('#step').focus()
        page.keyboard.press('Home')
        assert '0 / 47' in page.text_content('#progress')
        press('next')
        assert 'P16' in page.text_content('#location')
        press('zoom')
        press('zoom')
        if w==390:
            page.evaluate("openKey('snap',1)")
            shot('snap')
        print('PASS', w,h,'all examples, keyboard, seek and zoom',flush=True)
    assert not errors,errors
    context.close()


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('STONESIDE_BROWSER'))
    check(browser)
    browser.close()
