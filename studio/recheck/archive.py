"""Optional local-only desktop to mobile migration test, using public move sequences.

The assignments, dates, labels and notes are fictional. No SGF, username,
browser profile or test download leaves this temporary browser context.
"""
import hashlib
import json
import os
import subprocess
import sys
from datetime import date, timedelta
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from time import monotonic

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
start = monotonic()


def log(*args):
    print(round(monotonic()-start,1),*args,flush=True)


def data():
    source = """const pro=require('./studio/positions.cjs'),fox=require('./studio/chase/fox.cjs'),a=[]
    for(const it of [pro.games(),fox.games()])for(const g of it)a.push(g.moves)
    process.stdout.write(JSON.stringify(a))"""
    moves = json.loads(subprocess.check_output(['node','-e',source],cwd=root))
    roles = ['snow','gem','deep']
    assert len(moves)==len({tuple(row) for row in moves})==2160
    assert sum(map(len,moves))==462605
    sample={'format':'StoneSide/album-1','games':[],'books':{},'active':None}
    for i,sequence in enumerate(moves):
        role=roles[i%3]
        day=(date(2020,1,1)+timedelta(days=i)).isoformat()
        r={'id':f'simulation-{i:04d}', 'day':day, 'archived':1577836800000+86400000*i,'date':day+' 12:00',
           'n':19,'color':i%2+1,'who':role,'level':'human5','mode':'go','finished':True,
           'two':False,'status':'done','result':'存储测试','dead':[],'moves':sequence,
           'shore':{'seen':list(range(1,len(sequence)+1)),'probes':[],'spoken':[],'invasions':[]}}
        sample['games'].append(r)
        if i<3:
            j=next(j for j in range(r['color'],len(sequence)+1,2) if sequence[j-1]>=0)
            page={k:v for k,v in r.items() if k not in ('result','shore')}
            page.update(moves=sequence[:j],finished=False,status='play')
            sample['books'][role]={'rounds':720,'since':day,'firstEnd':day,'name':'测试','wind':True,'page':page,
                'kept':[{'id':r['id'],'n':19,'date':r['date'],'ply':j,'point':sequence[j-1],'note':'仅供测试 '+role}]}
    return sample


def checksum(data):
    pairs=sorted((g['id'],g['who'],g['color'],g['moves']) for g in data['games'])
    return hashlib.sha256(json.dumps(pairs,separators=(',',':')).encode()).hexdigest()


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass


def exercise(browser,url):
    sample=data()
    payload=json.dumps(sample,separators=(',',':'),ensure_ascii=False).encode()
    expect=checksum(sample)
    log('distinct records',len(sample['games']),'bytes',len(payload))
    errors=[]
    for w,h in [(1366,860),(390,844)]:
        ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=w<500,has_touch=w<500)
        p=ctx.new_page()
        p.set_default_timeout(240000)
        p.on('pageerror',lambda e:errors.append(str(e)))

        def intercept(r):
            if r.request.url.startswith((url,'blob:','data:')) and '/api/' not in r.request.url and r.request.method=='GET':
                r.continue_()
            else:
                errors.append('unexpected request')
                r.abort()
        p.route('**/*',intercept)
        p.goto(url)
        p.evaluate('stopWarmup();opt.motion=false;opt.mute=true;opt.drift=false')
        def click(key):
            el=p.locator('[data-act="'+key+'"]:visible').first
            if w<500:el.tap()
            else:el.click()
        click('records');click('album:travel')
        p.evaluate("""()=>{
          window.restoreSteps=[]
          new MutationObserver(()=>{
            const t=$('#travelProgress')?.textContent
            if(t?.includes(' / '))window.restoreSteps.push(t)
          }).observe(sheet,{subtree:true,childList:true})
        }""")
        p.set_input_files('#albumFile',dict(name='test.json',mimeType='application/json',buffer=payload))
        p.wait_for_function("!!sheet.querySelector('[data-act=\"luggage:apply\"]')||$('#sheetTitle').textContent.includes('无法')")
        assert '确认恢复' in p.locator('#sheetTitle').text_content(),p.locator('#sheetBody').inner_text()[:150]
        assert p.evaluate('window.restoreSteps')==[f'校验棋谱与整理回忆　{i} / 2160' for i in range(16,2161,16)]
        assert p.evaluate('Shelf.all().then(c=>!c.length)')
        log(w,'all validation steps, no writes')
        click('luggage:apply')
        p.get_by_text('恢复完成',exact=True).wait_for()
        assert p.evaluate('window.restoreSteps.slice(135)')==[f'整理棋谱　{i} / 2160' for i in range(128,2160,128)]
        log(w,'transaction complete')
        p.reload()
        p.evaluate('stopWarmup();opt.motion=false;opt.mute=true;opt.drift=false')
        stats=p.evaluate("""async()=>{
          const a=await Shelf.all()
          const books=['snow','gem','deep'].map(k=>{
            const b=Baixi.book(k),s=Keepsake.story(a,k,b)
            return [s.rounds,s.list.length,s.first.id,b.kept[0].note]
          })
          return [a.length,a[0].id,a.at(-1).id,books,Shelf.warn()]
        }""")
        assert stats==[2160,'simulation-2159','simulation-0000',[[720,720,f'simulation-{i:04d}','仅供测试 '+k]
                    for i,k in enumerate(['snow','gem','deep'])],''],stats
        log(w,'reload with 720 games per companion and all notes')
        click('tide:diary');click('album:story')
        p.locator('.folioCover').wait_for()
        assert '720 盘' in p.locator('.folioCover').inner_text()
        click('album:kept');click('album:visit:0')
        p.wait_for_function("screen==='review'&&review.idx===1")
        assert p.evaluate("review.record.id==='simulation-0000'")
        click('leaveReview');p.wait_for_selector('.paperMark')
        click('album:travel')
        with p.expect_download() as result:click('luggage:export')
        payload=Path(result.value.path()).read_bytes()
        assert checksum(json.loads(payload))==expect
        log(w,'all IDs, sides, assignments and moves match',len(payload),'bytes')
        ctx.close()
    assert not errors,errors[:3]
    log('PASS 2160 distinct sequences, 462605 plies, no API access')


if __name__=='__main__':
    site=Path(sys.argv[1] if len(sys.argv)>1 else root/'out/cloud/site').resolve()
    files=partial(Quiet,directory=str(site))
    with ThreadingHTTPServer(('127.0.0.1',0),files) as server,sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        b=pw.chromium.launch(executable_path=os.getenv('STONESIDE_BROWSER'))
        exercise(b,'http://127.0.0.1:%d/'%server.server_port)
        b.close()
        server.shutdown()
