"""Offline phoneme-controlled Mandarin rendering. Use the public Kokoro multi-lang v1.1 package."""
from pathlib import Path
import json,random
import numpy as np
import onnxruntime as ort
import lameenc
here=Path(__file__).resolve().parent
def read(path):return json.loads(path.read_text(encoding='utf8'))
def phones(text,syllables,mapping):
    units=syllables.split()
    if len(text)!=len(units):raise ValueError((text,syllables))
    result=[]
    for i,(c,u) in enumerate(zip(text,units)):
        if u=='r5':
            prev=result.pop()
            result.append('ㄓㄦ4' if text[i-1]=='这' else prev[:-1]+'R'+prev[-1])
        elif c in '，。！？…、：；':
            if c!=u:raise ValueError(text)
            if c=='…' and i and text[i-1]=='…':continue
            result.append(dict(zip('，。！？…、：；',',.!?…,:;'))[c])
        else:
            if u[-1] not in '12345':raise ValueError(u)
            # Mandarin third-tone sandhi. The stored input keeps lexical tones.
            tone='2' if u.endswith('3') and i+1<len(units) and units[i+1].endswith('3') else u[-1]
            result.append(mapping[u[:-1]]+tone)
    return ''.join(result)
class Kokoro:
    def __init__(self,model,threads=3):
        opt=ort.SessionOptions()
        opt.intra_op_num_threads=threads
        opt.inter_op_num_threads=1
        opt.add_session_config_entry('session.intra_op.allow_spinning','0')
        self.net=ort.InferenceSession(str(model/'model.onnx'),opt,providers=['CPUExecutionProvider'])
        self.styles=np.memmap(model/'voices.bin',dtype='f',mode='r').reshape(-1,510,256)
        self.v={k:int(n) for k,n in (line.rsplit(' ',1) for line in (model/'tokens.txt').read_text(encoding='utf8').splitlines())}
    def audio(self,raw,sid,rate):
        t=np.array([[0,*[self.v[c] for c in raw],0]],dtype=np.int64)
        style=self.styles[sid: sid+1,len(raw)-1,:]
        x,dur=self.net.run(None,dict(tokens=t,style=style,speed=np.array([rate],dtype='f')))
        voiced=np.flatnonzero(abs(x)>.009)
        if len(voiced)<100:raise ValueError(raw)
        x=x[max(0,voiced[0]-800):voiced[-1]+2400]
        x=.94*np.tanh(x*min(7,.137/max(.002,np.sqrt(np.mean(x*x)))))
        ramp=np.linspace(0,1,min(160,len(x)//2))
        x[:len(ramp)]*=ramp;x[-len(ramp):]*=ramp[::-1]
        return np.int16(32767*x)
def encode(x,dst):
    enc=lameenc.Encoder()
    enc.set_bit_rate(96);enc.set_in_sample_rate(24000);enc.set_channels(1);enc.set_quality(2)
    dst.parent.mkdir(parents=True,exist_ok=True)
    tmp=dst.with_suffix('.mp3.part')
    tmp.write_bytes(enc.encode(x.tobytes())+enc.flush())
    tmp.replace(dst)
def synth(model,root,output,specs,actors,keys=None,studio=False):
    net=Kokoro(model)
    contours=read(specs/'contours.json') if studio else {}
    if studio:from intonation import retune
    book=read(specs/'readings.json')
    mapping=read(specs/'sound.json')
    for who in actors:
        sid,pace=read(root/'cast.json')[who]
        lines=read(root/(who+'.json'))
        for i,(key,(mood,text)) in enumerate(lines.items()):
            if keys and key not in keys:continue
            dst=output/who/(key+'.mp3')
            if dst.exists():continue
            saved,syllables=book[who][key]
            if text!=saved:raise ValueError('Update pronunciation before rendering '+who+'/'+key)
            raw=phones(text,syllables,mapping)
            speed=pace*{'grin':1.025,'wink':1.015,'think':.962,'wow':1.025,'pout':.98}.get(mood,1)*random.Random(who+key).uniform(.983,1.017)
            audio=net.audio(raw,sid,speed)
            encode(audio,dst)
            correction=contours.get(who,{}).get(key)
            if correction and correction[0]==text:retune(dst,*correction[1:])
            if i%40==0 or keys or len(audio)<12000 or len(audio)>192000:print(who,key,round(len(audio)/24000,2),flush=True)
        print('done',who,flush=True)
if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser(description='Generate missing Mandarin clips with Kokoro')
    parser.add_argument('model',type=Path)
    parser.add_argument('actors',nargs='*')
    parser.add_argument('--out',type=Path,help='Optional directory for auditioning new recordings')
    parser.add_argument('--keys',nargs='+',help='Only listed line IDs')
    parser.add_argument('--studio',action='store_true',help='Include the reviewed local pitch adjustments')
    args=parser.parse_args()
    root=here.parent/'assets'/'voice'
    synth(args.model,root,args.out or root,here/'mandarin',args.actors or read(root/'cast.json'),args.keys,args.studio)
