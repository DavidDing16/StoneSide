"""留一手 · 仅在本机提供固定游戏文件和围棋接口。"""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import argparse
import atexit
from functools import lru_cache
import json
import os
import queue
import random
import shutil
import subprocess
import threading
import urllib.request
import webbrowser

HERE=Path(__file__).resolve().parent
import options
from style import STYLES, weights
PAGE=HERE.parent/'留一手.html'
HOST,PORT='127.0.0.1',18764
ADDRESS=f'{HOST}:{PORT}'
URL='http://'+ADDRESS
COLUMNS='ABCDEFGHJKLMNOPQRST'
RANKS=('10k','5k','1k',*(f'{n}d' for n in range(1,10)))
LEVELS=[dict(id=r,label=(r.upper()+' · 人类棋风' if r.endswith('k') else r.upper()+' · 野狐历史选点参考')) for r in RANKS]
LEVELS.append(dict(id='max',label='全力搜索'))
RULES={'ko':'POSITIONAL','scoring':'AREA','tax':'NONE','suicide':False,'hasButton':False,'whiteHandicapBonus':'0'}
WINFLAGS=getattr(subprocess,'CREATE_NO_WINDOW',0)

class Illegal(ValueError): pass
class EngineError(RuntimeError): pass

def gtp(n,i):
    return 'pass' if i<0 else COLUMNS[i%n]+str(n-i//n)

def index(n,move):
    if move.lower()=='pass':
        return -1
    x,y=COLUMNS.index(move[0].upper()),n-int(move[1:])
    if not(0<=x<n and 0<=y<n): raise EngineError('引擎返回了棋盘外的落点')
    return n*y+x

@lru_cache(maxsize=3)
def adj(n):
    def steps(i):
        if i>=n:yield i-n
        if i<n*(n-1):yield i+n
        if i%n:yield i-1
        if i%n<n-1:yield i+1
    return [tuple(steps(i)) for i in range(n*n)]

def chain(b,i,edges):
    todo=[i]
    stones={i}
    liberty=False
    for k in todo:
        for j in edges[k]:
            if not b[j]:liberty=True
            elif b[j]==b[i] and j not in stones:
                stones.add(j)
                todo.append(j)
    return stones,liberty

def play(b,i,c,previous,edges):
    if i<0:return b
    if b[i]:return None
    z=b.copy()
    z[i]=c
    for t in edges[i]:
        if z[t]==3-c:
            group,alive=chain(z,t,edges)
            if not alive:
                for j in group:z[j]=0
    if not chain(z,i,edges)[1] or bytes(z) in previous:return None
    return z

def replay(n,moves):
    board=bytearray(n*n)
    previous={bytes(board)}
    edges=adj(n)
    for turn,i in enumerate(moves):
        if type(i) is not int or not -1<=i<n*n:
            raise Illegal(f'第 {turn+1} 手的坐标超出棋盘')
        board=play(board,i,turn%2+1,previous,edges)
        if board is None:
            raise Illegal(f'第 {turn+1} 手无效，请检查占点、禁入点或全局同形')
        previous.add(bytes(board))
    return board,previous

def mark_dead(n,b,ownership):
    seen=set()
    dead=[]
    for i,c in enumerate(b):
        if not c or i in seen:continue
        group,_=chain(b,i,adj(n))
        seen.update(group)
        mine=1 if c==1 else -1
        if mine*sum(ownership[j] for j in group)<-.58*len(group):dead.extend(group)
    return sorted(dead)

def validate(data):
    if type(data) is not dict or set(data)-{'style','checkJoseki'}!={'action','n','moves','level'}:
        raise Illegal('请仅提交动作、棋盘大小、着手序列和棋力档位')
    action,n,moves,level=(data[k] for k in ('action','n','moves','level'))
    if action not in ('move','analyze','dead','scan'):raise Illegal('不支持该操作')
    if type(n) is not int or n not in (9,13,19):raise Illegal('仅支持九、十三或十九路')
    if type(moves) is not list or len(moves)>1200:raise Illegal('棋谱格式不对或过长')
    if type(data.get('checkJoseki',False)) is not bool:raise Illegal('定式参数无效')
    if level not in (*RANKS,'max'):raise Illegal('棋力档位无效')
    if not isinstance(data.get('style','plain'),str):raise Illegal('棋风无效')
    return action,n,moves,level

def style_for(data):
    # Saved games and older clients can refer to an unavailable companion.
    style=data.get('style','plain')
    return style if style in STYLES else 'plain'

def read_engine(stream,results):
    try:
        for line in stream:
            try:results.put(json.loads(line))
            except (ValueError,UnicodeDecodeError):continue
    finally:
        results.put(None)

class Kata:
    def __init__(self):
        self.lock=threading.RLock()
        self.opt=options.load()
        self.memo={}
        self.proc=None
        self.counter=0
        self.info={}
    def close(self):
        p,self.proc=self.proc,None
        if p is None:return
        try:
            p.stdin.close()
            p.wait(timeout=3)
        except (OSError,subprocess.TimeoutExpired):
            if p.poll() is None:
                p.kill()
                p.wait()
        finally:p.stdout.close()
    def request(self,data):
        self.counter+=1
        qid=str(self.counter)
        payload=json.dumps(dict(id=qid,**data),separators=(',',':'))+'\n'
        try:
            self.proc.stdin.write(payload.encode('ascii'))
            self.proc.stdin.flush()
            while True:
                answer=self.results.get(timeout=35)
                if answer is None:raise BrokenPipeError()
                if 'error' in answer:raise EngineError('KataGo 无法分析此局，请检查棋谱')
                if answer.get('id')==qid and not answer.get('isDuringSearch') and 'warning' not in answer:
                    return answer
        except (OSError,queue.Empty):
            self.close()
            raise EngineError('KataGo 没有响应，请重试') from None
    def ensure(self):
        if self.proc is not None and self.proc.poll() is None:return self.info
        self.close()
        p=self.opt
        try:options.validate(p)
        except ValueError as e:raise EngineError(str(e)) from None
        home=options.HOME
        home.mkdir(exist_ok=True,parents=True)
        cfg=(HERE/'native.cfg').read_text(encoding='utf8').replace(' = 4\n',f" = {p['threads']}\n")
        (home/'analysis.cfg').write_text(cfg,encoding='utf8')
        command=[p['exe'],'analysis','-config','analysis.cfg','-model',p['network']]
        if p['human']:command+=['-human-model',p['human']]
        env=os.environ.copy()
        env['KATAGO_HOME']=str(home)
        with (home/'katago.log').open('wb') as log:
            self.proc=subprocess.Popen(command,cwd=home,stdin=subprocess.PIPE,stdout=subprocess.PIPE,
                stderr=log,env=env,creationflags=WINFLAGS)
        self.results=queue.Queue()
        threading.Thread(target=read_engine,args=(self.proc.stdout,self.results),daemon=True).start()
        try:
            version=self.request({'action':'query_version'})
            models=self.request({'action':'query_models'})['models']
            normal=next(x['internalName'] for x in models if not x['usesHumanSLProfile'])
            human=next((x['internalName'] for x in models if x['usesHumanSLProfile']),None)
            if p['human'] and not human:raise EngineError('未加载 Human SL')
            self.info=dict(ok=True,joseki=True,engine='KataGo v'+version['version'],model=normal+(' + '+human if human else ''),
                levels=LEVELS if human else LEVELS[-1:],styles=list(STYLES),threads=p['threads'],
                visits=p['visits'],default='4d' if human else 'max',human=bool(human),
                note=('Human SL 模仿相应段级的选点风格。小棋盘仅供风格参考，实际棋力未做段位认证。'
                      if human else '仅使用常规模型。添加 Human SL 后可选段位和棋风。'))
            return self.info
        except Exception:
            self.close()
            raise EngineError('KataGo 未能加载，请检查程序和模型') from None

    def configure(self,data):
        if not isinstance(data,dict):raise Illegal('无效设置')
        action=data.get('action')
        if action=='pick':
            try:return dict(ok=True,path=options.pick(data.get('key')))
            except ValueError as e:raise Illegal(str(e)) from None
        with self.lock:
            if action=='read':return dict(ok=True,config=self.opt,defaults=options.DEFAULTS,external=options.EXTERNAL)
            if action=='discover':
                from discover import discover
                choices=discover()
                for key,paths in choices.items():options.ALLOWED[key].update(paths)
                return dict(ok=True,choices=choices)
            if action not in ('test','save'):raise Illegal('无效操作')
            new=data.get('config')
            try:options.validate(new)
            except ValueError as e:raise Illegal(str(e)) from None
            old=self.opt
            self.close()
            self.memo.clear()
            self.opt=new.copy()
            try:
                info=self.ensure()
                self.go(dict(action='move',level=info['default'],n=19,moves=[]))
                if action=='save':
                    options.save(self.opt)
                    return dict(ok=True,status=info)
                return dict(ok=True,model=info['model'],engine=info['engine'])
            except Exception:
                self.close()
                self.opt=old
                raise EngineError('测试失败，原设置已保留。请检查模型、程序和本机日志。') from None
            finally:
                if action=='test':
                    self.close()
                    self.opt=old
                    self.memo.clear()

    def trace(self,n,moves,result=None,profile=False):
        key=(n,tuple(moves))
        if result is None:
            if key in self.memo:return self.memo[key][0]
            result=self.request(dict(boardXSize=n,boardYSize=n,komi=7.5,rules=RULES,
                moves=[['BW'[t%2],gtp(n,i)] for t,i in enumerate(moves)],
                maxVisits=48,includeOwnership=True,includePolicy=profile,
                overrideSettings={'ignorePreRootHistory':False,**({'humanSLProfile':'rank_5d'} if profile else {})}))
        root=result['rootInfo']
        ranked=sorted(result.get('moveInfos',[]),key=lambda x:x['order'])[:3]
        if len(self.memo)>=256:self.memo.pop(next(iter(self.memo)))
        out=(root['scoreLead'],[index(n,x['move']) for x in ranked])
        # Black-positive ownership, quantized in hundredths. Keep the evidence
        # with its score, so eviction and model changes invalidate both.
        evidence=dict(visits=root.get('visits',0),
            points=[round(v*100) for v in result.get('ownership',[])],
            candidates=[[index(n,x['move']),x['visits'],round(x['scoreLead'],2)]
                        for x in sorted(result.get('moveInfos',[]),key=lambda x:x['order'])[:10]])
        if 'winrate' in root:evidence['blackWin']=root['winrate']
        if profile and result.get('humanPolicy') and result.get('policy'):
            # Retain only in the private engine cache. The next move selects a single point.
            evidence['_profile']=(result['humanPolicy'],result['policy'])
        self.memo[key]=(out,evidence)
        return out

    def pulse(self,n,moves,best,result,study=False,check=None):
        # Orient every snapshot to the same player, the computer.
        now,_=self.trace(n,moves,result)
        if best<0 or len(moves)<3 or min(moves[-2:])<0:return None
        before,choices=self.trace(n,moves[:-1],profile=study)
        prior,_=self.trace(n,moves[:-2])
        after,_=self.trace(n,moves+[best],profile=study)
        sign=1 if len(moves)%2==0 else -1
        data=dict(zip(('prior','before','now','after'),[round(v*sign,2) for v in (prior,before,now,after)]),
                    top=moves[-1] in choices,moveNo=len(moves))
        keys=[(n,tuple(seq)) for seq in (moves[:-1],moves,moves+[best])]
        if all(k in self.memo for k in keys):
            data['evidence']=[{a:v for a,v in self.memo[k][1].items() if a!='_profile'} for k in keys]
            profile=self.memo[keys[0]][1].get('_profile')
            if study and profile and data['top']:
                h,q=profile
                alt=max((i for i in range(n*n) if i!=moves[-1]),key=h.__getitem__)
                data['study']=dict(low=h[moves[-1]],ai=q[moves[-1]],alt=alt)
            # Reuse the ordinary pre-move policy for 5d if present. For other
            # ranks only read the human and main policy heads, never sample a move.
            if check and not data['top']:
                pair=profile if check=='5d' else None
                if not pair:
                    try:
                        raw=self.request(dict(boardXSize=n,boardYSize=n,komi=7.5,rules=RULES,
                            moves=[['BW'[t%2],gtp(n,i)] for t,i in enumerate(moves[:-1])],
                            maxVisits=1,includePolicy=True,
                            overrideSettings={'ignorePreRootHistory':False,'humanSLProfile':'rank_'+check}))
                        pair=(raw.get('humanPolicy'),raw.get('policy'))
                    except EngineError:
                        pass
                if pair and all(isinstance(p,list) and len(p)==n*n+1 for p in pair):
                    data['joseki']=dict(rank=int(check[0]),human=pair[0][moves[-1]],ai=pair[1][moves[-1]])
            prior_key=(n,tuple(moves[:-2]))
            if prior_key in self.memo:data['priorBlackWin']=self.memo[prior_key][1].get('blackWin')
        return data

    def go(self,data):
        with self.lock:return self._go(data)

    def _go(self,data):
        action,n,moves,level=validate(data)
        b,previous=replay(n,moves)
        c=1+len(moves)%2
        human=action=='move' and level!='max' and bool(self.opt['human'])
        # Analyse the last board before the final pair of passes, so the
        # ownership estimate remains usable in the scoring editor.
        record=moves[:-2] if action!='move' and moves[-2:]==[-1,-1] else moves
        query={'boardXSize':n,'boardYSize':n,'komi':7.5,'rules':RULES,
            'moves':[['BW'[t%2],gtp(n,i)] for t,i in enumerate(record)],
            'includePolicy':human,'includeOwnership':action!='scan',
              'includeOwnershipStdev':action=='analyze',
            'maxVisits':64 if human else 128 if action=='dead' else 16 if action=='scan' else self.opt['visits'],
            'overrideSettings':{'ignorePreRootHistory':False}}
        if human:query['overrideSettings']['humanSLProfile']='rank_'+level
        with self.lock:
            self.ensure()
            result=self.request(query)
        if action=='dead':
            return dict(ok=True,dead=mark_dead(n,b,result['ownership']))
        infos=sorted(result['moveInfos'], key=lambda x:x['order'])
        if not infos:raise EngineError('没有收到可用的候选点')
        best=index(n,infos[0]['move'])
        if action=='scan':
            root=result['rootInfo']
            return dict(ok=True,move=best,visits=root['visits'],blackWin=root['winrate'],blackLead=root['scoreLead'])
        if action=='analyze':
            root=result['rootInfo']
            choices=[dict(move=index(n,x['move']),visits=x['visits'],blackWin=x['winrate'],blackLead=x['scoreLead'],
                          pv=[index(n,v) for v in x.get('pv',[])[:10]]) for x in infos[:5]]
            return dict(ok=True,move=best,visits=root['visits'],blackWin=root['winrate'],
                blackLead=root['scoreLead'],choices=choices,ownership=result['ownership'],
                ownershipStdev=result.get('ownershipStdev',[]))
        # Official Human SL recipe: main search decides pass. Otherwise use
        # the human rank profile, optional style and historical adjustment.
        if human and best!=-1:
            policy=result.get('humanPolicy')
            if not policy or len(policy)!=n*n+1:raise EngineError('引擎未返回人类棋风分布')
            allowed=[i for i,w in enumerate(policy[:-1]) if w>0 and play(b,i,c,previous,adj(n)) is not None]
            if allowed:
                w=weights(n,level,style_for(data),b,c,moves[-1] if moves else -1,
                          allowed,adj(n),result['policy'],policy)
                best=random.choices(allowed,weights=w,k=1)[0]
        if play(b,best,c,previous,adj(n)) is None:raise EngineError('引擎候选与当前棋局不匹配，请重试')
        study=n==19 and len(moves)>=19 and style_for(data)=='snow' and bool(self.opt['human'])
        check=level if (data.get('checkJoseki') and human and level.endswith('d') and
                        n==19 and 5<=len(moves)<=100) else None
        return dict(ok=True,move=best,pulse=self.pulse(n,moves,best,result,study,check))

engine=Kata()
atexit.register(engine.close)

class TableServer(ThreadingHTTPServer):
    # On Windows SO_REUSEADDR allows two live instances to share one port.
    # Let the second launch open the original table instead.
    allow_reuse_address = os.name != 'nt'
    allow_reuse_port = False

class Handler(BaseHTTPRequestHandler):
    server_version='OneMove'
    sys_version=''
    def setup(self):
        super().setup()
        self.connection.settimeout(15)
    def log_message(self,*_):pass
    def send_headers(self,status,mime,length):
        self.send_response(status)
        self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(length))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Frame-Options','DENY')
        self.end_headers()
    def respond(self,body,code=200):
        payload=json.dumps(body,ensure_ascii=False,allow_nan=False,separators=(',',':')).encode('utf-8')
        self.send_headers(code,'application/json; charset=utf-8',len(payload))
        self.wfile.write(payload)
    def reject(self,message,code=400):
        self.respond(dict(ok=False,error=message),code)
    def local(self):
        if self.headers.get('Host')!=ADDRESS or self.headers.get('Origin') not in (None,URL):
            self.reject('仅接受本机游戏页面请求',403)
            return False
        return True
    def do_GET(self):
        if not self.local():return
        if self.path=='/':
            if not PAGE.is_file():
                return self.reject('未找到留一手.html',404)
            try:
                with PAGE.open('rb') as f:
                    self.send_headers(200,'text/html; charset=utf-8',os.fstat(f.fileno()).st_size)
                    shutil.copyfileobj(f,self.wfile)
            except ConnectionError:pass
        elif self.path=='/api/status':
            try:
                with engine.lock:status=engine.ensure()
                self.respond(status)
            except Exception:
                if options.EXTERNAL:
                    self.respond(dict(ok=True,engine='KataGo · 等待配置',needsSetup=True))
                else:self.reject('引擎未能启动，请打开 KataGo 设置检查程序和模型',503)
        else:self.reject('页面不存在',404)
    def do_POST(self):
        if not self.local():return
        if self.path not in ('/api/go','/api/config'):return self.reject('接口不存在',404)
        if self.headers.get_content_type()!='application/json':return self.reject('仅接受 JSON',415)
        if self.path=='/api/config' and self.headers.get('Origin')!=URL:return self.reject('请在游戏中设置',403)
        size=self.headers.get('Content-Length','')
        if not size.isdigit() or len(size)>5 or not 0<int(size)<=16384 or 'Transfer-Encoding' in self.headers:
            return self.reject('请求长度无效',413)
        try:
            data=json.loads(self.rfile.read(int(size)).decode('utf-8'))
            self.respond(engine.configure(data) if self.path=='/api/config' else engine.go(data))
        except Illegal as e:self.reject(str(e))
        except (UnicodeDecodeError,json.JSONDecodeError,RecursionError):self.reject('无法解析请求')
        except EngineError as e:self.reject(str(e),503)
        except ConnectionError:pass
        except Exception:self.reject('引擎请求失败，请重试',500)

