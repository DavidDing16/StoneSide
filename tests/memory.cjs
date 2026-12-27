const assert=require('node:assert/strict')
const F=require('../rules/fullgo.js'),B=require('../rules/baygo.js')
const K=require('../web/keepsake.js'),J=require('../web/joseki.js')
const V=require('../web/variations.js'),Chase=require('../web/chase.js'),T=require('../web/tesuji.js')
const Travel=require('../web/transfer.js')

function game(moves,opt={}){
  const g=V.replay(F,opt.n||9,moves)
  return {...g,id:'one',date:'2026/5/8 14:00:00',mode:'go',color:1,who:'snow',level:'1',dead:[],two:false,
    result:'黑中盘胜',winner:1,finished:true,status:'done',shore:{seen:moves.map((_,i)=>i+1),probes:[],invasions:[],spoken:[]},...opt}
}
function card(g){return K.describe(F,Chase,g)}
const outcomes={}
for(const [kind,moves] of Object.entries(V.examples)){
  const g=game(moves),p=moves.length
  const events=[...Chase.at(F,g,p),...T.at(F,g,p)]
  const event=events.find(e=>e.kind===kind)
  assert.ok(event,kind)
  const hash=JSON.stringify(g)
  const next=V.walk(F,g,event,'line')
  if(event.start)assert.deepEqual(next.path.moves,g.moves)
  else{
    assert(!V.matches(g,event))
    assert(V.matches(next.path,event))
    assert.deepEqual(V.walk(F,next.path,event,'actual').path,next.path)
  }
  if(event.without){
    const alt=V.walk(F,g,event,'without')
    assert.equal(alt.path.moves[event.breakerPly-1],-1)
    assert(alt.path.loss.at(-1).includes(event.target))
    assert.equal(next.path.h.at(-1)[event.target],2)
  }
  assert.equal(JSON.stringify(g),hash)
  outcomes[kind]=next.path
}
const ladder=game(outcomes.ladder.moves)
const events=[]
for(let i=1;i<=ladder.moves.length;i++)for(const e of Chase.at(F,ladder,i))V.add(events,ladder,e)
assert.deepEqual(events.map(e=>[e.kind,e.ply]),[['ladder',7]])
assert.equal(card(ladder).memory.ladder,7)
const join={...ladder,branch:8,memoryFrom:9,shore:{...ladder.shore,seen:ladder.shore.seen.slice(8)}}
const joined=[]
for(let i=1;i<=join.moves.length;i++)for(const e of Chase.at(F,join,i))V.add(joined,join,e)
assert.deepEqual(joined.map(e=>e.ply),[9])
assert.equal(card(join).memory.ladder,9)
assert.equal(card(game(V.examples.ladder)).memory.ladder,undefined)
assert.equal(card(game(outcomes.breaker.moves)).memory.ladder,undefined)
assert.equal(card({...ladder,color:2}).memory.ladder,undefined)
assert.equal(card({...ladder,memoryFrom:28}).memory.ladder,undefined)
for(const opt of [{pid:'d1'},{two:true},{imported:true},{mode:'quick'},{finished:false},{shore:{seen:[]}}])
  assert.equal(card({...ladder,...opt}).memory,undefined)
