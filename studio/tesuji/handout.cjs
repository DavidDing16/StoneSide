// Produce a single offline study sheet with the game's palette and stone renderer.
// Only 9x9 windows, legal local steps and computed liberty counts leave the reader.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const {example,play}=require('./examples.cjs'),{game}=require('./cases.cjs'),{proof}=require('./proof.cjs')
const F=require('../../rules/fullgo.js'),T=require('../../web/tesuji.js')

const read=(f)=>fs.readFileSync(path.join(__dirname,f),'utf8')
const exercise=sequence=>{
  const {g,start,anchor}=example(sequence)
  const row=g.moves.flatMap((_,i)=>T.at(F,g,i+1))
  assert.equal(row.length,1)
  if(row[0].kind==='butterfly')assert.deepEqual(g.moves.slice(row[0].ply),solved.line)
  return {g,start,end:row[0].ply,anchor,kind:row[0].kind}
}
function excerpt({g,start,end,anchor,kind},title,chapter,x,y,tips,extra=0){
  const {n,h}=g,coord=i=>F.coord(n,i)
  const points=Array.from({length:81},(_,i)=>(y+Math.floor(i/9))*n+x+i%9)
  const index=i=>{
    const k=points.indexOf(i)
    assert(k>=0,'Crop loses evidence in '+title+' '+coord(i))
    return k
  }
  const frames=[],marked={}
  for(let i=start-1;i<=end+extra;i++){
    const j=i-start+1,b=h[i],target=F.group(b,anchor),point=g.moves[i-1]
    if(j)marked[index(point)]=j
    const last=j?index(point):-1
    for(const m of Object.keys(marked))if(!b[points[m]])delete marked[m]
    const cells=points.map(p=>b[p]).join('')
    const cue=j?(i%2?'黑 ':'白 ')+coord(point):'起始局面'
    const count=target.libs.length
    const removed=j?g.loss[i-1].filter(p=>points.includes(p)).map(index):[]
    frames.push({cells,last,marked:{...marked},cue,count,removed,libs:target.libs.map(index),
      tips:tips[j]||tips.default,liberties:target.libs.map(coord).sort().join('、')})
  }
  return {title,chapter,start:chapter>1?start:1,hit:end-start+1,kind,source:g.source,
    n,x,y,frames,anchor:index(anchor),target:(h[start-1][anchor]===1?'黑':'白')+' '+coord(anchor)}
}
const fetchMissing=process.argv.includes('--fetch')
const real=id=>game(id,fetchMissing)
const solved=proof('exercise')
function study(id,title,y){
  const {g,anchor}=real(id),{ply,line,counts}=proof(id)
  // Discard the actual future before inserting the proof's hypothetical line.
  const trial={n:19,h:g.h.slice(0,ply+1),moves:g.moves.slice(0,ply),loss:g.loss.slice(0,ply)}
  for(const move of line)play(trial,move)
  assert(trial.loss.at(-1).includes(anchor)&&trial.loss.at(-1).length===6)
  const [a,b,c,d]=line.map(i=>F.coord(19,i))
  return excerpt({g:trial,anchor,start:ply+1,end:ply+line.length},title,4,10,y,[
    (ply===g.moves.length?'原谱到这里结束。':'实战白棋下一手走在别处。')+'从这里另摆，试着救这串只有一气的白三子。',
    '如果白在 '+a+' 接回，三子变成五子，有了两口气。',
    '黑挡在 '+b+'，只留最边上的 '+c+' 一口气。',
    '白沿着一路长，黑还能从 '+d+' 紧最后一气。',
    '黑提掉白六子。把白的 '+counts.firstMoves+' 种合法首应逐一换过，黑都有办法在自己两手内提走原来三子。'
  ])
}
const examples=[
  excerpt(exercise('ambnu'),'两扳长一气',0,0,0,[
    '盯住 D7 的黑棋。它连着两颗同伴，只有 D8 和 E8 两口气。',
    '黑从左边扳。C8 和 D7 隔着斜角，还没连成一串。',
    '白从外面挡，黑棋原来的两口气都还在。',
    '黑从另一边再扳。棋盘上多了两颗黑子，原来三子仍只有两口气。',
    '白也在外面挡。下一手选 D8 或 E8，气数会怎样变？',
    '黑在 D8 接回。旧气 D8 用掉了，却多出 C9 和 D9，算上 E8，正好多一口气。'
  ]),
  excerpt(exercise('asbtumvndlerst'),'黄莺扑蝶',1,0,0,[
    '还是同一局面。换个应法，看看白棋怎样利用最边上的一线。',
    '黑先扳 C8。白可以从外面挡，也可以走到一路。',
    '白点 D9，没有直接紧气，抢的是黑棋接回后的出路。',
    '黑又从另一边扳。白下一手该跟着挡，还是继续走一路？',
    '白并到 E9。两颗白子看似送吃，却占住了黑棋接回来后原本能得到的两口气。',
    '黑在 D8 接回，暂时有三气。留意 B8 还空着。',
    '白从这一侧挡在 B8，把黑棋压回两气。',
    '黑再从 E8 接起另一边，气数暂时回到三。',
    '白从另一侧挡在 G8。现在黑只有 C9 和 F9 两口气。',
    '黑走 C9，反过来打吃一路白子。白还可以先紧一气。',
    '白到 B9。黑只剩最后一口气，恰好也是白两子的最后一口气。',
    '黑从 F9 提走白两子。空出来的 D9 和 E9 彼此相连。',
    '白从 G9 封住。两口气连在一起，黑还没有做出两个眼。',
    '试让黑棋填 D9，只剩 E9 一口气。填另一边也会留下相同问题。',
    '白在 E9 提掉黑十子。从第 4 手后另试黑的 '+solved.counts.firstMoves+' 种合法首应，白都有办法在自己六手内提掉目标串。'
  ],10),
  excerpt(real('go2006'),'中韩擂台赛 · 2006',2,1,10,[
    '数一数 G3 这串白棋。除了边上的 F2、G2，还有高处的 G6、H5 两口气。',
    '白扳 H2。此时白棋原来的六子还没接上这颗子。',
    '黑点入 G1，先占白棋接回后的出路。',
    '白在 E2 再扳。两端都扳到了，中央白串仍有四气。',
    '黑并到 F1，走出了黄莺扑蝶。白仍有四气，不能凭这个形状判白死。再看七手。',
    '白没有马上接回，而是沿着一路走到 H1。',
    '黑在 J2 挡住一侧。注意白棋高处的两口气。',
    '白又沿一路走 E1。黑在一路的两子现在只有 F2 和 G2 两气。',
    '黑从 J1 封住白 H1 旁边的空位。',
    '白在 G2 接上，黑的一路两子只剩 F2 一气。',
    '黑紧住外气 H5，白还剩 F2 和 G6 两气。',
    '白从 F2 提走一路黑两子。这盘棋到第 140 手白中盘胜，局部手筋和全局胜负应分开看。'
  ],7),
  excerpt(real('hon77'),'本因坊战 · 2020',2,10,0,{
    default:'盯住 Q17 的黑三子。双方都在边上应对，原来的两口气一直没变。',
    5:'黑接回 Q18 的这一刻，Q17 原来的三子变为五子，气从两口变三口。'
  }),
  excerpt(real('jud45'),'十段战 · 2006',2,10,4,{
    default:'白先在二路扳。这里的三颗白子只有两口气，全在二路。',
    4:'黑在 T10、T11 一路点并，完成黄莺扑蝶。白在别处没有额外的气。',
    5:'白往外走，原来三子的气数还没变。',
    6:'黑紧住 S11，只剩 S10 一口气。实战到这里结束，黑还没提子。可以另摆，试试白能不能逃。'
  },2),
  excerpt(real('cj83'),'中日围棋交流 · 1983',2,10,3,{
    default:'贴着右边的白三子只有两口气。黑棋的应手都在最边一线。',
    4:'黑从 T12 并至 T13，这段四手与黄莺扑蝶相符。还不能据此判定整块死活。',
    5:'白在 O11 落子。这里盯着的三子依然只有两气。',
    6:'黑走 S13，把白三子紧到最后一气。实战白棋下一手走在别处，这里可以另摆。'
  },2),
  excerpt(real('ot70'),'大手合 · 1970',2,10,10,{
    default:'这一次黑棋从右边的另一头开始扳。注意 R5 一串的空位。',
    5:'黑在 S4 接回，正好多出一口气。再看三手，长气以后就安全吗？',
    6:'白在一路走 T6，盯住黑在 S6 扳出的单子。',
    7:'黑在 T5 落子，和 R5 这串棋还没有连上。',
    8:'白在 S5 提掉了黑 S6，R5 又回到两气。多一口气和逃出整串棋是两件事。'
  },3),
  excerpt(real('oza71'),'相同落点，棋形不同 · 2023',3,0,4,{
    default:'围着 C10 看一圈。B10 和 B11 在开始时就已有棋子，C10 和 C11 也不同色。',
    4:'白走二路、黑在一路并，两次落点很像黄莺扑蝶。原先的棋形不对，棋伴不报这个名字。'
  }),
  excerpt(real('fm33'),'接回后仍是六气 · 2022',3,10,10,{
    default:'Q3 这一串已有六气，P3 为空。看看接下来五个落点。',
    5:'落点依次像扳、挡、扳、挡、接。Q3 这串实数仍是六气，不能说它长了一气。'
  }),
  excerpt(real('kis49'),'有加气，但只有两子 · 2024',3,10,0,{
    default:'这段棋和 2020 年本因坊战的五个落点完全相同，差别藏在 Q17 这串棋里。',
    5:'这里的气也从两口增至三口，但起初只连着两子。当前只收三子的典型例，保留这个边界情况。'
  }),
  excerpt(real('jud11'),'有点入，没有并 · 1971',3,0,6,{
    default:'黑在 B8 扳，白可从 A9 点入。还没看到另一头的扳与一路并。',
    2:'棋谱到此结束。即使能想出后续应手，也不能把没下出的两手记作实战。'
  }),
  study('jud45','十段战 · 从第 161 手后另摆',4),
  study('cj83','中日交流 · 从第 115 手后另摆',3)
]
const board=read('../../web/board.js').split('const opposite=')[0]
const css=read('../../web/stage.css').split('\n').find(line=>line.startsWith(':root'))
const records=examples.filter(x=>x.source).map(({title,source,start,frames})=>
  `<li><a href="${source}">${title}　${start}–${start+frames.length-2} 手</a></li>`).join('')
