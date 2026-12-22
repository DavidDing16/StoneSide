"""Generate local, numbered, no-identifiers fixtures and native policy references."""
from pathlib import Path
import os,sys,json,subprocess
engine,fox,out=map(lambda x:Path(x).resolve(),sys.argv[1:4])
out.mkdir(parents=True,exist_ok=True)
os.environ['ONEMOVE_HOME']=str(out)
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'engine'))
import server as s
cfg=out/'analysis.cfg'
cfg.write_text((s.HERE/'native.cfg').read_text().replace('nnRandomize = true','nnRandomize = false')+'\nnnForcedSymmetry = 0\n')
cmd=[engine/'runtime/katago.exe','analysis','-config',cfg,'-model',engine/'g170b10.txt.gz','-human-model',engine/'human.bin.gz']
cases=[]
for r in [4,5,6]:
    src=json.loads((fox/f'{r}.json').read_text())
    for i,(_,moves) in enumerate(src[320:]):
        cases.append(dict(rank=r,moves=moves[:-1],target=moves[-1],index=i))
# Add fixed boards across ranks to test that the profile changes and early game.
cases.sort(key=lambda c:c['index'])
cases.extend(dict(rank=r,moves=m,index=-1) for m in [[],[72],[72,288,300,60],cases[0]['moves']] for r in [1,4,6,9])
if '--small' in sys.argv:cases=cases[-16:]+cases[:9]
with (out/'native.log').open('w') as log,subprocess.Popen(cmd,cwd=out,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=log,text=True,encoding='utf8',creationflags=s.WINFLAGS) as p:
    try:
        for i,c in enumerate(cases):
            moves=c['moves']
            query=dict(id=str(i),moves=[['BW'[k%2],s.gtp(19,x)] for k,x in enumerate(moves)],
                boardXSize=19,boardYSize=19,komi=7.5,rules=s.RULES,maxVisits=1,includePolicy=True,
                overrideSettings={'ignorePreRootHistory':False,'humanSLProfile':f"rank_{c['rank']}d"})
            print(json.dumps(query),file=p.stdin,flush=True)
            while True:
                line=p.stdout.readline()
                if not line:raise RuntimeError((out/'native.log').read_text()[-550:])
                d=json.loads(line)
                if 'error' in d:raise RuntimeError(d['error'])
                if 'humanPolicy' in d:break
            assert d['id']==str(i)
            c['ref']=d['humanPolicy']
            c['normal']=d['policy']
            if i%100==0:print(i,flush=True)
    finally:p.stdin.close()
(out/'cases.json').write_text(json.dumps(cases,separators=(',',':')))
print('native cases',len(cases))