def main():
    parser=argparse.ArgumentParser(description='留一手 · 本机对弈')
    parser.add_argument('--no-browser',action='store_true')
    args=parser.parse_args()
    try:
        server=TableServer((HOST,PORT),Handler)
    except OSError:
        try:
            opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
            with opener.open(URL+'/api/status',timeout=6) as r:
                info=json.load(r)
            if not info.get('ok') or not info.get('engine','').startswith('KataGo '):
                raise ValueError()
            if not args.no_browser:webbrowser.open(URL+'/')
            print('留一手已在运行',URL)
            return 0
        except Exception:
            print('本机端口已被占用',PORT)
            return 1
    with server:
        try:
            print('正在准备本机 KataGo…',flush=True)
            try:
                info=engine.ensure()
                print(info['engine'],info['model'],flush=True)
            except Exception:print('请在游戏内配置 KataGo，日志位于',options.HOME,flush=True)
            print(URL+'/', '关闭此窗口或按 Ctrl+C 结束。',flush=True)
            if not args.no_browser:webbrowser.open(URL+'/')
            server.serve_forever()
        except KeyboardInterrupt:pass
        except Exception as e:
            print(str(e) if isinstance(e,EngineError) else '启动失败，请检查本机 OneMove 日志')
            return 1
        finally:engine.close()
    return 0

if __name__=='__main__':raise SystemExit(main())
