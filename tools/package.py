"""Build an offline Windows x64 installer. Download only missing build inputs."""
import argparse, hashlib, os, re, shutil, subprocess, sys, tempfile, urllib.request, zipfile
from pathlib import Path
from build import build,root
deps={
    'cpu.zip':('https://github.com/lightvector/KataGo/releases/download/v1.19.0/katago-v1.19.0-eigenavx2-windows-x64.zip','7588bd946392f8d7f6dc84bbf4420bcd03c6176bb31a2ca38e69db63a23a89ed'),
    'g170b10.txt.gz':('https://media.katagotraining.org/uploaded/networks/models/kata1/kata1-b10c128-s1141046784-d204142634.txt.gz','3d8a24697ba25fe4da39af4c2b6bd405907b0ad8295322f5a550fa2d8fe4a2f4'),
    'human.bin.gz':('https://github.com/lightvector/KataGo/releases/download/v1.15.0/b18c384nbt-humanv0.bin.gz','637746e44f0efe00ad1245a50aa9bbf0716efe364c43965ead97bd6835d84ab5'),
    'python.zip':('https://www.python.org/ftp/python/3.13.12/python-3.13.12-embed-amd64.zip','76f238f606250c87c6beac75dccd35ee99070a13490555936abb6cb64ecce3d0'),
    'nsis.zip':('https://github.com/tauri-apps/binary-releases/releases/download/nsis-3.11/nsis-3.11.zip','c7d27f780ddb6cffb4730138cd1591e841f4b7edb155856901cdf5f214394fa1')
}
def fetch(cache,key):
    cache.mkdir(parents=True,exist_ok=True)
    path=cache/key
    url,expected=deps[key]
    if not path.is_file():
        print('Downloading',key,flush=True)
        urllib.request.urlretrieve(url,path.with_suffix('.part'))
        path.with_suffix('.part').replace(path)
    if hashlib.sha256(path.read_bytes()).hexdigest()!=expected:
        raise ValueError('SHA-256 mismatch: '+key)
    return path

SOURCE_PARTS={'rules/puzzles/api.part','rules/puzzles/engine.part'}

