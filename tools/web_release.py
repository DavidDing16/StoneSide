"""Build the public site and a Windows x64 companion, keeping local tools outside site/."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import zipfile
from package import deps, fetch, root, build

def release(out,cache,models):
    out.mkdir(parents=True,exist_ok=True)
    site=out/'site'
    site.mkdir(exist_ok=True)
    build(site/'index.html',online=True,human_model=fetch(models,'human.bin.gz'))
    (site/'.nojekyll').touch()
    shutil.copyfile(fetch(models,'g170b10.txt.gz'),site/'g170b10.dat')
    shutil.copyfile(root/'LICENSE',site/'LICENSE.txt')
    shutil.copytree(root/'legal',site/'legal',dirs_exist_ok=True)
    helper=out/'helper'
    eng=helper/'engine'
    eng.mkdir(parents=True,exist_ok=True)
    shutil.copytree(root/'legal',helper/'legal',dirs_exist_ok=True)
    shutil.copyfile(root/'LICENSE',helper/'LICENSE.txt')
    for name in ('helper.py','helper.html','discover.py','options.py','native.cfg','style.py','server.py'):
        shutil.copyfile(root/'engine'/name,eng/name)
    (eng/'downloads.json').write_text(json.dumps({k:deps[k] for k in ('cpu.zip','g170b10.txt.gz','human.bin.gz')}),'ascii')
    (eng/'external.flag').touch()
    shutil.copyfile(root/'assets/StoneSide.ico',helper/'StoneSide.ico')
    with zipfile.ZipFile(fetch(cache,'python.zip')) as z:z.extractall(helper/'py')
    (helper/'py/python313._pth').write_text('python313.zip\n.\n../engine\n','ascii')
    (helper/'run.cmd').write_text('@echo off\ncd /d "%~dp0"\n"py\\python.exe" -B "engine\\helper.py" %*\n','ascii')
    shutil.copyfile(root/'tools/preview.py',out/'preview.py')
    (out/'play.cmd').write_text('@echo off\ncd /d "%~dp0"\n"helper\\py\\python.exe" -B preview.py\nif errorlevel 1 pause\n','ascii')
    with tempfile.TemporaryDirectory(dir=out) as directory:
        tmp=Path(directory)
        with zipfile.ZipFile(fetch(cache,'nsis.zip')) as z:z.extractall(tmp)
        files=sorted(p.relative_to(helper) for p in helper.rglob('*') if p.is_file())
        dirs=sorted(set(p.parent for p in files))
        lines=[f'Delete "$INSTDIR\\{p}"' for p in files]
        lines.extend(f'RMDir "$INSTDIR\\{d}"' for d in reversed(dirs) if d.parts)
        (tmp/'remove.nsh').write_text('\n'.join(lines)+'\n','utf-8-sig')
        shutil.copyfile(root/'tools/helper.nsi',tmp/'helper.nsi')
        subprocess.run([str(tmp/'nsis-3.11/makensis.exe'),'/V2','/INPUTCHARSET','UTF8','helper.nsi'],cwd=tmp,check=True)
        shutil.copyfile(tmp/'StoneSide-Helper-x64.exe',site/'StoneSide-Helper-x64.exe')
    archive=out/'StoneSide-Web-0.2.zip'
    with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED) as z:
        for f in sorted(site.rglob('*')):
            if f.is_file():z.write(f,f.relative_to(site))
    checks=[site/'StoneSide-Helper-x64.exe',archive]
    (out/'SHA256SUMS.txt').write_text(''.join(hashlib.sha256(f.read_bytes()).hexdigest()+'  '+f.relative_to(out).as_posix()+'\n' for f in checks),'ascii')
    print('site',sum(p.stat().st_size for p in site.rglob('*') if p.is_file()),'bytes')
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--out',type=Path,default=root/'out/web-0.2')
    parser.add_argument('--cache',type=Path,default=root/'cache')
    parser.add_argument('--models',type=Path)
    args=parser.parse_args()
    release(args.out.resolve(),args.cache.resolve(),(args.models or args.cache).resolve())
