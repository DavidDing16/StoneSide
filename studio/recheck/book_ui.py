"""Validate the offline reading of real results, including all three boards."""
import csv
import json
import os
import sys
from collections import Counter
from pathlib import Path

from playwright.sync_api import sync_playwright, expect

folder = Path(__file__).resolve().parents[2] / '.proof' / 'recheck'
n = int(sys.argv[1]) if len(sys.argv) > 1 else 96
target = 'judgment' if n == 96 else 'proof-' + str(n)
html = (folder / (target + '.html')).read_text(encoding='utf8')
out = Path(sys.argv[2]) if len(sys.argv) > 2 else None
if out:
    out.mkdir(exist_ok=True, parents=True)
with (folder / f'scores-{n}.csv').open() as stream:
    rows = list(csv.DictReader(stream))
assert len(rows) == n and len({r['game'] for r in rows}) == n
prefix = ['short_a_', 'short_b_', 'deeper_', 'native_']
categories = {'loss': '再摆', 'major': '大幅', 'top': '前三', 'other': '未提示', 'skip': '跳过'}
data = []
for k, row in enumerate(rows):
    raw = json.loads((folder / f'{k}.json').read_text())
    external = json.loads((folder / 'cpu' / f'{k}.json').read_text())
    assert raw['id'] == row['game'] == external['id']
    assert raw['ply'] == int(row['ply']) == external['ply']
    readings = [raw[name] for name in ['shortA','shortB','deeper']] + [external['reference']]
    for a, pre in zip(readings,prefix):
        assert a['result'] == row[pre+'grade']
        for i, label in enumerate(['before','played','replied']):
            assert abs(a['leads'][i]-float(row[pre+'lead_'+label])) <= 0.000051
            assert abs(50+a['wins'][i]-float(row[pre+'win_'+label])) <= 0.000051
    data.append(readings)
numbers = [sum(x['result'] in ('loss','major') for x in measures) for measures in data]
top = [sum(x['result']=='top' for x in measures) for measures in data]
groups = {'split':[i for i,v in enumerate(numbers) if 0 < v < 4], 'agree':[i for i,v in enumerate(numbers) if v==4],
          'top':[i for i,v in enumerate(top) if 0 < v < 4], 'all':list(range(n))}
counts = Counter(numbers)