def sources(out):
    with zipfile.ZipFile(out/'StoneSide-src.zip','w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
        for p in sorted(root.rglob('*')):
            r=p.relative_to(root)
            if p.is_symlink() or (p.suffix.lower()=='.txt' and 'key' in p.name.lower()):continue
            if r.parts[0] not in ('LICENSE','README.md','RANKS.md','.gitattributes','.gitignore','docs','engine','legal','assets','rules','web','tools','tests'):continue
            if not p.is_file() or '__pycache__' in r.parts or '.proof' in r.parts or 'runtime' in r.parts:continue
            if p.suffix not in ('','.md','.txt','.py','.c','.js','.html','.css','.nsi','.mp3','.ico','.webp','.jpg','.png','.json','.wav','.cfg','.csv','.cpp','.cjs') and r.as_posix() not in SOURCE_PARTS:continue
            if r.parts[0]=='engine' and p.suffix not in ('.py','.cfg') and p.name!='helper.html':continue
            if p.suffix=='.json' and r.parts[0]!='assets' and r.as_posix() not in ('tools/mandarin/readings.json','tools/mandarin/sound.json','tools/mandarin/contours.json'):continue
            if p.suffix not in ('.mp3','.webp','.jpg','.png','.ico','.wav') and re.search(rb'sk-[A-Za-z0-9_-]{32,}',p.read_bytes()):
                raise ValueError('Possible API credential in '+r.as_posix())
            z.write(p,str(Path('StoneSide')/r))

def checksums(out,names):
    sums=[hashlib.sha256((out/n).read_bytes()).hexdigest()+'  '+n for n in names]
    (out/'SHA256SUMS.txt').write_text('\n'.join(sums)+'\n',encoding='ascii')
    print(*sums,sep='\n')

def portable(game,out,client=False):
    prefix=Path('StoneSide-Client' if client else 'StoneSide')
    filename='StoneSide-Client-x64.zip' if client else 'StoneSide-portable-x64.zip'
    with zipfile.ZipFile(out/filename,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as z:
        if client:z.writestr('StoneSide-Client/engine/external.flag',b'')
        for f in sorted(game.rglob('*')):
            path=f.relative_to(game)
            if client and (path.parts[:2]==('engine','runtime') or path.as_posix() in ('engine/g170b10.txt.gz','engine/human.bin.gz')):continue
            if f.is_file():z.write(f,prefix/path)

def package(out,cache,eng,with_msi=False):
    out.mkdir(exist_ok=True,parents=True)
    sources(out)
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        tmp=Path(tmp)
        game=tmp/'StoneSide'
        game.mkdir()
        for key,folder in [('cpu.zip',game/'engine/runtime'),('python.zip',game/'py'),('nsis.zip',tmp)]:
            with zipfile.ZipFile(fetch(eng if key=='cpu.zip' else cache,key)) as z:z.extractall(folder)
        for key in ('g170b10.txt.gz','human.bin.gz'):shutil.copyfile(fetch(eng,key),game/'engine'/key)
        for f in (root/'engine').iterdir():
            if f.suffix in ('.py','.cfg') and f.name!='helper.py':shutil.copyfile(f,game/'engine'/f.name)
        for f in ['LICENSE','RANKS.md','README.md']:shutil.copyfile(root/f,game/f)
        shutil.copytree(root/'docs',game/'docs',ignore=shutil.ignore_patterns('*.sgf'))
        shutil.copytree(root/'legal',game/'legal')
        shutil.copyfile(root/'assets/StoneSide.ico',game/'StoneSide.ico')
        (game/'py/python313._pth').write_text('python313.zip\n.\n../engine\n',encoding='ascii')
        (game/'run.cmd').write_text('@echo off\ncd /d "%~dp0"\n".\\py\\python.exe" -B ".\\engine\\server.py" %*\nif errorlevel 1 pause\n',encoding='ascii')
        build(game/'留一手.html')
        files=sorted(p.relative_to(game) for p in game.rglob('*') if p.is_file())
        dirs=sorted({f.parent for f in files})
        put=[];remove=[]
        for d in dirs:
            folder='$INSTDIR'+(f'\\{d}' if d.parts else '')
            put.append(f'SetOutPath "{folder}"')
            for f in (f for f in files if f.parent==d):
                put.append(f'File "StoneSide\\{f}"')
                remove.append(f'Delete "$INSTDIR\\{f}"')
        put.append('SetOutPath "$INSTDIR"')
        remove.extend(f'RMDir "$INSTDIR\\{d}"' for d in reversed(dirs) if d.parts)
        for name,lines in [('files',put),('remove',remove)]:
            (tmp/(name+'.nsh')).write_text('\n'.join(lines)+'\n',encoding='utf-8-sig')
        shutil.copyfile(root/'tools/desktop.nsi',tmp/'desktop.nsi')
        subprocess.run([str(tmp/'nsis-3.11/makensis.exe'),'/V2','/INPUTCHARSET','UTF8','desktop.nsi'],cwd=tmp,check=True)
        shutil.copytree(game,out/'StoneSide',dirs_exist_ok=True)
        # New files inherit the release folder's permissions. Moving a file
        # out of a private temporary directory preserves its restrictive ACL.
        target=out/'StoneSide-Setup-x64.exe'
        staging=target.with_suffix('.exe.part')
        shutil.copyfile(tmp/target.name,staging)
        staging.replace(target)
        names=['StoneSide-Setup-x64.exe','StoneSide-Client-x64.zip','StoneSide-portable-x64.zip','StoneSide-src.zip']
        portable(game,out)
        portable(game,out,client=True)
        if with_msi:
            from msi import create
            create(game,out,cache)
            names.append('StoneSide-x64.msi')
    checksums(out,names)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--cache',type=Path,default=root/'cache')
    p.add_argument('--engine-cache',type=Path)
    p.add_argument('--out',type=Path,default=root/'out')
    p.add_argument('--msi',action='store_true')
    args=p.parse_args()
    package(args.out.resolve(),args.cache.resolve(),(args.engine_cache or args.cache).resolve(),args.msi)

