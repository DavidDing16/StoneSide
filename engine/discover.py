"""Look for local KataGo files. Discovery never runs programs or reads model contents."""
from itertools import islice
from pathlib import Path
import os
import re

SLOTS=('exe','network','human')
APPS=('katago','lizzie','lizgoban','katrain','sabaki','stoneside','onemove')
NESTED={'models','model','weights','networks','engine','engines','runtime','bin','katago','katago_models'}

def local(p):
    if not p.is_absolute() or str(p).startswith(('//','\\\\')):return False
    if os.name=='nt':
        import ctypes
        return ctypes.windll.kernel32.GetDriveTypeW(str(p.anchor)) in (2,3)
    return True

def children(p):
    if not local(p):return
    try:
        if p.is_symlink() or getattr(p,'is_junction',lambda:False)():return
        yield from islice(p.iterdir(),300)
    except OSError:
        return

def common_locations():
    home=Path.home()
    base=Path(__file__).resolve().parents[1]
    yield base
    yield home/'.katrain'
    folders=[base.parent,home,home/'Downloads',home/'Desktop']
    for k in ('ProgramFiles','ProgramFiles(x86)','LOCALAPPDATA','APPDATA','ProgramW6432'):
        if os.environ.get(k):folders.append(Path(os.environ[k]))
    if os.environ.get('LOCALAPPDATA'):folders.append(Path(os.environ['LOCALAPPDATA'])/'Programs')
    if os.name=='nt':
        import ctypes
        mask=ctypes.windll.kernel32.GetLogicalDrives()
        for i in range(2,26):
            if mask & (1<<i):folders.append(Path(chr(65+i)+':/'))
    for parent in dict.fromkeys(folders):
        for sub in children(parent):
            if sub.name.lower().startswith(APPS):yield sub

def classify(name):
    low=name.lower()
    if low.startswith('katago') and low.endswith('.exe') and not any(s in low for s in ('setup','install','updater')):return 'exe'
    if not low.endswith(('.bin.gz','.txt.gz','.bin','.txt')):return None
    if 'human' in low:return 'human'
    if low.endswith('.bin.gz') or re.match(r'^(kata|g\d|b\d|s\d|model|network|weights?|default|best)',low):
        return 'network'

def discover(roots=None,search_path=None):
    candidates={k:[] for k in SLOTS}
    scanned=set()
    def add(k,file):
        if k and len(candidates[k])<12 and file.is_file() and not file.is_symlink():
            name=str(file)
            if name not in candidates[k]:candidates[k].append(name)
    def visit(folder,depth):
        if folder in scanned or len(scanned)>=96:return
        scanned.add(folder)
        for p in children(folder):
            try:
                key=p.name.lower()
                if depth and (key in NESTED or key.startswith('katago')) and p.is_dir():
                    visit(p,depth-1)
                else:add(classify(key),p)
            except OSError:continue
    if search_path is None:search_path=os.environ.get('PATH','')
    for item in search_path.split(os.pathsep)[:96]:
        folder=Path(item.strip('" '))
        if not local(folder):continue
        try:
            exe=folder/'katago.exe'
            if exe.is_file():
                add('exe',exe)
                visit(folder,2)
        except OSError:continue
    for folder in common_locations() if roots is None else roots:
        visit(folder,3)
    return candidates
