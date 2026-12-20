"""Build the complete offline game from local files using the standard library."""
from pathlib import Path
import sys,base64,json,re
root=Path(__file__).resolve().parents[1]
def read(p):return p.read_text(encoding='utf8')
def bundle(f):
    mime={'.webp':'image/webp','.wav':'audio/wav','.mp3':'audio/mpeg'}[f.suffix]
    return 'data:'+mime+';base64,'+base64.b64encode(f.read_bytes()).decode('ascii')
def script(text,key):
    assert not re.search('</script',text,re.I)
    return '<script id="'+key+'">\n'+text+'\n</script>\n'
def build(dst):
    web=root/'web'
    a=root/'assets'
    assets={f.stem:bundle(f) for f in sorted((a/'art').glob('*.webp'))}
    for f in sorted((a/'sound').rglob('*')):
        if f.is_file():
            prefix='key' if f.parent.name=='piano' else 'bgm' if f.suffix=='.mp3' else ''
            assets[prefix+f.stem]=bundle(f)
    guides=json.loads(read(root/'tools/mandarin/readings.json'))
    voices={}
    for role in json.loads(read(a/'voice/cast.json')):
        assert role in assets or 'live'+role in assets or (role=='snow' and all(k in assets for k in ['keysnow','newsnow','liveSnow']))
        book=json.loads(read(a/'voice'/(role+'.json')))
        if set(book)!=set(guides[role]):raise ValueError('Check pronunciation keys for '+role)
        for code,entry in book.items():
            ref,syllables=guides[role][code]
            if ref!=entry[1] or len(ref)!=len(syllables.split()):
                raise ValueError('Check Mandarin pronunciation for '+role+'/'+code)
            entry.append(bundle(a/'voice'/role/(code+'.mp3')))
        voices[role]=book
    js=lambda obj:json.dumps(obj,ensure_ascii=False,separators=(',',':'))
    css='stage play book final portraits desktop'.split()
    scripts='stage cast motion portraits board play reading companion book review sgf theatre main'.split()
    page=read(web/'stage.html').replace('/*STYLE*/','\n'.join(read(web/(n+'.css')) for n in css))
    page=page.replace('<!--BUNDLE-->',script(read(root/'rules/baygo.js'),'short')+
        script(read(root/'rules/fullgo.js'),'full')+
        script('const art='+js(assets)+';\nconst voices='+js(voices)+';','local')+
        script('\n'.join(read(web/(n+'.js')) for n in scripts),'game'))
    dst.parent.mkdir(parents=True,exist_ok=True)
    dst.write_text(page,encoding='utf8')
    print(dst.name,len(page),'characters,',len(voices),'companions,',sum(map(len,voices.values())),'clips')
if __name__=='__main__':build(Path(sys.argv[1]) if sys.argv[1:] else root/'out/留一手.html')

