from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
import os,threading,sys,time
lab=Path(sys.argv[1]).resolve()
local=Path(sys.argv[2]).resolve()
class Static(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
def test(b,url,mode):
    p=b.new_page(viewport=dict(width=1366,height=690),offline=mode=='offline')
    p.set_default_timeout(18000)
    errors=[];requests=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:190]))
    p.on('console',lambda m:errors.append(m.text[:190]) if m.type=='error' else None)
    p.on('response',lambda r:errors.append(r.url[:130]) if r.status>=400 else None)
    p.on('request',lambda r:requests.append(r.url[:110]) if r.url.startswith('http') else None)
    def click(*keys):
        for k in keys:p.locator('button[data-act="'+k+'"]:visible').first.click()
    def snap(name):
        p.wait_for_timeout(380)
        p.screenshot(path=str(lab/(mode+name+'.jpg')),quality=91)
    try:
        p.goto(url,timeout=70000)
        print(mode,p.url,p.title(),errors,flush=True)
        click('setup')
        assert p.locator('#level').input_value()=='human5'
        assert not any('human.f16' in x for x in requests)
        snap('Setup')
        click('start')
        for j,rank in enumerate([5,4,6,9]):
            if j:click('more','rank','setRank:human'+str(rank))
            assert p.evaluate('game.level')=='human'+str(rank)
            board=p.locator('#board')
            r=board.bounding_box()
            coord=p.evaluate("""()=>[180,72,288,60,300,100,150,279,93,76].find(i=>!game.h.at(-1)[i])""")
            point=p.evaluate("i=>{const d=unit(19);return [(500+(i%19-9)*d)/1000,(500+(Math.floor(i/19)-9)*d)/1000]}",coord)
            start=time.monotonic()
            board.click(position=dict(x=point[0]*r['width'],y=point[1]*r['height']))
            p.wait_for_function("count=>game.failed||(game.moves.length===count&&!busy)",arg=2*j+2)
            print('response',round(time.monotonic()-start,3),p.evaluate('[game.moves,lastHuman,msg]'),flush=True)
            assert p.evaluate('!game.failed&&lastHuman.rank')==rank
            if j==0:snap('Game')
        click('home','research')
        assert '9D' in p.locator('#sheet').inner_text()
        click('close','continue')
        assert p.evaluate("game.moves.length===8&&game.level==='human9'")
        click('home','setup','pick:n:13')
        assert p.locator('#level').count()==0
        click('pick:n:19')
        assert p.locator('#level').input_value()=='human5'
        if mode=='offline':assert requests==[],requests
        else:assert sum('human.f16' in u for u in requests)==1 and all(u.startswith(base) for u in requests)
        assert not errors,errors
    finally:
        print('diagnostics',errors,requests[:12],flush=True)
        if sys.exc_info()[0]:snap('Failure')
        p.close()
with ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Static(*a,directory=str(lab/'site'),**kw)) as srv:
    threading.Thread(target=srv.serve_forever,daemon=True).start()
    base='http://127.0.0.1:'+str(srv.server_port)+'/'
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('STONESIDE_BROWSER'),headless=True)
        try:
            test(b,local.as_uri(),'offline')
            test(b,base,'static')
        finally:b.close()
    srv.shutdown()
