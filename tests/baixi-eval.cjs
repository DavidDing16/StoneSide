// Run with node tests/baixi-eval.cjs [built-site]. No model download required.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict')
const F=require('../rules/fullgo.js'),lines=require('../assets/voice/baixi.json')
const src=k=>fs.readFileSync(path.join(__dirname,'../web',k+'.js'),'utf8')
const {observe}=require('../web/events.js'),policy=require('../web/baixi-core.js')(F,observe)
const analysis=(lead=0,visits=60)=>({backend:'katago',blackLead:lead,visits,
  choices:[24,17,10,5].map((visits,i)=>({move:40+i,visits}))})
function position(color=1,m=0){
  const j=color===1?31:32
  return {mode:'go',who:'snow',n:19,level:'human5',color,status:'play',
    moves:Array(j-1).fill(15).concat(m,16),shore:{seen:[j,j+1],probes:[],spoken:[],invasions:[]}}
}
for(const color of [1,2]){
  const j=color===1?31:32,bad=color===1?-8:8
  for(const [move,drop,kept,top,loss] of [[42,0,0,true,false],[120,bad,bad,false,true],
    [120,-bad,-bad,false,false],[120,bad,0,false,false],[43,0,0,false,false]]){
    const g=position(color,move)
    const assess=()=>policy.assess(g,j,analysis(),analysis(drop),analysis(kept))
    assert(assess());assert(!assess())
    assert.deepEqual(g.shore.probes.map(a=>[a.top,a.loss]),[[top,loss]])
    g.moves.pop();policy.trim(g);assert(!g.shore.probes.length)
  }
  for(const sample of [analysis(0,31),analysis(NaN),{...analysis(),backend:'human'},
     {...analysis(),choices:[{move:40,visits:58},{move:41,visits:2}]}]){
    assert(!policy.assess(position(color),j,sample,analysis(),analysis()))
  }
  assert(!policy.assess(position(color,-1),j,analysis(),analysis(),analysis()))
}
const ctx=vm.createContext({F,screen:'game',rankURL:true,localEngine:false,serial:0,busy:'',msg:'',
  opt:{who:'snow',quiet:true},document:{addEventListener(){}},sheet:{open:false},activeVoice:0,
  lastSpeak:0,read:()=>({}),store:()=>true,saveSlot(){},setInterval(){},slot:null,voices:{snow:lines},
  whoTurn:g=>g.moves.length%2+1,say(){},humanMode:g=>/^human/.test(g.level),
  btn:(name,icon,key)=>key,closeModal(){},seek:i=>ctx.sought=i,vary:()=>ctx.varied=true,
  modal:(title,content)=>ctx.content=content})
