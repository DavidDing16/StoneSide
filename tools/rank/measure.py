from pathlib import Path
import numpy as np, time, json,sys, math, os
root=Path.cwd()
sys.path.insert(0,str(Path(sys.argv[1]).resolve()))
import server as s
os.chdir(root/'fox')
start=time.time()
positions={}
def task(rank,moves):
    i=moves[-1];m=moves[:-1]
    b,h=s.replay(19,m)
    if s.play(b,i,1+len(m)%2,h,s.adj(19)) is None:return
    q=dict(boardXSize=19,boardYSize=19,komi=7.5,rules=s.RULES,moves=[['BW'[t%2],s.gtp(19,j)] for t,j in enumerate(m)],includePolicy=True,maxVisits=1,overrideSettings={'ignorePreRootHistory':False,'humanSLProfile':f'rank_{rank}d'})
    reply=s.engine.request(q)
    assert 'policy' in reply and 'humanPolicy' in reply
    main=np.clip(np.array(reply['policy'][:-1]),1e-6,1)
    human=np.maximum(0,np.array(reply['humanPolicy'][:-1]))
    human=human/human.sum()
    # Mean standard-policy log score and likelihood of the expert's actual move.
    policy=np.log(main)
    res=[]
    for beta in np.arange(-10,41,2)/100:
        weights=human*main**beta;weights/=weights.sum()
        res.append([round(float(weights@policy),5),round(math.log(max(weights[i],1e-8)),5)])
    return [round(policy[i],5),res]
print(s.engine.ensure()['engine'],flush=True)
for rank in [4,5,6,7,8,9,1,2,3]:
    p=Path(f'{rank}-result.json')
    if p.exists():positions[rank]=json.loads(p.read_text())
    else:positions[rank]=[]
for offset in range(0,500,16):
    for rank,arr in positions.items():
        src=Path(f'{rank}.json')
        if not src.exists():continue
        samples=json.loads(src.read_text());f=Path(f'{rank}-result.json')
        if len(arr)>=min(offset+16,len(samples)):continue
        for date,m in samples[len(arr):offset+16]:
            try:r=task(rank,m)
            except s.Illegal:r=None
            arr.append([date,r])
        f.write_text(json.dumps(arr))
        print(rank,len(arr),round(time.time()-start,1),flush=True)
s.engine.close()

