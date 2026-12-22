"""Time a clean HTTP download of StoneSide. No browser/proxy/cache, no account."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urljoin
import argparse, hashlib, json, os, re, subprocess, time

def run(args):
    env={k:v for k,v in os.environ.items() if not k.lower().endswith('_proxy')}
    cmd=['curl.exe' if os.name=='nt' else 'curl','-q','--proxy','','--noproxy','*',
         '--ipv4','--compressed','-fsS','--connect-timeout','10',
         # Approximate the web worker's stall timer. Slow transfers with
         # continuing progress can legitimately take over a minute per file.
         '--speed-limit','1','--speed-time','38','--max-time','600']
    if args.interface:
        cmd.extend(['--interface',args.interface])
    fields='http_code remote_ip proxy_used time_namelookup time_connect time_appconnect time_starttransfer time_total size_download local_ip'.split()
    cmd.extend(['-w','%{stderr}\n'+' '.join('%{'+f+'}' for f in fields)])
    def fetch(path):
        url=urljoin(args.url,path) if path else args.url
        local=args.site/(path or 'index.html')
        data=local.read_bytes()
        t=time.monotonic()
        attempts=[]
        for i in range(3):
            p=subprocess.run(cmd+[url],env=env,capture_output=True,timeout=610)
            last=p.stderr.decode(errors='replace').splitlines()[-1].split()
            meta=dict(zip(fields,last))
            if meta.get('proxy_used')!='0':
                raise RuntimeError('Use curl 8.7+ with proxy_used support')
            meta['exit']=p.returncode
            meta['matches']=hashlib.sha256(p.stdout).digest()==hashlib.sha256(data).digest()
            attempts.append(meta)
            if p.returncode==0 and meta['matches']:break
            if i<2:time.sleep(.8*(i+1))
        return dict(file=path or 'index.html',seconds=round(time.monotonic()-t,3),attempts=attempts)
    result={'url':args.url,'bound':bool(args.interface),'stall_seconds':38,'max_seconds':600,'runs':[]}
    def group(name,paths,lanes):
        t=time.monotonic()
        with ThreadPoolExecutor(lanes) as pool:rows=list(pool.map(fetch,paths))
        elapsed=round(time.monotonic()-t,3)
        last=[r['attempts'][-1] for r in rows]
        stats=dict(name=name,seconds=elapsed,files=len(rows),success=sum(m['matches'] for m in last),
                   retries=sum(len(r['attempts'])-1 for r in rows),wire=sum(int(a['size_download']) for row in rows for a in row['attempts']))
        print(stats,flush=True)
        if name=='home':print('index',last[0],flush=True)
        result['runs'].append({**stats,'rows':rows})
        args.output.write_text(json.dumps(result,indent=2),encoding='utf8')
    page=(args.site/'index.html').read_text(encoding='utf8')
    art=[re.search(r'"'+k+r'":"([^"]+)"',page)[1] for k in ['park','liveSnow','logo']]
    worker=re.search(r'rankURL="([^"]+)"',page)[1]
    assets=re.findall(r'"file": "([^"]+)"',(args.site/worker).read_text(encoding='utf8'))
    for n in args.lanes:
        group('home',[''],1)
        group('art',art,3)
        group('worker',[worker],1)
        group('weights-'+str(n),['human/'+p for p in assets if not p.startswith('simd.')],n)
    if any(r['success']!=r['files'] for r in result['runs']):raise SystemExit('Missing or changed assets')
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('site',type=Path)
    p.add_argument('output',type=Path)
    p.add_argument('--interface',help='Local IPv4 of the physical adapter')
    p.add_argument('--url',default='https://stoneside.pages.dev/?v=0.2.3')
    p.add_argument('--lanes',type=int,nargs='+',default=[3,5])
    run(p.parse_args())
