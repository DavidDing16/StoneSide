"""Pack the official v15 Human SL net for 19x19, policy only, ranks 1d..9d."""
from pathlib import Path
import datetime, gzip, hashlib, math, re
import numpy as np

SHA='637746e44f0efe00ad1245a50aa9bbf0716efe364c43965ead97bd6835d84ab5'

def meta(rank):
    # KataGo v1.19.0 makeBasicRankProfile & fillMetadataRow. Equal ranks.
    x=np.zeros(192,np.float32)
    x[0:2]=1
    for start in [6,40]:x[start:start+10-rank]=1
    x[74]=.5
    x[79]=1
    x[82:86]=[.4*(math.log(1260)-6.5),.3*(math.log(31)-3),
              .5*(math.log(7)-1.5),.25*(math.log(2)-1.5)]
    days=(datetime.date(2020,3,1)-datetime.date(1970,1,1)).days
    period=7.
    for i in range(32):
        a=days/period*math.tau
        x[87+2*i:89+2*i]=[math.cos(a),math.sin(a)]
        period*=80000**(1/31)
    x[153]=1
    return x

def convert(file):
    compressed=Path(file).read_bytes()
    if hashlib.sha256(compressed).hexdigest()!=SHA:raise ValueError('Expected b18c384nbt-humanv0.bin.gz')
    data=gzip.decompress(compressed)
    pos=0
    def get(*shape):
        nonlocal pos
        k=data.index(b'@BIN@',pos)
        assert k-pos<512 and b'\0' not in data[pos:k]
        a=np.frombuffer(data,dtype='<f4',offset=k+5,count=math.prod(shape)).reshape(shape)
        pos=k+5+a.nbytes
        assert data[pos:pos+1]==b'\n'
        return a
    dense=[];filters=[]
    def norm(n,scale=True):
        mean,var=get(n),get(n)
        a=(get(n) if scale else 1)/np.sqrt(var+1e-20)
        dense.extend([a,get(n)-mean*a])
    def panel(a):
        n,m=a.shape
        return a.reshape(n,m//8,8).transpose(1,0,2)
    dense.extend([get(3,3,22,384),get(19,384)])
    x=np.stack([meta(i) for i in range(1,10)])
    for c in [192,384]:
        x=x@get(c,384)+get(384)
        x=x*np.tanh(np.logaddexp(0,x))
    dense.append(x@get(384,384))
    for j in range(18):
        norm(384)
        dense.append(panel(get(384,192)))
        for s in range(2):
            norm(192)
            g=s==0 and j in [2,5,8,11,14]
            if g:
                filters.append(np.concatenate([get(3,3,192,128),get(3,3,192,64)],axis=-1))
                norm(64)
                dense.append(get(192,128))
            else:filters.append(get(3,3,192,192))
            c=128 if g else 192
            norm(c)
            filters.append(get(3,3,c,192))
        norm(192)
        dense.append(panel(get(192,384)))
    norm(384)
    dense.append(panel(np.concatenate([get(384,48),get(384,48)],axis=-1)))
    norm(48,False)
    dense.append(get(144,48))
    norm(48,False)
    dense.append(get(48,2)[:,0])
    p,b,t=get(144,48),get(48),get(48,2)[:,0]
    dense.extend([p@t,np.array([b@t])])
    assert data[pos:].startswith(b'\nmodel.value_head')
    return [np.concatenate([x.ravel() for x in a]) for a in (dense,filters)]
