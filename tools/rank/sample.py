"""Sample equal-rank mainline positions. Never keep usernames or whole games."""
import re,subprocess,random,json,hashlib,pathlib,time,sys
here=pathlib.Path.cwd()
def positions(rank):
    stream=subprocess.Popen(['7z','x','-so',str(here/'fox'/f'{rank}d2.7z.001')],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
    buf=b'';fmt=('BR[%s段]'%rank).encode()
    rng=random.Random(3490+rank);seen=set();result=[];count=0
    try:
        while count<40000:
            more=stream.stdout.read(2**20)
            if not more:break
            *games,buf=(buf+more).split(b'(;')
            for g in games:
                if fmt not in g or fmt.replace(b'BR',b'WR') not in g or b'HA[0]' not in g or b'SZ[19]' not in g or b'AB[' in g:continue
                d=re.search(br'DT\[([\d-]{10})',g)
                if not d:continue
                m=re.findall(br';([BW])\[([a-s])([a-s])\]',g)
                if len(m)<92 or b';W[]' in g or b';B[]' in g or b'[tt]' in g:continue
                count+=1
                if count>500 and rng.randrange(count)>=500:continue
                i=rng.randrange(28,min(150,len(m)-9))
                if any(x!=b'BW'[j%2:j%2+1] for j,(x,y,z) in enumerate(m[:i+1])):continue
                moves=[(z[0]-97)*19+y[0]-97 for x,y,z in m[:i+1]]
                key=tuple(moves[:28])
                if key in seen:continue
                seen.add(key)
                p=(d.group(1).decode(),moves)
                if len(result)<500:result.append(p)
                else:result[rng.randrange(len(result))]=p
    finally:
        if stream.poll() is None:stream.kill()
        stream.communicate()
    rng.shuffle(result)
    print(rank,count,len(result),min((x[0] for x in result),default=None),max((x[0] for x in result),default=None),flush=True)
    if result:(here/'fox'/f'{rank}.json').write_text(json.dumps(result))
if __name__=='__main__':
    for rank in map(int,sys.argv[1:]):positions(rank)