def exercise(browser):
    errors=[]
    context=browser.new_context(offline=True,viewport={'width':1366,'height':860},has_touch=True)
    p=context.new_page()
    p.set_default_timeout(10000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda r:errors.append(r.url))
    p.set_content(html)
    assert not errors, errors
    visible=p.locator('#reader')
    expect(visible).to_be_visible()

    def shot(name):
        if out:
            p.evaluate('scrollTo(0,0)')
            p.screenshot(path=out/f'compare-{name}.png')

    def slots(attr,name):
        button=p.locator(f'[data-{attr}="{name}"]')
        button.tap()
        expect(button).to_have_attribute('aria-pressed','true')

    def size():
        p.evaluate("() => new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")
        return p.evaluate('''() => {
            const r=document.querySelector('canvas').getBoundingClientRect()
            const items=['#values','nav','#positions','#reader','.topline','article','#sources table']
            if (document.querySelector('#votes').open) items.push('#rankings')
            return [document.documentElement.scrollWidth-innerWidth,Math.abs(r.width-r.height),
                    ...items.map(s=>{const e=document.querySelector(s);return e.scrollWidth-e.clientWidth})]
        }''')

    assert p.locator('#sources tbody tr').first.locator('td').all_text_contents()==[
        str(n),str(n-counts[0]),str(counts[4]),str(n-counts[0]-counts[4])]
    shot('desktop')
    for k,ids in groups.items():
        button=p.locator(f'[data-filter="{k}"]')
        assert int(button.locator('span').text_content()) == len(ids)
        if not ids:
            assert button.is_disabled()
            continue
        slots('filter',k)
        assert p.locator('#pick option').evaluate_all('a=>a.map(o=>Number(o.value))')==ids
    assert p.locator('#prev').is_disabled()
    p.locator('#next').click()
    expect(p.locator('#pick')).to_have_value('1')
    p.keyboard.press('ArrowRight')
    expect(p.locator('#pick')).to_have_value('2')
    p.go_back()
    expect(p.locator('#pick')).to_have_value('1')
    p.go_forward()
    expect(p.locator('#pick')).to_have_value('2')
    p.select_option('#pick',str(n-1))
    expect(p.locator('#next')).to_be_disabled()
    slots('unit','win')
    for j in [0,1,2]:
        slots('stage',j)
        assert p.locator('#values .chosen').count()==5
        assert p.locator('#values thead th.chosen').text_content()==['落子前','本手后','应手后'][j]
    p.locator('#zoom').click()
    expect(p.locator('#zoom')).to_have_attribute('aria-pressed','true')
    assert p.evaluate('location.hash') == f'#all.{n-1}.2.win.z'
    p.evaluate("location.hash='__proto__.undefined.13.missing.no'")
    expect(p.locator('[data-filter="split"]')).to_have_attribute('aria-pressed','true')
    assert not errors, errors
    assert p.evaluate('zoom') is False
    # Check every row and both units, including sign reversals for White.
    for unit in ['lead','win']:
        items=p.evaluate('''arg => {
          const output=[]
          // Use the actual hash parser, state transform, renderer and values.
          for(const g of samples){
            draw(['all',g.key,2,arg,'g'].join('.'))
            const rows=list('#values tbody tr').map(r=>[...r.cells].slice(1).map(c=>c.textContent))
            const ranks=list('#rankings tbody tr').map(r=>[...r.cells].slice(1).map(c=>c.textContent))
            output.push([slots[1].textContent,slots[2].textContent,rows,$('#why').textContent,ranks])
          }
          return output
        }''',unit)
        for k,(play,reply,values,words,ranks) in enumerate(items):
            r=rows[k]
            assert play==('黑' if r['player']=='black' else '白')+' '+r['ply']+' '+r['played']
            assert reply==('白' if r['player']=='black' else '黑')+' '+str(int(r['ply'])+1)+' '+r['reply']
            assert words and 'undefined' not in words
            assert len(values)==len(ranks)==len(data[k])==4
            for rank,raw in zip(ranks,data[k]):
                visits=(raw['choiceVisits']+[0]*4)[:4]+[raw['playedVisits']]
                assert rank==[str(v) if v else '—' for v in visits]
            for m,raw in zip(values,data[k]):
                assert m[-1]==categories[raw['result']]
                for j,cell in enumerate(m[:3]):
                    want=raw['leads'][j] if unit=='lead' else raw['wins'][j]+50
                    assert abs(float(cell)-want)<=0.050001
    for w,h in [(1366,860),(390,844),(320,568),(844,390),(768,1024),(568,320)]:
        p.set_viewport_size({'width':w,'height':h})
        slots('filter','split')
        slots('unit','lead')
        sizes=size()
        assert max(sizes)<1.5,(w,h,sizes)
        shot(w)
        p.locator('#votes summary').tap()
        expect(p.locator('#rankings')).to_be_visible()
        sizes=size()
        assert max(sizes)<1.5,(w,h,sizes)
        p.locator('#votes summary').tap()
        slots('stage',2)
        slots('unit','win')
        p.locator('#zoom').tap()
        expect(p.locator('#zoom')).to_have_attribute('aria-pressed','true')
        sizes=size()
        assert max(sizes)<1.5,(w,h,sizes)
        p.locator('#evidence').tap()
        p.locator('#return').tap()
        assert p.evaluate("document.activeElement.id==='pick'")
        print('PASS comparison',w,h,flush=True)
    if n==96:
        p.set_viewport_size({'width':390,'height':844})
        examples=p.locator('#examples button')
        expect(examples).to_have_count(4)
        for j,(code,unit,expanded) in enumerate([('9k-04bd9a3f97f4','lead',True),
                ('Hon-2016-2','lead',True),('9k-0496bb52ccf8','win',False),('Hon-2025-4','lead',False)]):
            examples.nth(j).tap()
            expect(p.locator('#original')).to_contain_text(code)
            assert p.evaluate('[state.tab,state.i,state.unit,document.querySelector("#votes").open]')==['all',2,unit,expanded]
            sizes=size()
            assert max(sizes)<1.5,(j,sizes)
            if j==0 and out:
                p.locator('article').screenshot(path=out/'compare-candidates.png')
    assert not errors,errors
    context.close()
    fallback=browser.new_context(offline=True,java_script_enabled=False)
    p=fallback.new_page()
    p.set_content(html)
    assert not p.locator('#reader').is_visible() and p.locator('#sources tbody tr').count()==6
    fallback.close()


with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('STONESIDE_BROWSER'))
    exercise(b)
    b.close()
    print(n,'full results in both units verified, history, small screens, no requests')
