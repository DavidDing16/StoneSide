"""Measure real Worker round trips in an isolated browser. Native answers stay outside the site."""
from pathlib import Path
import sys,os,threading,json,statistics as st
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
out=Path(sys.argv[1]).resolve()
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def end_headers(self):
        self.send_header('Cache-Control','public,max-age=3600')
        super().end_headers()
def summarize(rows):
    def stat(k):
        a=sorted(x[k] for x in rows)
        return [round(v,5) for v in [st.mean(a),st.median(a),a[int(len(a)*.95)],max(a)]]
    return dict(count=len(rows),same=sum(x['top']==x['native'] for x in rows),**{k:stat(k) for k in ['raw','total','elapsed','tv','agreement']})
def run(browser,cases,name,force=''):
    p=browser.new_page(viewport=dict(width=1366,height=700))
    errors=[]
    p.on('pageerror',lambda exc:errors.append(str(exc)))
    p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    p.goto(url+'bench.html')
    load=p.evaluate('d=>query(d)',dict(force=force,calibrate=True))
    print(name,load,flush=True)
    rows=[]
    def once(c):
        return p.evaluate('d=>query(d)',dict(moves=c['moves'],rank=c['rank'],ref=c['ref'],target=c.get('target'),calibrate=True,sym=0,style='plain'))
    warm=[once(c) for c in cases[:3]]
    for i,c in enumerate(cases):
        rows.append(once(c))
        if (i+1)%60==0 or i==0:
            print(name,i+1,rows[-1]['elapsed'],rows[-1]['tv'],flush=True)
            (out/(name+'.part')).write_text(json.dumps(rows))
    assert not errors,errors
    stats=summarize(rows)
    (out/(name+'.json')).write_text(json.dumps(dict(browser=browser.version,rate=1,load=load,warm=warm,summary=stats,rows=rows),indent=1))
    print(stats,flush=True)
    p.close()
if __name__=='__main__':
    cases=json.loads((out/'cases.json').read_text())
    with ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Handler(*a,directory=str(out/'site'),**kw)) as http:
        url='http://127.0.0.1:'+str(http.server_port)+'/'
        threading.Thread(target=http.serve_forever,daemon=True).start()
        with sync_playwright() as pw:
            b=pw.chromium.launch(headless=True,executable_path=os.environ.get('STONESIDE_BROWSER'))
            try:
                if '--short' not in sys.argv:run(b,cases,'chrome')
                sample=cases[:540:23]
                run(b,sample,'simd','simd')

            finally:b.close()
        http.shutdown()
