"""Build the complete offline game from local files using the standard library."""
from pathlib import Path
import sys,base64,json,re,shutil,hashlib
root=Path(__file__).resolve().parents[1]
def read(p):return p.read_text(encoding='utf8')
def bundle(f):
    mime={'.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg'}[f.suffix]
    return 'data:'+mime+';base64,'+base64.b64encode(f.read_bytes()).decode('ascii')
def script(text,key):
    assert not re.search('</script',text,re.I)
    return '<script id="'+key+'">\n'+text+'\n</script>\n'
def build(dst,online=False,human_model=None,*,human_assets=None):
    dst.parent.mkdir(parents=True,exist_ok=True)
    def resource(f):
        if not online:return bundle(f)
        # Keep URLs relative to index.html (including GitHub project pages).
        rel=f.relative_to(root)
        stamp=hashlib.sha256(f.read_bytes()).hexdigest()[:12]
        target=dst.parent/rel.with_name(f.stem+'.'+stamp+f.suffix)
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(f,target)
        return target.relative_to(dst.parent).as_posix()
    web=root/'web'
    a=root/'assets'
    cast=json.loads(read(a/'voice/cast.json'))
    art_keys=set('logo bay bus cafe dawn fringe grove park room teaStand baixiStory gemStory deepStory liveSnow'.split())
    for role in cast:
        art_keys.update(('key'+role,'new'+role))
        if role!='snow':art_keys.add('live'+role)
    assets={key:resource(a/'art'/(key+'.webp')) for key in sorted(art_keys)}
    for f in sorted((a/'sound').rglob('*')):
        if f.is_file():
            prefix='key' if f.parent.name=='piano' else 'bgm' if f.suffix=='.mp3' else ''
            assets[prefix+f.stem]=resource(f)
    guides=json.loads(read(root/'tools/mandarin/readings.json'))
    voices={}
    for role in cast:
        assert role in assets or 'live'+role in assets or (role=='snow' and all(k in assets for k in ['keysnow','newsnow','liveSnow']))
        book=json.loads(read(a/'voice'/(role+'.json')))
        if set(book)!=set(guides[role]):raise ValueError('Check pronunciation keys for '+role)
        for code,entry in book.items():
            ref,syllables=guides[role][code]
            if ref!=entry[1] or len(ref)!=len(syllables.split()):
                raise ValueError('Check Mandarin pronunciation for '+role+'/'+code)
            entry.append(resource(a/'voice'/role/(code+'.mp3')))
        voices[role]=book
    extra=json.loads(read(a/'voice/baixi.json'))
    for code,(pose,line) in extra.items():
        assert code.startswith('bx') and code not in voices['snow'] and line
        voices['snow'][code]=[pose,line,resource(a/'voice/baixi'/(code+'.mp3'))]
    for role,book in voices.items():
        if set(book)!=set(voices['snow']):raise ValueError('Incomplete reactions for '+role)
    js=lambda obj:json.dumps(obj,ensure_ascii=False,separators=(',',':'))
    css='stage play book final portraits desktop baixi life album'.split()
    scripts='stage cast motion portraits board play reading companion corner events joseki baixi-core baixi book review sgf theatre chase tesuji variations life keepsake archive transfer souvenir album suitcase main'.split()
    if online:
        # Only the worker needs the 8 MB inference payload. Keep the rules and
        # ladder reader on the UI thread for immediate board interactions.
        pieces=root/'rules/full'
        net=read(pieces/'network.js')
        ladder=net[net.index('function ladder('):net.index('function staticFeatures(')]
        core=read(pieces/'rules.js')+ladder+read(pieces/'tactics.js')
        core+='\nglobal.FullGo=Object.freeze({empty,coord,play,group,score,legal,tactics})})(globalThis)'
        if human_model or human_assets:
            if human_assets:
                # Local iterations can reuse a verified package without rebuilding the model.
                folder=dst.parent/'human'
                if folder.resolve()!=human_assets.resolve():
                    shutil.copytree(human_assets,folder,dirs_exist_ok=True)
                def cached(stem):
                    f,=human_assets.glob(stem+'.*.js')
                    return 'human/'+f.name
                rank,worker=cached('play'),cached('normal')
            else:
                from human_assets import package
                rank,worker=package(dst.parent,human_model)
            css.append('human')
            scripts.insert(-1,'human')
        else:
            rank,worker=None,resource(root/'rules/fullgo.js')
        mode='const online=true, rankURL='+js(rank)+', workerModel='+js(worker)+';'
        css.append('online')
        scripts.insert(-1,'online')
        scripts.insert(-1,'community')
        scripts.insert(-1,'usage')
    else:
        core=read(root/'rules/fullgo.js')
        mode='const online=false, rankURL=null;'
    def source(name):
        code=read(web/(name+'.js'))
        # Keep line numbers, comments and multiline strings intact. Avoid a
        # separate JS toolchain in the Windows installer and the cloud build.
        if online and '`' not in code and '\\\n' not in code:
            code=re.sub(r'^ +','',code,flags=re.M)
        return code
    page=read(web/'stage.html').replace('/*STYLE*/','\n'.join(read(web/(n+'.css')) for n in css))
    page=page.replace('<!--BUNDLE-->',script(read(root/'rules/baygo.js'),'short')+
        script(core,'full')+
        script(mode+'const art='+js(assets)+';\nconst voices='+js(voices)+';','local')+
        script('\n'.join(map(source,scripts)),'game'))
    # Keep the browser artifact identical on Windows and Linux.
    dst.write_text(page,encoding='utf8',newline='\n')
    print(dst.name,len(page),'characters,',len(voices),'companions,',sum(map(len,voices.values())),'clips')
if __name__=='__main__':build(Path(sys.argv[1]) if sys.argv[1:] else root/'out/留一手.html')

