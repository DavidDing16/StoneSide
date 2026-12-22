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
  ctx.screen='review';g.finished=true;ctx.review={record:g}
  ctx.tide.action('report');assert.match(ctx.content,/tide:study-31/)
  ctx.tide.action('study-31');assert(ctx.varied&&ctx.sought===30)
  ctx.review.record=local;local.finished=true;ctx.tide.action('report');assert.match(ctx.content,/tide:view-31/)
  ctx.tide.action('view-31');assert.equal(ctx.sought,31)
  if(process.argv[2]){
    const dir=process.argv[2],page=fs.readFileSync(path.join(dir,'index.html'),'utf8')
    const voices=JSON.parse(page.match(/const voices=(.+);/)[1])
    assert.equal(Object.keys(lines).length,44)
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