const markup=`<!doctype html><html lang="zh-Hans"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>两扳之后，多了一口气吗？· 留一手</title>
<style>${css}\n${read('handout.css')}</style>
<header><span class="stamp">留<br>一手</span><h1>两扳之后，多了一口气吗？</h1><a href="#sources">核对证据</a></header>
<main><nav aria-label="棋例分组">
<button>两扳长一气</button><button>黄莺扑蝶</button><button>实战</button><button>反例</button><button>推演</button></nav>
<section class="study">
<div class="page">
 <canvas width="1000" height="1000" aria-label="局部棋盘" role="img"></canvas>
 <small class="legend"><i></i> 目标棋串　 <i></i> 这串棋的气　 数字按本段编号</small>
</div>
<article>
 <div class="menu"><h2 id="title"></h2><select id="pick" aria-label="切换棋例"></select></div>
 <div class="reading" aria-live="polite" aria-atomic="true"><div class="topline"><span id="location"></span><strong id="count"></strong></div>
 <p id="why"></p><p id="holes"></p></div>
 <div class="steps"><label for="step" id="progress"></label><input id="step" type="range" min="0"></div>
 <div class="controls"><button id="start">起点</button><button id="prev">上一手</button><button id="next">下一手</button><button id="end">结尾</button></div>
 <button id="compare"></button>
</article></section>
<section id="sources">
 <h2>这次看到了什么</h2>
 <p>在 CWI 收录的 91,073 盘可重放棋谱里，只看落点能找到 10 段一路点并、172 段外挡后接回。核对两边棋子、整串棋的气和实际手顺后，留下 <b>2 段黄莺扑蝶</b> 和 <b>14 段三子两扳长一气</b>。这组数字说明形状少见，不能当作识别准确率。</p>
 <p>前两页是同一局面的两条自拟变化。实战和反例只截取原局九路宽的窗口，棋盘粗边表示真正的边线。每手都在完整棋盘上按本作棋规重新摆过。青点标出目标一串的全部气，每个空位只数一次。虚线圈标出刚刚被提走的棋子。</p>
 <p>中韩擂台赛一例另按当年报道选取，报道明确提到黄莺扑蝶。十段战与中日交流两例由程序按实战手顺找到，仍待棋手复核。</p>
 <p>“推演”页从两盘实战的指定位置另摆。每轮都检查了防守方全盘所有合法落点和停一手，逐一找出能实际提走目标串的应手。结论只适用于这几个起点。多一口外气，或者换一个次序，都要重算。</p>
 <details><summary>核对九段实战的原谱和手数</summary><ul>${records}</ul></details>
 <footer>
 <a href="https://www.tianqiweiqi.com/weiqi-koujue.html">棋理口诀</a>
 <a href="https://www.tianqiweiqi.com/huangyingpudie.html">手筋图解</a>
 <a href="https://www.sohu.com/a/498131612_495638">对杀变化</a>
 <a href="https://sports.sohu.com/20060210/n241762959.shtml">赛场报道</a>
 <a href="https://homepages.cwi.nl/~aeb/go/games/">CWI 棋谱库</a>
 </footer>
</section></main>
<script>'use strict'\n${board}\nconst samples=${JSON.stringify(examples).replace(/</g,'\\u003c')}\n${read('handout.js')}</script></html>`
const out=path.join(__dirname,'../../.proof/tesuji/handout.html')
fs.writeFileSync(out,markup)
console.log(examples.length,'studies',Buffer.byteLength(markup),'bytes',out)