const half=game([0,80,1,-1,2,-1,3,-1,4,-1,5,-1,6,-1,7,-1,-1],{scoreDone:true,winner:2,result:'白胜 0.5 目'})
assert.equal(card(half).memory.margin,.5)
assert.equal(card({...half,winner:1}).memory.margin,undefined)
assert.equal(card({...half,scoreDone:false}).memory.margin,undefined)
const split=game([39,0,41,1,78,40])
const probe={ply:5,top:false,loss:true,visits:48,source:'local',level:'1'}
split.shore.probes.push(probe)
assert.equal(card(split).memory.cut,5)
assert.equal(card({...split,moves:[39,0,41,1,78,70]}).memory.cuts,0)
assert.equal(card({...split,shore:{...split.shore,probes:[{...probe,loss:false}]}}).memory.cuts,0)
for(const p of [41,53,59,73,287,301,307,319])assert.equal(K.opening(19,p),'小目')
assert.equal(K.opening(19,60),'星位')
assert.equal(K.opening(19,40),'三三')
assert.equal(K.opening(9,21),'')
const recent=Array.from({length:10},(_,i)=>card(game([i<6?41:60,288],{id:'g'+i,n:19})))
const book={rounds:236,firstEnd:'2026-05-08'}
const story=K.story([...recent,card(half),...recent.map(c=>({...c,who:'gem'}))],'snow',book,'2026-09-12')
assert.equal(story.days,128)
assert.equal(story.list.length,11)
assert.equal(story.rounds,236)
assert.equal(story.favorite.length,6)
assert.equal(story.half.length,1)
const paused=K.story([{...recent[0],day:'2026-03-01'},recent[1]],'snow',book)
assert.equal(paused.first.id,'g0')
assert(K.letter(F,'snow',paused,book).includes(F.coord(19,41)))
assert.equal(K.story(recent.slice(0,4),'snow',book).favorite,null)
assert.equal(K.story(recent.slice(2),'snow',book).favorite,null)
assert.equal(K.story(recent,'snow',{era:'reset'}).list.length,0)
assert.equal(K.story(recent,'gem',{}).list.length,0)
assert.equal(card(game([41,288],{n:19,branch:1})).memory.opening,undefined)
assert.equal(card(game([41,288],{n:19,color:2})).memory.opening,'星位')
assert.equal(K.playedOn({date:'2026/2/30 20:18'}),'')
assert.equal(K.playedOn({date:'2024年2月29日 20:18'}),'2024-02-29')
assert.equal(K.story([],'snow',{since:'2024-03-09'},'2024-03-11').days,3)
const white=game([10,23],{color:2,era:'fresh',date:'2025/07/16 14:18',memoryFrom:2})
assert.equal(K.story([card(white)],'snow',{era:'fresh',since:'2026-12-25'},'2026-12-26').days,2)
assert.equal(card({...white,day:'2026-12-25'}).day,'2026-12-25')
assert.equal(K.story([card({...white,era:''})],'snow',{firstEnd:'2025-07-18'},'2025-07-19').days,4)
// A resumption older than the journal's compact cache remains reversible.
const b={},event={group:'response',key:'OneLow',id:'OneLow'}
const left=game([60,41,58],{n:19,id:'left',finished:false})
J.record(b,left,event)
for(let i=0;i<100;i++)J.record(b,{id:'other'+i,moves:[1,2,3]},event)
assert.equal(b.joseki.totals.OneLow,101)
assert(!b.joseki.recent.some(x=>x.game==='left'))
const again=JSON.parse(JSON.stringify(left))
again.moves.pop()
assert(J.trim(b,again))
assert.equal(b.joseki.totals.OneLow,100)
again.moves.push(58)
J.record(b,again,event)
assert.equal(b.joseki.totals.OneLow,101)
J.record(b,again,event)
assert.equal(b.joseki.totals.OneLow,101)
async function transfer(){
  const page={...split,moves:[39],finished:false,status:'play'}
  delete page.shore
  const backup={format:'StoneSide/album-1',games:[split,{...half,id:'two'}],active:null,
    books:{snow:{...book,wind:true,name:'<棋&>',page,kept:[{id:'one',n:9,ply:1,date:page.date,point:39,note:'<b>啊</b>'}]},gem:{},deep:{}}}
  const valid=await Travel.validate(F,B,backup)
  assert.equal(valid.format,'StoneSide/album-3')
  assert.deepEqual(Object.keys(valid.books),['snow','gem','deep','yan','ye','zhou'])
  await assert.rejects(()=>Travel.validate(F,B,{...backup,format:Travel.format}))
  const six=structuredClone(valid)
  for(const key of ['yan','ye','zhou'])six.books[key]={name:key,wind:true}
  assert.deepEqual(await Travel.validate(F,B,six),six)
  const packedSix=JSON.parse(await Travel.file(six,Travel.file(six).size-1).text())
  assert.deepEqual(await Travel.validate(F,B,packedSix),six)
  assert(!valid.games[0].h&&!valid.games[0].loss)
  assert.equal(valid.books.snow.kept[0].note,'<b>啊</b>')
  assert.deepEqual(await Travel.validate(F,B,valid),valid)
  // The migration only uses observations derived from its own legal replay.
  // Final metadata, including a new journal era, must still come from the row.
  const long=structuredClone(valid)
  Object.assign(long.games[0].shore.probes[0],{major:false,caught:true,book:false,clear:true,easy:false,best:0,grade:'fine'})
  const small=Travel.file(long,Travel.file(long).size-1)
  const packed=JSON.parse(await small.text())
  assert.equal(packed.format,'StoneSide/album-4')
  const legacy={...packed,format:'StoneSide/album-2',books:backup.books}
  assert.deepEqual(await Travel.validate(F,B,legacy),long)
  assert.deepEqual(await Travel.validate(F,B,packed),long)
  assert.throws(()=>Travel.file(long,small.size-1),/64 MiB/)
  packed.games[0].shore.probes[0].pop()
  await assert.rejects(()=>Travel.validate(F,B,packed))
  const different=structuredClone(valid)
  different.books.snow.page.moves=[39,1,41]
  different.books.snow.kept[0].ply=3
  different.books.snow.kept[0].point=41
  await assert.rejects(()=>Travel.validate(F,B,different),/手顺不同/)
  const incoming=structuredClone(valid),observed=new WeakMap()
  incoming.games[0].memory={opening:'虚构',ladder:9001}
  const prepared=await Travel.validate(F,B,incoming,null,(r,h,loss)=>{
    observed.set(r,K.facts(F,Chase,{...r,h,loss}))
  })
  assert.deepEqual(prepared,valid)
  for(const r of prepared.games){
    r.era='new-owner'
    assert(observed.get(r))
    assert.deepEqual(K.describe({play(){assert.fail('unnecessary second replay')}},Chase,r,observed.get(r)),card(r))
  }
  const active=game([80,71,70,0,78],{id:'pending',finished:false,status:'count',dead:[0],proposal:[0],reviewGroups:[80]})
  const counted=await Travel.validate(F,B,{...backup,active})
  assert.deepEqual(counted.active.reviewGroups,[80])
  assert.deepEqual(counted.active.proposal,[0])
  for(const reviewGroups of [[0],[80,80],[-1],[81],['80'],[79]]){
    await assert.rejects(()=>Travel.validate(F,B,{...backup,active:{...active,reviewGroups}}))
  }
  const changes=[
    a=>a.format='wrong',a=>delete a.books.zhou,a=>a.books.ye=null,a=>a.games.push(a.games[0]),a=>a.active=a.games[0],a=>a.games[0].moves[1]=39,
    a=>a.games[0].moves[2]=-8,a=>a.games[0].moves[2]=1.5,a=>a.games[0].moves[2]=81,a=>a.games[0].n=1000,
    a=>a.games[0].id='__proto__',a=>a.games[0].id='<img>',a=>a.games[0].mode='puzzle',
    a=>a.games[0].dead=[3],a=>a.games[0].dead=[39,39],a=>a.games[1].winner=1,a=>a.games[0].shore.seen.push(1),
    a=>a.books.snow.page.who='gem',a=>a.books.snow.kept[0].point=42,a=>a.books.snow.kept[0].note='x'.repeat(121),
    a=>a.books.snow.joseki={totals:JSON.parse('{"__proto__":1}'),recent:[]}
  ]
  for(const tamper of changes){
    const a=structuredClone(valid)
    tamper(a)
    await assert.rejects(()=>Travel.validate(F,B,a),undefined,String(tamper))
  }
  assert.equal({}.polluted,undefined)
  console.log('PASS: six playable studies, verified memories, 128 days, 236 rounds, resume/undo, backup and',changes.length,'invalid backups')
}
transfer().catch(e=>{console.error(e);process.exitCode=1})
