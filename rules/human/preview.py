"""Build the experimental player separately, preserving 0.2 distribution and saved games."""
import sys,base64,tempfile,shutil
from pathlib import Path
here=Path(__file__).resolve().parent
root=here.parents[1]
sys.path.insert(0,str(root/'tools'))
from build import build,read
site=Path(sys.argv[1]).resolve()
player=Path(sys.argv[2]).resolve()
def adapt(page):
    def sub(a,b):
        nonlocal page
        if page.count(a)!=1:raise ValueError('Changed UI source: '+a)
        page=page.replace(a,b)
    sub('<title>留一手 · StoneSide</title>','<title>留一手 · 浏览器人类棋风实验</title>')
    sub('<script id="game">','<script id="game">\n'+read(here/'player.js'))
    page=page.replace('onemove.v1.','stoneside.humanlab.v1.')
    sub("level:localEngine?'4d':'1',two:false,...read","level:'human5',two:false,...read")
    sub('if(!localEngine)return rankURL&&cfg.n===19?[...humanRanks,...portableRanks]:portableRanks',"if(!localEngine)return cfg.n===19?[...humanRanks,...portableRanks]:portableRanks")
    sub("if(localEngine&&mode==='go')return withStyle","if(action==='move'&&humanMode(g))return humanMove(g)\n  if(localEngine&&mode==='go')return withStyle")
    sub("v==='quick'?'2':(localEngine?srv?.default:webLevel(k==='n'?v:startCfg.n))","v==='quick'?'2':((k==='n'?v:startCfg.n)===19?'human5':'1')")
    sub("case 'home':return home()","case 'research':return researchInfo()\n    case 'home':return home()")
    sub("online?bridgeBadge():'<div class=\"signature\">'+icon('wave')+' 灯下棋约</div>'","btn('人类棋风','wave','research','signature')")
    sub("online&&!quick&&!c.two?engineChoice()","!quick&&!c.two&&c.n===19?'<small>人类棋风使用本机浏览器计算，段位仅作选点参考。</small>'")
    sub(":'浏览器 · 轻量围棋引擎'",":humanMode(c)?'浏览器 · Human SL 人类棋风':'浏览器 · 轻量围棋引擎'")
    sub("localEngine?'KataGo':rankURL&&humanMode(g)?'人类棋风':'轻量引擎'","humanMode(g)?'人类棋风':localEngine?'KataGo':'轻量引擎'")
    sub("esc(labelFor(g)))+'　'","esc(labelFor(g))+(humanMode(g)&&lastHuman&&lastHuman.rank===Number(g.level.slice(5))?' · '+Math.round(lastHuman.calc)+' ms':''))+'　'")
    sub("online?(screen==='cover'?btn('对弈引擎','wave','bridge:settings','tile'):'')","screen==='cover'?btn('人类棋风','wave','research','tile')")
    sub('轻量引擎在浏览器内计算。连接本机助手并加载人类模型后，可选择段位和棋风。','19 路人类棋风使用浏览器运行 Human SL 模型，无需本机助手。')
    page=page.replace(":'便携版 · 内置轻量引擎'",":'人类棋风 · 19 路浏览器实验'")
    return page
def embedded():
    raw=read(site/'worker.js')
    raw=raw[:raw.index('if(browserWorker)importScripts')]+read(site/'features.js')+'\n'+raw[raw.index('const {empty,play,encode}'):]
    raw=raw.replace("if(calibrate)importScripts('normal.js','style.js')","")
    raw=raw[:raw.index('const bytes=')]+"""const bytes=async path=>{const v=payload[path];delete payload[path];return Uint8Array.fromBase64?Uint8Array.fromBase64(v):Uint8Array.from(atob(v),ch=>ch.charCodeAt(0))}\n"""+raw[raw.index('const now='):]
    prefix='let payload={'+','.join("'"+n+"':'"+base64.b64encode((site/n).read_bytes()).decode()+"'" for n in ('fast.wasm','simd.wasm','human.f16'))+'};\n'
    code=read(site/'normal.js')+'\n'+read(site/'style.js')+'\n'+raw
    assert '</script' not in code.lower()
    return '<script id="humanSource" type="text/plain">'+prefix+code+'</script>'
player.parent.mkdir(exist_ok=True,parents=True)
with tempfile.TemporaryDirectory(dir=player.parent) as temp:
    dest=Path(temp)/'game.html'
    build(dest)
    html=adapt(read(dest))
    with player.open('w',encoding='utf8',newline='\n') as fp:
        fp.write(html.split('</body>')[0])
        fp.write(embedded())
        fp.write('<script type="text/plain">'+read(root/'legal/HumanSL.txt')+'</script></body></html>')
    del html
if '--offline-only' not in sys.argv:
    build(site/'index.html',online=True)
    (site/'index.html').write_text(adapt(read(site/'index.html')),encoding='utf8')
    shutil.copytree(root/'legal',site/'legal',dirs_exist_ok=True)
print(player.name,player.stat().st_size)
