"""Build offline 19x19 Human SL WASM prototype using only clang, NumPy and the pinned model."""
import os,sys,re,shutil,subprocess
from pathlib import Path
os.environ['OPENBLAS_NUM_THREADS']='1'
import numpy as np
from convert import convert
here=Path(__file__).resolve().parent
full=here.parent/'full'
out=Path(sys.argv[2]).resolve()
out.mkdir(exist_ok=True,parents=True)
def read(p):return p.read_text(encoding='utf8')
def write(name,s):(out/name).write_text(s,encoding='utf8')
def section(s,a,b):return s[s.index(a):s.index(b,s.index(a))]
def kernels():
    # Retain the proven N=19 Winograd tiling; specialize to 192 output channels.
    s=read(full/'infer.c')
    h=section(s,'#include','static uint16_t')
    h=h.replace('120679','2957185').replace('2875392','23334912').replace('CH 128','CH 384')
    h+=section(s,'static uint16_t','static float pool')+section(s,'EXPORT(model)','EXPORT(value)')
    h+=section(s,'static float expand','EXPORT(setup)')
    k=section(s,'EXPORT(setup)','static void dense')
    k=re.sub(r'\b128\b','192',k)
    k=k.replace('layer<20','layer<72').replace('(layer==9 || layer==15)?96:192','(layer%4==1 && layer/4<=14 && layer/4%3==2)?128:192')
    assert 'layer<72' in k and '128:192' in k
    h+=k+section(s,'static void dense','static const float* activate')+section(s,'static float dot','EXPORT(run)')
    write('kernels.h',h)
    for name,flags in [('simd',[]),('fast',['-mrelaxed-simd'])]:
        subprocess.run(['clang','--target=wasm32','-O3','-msimd128',*flags,'-ffast-math','-nostdlib','-fno-builtin',
            '-Wl,--no-entry','-Wl,--strip-all','-Wl,--export-memory','-I',str(out),str(here/'human.c'),'-o',str(out/(name+'.wasm'))],check=True)
if '--scripts' not in sys.argv:
    if '--kernels' not in sys.argv:
        d,w=convert(sys.argv[1])
        assert (d.size,w.size)==(2957185,23334912)
        a=np.concatenate([d,w]).astype('<f2')
        assert np.isfinite(a).all()
        a.tofile(out/'human.f16')
    kernels()
rules=read(full/'rules.js')
net=read(full/'network.js')
write('features.js',rules+'\nlet net;\n'+section(net,'const maps=', 'function evaluate(')+
    '\nglobal.HumanFeatures={empty,play,coord,encode(input,b,c,h,s,last){net=input;return features(b,c,h,new Map(),s,last,7.5)}}})(globalThis);')
shutil.copyfile(here/'worker.js',out/'worker.js')
shutil.copyfile(here.parents[1]/'legal/HumanSL.txt',out/'HumanSL.txt')
import json
sys.path.insert(0,str(here.parents[1]/'engine'))
from style import STYLES
write('style.js','const styles='+json.dumps(STYLES)+';\n'+read(here/'style.js'))
write('normal.js',read(full.parent/'fullgo.js').replace('const api={empty,',read(here/'base.js')+'\nconst api={baseline,empty,'))
shutil.copyfile(here/'bench.html',out/'bench.html')
