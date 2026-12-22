"""Package policy-only weights as independently cacheable static files."""
import hashlib, json, subprocess, sys, tempfile
from pathlib import Path

root=Path(__file__).resolve().parents[1]

def package(site,model):
    target=site/'human'
    target.mkdir(exist_ok=True,parents=True)
    def asset(stem,ext,data):
        sha=hashlib.sha256(data).hexdigest()
        name=f'{stem}.{sha[:16]}.{ext}'
        (target/name).write_bytes(data)
        return dict(file=name,size=len(data),sha=sha)
    with tempfile.TemporaryDirectory() as tmp:
        src=Path(tmp)
        subprocess.run([sys.executable,'-B',str(root/'rules/human/build.py'),str(model),tmp],check=True)
        read=lambda f:(src/f).read_text(encoding='utf8')
        manifest={}
        for f in ['fast.wasm','simd.wasm','normal.js']:
            manifest[f]=asset(*f.split('.'),(src/f).read_bytes())
        data=(src/'human.f16').read_bytes()
        block=4*1024**2
        manifest['parts']=[asset('rank','dat',data[i:i+block]) for i in range(0,len(data),block)]
        # Keep the native comparison and the shipped player on the same predictor.
        code=read('worker.js')
        code=code[code.index('const {empty,play,encode}'):code.index('if(browserWorker)self.onmessage')]
        code=code[:code.index('const bytes=')]+code[code.index('const now='):]
        code=code.replace("if(calibrate)importScripts('normal.js','style.js')",'')
        loader=(root/'web/human_worker.js').read_text(encoding='utf8')
        bundle=';\n'.join(['"use strict"', 'const files='+json.dumps(manifest),read('features.js'),read('style.js'),loader,code])
        worker=asset('play','js',bundle.encode('utf8'))
        return 'human/'+worker['file'],'human/'+manifest['normal.js']['file']
