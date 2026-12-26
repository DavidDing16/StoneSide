"""Offline blind review and matching of two synthetic responses.

No human annotations or identifiers are needed. Keep answer files in the
private browser context and fail on any network request.
"""
import json
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect

folder = Path(__file__).resolve().parents[2] / '.proof' / 'recheck'
n = int(sys.argv[1]) if len(sys.argv) > 1 else 96
out = Path(sys.argv[2]) if len(sys.argv) > 2 else None
if out:
    out.mkdir(exist_ok=True, parents=True)
reader = (folder / ('blind.html' if n == 96 else f'blind-{n}.html')).read_text()
viewer = (folder / ('judgment.html' if n == 96 else f'proof-{n}.html')).read_text()
screens = [(390, 844), (1366, 860), (320, 568), (844, 390), (768, 1024), (568, 320)]


def trial(browser):
    issues = []
    context = browser.new_context(offline=True, has_touch=True, viewport=dict(width=390, height=844))

    def open_page(html):
        p = context.new_page()
        p.set_default_timeout(20000)
        p.on('pageerror', lambda err: issues.append(str(err)))
        p.on('request', lambda req: issues.append(req.url))
        p.set_content(html)
        assert not issues, issues
        expect(p.locator('#reader')).to_be_visible()
        return p

    def as_file(payload):
        return dict(name='study.json', mimeType='application/json', buffer=json.dumps(payload).encode())

    def fitting(p, selectors):
        widths = p.evaluate('''list=>[document.documentElement.scrollWidth-innerWidth,
          ...list.map(q=>{const e=document.querySelector(q);return e.scrollWidth-e.clientWidth})]''', selectors)
        assert max(widths) <= 1, (p.viewport_size, widths, selectors)

    def shot(p, name):
        if out:
            p.screenshot(path=out / (name+'.png'))

    p = open_page(reader)
    data = p.evaluate('samples')
    assert len(data) == n and len(set(g['code'] for g in data)) == n
    assert all(set(g) == {'code','ply','start','anchor','frames','highlight'} for g in data)
    assert all(len(g['frames']) == 3 and len(g['start']) == 361 for g in data)
    assert not any(name in reader for name in ['9k-', 'Hon-', 'Kis-', 'fox9k', 'B10 ·', 'B18 ·', 'katagotraining.org'])
    assert p.locator('#save').is_disabled()
    for w,h in screens:
        p.set_viewport_size(dict(width=w,height=h))
        p.evaluate('scrollTo(0,0)')
        fitting(p, ['.toolbar', '#batch', '#positions', '#value', '#time', '.controls', '.files'])
        assert min(p.evaluate("Array.from(document.querySelectorAll('fieldset button'),b=>b.clientWidth-b.scrollWidth)")) >= -1
        shot(p, 'blind-'+str(w))
        p.locator('[data-stage="0"]').tap()
        p.locator('#zoom').tap()
        expect(p.locator('#zoom')).to_have_attribute('aria-pressed','true')
        p.locator('#zoom').tap()
        p.locator('[data-stage="2"]').tap()
    p.set_viewport_size(dict(width=390,height=844))
    for j in range(3):
        p.locator('#value button').nth(j).tap()
        p.locator('#time button').nth(j+1).tap()
        p.locator('#next').tap()
    p.locator('#value button').nth(1).tap()
    expect(p.locator('#progress')).to_have_text('已评 3 / '+str(n))
    p.locator('#clear').tap()
    assert p.locator('fieldset [aria-pressed="true"]').count() == 0
    p.locator('#value button').nth(1).tap()
    p.select_option('#batch',str(n//8-1))
    assert p.evaluate('where') == n-8
    with p.expect_download() as export:
        p.locator('#save').tap()
    file = json.loads(Path(export.value.path()).read_bytes())
    assert file == dict(format='StoneSide/reading-1',answers=[
        [data[j]['code'],j,j+1] for j in range(3)]+[[data[3]['code'],1,None]])
    second = dict(format=file['format'],answers=[
        [data[0]['code'],0,0],[data[1]['code'],1,2],[data[2]['code'],0,1],
        [data[-1]['code'],2,3]])
    before = p.evaluate('Ballot.encode(answers)')
    p.set_input_files('#file',as_file(second))
    expect(p.locator('#notice')).to_contain_text('不同')
    assert p.evaluate('Ballot.encode(answers)') == before
    p.set_input_files('#file',as_file({'format':'wrong'}))
    expect(p.locator('#notice')).to_contain_text('无法读取')
    assert p.evaluate('Ballot.encode(answers)') == before
    p.close()
    p = open_page(reader)
    p.set_input_files('#file',as_file(file))
    expect(p.locator('#notice')).to_contain_text('已读入')
    assert p.evaluate('where') == 3
    assert p.locator('#value [aria-pressed="true"]').text_content() == '可接受'
    assert not p.locator('#time [aria-pressed="true"]').count()
    p.locator('#time button').first.tap()
    p.locator('#empty').tap()
    assert p.evaluate('where') == 4
    # The honest uncertainty choice is a valid answer. A blank field is not.
    full = dict(format=file['format'],answers=file['answers'][:3]+[[data[3]['code'],1,0]]+[[g['code'],2,3] for g in data[4:]])
    p.set_input_files('#file',as_file(full))
    expect(p.locator('#empty')).to_be_disabled()
    assert p.locator('#progress').text_content() == '已评 '+str(n)+' / '+str(n)
    p.close()
    p = open_page(reader)
    later = dict(format=file['format'],answers=[[data[i]['code'],0,1] for i in (16,17)]+[[data[18]['code'],1,None]])
    p.set_input_files('#file',as_file(later))
    expect(p.locator('#notice')).to_contain_text('已读入')
    assert p.evaluate('where') == 18
    assert p.evaluate('''()=>{
      for(let j=0;j<samples.length;j++){
        chooseQuestion(j);zoom=true;draw()
        const g=samples[j],a=g.anchor,b=g.frames[2].move
        const fits=Math.abs(a%19-b%19)<=8&&Math.abs(Math.floor(a/19)-Math.floor(b/19))<=8
        if($('#crop').hidden!==(fits||!g.frames[2].size))return false
      }
      return true
    }''')
    p.close()
    v = open_page(viewer)
    match = v.evaluate('''samples.slice().sort((a,b)=>a.number-b.number).map(
      ({code,ply,start,anchor,frames,highlight})=>({code,ply,start,anchor,frames,highlight}))''')
    assert match == data
    per = v.evaluate('samples.map(g=>[g.group,g.ply%2,g.ply<100,g.number])')
    for i in range(n//8):
        assert len({(g[0],g[1],g[2]) for g in per if (g[3]-1)//8==i}) == 8
    v.locator('#panel summary').tap()
    v.set_input_files('#papers',as_file(file))
    expect(v.locator('#notice')).to_contain_text('1 份')
    expect(v.locator('#summary caption')).to_contain_text('甲评完 3 手')
    v.set_input_files('#papers',[as_file(file),as_file(full)])
    expect(v.locator('#notice')).to_contain_text('可能是同一人')
    assert '共同评完' not in v.locator('#summary').inner_text()
    v.set_input_files('#papers',[as_file(file),as_file(second)])
    expect(v.locator('#notice')).to_contain_text('2 份，涉及 5 手')
    msg=v.locator('#summary').inner_text()
    assert '共同评完 3 手' in msg and '第一问双方都明确判断的 2 手中，选项相同 2 手' in msg and '第二问双方都明确选择时机的 2 手中，选项相同 1 手' in msg, msg
    for w,h in screens:
        v.set_viewport_size(dict(width=w,height=h))
        v.evaluate("document.querySelector('#panel').scrollIntoView()")
        fitting(v, ['#panel','#question','#summary','#summary table'])
        if w==390:
            shot(v,'compare-readers')
    v.set_viewport_size(dict(width=390,height=844))
    v.set_input_files('#papers',[as_file(file)]*3)
    expect(v.locator('#notice')).to_contain_text('只可选')
    v.set_input_files('#papers',as_file({'answers':'<b>broken</b>'}))
    expect(v.locator('#notice')).to_contain_text('原有对照保留')
    assert v.locator('#question option').count() == 5
    v.locator('#browse').tap()
    expect(v.locator('#opinion')).to_contain_text('甲　有损失，留到盘后')
    assert '乙　有损失，现在说' in v.locator('#opinion').text_content()
    assert v.evaluate('samples.find(g=>g.key===state.key).code') == data[0]['code']
    assert v.evaluate('state.i') == 2
    v.locator('#forget').tap()
    assert v.locator('#opinion').is_hidden() and v.locator('#responses').is_hidden()
    assert v.evaluate('!opinions.length&&!question.options.length&&!summary.textContent')
    assert not issues,issues
    context.close()
    print('PASS',n,'matching blind positions, groups of eight, six viewports, export, resume, paired review, conflicts, no network')


if __name__=='__main__':
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=os.getenv('STONESIDE_BROWSER'))
        trial(b)
        b.close()
