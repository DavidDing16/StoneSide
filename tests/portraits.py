"""Optional UI smoke test. Requires Playwright with Chromium or STONESIDE_BROWSER."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright

page_file=Path(sys.argv[1] if sys.argv[1:] else 'out/留一手.html').resolve(strict=True)
errors=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True,executable_path=os.getenv('STONESIDE_BROWSER'))
    page=browser.new_page(offline=True,viewport={'width':1320,'height':840},reduced_motion='no-preference')
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    def click(action):
        page.locator(f'button[data-act="{action}"]:visible').first.click()
    page.goto(page_file.as_uri(),timeout=45000)
    click('cast')
    for role in ('snow','claude','gem','deep'):
        click('who:'+role)
        click('mood')
        page.wait_for_function("""k=>liveStage?.role===k && liveStage.joints.mouth?.x>.04 &&
            speechShapes.get(k+'/tap2')?.length && portrait.querySelectorAll('canvas').length===1""",arg=role)
        click('cast')
    click('motion')
    assert page.evaluate('!liveStage && !!portrait.querySelector("canvas")')
    for i in range(6):click('mood')
    page.set_viewport_size({'width':390,'height':844})
    click('motion')
    click('collection:lens')
    click('who:mian')
    assert page.evaluate('!liveStage && !portrait.querySelector("canvas")')
    assert not errors,errors
    browser.close()
    print('Offline animated portraits, per-character audio, motion toggle and camera transition passed.')
