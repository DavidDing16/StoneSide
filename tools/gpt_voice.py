"""Optional GPT-Realtime auditions. Offline by default. Does not replace released assets."""
from pathlib import Path
import argparse
import base64
import json
import os
import re
import time
import unicodedata
import wave

root=Path(__file__).resolve().parents[1]
model='gpt-realtime-2.1'

def read(f):
    return json.loads(f.read_text(encoding='utf8'))

actors={
'claude':('marin','二十五岁的中文母语女性。清冷优雅的大小姐，读书人的矜持，年轻明晰，轻声慢语，偶尔流露一点不服输的笑意。休息室里和熟人说话。'),
'mian':('marin','二十二岁的女生。睡前和恋人下棋，声音清甜明亮，轻声带笑，有点爱撒娇，尾音俏皮，别用娃娃音。'),
'run':('alloy','爱跑步的年轻女生，元气十足，爽朗直接，语速明快，像刚跑完步在跟老朋友打趣。'),
'ink':('sage','沉静知性的中国女性，嗓音柔和，逻辑清晰，像在图书馆压低声音分享自己的发现。'),
'jazz':('shimmer','三十多岁的中国女性，声音低柔成熟，放松慵懒，带一点似笑非笑的幽默，爱听爵士乐。'),
'snow':('marin','高雅从容的白龙姐姐，温柔通透，沉稳放松，偶尔打趣，一举一动很有分寸。'),
'gem':('coral','年轻的星空探险家，活泼好奇，声音明亮，带一点小兴奋，节奏跳跃轻快。'),
'deep':('sage','细心的女管家，年轻温柔，谦和有礼，声音轻盈甜润，有一点含蓄的俏皮。')}
moods={'lan':'像在对熟人说话。','think':'思考棋局，话音稍慢，若有所思。','pout':'有点懊恼，带点不服气。','wow':'真心惊讶，突然反应过来。','grin':'忍不住露出得意的笑意。','wink':'故意逗对方，语气有点狡黠。'}
rootv=root/'assets/voice'
readings=read(root/'tools/mandarin/readings.json')
instructions='你是中文母语的中国女配音演员，地道标准的中国大陆普通话，四声准确，吐字饱满清楚，绝无外国口音。只逐字复述「台词：」后面的文字，一字不改，不回答问题，不添加任何字。你在和面前的人下围棋，用日常聊天的语速和语调，连贯自然，不播报，不配旁白，不长停顿。'
def spec(k,key,mood,text,take):
    voice,person=actors[k]
    acting=moods[mood]
    for prefix,how in [('caught','自己走错一步被对方抓住了，先惊讶，再有点懊恼。'),('hard','你的局势不利，正在认真苦思，微微着急。'),('gift','发现对方失误，偷偷高兴，努力忍住笑。'),('slip','发现了一点便宜，忍住笑。'),('sharp','真心佩服对方的好棋。'),('turn','局势反转了，情绪突然有了变化。')]:
        if key.startswith(prefix):acting=how
    if k=='mian' and key=='hello':acting='压低声音哄睡，轻轻请求，尾音可爱。'
    ref,s=readings[k][key]
    assert ref==text and re.fullmatch(r'[\u3400-\u9fff，、。！？…；：]+',text)
    guides=[]
    gloss={'hao3':'好坏的好，三声','huan2':'归还的还，二声','shu3':'数一数的数，三声','luo4':'落下的落，四声','tan2':'弹琴的弹，二声','tiao2':'调节的调，二声','hang2':'行列的行，二声','chang2':'长短的长，第二声，读作常','zhang3':'生长的长，三声','zhao2':'着急的着，二声','dei3':'必须的得，三声','dao4':'倒车的倒，四声','cang2':'躲藏的藏，二声'}
    for ch,sy in zip(text,s.split()):
        if ch in '好还数落弹调行长着得倒藏' and sy in gloss:guides.append(gloss[sy])
    hint='发音注意'+'，'.join(dict.fromkeys(guides))+'，按语境自然变调。' if guides else ''
    if take>=2:hint+='请用自然流畅的标准普通话，所有字都要说全，不要吞字。'
    return instructions+person+acting+hint
def canon(t):
    return re.sub(r'[^\u3400-\u9fff]','',unicodedata.normalize('NFKC',t))

def receive(ws):
    for e in ws:
        if e.type=='error':
            code=str(getattr(e.error,'code',''))
            param=str(getattr(e.error,'param',''))
            print('api error',code if re.fullmatch('[a-z_]+',code) else '-',param if re.fullmatch(r'[a-z_.0-9]+',param) else '-',flush=True)
            raise RuntimeError(code if code.isidentifier() else 'unknown')
        yield e
def make(ws,line,direction,speaker):
    ws.response.create(response={'conversation':'none','output_modalities':['audio'],'audio':{'output':{'voice':speaker}},'max_output_tokens':300,'instructions':direction,
        'input':[{'type':'message','role':'user','content':[{'type':'input_text','text':'台词：'+line}]}]})
    pcm=bytearray(); words=''
    for e in receive(ws):
        if e.type=='response.output_audio.delta':pcm.extend(base64.b64decode(e.delta))
        elif e.type=='response.output_audio_transcript.delta':words+=e.delta
        elif e.type=='response.done':
            resp=e.response
            if resp.status!='completed':
                reason=getattr(resp.status_details,'reason','')
                print('incomplete',resp.status,reason,flush=True)
                raise RuntimeError('incomplete')
            return bytes(pcm),words,resp.usage.model_dump()
    raise RuntimeError('end')
def save(p,x):
    p.parent.mkdir(parents=True,exist_ok=True)
    with wave.open(str(p),'wb') as w:
        w.setparams((1,2,24000,0,'NONE',''));w.writeframes(x)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('role',choices=actors)
    p.add_argument('keys',nargs='+',help='One or more line IDs')
    p.add_argument('--live',action='store_true',help='Submit paid requests to the OpenAI Realtime API')
    args=p.parse_args()
    k=args.role
    speaker=actors[k][0]
    book=read(rootv/(k+'.json'))
    todo=[]
    for key in dict.fromkeys(args.keys):
        if key not in book or not re.fullmatch('[a-zA-Z0-9_-]+',key):
            p.error('Unknown cue ID')
        mood,text=book[key]
        if text!=readings[k][key][0]:
            p.error('Update the pronunciation guide')
        prompt=spec(k,key,mood,text,1)
        target=root/'out/gpt'/k/(key+'.wav')
        print(model,k,speaker,key,text,'skip' if target.exists() else 'record' if args.live else 'dry run')
        if not target.exists():
            todo.append((text,prompt,target))
    if not args.live or not todo:
        return
    if not os.environ.get('OPENAI_API_KEY'):
        p.error('Live mode requires OPENAI_API_KEY')
    from openai import OpenAI
    client=OpenAI(base_url='https://api.openai.com/v1',timeout=30,max_retries=0)
    tick=0
    try:
        with client.realtime.connect(model=model) as ws:
            if ws.recv().type!='session.created':
                raise RuntimeError('No session')
            for text,prompt,target in todo:
                time.sleep(max(0,1.26+tick-time.monotonic()))
                tick=time.monotonic()
                pcm,said,_=make(ws,text,prompt,speaker)
                if canon(said)!=canon(text) or not 14400<len(pcm)<576000:
                    print('Please retry',target.stem)
                    continue
                save(target,pcm)
                print('Recorded',target.stem,round(len(pcm)/48000,2),'s')
    except Exception as exc:
        raise SystemExit('OpenAI recording stopped: '+type(exc).__name__) from None

if __name__=='__main__':
    main()
