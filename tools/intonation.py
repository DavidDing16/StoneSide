"""Optional studio cleanup on a small selection of short, falling vowels."""
import miniaudio,parselmouth as pm,numpy as np
from parselmouth.praat import call

def sculpt(x,a,b):
    snd=pm.Sound(x.astype('d')/32768,24000)
    manipulation=call(snd,'To Manipulation',.005,74,530)
    tier=call(manipulation,'Extract pitch tier')
    times=np.array([call(tier,'Get time from index',i+1) for i in range(call(tier,'Get number of points'))])
    f0=np.array([call(tier,'Get value at index',i+1) for i in range(len(times))])
    inrange=np.flatnonzero((times>a+.008)&(times<b-.008))
    if len(inrange)<9:return x,False
    # Isolate the first continuous voiced nucleus instead of bending the next syllable.
    t=times[inrange]
    gaps=np.flatnonzero(np.diff(t)>.024)
    if len(gaps) and gaps[0]>8:t=t[:gaps[0]+1]
    if t[-1]-t[0]<.067:return x,False
    start=t[0];end=min(t[-1],start+.24)
    u0=np.median(f0[(times>=start)&(times<=end)])
    typical=np.median(f0)
    base=np.clip(typical*.95,u0*.88,u0*1.18)
    zh=np.linspace(start,end,21)
    target=base*np.interp((zh-start)/(end-start),[0,.18,.45,.66,.79,.92,1],[1.025,.946,.825,.809,.867,1.02,1.075])
    orig=np.interp(zh,times,f0)
    target=np.clip(target,orig*.72,orig*1.25)
    call(tier,'Remove points between',start-.005,end+.005)
    for z,p in zip(zh,target):call(tier,'Add point',z,p)
    call([tier,manipulation],'Replace pitch tier')
    changed=call(manipulation,'Get resynthesis (overlap-add)').values[0]
    # Replace just the selected vowel with short crossfades.
    t=np.arange(len(x))/24000
    blend=np.interp(t,[start-.024,start+.010,end-.010,end+.023],[0,1,1,0])
    out=x+blend*(changed[:len(x)]*32768-x)
    return np.clip(out,-32100,32100).astype(np.int16),True

def retune(dst,start,end):
    from speech import encode
    decoded=miniaudio.decode(dst.read_bytes(),nchannels=1,sample_rate=24000,output_format=miniaudio.SampleFormat.SIGNED16)
    wave=np.array(decoded.samples,dtype=np.int16)
    audio,ok=sculpt(wave,start,end)
    if ok:encode(audio,dst)