vm.runInContext(['cast','events','corner','reading','companion','baixi-core','baixi'].map(src).join('\n')+'\nthis.tide=Baixi',ctx)
function game(){
  const g=ctx.game=position()
  g.h=[F.empty(19)];g.loss=[];g.moves=[];g.shore.seen=[31]
  for(let i=0;i<32;i++){
    const m=2*i,r=F.play(g.h.at(-1),m,i%2+1,g.h)
    assert(r.ok);g.h.push(r.board);g.loss.push(r.captured);g.moves.push(m)
  }
  return g
}
const flush=()=>new Promise(resolve=>setImmediate(resolve))
async function check(){
  for(const invalidate of [()=>ctx.serial++,g=>g.level='human4',g=>g.h.pop(),()=>game(),()=>ctx.document.hidden=true]){
    const g=game()
    let done
    ctx.work=()=>new Promise(r=>done=r)
    ctx.tide.move(g,true)
    invalidate(g);done(analysis());await flush()
    assert(!g.shore.probes.length)
    ctx.document.hidden=false
  }
  const g=game(),calls=[]
  ctx.work=async(action,d)=>{
    calls.push([action,d.h.length,d.color]);assert.equal(d.b,d.h.at(-1))
    return analysis(d.h.length===31?0:-8)
  }
  ctx.tide.move(g,true);await flush()
  assert.deepEqual(calls,[['judge',31,1],['judge',32,2],['judge',33,1]])
  assert(g.shore.probes[0].loss)
  const local=game();local.level='5d'
  const pulse={moveNo:31,evidence:[{visits:64,candidates:[[60,41],[61,20]]}],top:true,before:1,now:2,after:1}
  ctx.tide.move(local,true,pulse)
  assert(local.shore.probes[0].top);assert(!local.pulse.evidence);assert(pulse.evidence)
  // Verify the actual move path with a clip in progress, not just the classifier.
  const words=[]
  ctx.say=key=>{words.push(key);ctx.activeVoice=ctx.lastSpeak=Date.now()}
  ctx.opt.quiet=false
  ctx.activeVoice=ctx.lastSpeak=Date.now()
  const blunder={...pulse,top:false,before:0,now:9,after:6}
  for(const mode of ['ok','quiet','hidden','sheet','top','recovered','small','wrongSide','wrongPly','weak']){
    const g=game();g.level='5d'
    ctx.opt.quiet=mode==='quiet';ctx.document.hidden=mode==='hidden';ctx.sheet.open=mode==='sheet'
    const p={...blunder,...({top:{top:true},recovered:{after:1},small:{now:5},wrongSide:{now:-11},
      wrongPly:{moveNo:29},weak:{evidence:[{visits:20,candidates:[[60,12],[61,8]]}]}}[mode])}
    ctx.tide.move(g,true,p)
    assert.deepEqual(words,['bxHmm'],mode)
    assert.equal(!!g.shore.spoken.length,mode==='ok')
  }
  const seq=position(1,120)
  for(let j=31;j<=79;j+=2){
    if(j>31){seq.moves.push(120,16);seq.shore.seen.push(j,j+1)}
    assert(policy.assess(seq,j,analysis(),analysis(-9),analysis(-6)))
    const a=policy.surprise(seq,false)
    assert.equal(!!a,(j-31)%6===0)
    if(a)seq.shore.spoken.push([a.ply,a.key,a.tag])
    assert(!policy.surprise(seq,false))
  }
  assert.equal(new Set(seq.shore.spoken.slice(0,6).map(r=>r[1])).size,6)
  assert.equal(seq.shore.spoken.length,9)
  for(const [n,drop,expected] of [[7,15,false],[9,8,false],[9,11,true],[29,9,false],[31,8,true]]){
    const g=position(1,120)
    g.moves=Array(n-1).fill(15).concat(120,16);g.shore.seen=[n,n+1]
    policy.assess(g,n,analysis(),analysis(-drop),analysis(-drop))
    assert.equal(!!policy.surprise(g,false),expected)
  }
  const forced={...analysis(),choices:[{move:40,visits:58},{move:41,visits:2}]}
  assert(policy.assess(position(1,120),31,forced,analysis(-13),analysis(-8)))
  assert(!policy.assess(position(1,120),31,forced,analysis(-9),analysis(-7)))
  // Begin in parallel with Human SL. A later move must cancel an obsolete comment.
  for(const mode of ['normal','fast','undo','quiet','hidden','failed','timeout']){
    const live=game();live.moves.pop();live.loss.pop();const end=live.h.pop()
    live.shore.seen=[];words.length=0
    const calls=[]
    let resolve
    ctx.work=async(action,d)=>{
      calls.push(d.h.length)
      if(mode==='failed')throw Error('optional search unavailable')
      if(d.h.length===33)return new Promise(r=>resolve=r)
      return analysis(d.h.length===31?0:-12)
    }
    ctx.tide.move(live,false)
    if(mode!=='failed')assert.deepEqual(calls,[31])
    live.moves.push(62);live.h.push(end);live.loss.push([])
    ctx.tide.move(live,true);await flush()
    assert(!words.length)
    if(mode!=='failed')assert.deepEqual(calls,[31,32,33])
    if(mode==='undo')ctx.serial++
    if(mode==='fast')live.moves.push(64)
    if(mode==='hidden')ctx.document.hidden=true
    if(mode==='quiet')ctx.opt.quiet=true
    if(mode==='timeout')ctx.Date={now:()=>Date.now()+5000}
    resolve?.(analysis(-9));await flush()
    assert.deepEqual(words,mode==='normal'?['bxHmm']:[],mode)
    ctx.Date=Date;ctx.opt.quiet=ctx.document.hidden=false
  }
  ctx.opt.quiet=true
  ctx.screen='review';g.finished=true;ctx.review={record:g}
  ctx.tide.action('report');assert.match(ctx.content,/tide:study-31/)
  ctx.tide.action('study-31');assert(ctx.varied&&ctx.sought===30)
  ctx.review.record=local;local.finished=true;ctx.tide.action('report');assert.match(ctx.content,/tide:view-31/)
  ctx.tide.action('view-31');assert.equal(ctx.sought,31)
  if(process.argv[2]){
    const dir=process.argv[2],page=fs.readFileSync(path.join(dir,'index.html'),'utf8')
    const voices=JSON.parse(page.match(/const voices=(.+);/)[1])
    assert.equal(Object.keys(lines).length,50)
    for(const [key,line] of Object.entries(lines)){
      const clip=voices.snow[key]
      assert.deepEqual(clip.slice(0,2),line)
      assert(fs.statSync(path.join(dir,clip[2])).size>8000)
      for(const [role,book] of Object.entries(voices))if(role!=='snow')assert(!(key in book))
    }
    assert(page.includes('art/baixiStory.'))
  }
  console.log('Baixi browser and local evaluation, invalidation, replay links and voice assets passed')
}
check().catch(e=>{console.error(e);process.exitCode=1})
