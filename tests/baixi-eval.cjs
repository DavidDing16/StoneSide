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
vm.runInContext(['cast','events','corner','reading','companion','joseki','baixi-core','baixi'].map(src).join('\n')+'\nthis.tide=Baixi',ctx)
function game(){
  const g=ctx.game=position()
  g.h=[F.empty(19)];g.loss=[];g.moves=[];g.shore.seen=[31]
  for(let i=0;i<32;i++){
    const m=2*i,r=F.play(g.h.at(-1),m,i%2+1,g.h)
    assert(r.ok);g.h.push(r.board);g.loss.push(r.captured);g.moves.push(m)
  }
  return g
}
// Confidence refers to the move actually played, even when the top candidate is obvious.
{
  const corner={n:19,moves:[],h:[F.empty(19)]}
  const mid={n:19,moves:Array(70).fill(90)}
  const time=(g,move,chosen,other,roll=.5)=>ctx.tide.replyTime(g,{move,confidence:{chosen,other}},roll)
  assert.equal(time(corner,60,.05,.2),1100)
  assert.equal(time(corner,180,.05,.2),4000)
  assert.equal(time(corner,79,.02,.48),1200)
  const star={n:19,moves:[60],h:[null,F.empty(19)]}
  star.h[1][60]=1
  assert.equal(time(star,43,.02,.48),1900)
  const line={n:19,moves:[60,40],h:[null,null,F.empty(19)]}
  line.h[2][60]=1;line.h[2][40]=2
  assert.equal(time(line,41,.5,.16),1825)
  assert.equal(time(line,41,.43,.42),4000)
  assert.equal(time(mid,91,.84,.12),1675)
  assert.equal(time(mid,91,.12,.84),4000)
  assert.equal(time(mid,91,.32,.16),2550)
  assert.equal(time(mid,-1,0,0),1450)
  assert.equal(time(mid,91,.15,.16,0),3000)
  assert.equal(time(mid,91,.15,.16,.999999),5000)
  const pulse={evidence:[null,{visits:100,candidates:[[90,9],[91,83]]},null]}
  assert.equal(ctx.tide.replyTime(mid,{move:91,pulse},.5),1675)
  assert.equal(ctx.tide.replyTime(mid,{move:90,pulse},.5),4000)
  assert.equal(ctx.tide.replyTime(mid,{move:91},.5),4000)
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
    const p={...blunder,...({top:{top:true},recovered:{after:1},small:{now:5,after:4},wrongSide:{now:-11},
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
  for(const [n,drop,expected] of [[7,15,false],[9,8,true],[9,11,true],[29,1,false],[31,8,true]]){
    const g=position(1,120)
    g.moves=Array(n-1).fill(15).concat(120,16);g.shore.seen=[n,n+1]
    policy.assess(g,n,analysis(),analysis(-drop),analysis(-drop))
    assert.equal(!!policy.surprise(g,false),expected)
  }
  const forced={...analysis(),choices:[{move:40,visits:58},{move:41,visits:2}]}
  assert(policy.assess(position(1,120),31,forced,analysis(-13),analysis(-8)))
  assert(!policy.assess(position(1,120),31,forced,analysis(-9),analysis(-1)))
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
  // Scores and winrates use different scales. Verify both sides with the
  // same damage and ensure a recovered move is not called a mistake.
  for(const color of [1,2]){
    const j=color===1?31:32,sg=color===1?-1:1
    for(const [rank,drop,kept,major,loss] of [[1,.18,.18,false,true],[9,.18,.18,true,true],
      [1,.28,.26,true,true],[9,.28,.01,false,false],[9,.02,.31,false,false],[9,-.2,-.2,false,false]]){
      const g=position(color,120);g.level='human'+rank
      const at=x=>({...analysis(),blackWin:.5+sg*x})
      assert(policy.assess(g,j,at(0),at(drop),at(kept)))
      assert.equal(g.shore.probes[0].major,major);assert.equal(g.shore.probes[0].loss,loss)
    }
    // After move 100 a close endgame can turn on a small score change.
    for(const [ply,points,win,expected] of [[j,0,.09,false],[j+70,0,.09,true],
      [j,2.4,0,true],[j+70,2.4,0,false],[j+70,1.7,.49,true],[j,1.4,.055,true]]){
      const g=position(color,120)
      g.moves=Array(ply-1).fill(15).concat(120,16)
      g.shore.seen=[ply,ply+1]
      const at=x=>({...analysis(sg*points*x),blackWin:.5+sg*win*x})
      assert(policy.assess(g,ply,at(0),at(1),at(1)))
      assert.equal(g.shore.probes[0].loss,expected)
    }
    const q=position(color,40);q.shore.seen.unshift(j-1)
    const a=(v,w)=>({...analysis(v*sg),blackWin:.5+w*sg})
    assert(policy.assess(q,j,a(-9,-.25),a(-8,-.23),a(-8,-.22),a(0,0)))
    assert.equal(policy.compliment(q).tag,'caught')
    const back=position(color,40);back.shore.seen.unshift(j-1)
    policy.assess(back,j,a(-9,-.25),a(-1,-.03),a(-1,-.01),a(0,0))
    assert(!policy.compliment(back))
  }
  assert.equal(policy.lossAt('human5',98,0,0,9,9),0)
  assert.equal(policy.lossAt('human5',110,0,0,9,9),1)
  assert.equal(policy.lossAt('human5',205,2,2,78,91),2)
  assert.equal(policy.lossAt('human1',30,0,0,3,26),0)
  const evalMove=(lead=0,visits=55)=>({...analysis(lead,visits),blackWin:.5,
    choices:[{move:60,blackLead:lead,visits:visits-20},{move:161,blackLead:lead-2,visits:15},{move:99,blackLead:lead-4,visits:5}]})
  const good={low:.08,ai:.21,alt:161},rare={low:.03,ai:.18,alt:161}
  for(const [profile,grade] of [[good,'good'],[rare,'fine'],[{low:.1,ai:.7},undefined],
    [{low:.07,ai:.08,high:.11},'good'],[{low:.07,ai:.07},undefined],[{low:.08,ai:.01,high:.23},'good']]){
    const g=game()
    assert.equal(policy.grade(g,31,profile,evalMove(),evalMove(),evalMove()),grade)
    assert(!policy.grade(g,19,profile,evalMove(),evalMove(),evalMove()))
    assert(!policy.grade(g,31,profile,evalMove(),evalMove(-4),evalMove()))
  }
  for(const [test,expected] of [['fine','fine'],['ordinary','good'],['stale',null],['unstable',null],['early',null],['quiet',null]]){
    words.length=0;ctx.activeVoice=ctx.lastSpeak=0;ctx.opt.quiet=test==='quiet'
    const g=game();g.shore.seen=[];const end=g.h.pop();g.moves.pop();g.loss.pop()
    if(test==='early'){g.moves.length=19;g.h.length=20;g.loss.length=19}
    ctx.studyHuman=(_g,_r,_ms,done)=>done(test==='ordinary'?good:rare)
    let n=0
    ctx.work=async()=>{n++
      if(n===3&&test==='stale')ctx.serial++
      if(n===3&&test==='unstable')return evalMove(0,15)
      return evalMove()}
    ctx.tide.move(g,false);ctx.tide.prepare(g,{move:62},600)
    g.moves.push(62);g.loss.push([]);g.h.push(end);ctx.tide.move(g,true);await flush()
    assert.equal(g.shore.probes[0]?.grade??null,expected,test)
    assert.equal(words.length,expected?1:0,test)
    if(expected)assert.equal(words[0],expected==='good'?'bxGood1':'bxFine1')
    if(test==='fine')assert.equal(n,3)
    if(test==='ordinary')assert.equal(n,3)
  }
  // A completed forecast cannot speak or modify history until the chosen reply lands.
  // An invalidated or different reply must be evaluated on its own board.
  for(const mode of ['match','different','invalidated','failed']){
    const live=game();live.h.pop();live.moves.pop();live.loss.pop();live.shore.seen=[]
    ctx.opt.quiet=false;words.length=0;ctx.activeVoice=ctx.lastSpeak=0
    let afterCalls=0
    ctx.studyHuman=(_g,_r,_ms,done)=>done(rare)
    ctx.work=async(action,d)=>{
      if(d.h.length===33){
        afterCalls++
        if(mode==='failed')throw Error('forecast unavailable')
        if(d.b[62]===0)return evalMove(-5)
      }
      return evalMove()
    }
    ctx.tide.move(live,false);await flush()
    ctx.tide.prepare(live,{move:62},3400);await flush()
    assert.equal(afterCalls,1);assert.equal(live.moves.length,31)
    assert.equal(live.h.at(-1)[62],0);assert.equal(words.length,0)
    assert.equal(live.shore.probes.length,0)
    if(mode==='invalidated')ctx.serial++
    const reply=mode==='different'?63:62
    const played=F.play(live.h.at(-1),reply,2,live.h)
    assert(played.ok)
    live.moves.push(reply);live.h.push(played.board);live.loss.push(played.captured)
    ctx.tide.move(live,true);await flush()
    assert.equal(afterCalls,mode==='different'||mode==='invalidated'?2:1)
    assert.deepEqual(words,mode==='match'||mode==='invalidated'?['bxFine1']:[],mode)
  }
  for(const lead of [-23,21]){
    const g=game()
    assert.equal(policy.grade(g,31,rare,evalMove(lead),evalMove(lead),evalMove(lead)),'good')
  }
  ctx.opt.quiet=false;words.length=0;ctx.activeVoice=ctx.lastSpeak=Date.now()
  const caught=game();caught.shore.seen.unshift(30);caught.level='5d'
  ctx.tide.move(caught,true,{...pulse,prior:11})
  assert.deepEqual(words,['caught1'])
  const localGood=game();localGood.level='5d';ctx.activeVoice=ctx.lastSpeak=0
  ctx.tide.move(localGood,true,{...pulse,now:.5,study:rare,evidence:[{visits:64,blackWin:.5,candidates:[[60,38,0],[161,19,-5]]}]})
  assert.equal(words.at(-1),'bxFine1')
  ctx.screen='review';g.finished=true;ctx.review={record:g}
  ctx.tide.action('report');assert.match(ctx.content,/tide:study-31/)
  ctx.tide.action('study-31');assert(ctx.varied&&ctx.sought===30)
  ctx.review.record=local;local.finished=true;ctx.tide.action('report');assert.match(ctx.content,/tide:view-31/)
  ctx.tide.action('view-31');assert.equal(ctx.sought,31)
  if(process.argv[2]){
    const dir=process.argv[2],page=fs.readFileSync(path.join(dir,'index.html'),'utf8')
    const voices=JSON.parse(page.match(/const voices=(.+);/)[1])
    assert.equal(Object.keys(lines).length,98)
    for(const [key,line] of Object.entries(lines)){
      const clip=voices.snow[key]
      assert.deepEqual(clip.slice(0,2),line)
      assert(fs.statSync(path.join(dir,clip[2])).size>8000)
      for(const [role,book] of Object.entries(voices))if(role!=='snow'){
        assert.deepEqual(book[key].slice(0,2),require('../assets/voice/'+role+'.json')[key])
        const pilot=require('../assets/voice/pilots.json')[role]
        if(pilot&&!pilot.includes(key)){
          assert.equal(book[key].length,2,'Subtitle only: '+role+'/'+key)
          continue
        }
        assert(book[key][2].startsWith('assets/voice/'+role+'/'))
        assert(fs.statSync(path.join(dir,book[key][2])).size>2000)
      }
    }
    assert(page.includes('art/baixiStory.'))
  }
  console.log('Baixi browser and local evaluation, invalidation, replay links and voice assets passed')
}
check().catch(e=>{console.error(e);process.exitCode=1})
