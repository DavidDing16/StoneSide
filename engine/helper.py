"""StoneSide Web companion. Configuration and installation are local-page only."""
import os
from pathlib import Path
import threading
import json
import urllib.request
import webbrowser
import sys
import zipfile
import hashlib
import tempfile
import http.client

HERE=Path(__file__).resolve().parent
os.environ.setdefault('ONEMOVE_HOME',str(Path(os.environ.get('LOCALAPPDATA',Path.home()))/'StoneSideWeb'))
import server
from server import engine,options,Illegal,EngineError
from discover import discover

ADDRESS='127.0.0.1:18766'
URL='http://'+ADDRESS
PRIMARY='https://stoneside.pages.dev'
BACKUP='https://davidding16.github.io'
PREVIEW='http://127.0.0.1:18767'
ORIGINS={PRIMARY,BACKUP,PREVIEW}
BUNDLE=json.loads((HERE/'downloads.json').read_text('utf8'))
STORE=options.HOME/'packages'
install_lock=threading.Lock()
progress={'note':''}

def retrieve(key):
    url,digest=BUNDLE[key]
    STORE.mkdir(parents=True,exist_ok=True)
    target=STORE/key
    def checked(path):
        with path.open('rb') as f:
            return hashlib.file_digest(f,'sha256').hexdigest()==digest
    if target.is_file() and checked(target):
        return target
    part=target.with_suffix('.part')
    try:
        sources=[url]
        if key=='g170b10.txt.gz':
            sources+=[PREVIEW+'/g170b10.dat',PRIMARY+'/g170b10.dat',
                      BACKUP+'/StoneSide/g170b10.dat']
        for pos,source in enumerate(sources):
            progress['note']='正在连接下载源 · '+key
            try:
                with urllib.request.urlopen(source,timeout=40) as src,part.open('wb') as out:
                    while buf:=src.read(262144):
                        out.write(buf)
                        if out.tell()>120_000_000:raise Illegal('下载文件超过预期大小。')
                        progress['note']=f'正在下载 {key} · {out.tell()/1e6:.1f} MB'
                if checked(part):break
                if pos==len(sources)-1:raise Illegal('文件校验失败，请重试。')
            except (OSError,http.client.HTTPException):
                if pos==len(sources)-1:raise Illegal('下载失败 · '+key+'。请检查网络或手动选择本机文件。')
        part.replace(target)
    finally:
        part.unlink(missing_ok=True)
    return target

def install(data):
    if not install_lock.acquire(False):raise Illegal('正在安装，请稍候')
    try:
        cfg=data['config'].copy()
        if not cfg.get('exe'):
            if os.name=='nt':
                import ctypes
                if not ctypes.windll.kernel32.IsProcessorFeaturePresent(40):
                    raise Illegal('默认 CPU 版需要 AVX2，请选择自己的 KataGo。')
            archive=retrieve('cpu.zip')
            dest=STORE/('cpu-'+BUNDLE['cpu.zip'][1][:12])
            if not dest.exists():
                with tempfile.TemporaryDirectory(dir=STORE) as folder:
                    temp=Path(folder)/'runtime'
                    with zipfile.ZipFile(archive) as z:z.extractall(temp)
                    temp.rename(dest)
            cfg['exe']=str(dest/'katago.exe')
            options.ALLOWED['exe'].add(cfg['exe'])
        for slot,key in [('network','g170b10.txt.gz'),('human','human.bin.gz')]:
            if not cfg.get(slot) and (slot=='network' or data.get('human') is True):
                cfg[slot]=str(retrieve(key))
                options.ALLOWED[slot].add(cfg[slot])
        progress['note']='正在验证模型与 19 路应手…'
        return engine.configure({'action':'save','config':cfg})
    except (OSError,zipfile.BadZipFile,EOFError) as exc:
        raise Illegal('下载或写入失败，请检查网络及磁盘空间。也可手动选择本机文件。') from exc
    finally:
        progress['note']=''
        install_lock.release()

class Helper(server.Handler):
    def end_headers(self):
        origin=self.headers.get('Origin')
        if origin in ORIGINS and self.path in ('/api/status','/api/go'):
            self.send_header('Access-Control-Allow-Origin',origin)
            self.send_header('Vary','Origin')
            self.send_header('Access-Control-Allow-Methods','GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers','Content-Type')
        self.send_header('Content-Security-Policy',"default-src 'self'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
        super().end_headers()

    def local(self):
        origin=self.headers.get('Origin')
        if self.headers.get('Host')==ADDRESS:
            if origin in ORIGINS and self.path in ('/api/status','/api/go'):return True
            if origin==URL or (origin is None and self.command=='GET'):return True
        self.reject('请使用留一手棋桌或本机助手。',403)
        return False

    def do_OPTIONS(self):
        if not self.local():return
        self.send_headers(204,'text/plain',0)

    def do_GET(self):
        if not self.local():return
        if self.path=='/':
            page=(HERE/'helper.html').read_bytes()
            self.send_headers(200,'text/html; charset=utf-8',len(page))
            self.wfile.write(page)
        elif self.path=='/api/status':
            try:
                with engine.lock:
                    self.respond(dict(engine.ensure(),protocol=2))
            except EngineError:self.respond(dict(ok=True,needsSetup=True,protocol=2))
        elif self.path=='/progress':self.respond(progress)
        else:self.reject('页面不存在',404)

    def do_POST(self):
        if self.path=='/api/go':return super().do_POST()
        if not self.local():return
        if self.path!='/api/config' or self.headers.get('Origin')!=URL:return self.reject('仅限本机设置',403)
        size=self.headers.get('Content-Length','')
        if (not size.isdigit() or len(size)>5 or not 0<int(size)<=16384 or
            'Transfer-Encoding' in self.headers or self.headers.get_content_type()!='application/json'):
            return self.reject('无效请求')
        try:
            data=json.loads(self.rfile.read(int(size)))
            action=data['action']
            if action=='install':result=install(data)
            elif action=='quit':
                if install_lock.locked():raise Illegal('请等待安装完成')
                self.respond(dict(ok=True))
                threading.Thread(target=self.server.shutdown).start()
                return
            elif action=='discover':
                choices=discover([STORE,STORE/('cpu-'+BUNDLE['cpu.zip'][1][:12])],search_path='')
                # The local preview can reuse the previous portable installation.
                sibling=HERE.parents[2]/'v0.11'/'StoneSide'/'engine'
                if HERE.parent.name=='helper' and sibling.is_dir():
                    for key,paths in discover([sibling],search_path='').items():
                        choices[key].extend(paths)
                other=discover()
                for key,paths in choices.items():
                    paths.extend(x for x in other[key] if x not in paths)
                    options.ALLOWED[key].update(paths)
                result=dict(ok=True,choices=choices)
            else:result=engine.configure(data)
            self.respond(result)
        except (Illegal,EngineError) as e:self.reject(str(e))
        except Exception:self.reject('操作失败，请检查文件和本机日志。')

if __name__=='__main__':
    show='--no-browser' not in sys.argv
    try:app=server.TableServer(('127.0.0.1',18766),Helper)
    except OSError:
        if show:webbrowser.open(URL+'/')
        sys.exit(1)
    with app:
        if show:webbrowser.open(URL+'/')
        try:app.serve_forever()
        finally:engine.close()
