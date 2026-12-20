"""Create a per-user Windows Installer package from the desktop payload."""
from pathlib import Path
from xml.etree.ElementTree import Element,SubElement as add,ElementTree
import uuid,sys,subprocess,tempfile,zipfile
from package import deps,fetch,root
deps['wix.zip']=('https://github.com/wixtoolset/wix3/releases/download/wix3141rtm/wix314-binaries.zip','6ac824e1642d6f7277d0ed7ea09411a508f6116ba6fae0aa5f2c7daa2ff43d31')
upgrade='C46BAAEF-24AC-41FD-8F53-B72B6A3F4655'

def create(folder,out,cache):
    folder=folder.resolve()
    with tempfile.TemporaryDirectory(dir=out) as scratch:
        temp=Path(scratch).resolve()
        with zipfile.ZipFile(fetch(cache,'wix.zip')) as z:z.extractall(temp/'bin')
        wx=Element('Wix',xmlns='http://schemas.microsoft.com/wix/2006/wi')
        product=add(wx,'Product',Id='*',Name='留一手',Language='2052',Codepage='936',Version='0.11.0',
                    Manufacturer='OneMove Contributors',UpgradeCode=upgrade)
        add(product,'Package',InstallerVersion='500',InstallScope='perUser',Compressed='yes',SummaryCodepage='936')
        add(product,'MajorUpgrade',DowngradeErrorMessage='已安装更新版本。')
        add(product,'MediaTemplate',EmbedCab='yes',CompressionLevel='medium')
        add(product,'Icon',Id='StoneSide.ico',SourceFile=str(folder/'StoneSide.ico'))
        add(product,'Property',Id='ARPPRODUCTICON',Value='StoneSide.ico')
        target=add(product,'Directory',Id='TARGETDIR',Name='SourceDir')
        add(target,'Directory',Id='DesktopFolder')
        add(target,'Directory',Id='ProgramMenuFolder')
        local=add(target,'Directory',Id='LocalAppDataFolder')
        programs=add(local,'Directory',Id='ProgramsDir',Name='Programs')
        dest=add(programs,'Directory',Id='INSTALLFOLDER',Name='StoneSide')
        feature=add(product,'Feature',Id='Game',Title='留一手',Level='1',Absent='disallow')
        allfiles=sorted(p.relative_to(folder) for p in folder.rglob('*') if p.is_file())
        directories={Path():dest}
        for idx,d in enumerate(sorted({p.parent for p in allfiles})):
            if d.parts:directories[d]=add(directories[d.parent],'Directory',Id=f'D{idx}',Name=d.name)
        for i,f in enumerate(allfiles):
            gid=str(uuid.uuid5(uuid.UUID(upgrade),f.as_posix())).upper()
            comp=add(directories[f.parent],'Component',Id='C'+str(i),Guid=gid,Win64='yes')
            add(feature,'ComponentRef',Id='C'+str(i))
            fid={'py/python.exe':'PythonExe','engine/server.py':'Server'}.get(f.as_posix(),'F'+str(i))
            add(comp,'File',Id=fid,Name=f.name,Source=str(folder/f))
            add(comp,'RegistryValue',Root='HKCU',Key='Software\\StoneSide\\Files',Name=gid,Type='integer',Value='1',KeyPath='yes')
            if fid=='PythonExe':
                for place in ('DesktopFolder','ProgramMenuFolder'):
                    add(comp,'Shortcut',Id=place+'Link',Directory=place,Name='留一手',
                        Target='[#PythonExe]',Arguments='-B "[#Server]"',WorkingDirectory='INSTALLFOLDER',Icon='StoneSide.ico')
        add(product,'UIRef',Id='WixUI_Minimal')
        license=(root/'LICENSE').read_text(encoding='ascii').replace('\n','\\par\n')
        (temp/'license.rtf').write_text(r'{\rtf1\ansi\deff0{\fonttbl{\f0 Segoe UI;}}\f0\fs18 '+license+'}',encoding='ascii')
        add(product,'WixVariable',Id='WixUILicenseRtf',Value='license.rtf')
        ElementTree(wx).write(temp/'game.wxs',encoding='utf-8',xml_declaration=True)
        subprocess.run([str(temp/'bin/candle.exe'),'-nologo','-arch','x64','game.wxs'],cwd=temp,check=True)
        name='StoneSide-x64.msi'
        subprocess.run([str(temp/'bin/light.exe'),'-nologo','-sval','-spdb','-ext','WixUIExtension',
                        '-cultures:zh-cn','-out',name,'game.wixobj'],cwd=temp,check=True)
        import shutil
        staging=out/(name+'.part')
        shutil.copyfile(temp/name,staging)
        staging.replace(out/name)
        print(name,(out/name).stat().st_size)
if __name__=='__main__':
    out=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'out'
    cache=Path(sys.argv[2]).resolve() if len(sys.argv)>2 else root/'cache'
    create(out/'StoneSide',out,cache)

