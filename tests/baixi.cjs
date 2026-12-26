// No browser, model or external SGF required.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict')
const src=name=>fs.readFileSync(path.join(__dirname,'../web',name+'.js'),'utf8')
const F=require('../rules/fullgo.js')
const {observe}=require('../web/events.js')
const policy=require('../web/baixi-core.js')(F,observe)
const make=()=>({id:'test',moves:[],h:[F.empty(19)],loss:[],level:'5d',mode:'go',color:1,n:19,who:'snow'})
for(const change of [{pid:'d1'},{two:true},{imported:true},{mode:'quick'}])assert(!policy.eligible({...make(),...change}))
const play=(g,i)=>{
  const r=F.play(g.h.at(-1),i,g.moves.length%2+1,g.h)
  assert(r.ok)
  g.moves.push(i);g.loss.push(r.captured);g.h.push(r.board)
}
const g=make()
for(const m of [72,288,306]){play(g,m);assert(!policy.step(g,null,{blocked:true}))}
assert(!g.shore.spoken.length)
for(const key of ['moves','h','loss'])g[key].pop()
policy.trim(g);assert.deepEqual(g.shore.seen,[1,2])
play(g,306);assert.equal(policy.step(g).key,'bxInvade')
const human=make()
for(const p of [72,288,180]){play(human,p);const a=policy.step(human,null,{thought:100});if(a)assert.equal(a.key,'bxWait')}
assert.equal(human.shore.probes.length,0)
const experimental=require('../web/baixi-core.js')(F,g=>({point:g.moves.at(-1),side:g.moves.length%2?1:2,threats:[],captured:[],sharedLib:null}))
// No line just because a game lasted for a certain number of moves.
const silent=make()
for(let i=0;i<260;i++){
  // Snake through the grid, so crossing a row never creates a switch to a distant corner.
  silent.moves.push(Math.floor(i/19)%2?i+18-2*(i%19):i)
  assert.equal(experimental.step(silent,null,{elapsed:500}),undefined)
}
const fight=make()
fight.shore={seen:[],spoken:Array.from({length:16},(_,i)=>[i*10,'old'+i,'other']),probes:[],invasions:[]}
fight.moves=Array(201).fill(180)
assert.equal(experimental.step(fight,null,{thought:98,elapsed:98}).key,'bxWait')
const corners=make()
for(const j of [60,72,300,288])play(corners,j)
const star=make();star.color=2
for(const j of corners.moves){
  play(star,j)
  const line=policy.step(star)
  if(star.moves.length===4)assert.equal(line.key,'bxDiagonal')
}
const link=make()
for(const j of [180,1,181,2,182,3,184,4,185,5,186,6,183])play(link,j)
assert.equal(observe(link).connected.length,2)
assert.equal(policy.step(link).key,'bxLinkYou')
const h=make()
for(let j=1;j<=40;j++){
  h.moves.push(j)
  const a=experimental.step(h,null,{pulse:{moveNo:j-1,top:true,before:2,now:2,after:2,evidence:[{visits:64,candidates:[[1,41],[2,20]]}]}})
  if(j===40)assert.equal(experimental.compliment(h).key,'bxTop')
}
assert.equal(h.shore.probes.length,16)
assert.equal(h.shore.probes[0].ply,9)
const ctx={voices:{snow:policy.lines},screen:'game',opt:{who:'claude'},game:g,review:null,performance,document:{addEventListener(){}},
  F,read:()=>({}),store:()=>true,setInterval(){},slot:null,say(){},btn:label=>label}
vm.createContext(ctx)
vm.runInContext(['cast','corner','events','joseki','baixi-core','baixi'].map(src).join('\n')+'\nthis.tide=Baixi',ctx)
assert.equal(ctx.comp(),'snow')
ctx.setCompanion('gem')
assert.equal(ctx.game.who,'snow');assert.equal(ctx.opt.who,'claude')
ctx.screen='cover';assert.equal(ctx.comp(),'snow')
ctx.review={record:g};ctx.screen='review';assert.equal(ctx.comp(),'snow')
assert(!ctx.tide.active({...g,who:'claude'}))
ctx.setCompanion('gem');assert.equal(ctx.opt.who,'claude')
g.finished=true;ctx.tide.finish(g);assert.equal(ctx.tide.after(g),'留一手')
ctx.screen='cover';assert.equal(ctx.tide.greeting(),'bxFamiliar')
assert.equal(ctx.tide.link().replace(/<[^>]+>/g,''),'白汐的棋册')
assert(ctx.tide.link().includes('<small id="nextVisit"></small>'))
ctx.slot={...g,finished:false};assert.equal(ctx.tide.greeting(),'resume')
ctx.slot=null
const tomorrow=vm.createContext({...ctx,screen:'cover',opt:{who:'snow'},
  read:()=>({firstEnd:'2020-01-01',last:1}),store:()=>true})
vm.runInContext(['cast','corner','events','joseki','baixi-core','baixi'].map(src).join('\n')+'\nthis.tide=Baixi',tomorrow)
assert(tomorrow.tide.link().includes('第二百零一朵浪花'))
assert.equal(tomorrow.tide.greeting(),'bxBack')
assert(!src('stage').includes("'puzzle','daily'")&&!src('stage').includes('枕边六局'))
assert(!src('play').includes('if(!g.pid)g.who=comp()'))
console.log('Baixi move gating, undo, atari-free opening, search streak, journal and seat lock passed')
