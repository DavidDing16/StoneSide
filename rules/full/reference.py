"""Verify all three output heads against an independent direct Numpy implementation."""
from pathlib import Path
from weights import convert
import os
import sys
import numpy as np
import subprocess
import json
from numpy.lib.stride_tricks import sliding_window_view

def conv(x,w):
    k=w.shape[0]; h=k//2
    if h==0:return x@w[0,0]
    a=np.pad(x,((h,h),(h,h),(0,0)))
    views=sliding_window_view(a,(k,k),(0,1)).transpose(0,1,3,4,2)
    return views.reshape(x.shape[0],x.shape[1],-1)@w.reshape(-1,w.shape[-1])
def norm(x,p):return np.maximum(0,x*p[0]+p[1])
def pool(x,last=False):
    n=len(x); v=x.mean(axis=(0,1)); d=(n-14)/10
    return np.concatenate((v,v*d,v*(d*d-.1) if last else x.max(axis=(0,1))))
def forward(x,glob,dense,main,fp16):
    def value(z):
        return z.astype('<f2').astype('f4') if fp16 else z.astype('f4')
    d=iter(map(value,dense)); f=iter(map(value,main))
    z=conv(x,next(d))+glob@next(d)
    for j in range(10):
        mid=conv(norm(z,next(d)),next(f))
        if j in [4,7]:
            mid=mid[:,:,:96]+pool(norm(mid[:,:,96:],next(d)))@next(d)
        z+=conv(norm(mid,next(d)),next(f))
    z=conv(norm(z,next(d)),next(d))
    a,b,c=np.split(z,3,-1)
    g=pool(norm(b,next(d)))
    p=conv(norm(a+g@next(d),next(d)),next(d))
    pas=g@next(d)
    y=norm(c,next(d))
    v=np.maximum(0,pool(y,True)@next(d)+next(d))
    v1=v@next(d)+next(d)
    v2=v@next(d)+next(d)
    own=conv(y,next(d))
    assert not list(f) and not list(d)
    return np.concatenate([v1,v2,p.ravel(),pas,own.ravel()])

if __name__=='__main__':
    dense,main,_=convert('g170b10.txt.gz')
    process=subprocess.run(['node','benchmark.js','--write'],capture_output=True,text=True,check=True)
    stats=[line for line in process.stdout.splitlines() if line.startswith(('ms','fast','simd'))]
    rows=[]
    for version in ['fast','simd']:
        if version+' unavailable' in stats: continue
        for n in [9,13,19]:
            filename=Path(f'check-{version}{n}.bin')
            raw=np.fromfile(filename,dtype='f4')
            xx,gl,v,l,o=np.split(raw,[7942,7961,7968,8330])
            x=xx[:n*n*22].reshape(n,n,22)
            y=np.concatenate([v,l[:n*n+1],o[:n*n]])
            baseline=forward(x,gl,dense,main,False)
            half=forward(x,gl,dense,main,True)
            assert np.allclose(y,half,atol=.003)
            rows.append(dict(version=version,n=n,maxErrorVsPacked=float(abs(y-half).max()),maxErrorVsOriginal=float(abs(y-baseline).max())))
            filename.unlink()
    data=dict(samples=stats,checks=rows)
    print(json.dumps(data,indent=2))
    Path('numeric.json').write_text(json.dumps(data,indent=2))
