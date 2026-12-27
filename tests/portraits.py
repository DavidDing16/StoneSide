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
    assert page.locator('.castCard').count()==6
    for role in ('snow','gem','deep','yan','ye','zhou'):
        click('who:'+role)
        click('mood')
        page.wait_for_function("""k=>liveStage?.role===k && liveStage.joints.mouth?.x>.04 &&
            speechShapes.get(k+'/tap2')?.length && portrait.querySelectorAll('canvas').length===1""",arg=role)
        for key,expression in [('bxGood1','admire'),('bxFine2','brilliant'),('bxTop','streak'),('bxRun2','streak')]:
            page.evaluate('key=>say(key)', key)
            assert page.evaluate('liveStage.exp')==expression
            if role in ('yan','ye','zhou'):
                assert page.evaluate("!activeVoice && $('#listen').disabled && !voiceBook()[spoken][2]")
            else:
                assert page.evaluate("voice.src===voiceBook()[spoken][2] && !$('#listen').disabled")
        page.evaluate("say('bxHmm')")
        assert page.evaluate("liveStage.exp===voiceBook().bxHmm[0]")
        click('cast')
    click('motion')
    assert page.evaluate('!liveStage && !portrait.querySelector("canvas")')
    page.set_viewport_size({'width':390,'height':844})
    for role in ('gem','deep','yan','ye','zhou','snow'):
        click('who:'+role)
        for i in range(6):
            click('mood')
            assert page.locator('.castCard.on .faceTile i').get_attribute('data-frame')=='new'+role+'-'+str(i)
    click('motion')
    click('close')
    page.wait_for_function("liveStage?.role==='snow'")
    assert not errors,errors
    browser.close()
    print('Offline animated portraits, per-character audio, motion toggle and six expressions per role passed.')
