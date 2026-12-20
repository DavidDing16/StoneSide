"""Translate the CC0 g170 10x128 weights from KataGo v8 text into our FP16 layout."""
from pathlib import Path
import numpy as np
import gzip
import hashlib

ORIG = 'https://media.katagotraining.org/uploaded/networks/models/kata1/kata1-b10c128-s1141046784-d204142634.txt.gz'
SHA = '3d8a24697ba25fe4da39af4c2b6bd405907b0ad8295322f5a550fa2d8fe4a2f4'
def convert(path):
    src = Path(path).read_bytes()
    assert hashlib.sha256(src).hexdigest()==SHA, 'unexpected source file'
    lines = iter(gzip.decompress(src).decode().splitlines())
    def name(s):
        line = next(lines)
        assert s==line,(s,line)
    def num(x):
        v = int(next(lines))
        assert x==v,(x,v)
    def f(n):
        a = np.fromstring(next(lines),sep=' ',dtype=np.float32)
        assert a.size==n
        return a
    def mat(n,m):
        num(n);num(m)
        return np.stack([f(m) for _ in range(n)])
    def conv(k,n,m):
        num(k);num(k);num(n);num(m);num(1);num(1)
        return np.stack([f(k*n*m) for _ in range(k)]).reshape(k,k,n,m)
    def norm(n):
        num(n)
        eps = float(next(lines))
        scale, shift = int(next(lines)),int(next(lines))
        v, u = f(n), f(n)
        a = f(n) if scale else np.ones(n)
        b = f(n) if shift else np.zeros(n)
        a /= np.sqrt(u+eps)
        next(lines) # activation name
        return np.stack([a,b-v*a])
    for s in ['b10c128-s1141046784-d204142634','8','22','19','trunk','10','128','128','96','32','32','conv1']:
        name(s)
    dense=[]
    main=[]
    dense.append(conv(5,22,128))
    name('ginputw'); dense.append(mat(19,128))
    for j in range(1,11):
        pooled = j in [5,8]
        m = 96 if pooled else 128
        name('gpool_block' if pooled else 'ordinary_block')
        pre='rconv'+str(j); name(pre)
        name(pre+'/norm1'); dense.append(norm(128))
        if pooled:
            name(pre+'/w1a'); a=conv(3,128,96)
            name(pre+'/w1b'); b=conv(3,128,32)
            main.append(np.concatenate([a,b],axis=-1))
            name(pre+'/norm1b'); dense.append(norm(32))
            name(pre+'/w1r'); dense.append(mat(96,96))
        else:
            name(pre+'/w1');main.append(conv(3,128,128))
        name(pre+'/norm2'); dense.append(norm(m))
        name(pre+'/w2'); main.append(conv(3,m,128))
    name('trunk/norm'); dense.append(norm(128))
    name('policyhead')
    name('p1/intermediate_conv/w'); a=conv(1,128,32)
    name('g1/w'); b=conv(1,128,32)
    name('g1/norm'); gnorm=norm(32)
    name('matmulg2w'); gmat=mat(96,32)
    name('p1/norm'); pnorm=norm(32)
    name('p2/w'); p2=conv(1,32,1)
    name('matmulpass'); pas=mat(96,1)
    name('valuehead')
    name('v1/w'); c=conv(1,128,32)
    dense.extend([np.concatenate([a,b,c],axis=-1),gnorm,gmat,pnorm,p2,pas])
    name('v1/norm'); dense.append(norm(32))
    name('v2/w'); dense.append(mat(96,80))
    name('v2/b'); num(80); dense.append(f(80))
    name('v2/actv')
    name('v3/w'); dense.append(mat(80,3))
    name('v3/b'); num(3); dense.append(f(3))
    name('sv3/w'); dense.append(mat(80,4))
    name('sv3/b'); num(4); dense.append(f(4))
    name('vownership/w'); dense.append(conv(1,32,1))
    assert not list(lines)
    r=[np.concatenate([a.ravel() for a in arrays]) for arrays in [dense,main]]
    assert np.isfinite(r[0]).all() and np.isfinite(r[1]).all()
    # 1,568 additional identity multipliers make the normalization layout uniform.
    assert sum(map(len,r))==2994503+1568
    return dense,main,r

if __name__=='__main__':
    _,_,r=convert('g170b10.txt.gz')
    print('dense, filters, transformed',len(r[0]),len(r[1]),len(r[1])*4)
    for name,x in zip(['dense','conv'],r):
        print(name,'min',x.min(),'max',x.max(),'RMS',x.std())
    raw = np.concatenate(r).astype('<f2')
    assert np.isfinite(raw).all()
    raw.tofile('weights.bin')
