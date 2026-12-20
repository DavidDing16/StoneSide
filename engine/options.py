"""Desktop engine settings. Limit paths to saved, bundled, discovered or manually picked files."""
from pathlib import Path
import json, os, threading
HERE=Path(__file__).resolve().parent
HOME=Path(os.environ.get('ONEMOVE_HOME') or Path(os.environ.get('LOCALAPPDATA',Path.home()))/'OneMove')
EXTERNAL=(HERE/'external.flag').exists()
PREF=HOME/('external-engine.json' if EXTERNAL else 'engine.json')
DEFAULTS=dict(exe=str(HERE/'runtime'/'katago.exe'),network=str(HERE/'g170b10.txt.gz'),
              human=str(HERE/'human.bin.gz'),threads=4,visits=192)
FILES=('exe','network','human')
if EXTERNAL:DEFAULTS.update(dict.fromkeys(FILES,''))
ALLOWED={k:{DEFAULTS[k]} for k in FILES}
dialog=threading.Lock()

def load():
    opt=DEFAULTS.copy()
    try:
        changed=json.loads(PREF.read_text(encoding='utf8'))
        if isinstance(changed,dict):
            for k,v in changed.items():
                if k in FILES and isinstance(v,str) and (Path(v).is_absolute() or (k=='human' and not v)):
                    ALLOWED[k].add(v)
                    opt[k]=v
                if type(v) is int and (k=='threads' and 1<=v<=32 or k=='visits' and 16<=v<=2048):
                    opt[k]=v
    except (ValueError,OSError):pass
    return opt

def save(opt):
    temp=PREF.with_suffix('.tmp')
    temp.write_text(json.dumps({k:v for k,v in opt.items() if DEFAULTS[k]!=v},ensure_ascii=False),encoding='utf8')
    temp.replace(PREF)

def validate(opt):
    if not isinstance(opt,dict) or set(opt)!=set(DEFAULTS):raise ValueError('请完整填写设置')
    for k in FILES:
        if k=='human' and opt[k]=='':continue
        if opt[k]=='':raise ValueError('请先选择 KataGo 程序和常规模型')
        if not isinstance(opt[k],str) or opt[k] not in ALLOWED[k]:raise ValueError('请点「选择」指定文件')
        f=Path(opt[k])
        if not f.is_file():raise ValueError('找不到 '+f.name+'，请重新选择文件')
        if k=='exe' and not (f.name.lower().startswith('katago') and f.suffix.lower()=='.exe'):
            raise ValueError('请选择 KataGo 的可执行文件')
        if k!='exe' and f.suffix.lower() not in ('.gz','.bin','.txt'):raise ValueError('请选择 KataGo 模型文件')
    for k,l,u,msg in [('threads',1,32,'线程数'),('visits',16,2048,'搜索次数')]:
        if type(opt[k]) is not int or not l<=opt[k]<=u:raise ValueError(f'{msg}须为 {l} 至 {u} 的整数')

def pick(k):
    if k not in FILES or os.name!='nt':raise ValueError('文件选择仅适用于 Windows 安装版')
    if not dialog.acquire(False):raise ValueError('请先完成上一次选择')
    try:
        import ctypes as C
        from ctypes import wintypes as W
        class OFN(C.Structure):
            _fields_=[('size',W.DWORD),('owner',W.HWND),('instance',W.HINSTANCE),('filter',W.LPCWSTR),
                ('custom',W.LPWSTR),('maxCustom',W.DWORD),('index',W.DWORD),('file',W.LPWSTR),
                ('maxFile',W.DWORD),('fileTitle',W.LPWSTR),('maxTitle',W.DWORD),('folder',W.LPCWSTR),
                ('title',W.LPCWSTR),('flags',W.DWORD),('offset',W.WORD),('ext',W.WORD),('default',W.LPCWSTR),
                ('data',C.c_ssize_t),('hook',C.c_void_p),('template',W.LPCWSTR),('reserved',C.c_void_p),
                ('rsize',W.DWORD),('exFlags',W.DWORD)]
        buf=C.create_unicode_buffer(32768)
        o=OFN(size=C.sizeof(OFN),index=1,file=C.cast(buf,W.LPWSTR),maxFile=len(buf),flags=0x8180C,
              title={'exe':'选择可信的 KataGo 程序','human':'选择 Human SL 人类模型','network':'选择常规棋力模型'}[k],
              filter='KataGo\0katago*.exe\0\0' if k=='exe' else 'KataGo 权重\0*.gz;*.bin;*.txt\0\0')
        if not C.windll.comdlg32.GetOpenFileNameW(C.byref(o)):
            if C.windll.comdlg32.CommDlgExtendedError():raise ValueError('文件选择器启动失败')
            return None
        ALLOWED[k].add(buf.value)
        return buf.value
    finally:dialog.release()

