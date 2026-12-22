"""Read public SGFs. Save only moves, public tournament details and anonymous Fox samples locally."""
import hashlib,json,re,subprocess,sys
from pathlib import Path
root=Path(__file__).resolve().parents[2]
data=root/'.proof/replay03'
data.mkdir(exist_ok=True,parents=True)
fox=Path(sys.argv[1]) if len(sys.argv)>1 else root.parent/'制作室/发布工具/fox'
records=[]
seen=set()
def header(s,k):
    m=re.search(r'\b'+k+r'\[([^\]]*)\]',s)
    return m[1] if m else ''
def parse(s):
    head,body=s.split(';',1)
    if header(head,'SZ') not in ('','19') or header(head,'HA') not in ('','0'):return
    if re.search(r'(AB|AW|AE|PL)\[',s) or not body.rstrip().endswith(')'):return
    if not re.fullmatch(r'(?:\s*;[BW]\[(?:[a-s]{2}|tt)?\])+\s*\)\s*',';'+body):return
    steps=re.findall(r';([BW])\[([a-t]*)\]',';'+body)
    if not steps or any(c!='BW'[i%2] for i,(c,v) in enumerate(steps)):return
    moves=[-1 if v in ('','tt') else ord(v[0])-97+19*(ord(v[1])-97) for _,v in steps]
    sig=hashlib.sha256(''.join(c+'['+v+']' for c,v in steps).encode()).hexdigest()
    return dict(date=header(head,'DT')[:10],result=header(head,'RE'),moves=moves,sig=sig)
names={'Ichiriki Ryo':'一力辽','Shibano Toramaru':'芝野虎丸','Iyama Yuta':'井山裕太'}
for event,prefix,title,num in [('Kisei','Kis','棋圣战',7),('Honinbo','Hon','本因坊战',5),('Meijin','Mei','名人战',6)]:
    for i in range(1,num+1):
        f=f'{prefix}-2025-{i}.sgf'
        source='https://homepages.cwi.nl/~aeb/go/games/games/'+event+'/Title/'+f
        p=data/f
        if not p.exists():
            raw=subprocess.check_output(['curl','-q','-fsSL','--max-time','30','--retry','2',source])
            assert raw.startswith(b'(;')
            p.write_bytes(raw)
        s=p.read_text(encoding='utf8').strip()
        rec=parse(s[2:]);assert rec,f
        assert rec['sig'] not in seen
        seen.add(rec['sig'])
        records.append(dict(rec,id=prefix+str(i),title=f'{title} · 第{i}局',source=source,group='职业',
            black=names[header(s,'PB')],white=names[header(s,'PW')]))
for rank in (7,8,9):
    ar=fox/f'{rank}d2.7z.001'
    raw=subprocess.check_output(['7z','x','-so',str(ar)])
    candidates=[]
    for no,part in enumerate(raw.split(b'(;')[1:],1):
        if b'DT[2019-' not in part or b'HA[0]' not in part or b'SZ[19]' not in part:continue
        if not all(f'{c}R[{rank}段]'.encode() in part for c in 'BW'):continue
        # Accept completed games with a known winner. No outcome, motif or voice-frequency targeting.
        s=part.decode('utf8',errors='replace').strip()
        rec=parse(s)
        if not rec or not re.fullmatch(r'[BW]\+(?:R|[0-9.]+)',rec['result']) or len(rec['moves'])<120:continue
        if rec['sig'] in seen:continue
        seen.add(rec['sig'])
        candidates.append((rec['sig'],no,rec))
    print(rank,len(candidates))
    assert len(candidates)>=6
    for i,(_,no,rec) in enumerate(sorted(candidates)[:6],1):
        r=f'野狐 {rank}D'
        records.append(dict(rec,id=f'F{rank}-{i}',group=r,title=r+f' · {i:02}',black=f'黑 {rank}段',white=f'白 {rank}段',
            source='https://github.com/featurecat/go-dataset',ref=ar.name+' #'+str(no)))
assert len(records)==36
(data/'sample.json').write_text(json.dumps(records,ensure_ascii=False),encoding='utf8')
print(len(records),sum(len(g['moves']) for g in records))
