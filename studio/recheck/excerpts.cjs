// A single position and a short line, recomputed with full history.
// Never put raw games, player names or a corpus download in the public bundle.
const assert=require('node:assert/strict')
const F=require('../../rules/fullgo.js'),V=require('../../web/variations.js')
const Chase=require('../../web/chase.js'),Life=require('../../web/life.js')
const coord=i=>i<0?'-':F.coord(19,i)
const point=s=>{
  if(s==='-')return -1
  const x='ABCDEFGHJKLMNOPQRST'.indexOf(s[0]),y=19-Number(s.slice(1))
  assert(x>=0&&y>=0&&y<19&&Number.isInteger(y))
  return y*19+x
}
function excerpt(g,ply,anchor,options){
  const {title,chapter,kind,without=false,real=false,tips,compare,invalid,highlight}=options
  const read=kind&&Chase.at(F,g,ply).find(e=>e.kind===kind)
  if(kind)assert(read)
  const target=point(anchor),opening=g.moves.slice(0,ply)
  assert.equal(opening.length,ply)
  if(kind)assert.equal(read.target,target)
  if(without)opening[read.breakerPly-1]=-1
  const line=kind?(without?read.without:read.line):options.line?.split(' ').map(point)||[]
  const path=V.replay(F,19,[...opening,...line])
  const actual=g.moves.slice(ply,ply+line.length)
  if(real){
    assert(!without&&!invalid&&line.length)
    assert.deepEqual(line,actual)
    assert.deepEqual(path.h.at(-1),g.h[ply+line.length])
  }
  const start=path.h[ply],color=start[target]
  assert(color===1||color===2)
  const frames=[]
  let taken=false
  for(let j=0;j<=line.length;j++){
    const move=path.moves[ply+j-1],removed=j?path.loss[ply+j-1]:[],b=path.h[ply+j]
    if(removed.includes(target))taken=true
    const group=taken?null:F.group(b,target)
    if(group)assert.equal(b[target],color)
    const libs=group?.libs||[]
    frames.push({move,removed,libs,size:group?.stones.length||0})
  }
  if(invalid){
    const [s,expected]=invalid,x=point(s),b=path.h.at(-1)
    const a=F.play(b,x,1+(path.h.length-1)%2,path.h)
    assert(!a.ok);assert.equal(a.reason,expected)
    frames.push({...frames.at(-1),move:x,invalid:expected,removed:[]})
  }
  assert.equal(frames.length,options.steps+1,title)
  for(const k of Object.keys(tips))assert(+k>=0&&+k<frames.length)
  assert(tips[0]&&tips[options.steps])
  const end=frames.at(-1)
  if(options.capture){
    assert.equal(end.removed.length,options.capture);assert(taken)
  }else if('liberties' in options)assert.equal(end.libs.length,options.liberties)
  return {title,chapter,ply,anchor:target,color,id:g.id,source:g.source,start:start.join(''),frames,
    tips,compare,real,without,highlight:highlight?.map(point)||[]}
}
function library(){
  const out=[],fox=require('../chase/fox.cjs')
  const ids=['Hon-2016-1','Hon-2016-2','Hon-2016-3','Hon-2023-4','Kis-2016-2','Kis-2016-3','Kis-2021-3']
  const pro=new Map()
  for(const g of require('../positions.cjs').games())if(ids.includes(g.id))pro.set(g.id,g)
  const directed=['9k-b052f3a865e6','9k-ceb5af2b420b','9k-2000d5f38594']
  const first=['9k-000698814f15','9k-005b18395301']
  for(const rows of [fox.games('stairs',directed),fox.games('first',first)])for(const g of rows)pro.set(g.id,g)
  function add(key,id,ply,anchor,o){
    const entry=excerpt(pro.get(id),ply,anchor,o)
    out.push({...entry,key})
    return entry
  }
  add('run',directed[0],114,'D15',{
    title:'追到对角的十八子',chapter:'征子',kind:'ladder',real:true,steps:34,capture:18,
    tips:{0:'白 E15 打吃。黑 D15 只有一口气，往外长，能一直跑下去吗？',
      1:'黑 D14 长出一口气。白棋若放任它再长一手，就不一定追得上了。',
      2:'白 D13 又把它逼到只剩一口气。沿着这条斜线往右下看。',
      33:'黑 K6 长出后仍只剩一气。再看前面，有没有能接应的黑子？',
      34:'白 J6 提走十八子。从第 114 手开始，这 34 手追逐都在原谱里。'},
    compare:['escape','换一盘，看看白棋怎样跑出去']})
  add('escape',directed[2],33,'O3',{
    title:'跑到 C13 就不同了',chapter:'征子',kind:'escape',real:true,steps:41,liberties:4,
    tips:{0:'黑 N3 打吃。白 O3 也是一气。这一次，沿左上方向看看。',
      40:'白棋又只剩一口气了。看它下一手能接上哪一串。',
      41:'白 C13 接上后有四气。黑棋追不动了。脱征之后，仍要看周围的棋。'},
    compare:['run','回看白 J6 的征吃']})
  add('late','Kis-2021-3',130,'O14',{
    title:'J8 看得见，够得着吗',chapter:'征子',kind:'ladder',steps:18,capture:10,highlight:['J8'],
    tips:{0:'白 N14 打吃。金圈标出远处的黑 J8。试着让黑棋向它跑，这是另摆的变化。',
      17:'J8 已经很近了。数一数黑棋还剩几气，下一手轮到谁？',
      18:'白 J11 先提十子，J8 没来得及接应。棋子在征路附近，也可能慢一手。'},
    compare:['c4','看看真正起作用的引征子']})
  const group=[directed[1],73,'Q17']
  const c4=add('c4',...group,{
    title:'第 4 手的 C4',chapter:'引征',kind:'breaker',real:true,steps:47,liberties:3,highlight:['C4'],
    tips:{0:'黑 Q16 打吃。左下金圈是白第 4 手的 C4。它离得这么远，能帮上忙吗？',
      46:'白棋被逼到了 C5。下一手看左下角的 C4。',
      47:'白 120 在 C5 接上 C4，长到三气。点下面的对照，把白第 4 手改成停一手。'},
    compare:['bare','拿掉 C4，对照同一步']})
  const bare=add('bare',...group,{
    title:'如果白第 4 手停一手',chapter:'引征',kind:'breaker',without:true,steps:56,capture:30,highlight:['C4'],
    tips:{0:'让白第 4 手停一手，其余手顺重新摆到黑 Q16，仍然合法。白棋还有接应吗？',
      46:'这次 C4 空着。白 C5 再往前长，能开出几口气？',
      47:'同样是 C5，现在只剩两气。黑方还能继续打吃。',
      56:'这条变化里，黑 A2 提走三十子。C4 确实改变了征路，无法由此猜出白方当初的意图。'},
    compare:['c4','还原 C4，看实战同一步']})
  assert.deepEqual(c4.frames.map(f=>f.move),bare.frames.slice(0,48).map(f=>f.move))
  assert.equal(bare.frames[47].libs.length,2)
  assert.equal(c4.start[point('C4')],'2');assert.equal(bare.start[point('C4')],'0')
  add('snap',first[0],224,'L5',{
    title:'先送一子，再取四子',chapter:'倒扑',kind:'snapback',real:true,steps:2,capture:4,
    tips:{0:'白 J5。白 K6 只剩一气，旁边红圈里的黑棋也只有一气。黑棋敢提吗？',
      1:'黑 L6 提掉 K6 的白子。黑棋刚接成四子，唯一的气又落在 K6。',
      2:'白 K6 立即提走四子。回到原位时，盘上少了四颗黑子，局面已经不同。'},
    compare:['ko','也提一子，为什么这里不能回提']})
  add('ko','Hon-2016-1',132,'H8',{
    title:'原地回提，遇到劫',chapter:'倒扑',steps:1,invalid:['H7','ko'],
    tips:{0:'白 H8 刚提了 H7 的一颗黑子。白棋也只剩一气，黑棋能原处提回吗？',
      1:'红叉处不能立即落子。黑 H7 会使全盘重复。实战中黑棋先去别处找了劫材。'},
    compare:['threat','看实战如何隔两手再提']})
  add('threat','Hon-2016-1',132,'H8',{
    title:'先打劫材，再回来',chapter:'倒扑',real:true,line:'Q14 Q15 H7',steps:3,capture:1,
    tips:{0:'还是白 132 刚刚提劫的局面。这一次，沿原谱看接下来三手。',
      1:'黑 Q14 走在右边，留下一个应手。先不碰 H8。',
      2:'白 Q15 提子。对照一下右边的棋，局面已经改变。',
      3:'黑 135 终于能走 H7 提回。这是劫争。刚被提的 Q14 也能回提吗？'},
    compare:['suicide','再看右边的 Q14']})
  add('suicide','Hon-2016-1',133,'Q14',{
    title:'提掉一子，原处无气',chapter:'倒扑',line:'Q15',steps:2,invalid:['Q14','suicide'],
    tips:{0:'黑 133 在 Q14 找劫材。先看白棋提子，再试黑棋能不能回到原位。',
      1:'白 Q15 提掉了 Q14。看看围着这个空点的几串白棋，还有没有别的气。',
      2:'黑 Q14 提不掉任何白子，自己又无气，不能下。这里无须用劫争解释。'},
    compare:['snap','回看能真正倒扑的 K6']})
  add('again','Kis-2016-3',67,'K14',{
    title:'提四子之后又被提回',chapter:'倒扑',real:true,line:'J14 H14 J14',steps:3,
    tips:{0:'从黑 67 以后看。只看接下来的两手，很容易把这段棋认成一次干净的倒扑。',
      1:'白 J14 先提一子。轮到黑棋回到 H14。',
      2:'黑 H14 反提四子。但看黑棋自己的气，白方还有手段。',
      3:'白 J14 又能提回。为了避免漏看后续，当前识别器不会把它报成普通倒扑。'},
    compare:['snap','对照提四子之后站得住的实战']})
  add('joint',first[1],200,'J18',{
    title:'接成五子，还剩几气',chapter:'接不归',kind:'connect',real:true,steps:2,capture:5,
    tips:{0:'白 J19 紧气。黑 J18 这一串若接上右边的黑子，会多出一口气吗？',
      1:'黑 K19 把两边接上。五颗黑子只有 M19 一口气，白方可以马上提。',
      2:'白 M19 提走五子。接得上，但接回也留不住。'},
    compare:['join','换一盘，看看能接得住的棋']})
  add('join','Hon-2016-1',28,'R12',{
    title:'连上后，长到了三气',chapter:'接不归',line:'R13',real:true,steps:1,liberties:3,
    tips:{0:'白 Q12 打吃。黑 R12 只有一气。试着沿右边往上长。',
      1:'黑 R13 后有三口气。刚才同样是被打吃，这次却能解围。'},
    compare:['joint','回看接成五子的一气棋']})
  add('atari','Hon-2023-4',247,'B5',{
    title:'只看 A5 会漏掉什么',chapter:'接不归',line:'A5 A4',steps:2,
    tips:{0:'黑 B6 打吃。白 B5 若接在 A5，看上去还是逃不了。',
      1:'白 A5 之后仍然只有一气，黑可以走 A4。',
      2:'这条路确实被提。白棋还有一种救法，点下面看实战。'},
    compare:['counter','改在 A4 反提']})
  add('counter','Hon-2023-4',247,'B5',{
    title:'与其接，不如反提',chapter:'接不归',line:'A4',real:true,steps:1,liberties:2,
    tips:{0:'原谱里，白棋没接 A5。留意 B4 的黑子，它自己也只剩一气。',
      1:'白 A4 提掉 B4，B5 回到两气。有别的解围手段，不能只凭 A5 的失败给这串棋定性。'},
    compare:['atari','回看白接在 A5 的变化']})
  const a=pro.get('Hon-2016-3'),b=pro.get('Hon-2016-2'),c=pro.get('Kis-2016-2')
  const solid=Life.solve(F,a,point('H7'))
  assert.equal(solid.state,'alive');assert.deepEqual(solid.eyes,[[point('H5')],[point('G4')]])
  assert.equal(Life.solve(F,b,point('C10')).state,'unknown')
  assert.equal(Life.solve(F,c,point('L2')).state,'take')
  add('eyes',a.id,207,'H7',{
    title:'黑 H7 有两只真眼',chapter:'死活',steps:1,invalid:['H5','suicide'],highlight:['H5','G4'],
    tips:{0:'末手后，黑 H7 这十一子和 H4 那颗子共同围出 H5 和 G4 两只眼。白棋能直接下在 H5 吗？',
      1:'白 H5 自己无气。更重要的是，两个眼区都通过了无条件活棋检查。这串黑棋不应被标死。'},
    compare:['false','也有两个空点，白 C10 呢']})
  add('false',b.id,230,'C10',{
    title:'两个空点够不够',chapter:'死活',line:'C13 - B12 - C11 - C9',steps:7,highlight:['C11','C9'],
    tips:{0:'白 C10 上下都有被白棋包围的空点。让白棋每次停一手，看看这两处能不能守住。',
      1:'黑 C13 从外围收掉一口气。白 C10 仍有两气，先别急着把它判死。',
      3:'黑 B12 从外面紧气。留意围住 C11 的白棋是不是都站稳了。',
      5:'黑 C11 已经可以下进来。白 C10 只剩下方一气。',
      7:'黑 C9 提掉目标。白棋若一直不应会被吃。白若主动补棋能怎样，仍要另读。'},
    compare:['eyes','对照黑 H7 的两只真眼']})
  add('take',c.id,273,'L2',{
    title:'白先，三手后提掉',chapter:'死活',line:'M1 M2 L1',steps:3,
    tips:{0:'这块角部的外围已稳。黑 L2 只有两口气。先从白棋动手的一条变化看起。',
      1:'白 M1 守住一路。黑棋仍有两气，试着在 M2 接上。',
      2:'黑 M2 接上之后，仍然少一口气。',
      3:'白 L1 提掉黑 L2。若换成黑棋先在局部下，结果会改变吗？'},
    compare:['take2','让黑棋先在这里下']})
  add('take2',c.id,273,'L2',{
    title:'让黑先，换个次序',chapter:'死活',line:'- M1 M2 - L1',steps:5,
    tips:{0:'同样从第 273 手后开始。让白棋先停一手，把局部先手交给黑棋。',
      2:'黑 M1 先占住一路。接下来白方从 M2 出手。',
      5:'白 L1 仍然提掉目标。这片封闭区域里，两种先手都能提。全盘死子还要玩家逐串核对。'},
    compare:['take','换回白方先下的变化']})
  const find=k=>out.find(e=>e.key===k)
  assert.equal(new Set(out.map(e=>e.key)).size,out.length)
  assert(out.every(s=>find(s.compare[0])))
  for(const key of ['atari','false','take','take2'])assert.equal(find(key).frames.at(-1).size,0)
  assert.equal(find('false').frames[5].libs.length,1)
  assert.equal(find('take').frames[2].libs.length,1)
  assert.deepEqual(find('again').frames.map(f=>f.removed.length),[0,1,4,1])
  return out
}
module.exports={library,excerpt,coord,point}
if(require.main===module)console.log(library().length,'verified variations')
