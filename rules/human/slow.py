"""Chrome throttling applies to the page, not reliably to Workers. Reuse the exact evaluator inline."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import sys,os,statistics as st,json,threading
from playwright.sync_api import sync_playwright
out=Path(sys.argv[1]).resolve()
site=out/'site'

# Stride divisible by three, so rotate rank and sample indices.
rows=json.loads((out/'cases.json').read_text())
cases=[rows[30*i+i%3] for i in range(18)]
class Local(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
with ThreadingHTTPServer(('127.0.0.1',0),lambda *a,**kw:Local(*a,directory=str(site),**kw)) as http:
    threading.Thread(target=http.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        b=pw.chromium.launch(headless=True,executable_path=os.environ.get('STONESIDE_BROWSER'))
        p=b.new_page()
        try:
            p.goto('http://127.0.0.1:'+str(http.server_port)+'/bench.html')
            for name in ['normal.js','features.js','style.js']:
                p.add_script_tag(url='./'+name)
            src=(site/'worker.js').read_text(encoding='utf8')
            src=src[:src.index('if(browserWorker)self.onmessage')].replace("if(browserWorker)importScripts('features.js')","if(browserWorker){}").replace("if(calibrate)importScripts('normal.js','style.js')","").replace("typeof importScripts==='function'","true")
            p.add_script_tag(content='(()=>{'+src+';globalThis.model={init,predict}})()')
            print(p.evaluate("()=>model.init('',true)"),flush=True)
            session=p.context.new_cdp_session(p)
            results={}
            for rate in [1,2,4]:
                session.send('Emulation.setCPUThrottlingRate',dict(rate=rate))
                a=p.evaluate("""cs=>cs.map(c=>{
                  const x=model.predict({...c,calibrate:true,style:'snow'})
                  return {ms:x.total,top:x.prob.indexOf(Math.max(...x.prob)),native:c.ref.indexOf(Math.max(...c.ref))}
                })""",cases[:2]+cases)[2:]
                times=[x['ms'] for x in a]
                results[rate]=a
                print('rate',rate,st.median(times),st.mean(times),max(times),'top',sum(x['top']==x['native'] for x in a),flush=True)
            (out/'slow.json').write_text(json.dumps(results,indent=1))
        finally:b.close()
    http.shutdown()
