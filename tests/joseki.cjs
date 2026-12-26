const assert=require('node:assert/strict')
const J=require('../web/joseki.js'),F=require('../rules/fullgo.js')
const {lines,cues,indices}=require('../studio/joseki/match.cjs')
const {observe}=require('../web/events.js')
const policy=require('../web/baixi-core.js')(F,observe)
const newGame=(id,color=1)=>({id,color,mode:'go',n:19,level:'human5',moves:[],loss:[],h:[F.empty(19)]})
function play(g,m){
  const c=g.moves.length%2+1,r=F.play(g.h.at(-1),m,c,g.h)
  assert(r.ok)
  g.h.push(r.board);g.loss.push(r.captured);g.moves.push(m)
  return c===g.color
}
for(const row of [...lines,...cues])for(let t=0;t<8;t++)for(let first=1;first<=2;first++){
  const g=newGame('test')
  if(first===2)play(g,180)
  for(const p of indices(row.seq,t))play(g,p)
  const e=J.read(g)
  assert(e&&e.depth===row.seq.split(' ').length,row.seq)
  assert(e.group&&e.k===(t&3))
  if(lines.includes(row))assert(e.group.startsWith('line:'))
}
const archive={}
function response(id,point='J3',t=0){
  const g=newGame(id)
  for(const m of indices('D4 F3 '+point,t))play(g,m)
  const e=J.read(g)
  J.record(archive,g,e);J.record(archive,g,e)
  g.shore={spoken:[],round:0}
  return {g,e,line:J.pick(g,e,archive,10)?.key}
}
for(let i=0;i<4;i++)assert.equal(response(i+1,'J3',i).line,i===3?'bxJTwoLowOften':'bxJTwoLow')
assert.deepEqual(J.summary(archive),[['二间低夹',4]])
const {g,e,line}=response(5,'H3',7)
assert.equal(line,'bxJOneLowNew')
g.shore.spoken.push([3,line,'joseki',e.k])
assert(!J.pick(g,e,archive,10))
g.moves.pop();J.trim(archive,g)
assert.deepEqual(J.summary(archive),[['二间低夹',4]])
assert.equal(response(5,'H3').line,'bxJOneLowNew')
// Return to an older archive after a different game, then undo its recorded move.
response(6,'J4')
response(5,'H3')
assert.equal(archive.joseki.totals.OneLow,1)
J.trim(archive,g)
assert.equal(archive.joseki.totals.OneLow,0)
const dev=newGame('bad')
for(const p of indices('Q16 Q4 D16 K10 D4 F3 C6 D2 E4 F5',0))play(dev,p)
assert.deepEqual(J.read(dev,9).expected.sort(),indices('C3 G3',0).sort())
const known={...dev,moves:dev.moves.map((m,i)=>i===8?indices('C3',0)[0]:m)}
const pre={backend:'katago',visits:64,blackLead:0,blackWin:.5,choices:[{move:indices('C3',0)[0],visits:52},{move:5,visits:10}]}
const loss={...pre,blackLead:-5,blackWin:.32}
const profile={rank:5,human:.002,ai:.003}
dev.shore={spoken:[],probes:[],seen:[9,10]}
assert(policy.assess(dev,9,pre,loss,loss))
const probe=dev.shore.probes[0]
assert.equal(J.doubt(dev,9,profile,probe).key,'bxJDoubt1')
for(const p of [null,{rank:9},{ai:.011},{human:.015},{human:NaN}]){
  assert(!J.doubt(dev,9,{...profile,...(p||{rank:0})},probe))
}
for(const change of [{clear:false},{best:5},{top:true},{loss:false}])assert(!J.doubt(dev,9,profile,{...probe,...change}))
assert(!J.doubt(known,9,profile,probe))
assert(!J.read({...dev,imported:true},9))
assert(!J.read({...dev,two:true},9))
console.log('960 production symmetry cases, per-game memory, undo, rank and mistake gates passed')
if(process.argv[2]){
  const games=JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8'))
  const voices=require('../assets/voice/baixi.json')
  const duration=Object.fromEntries(require('node:fs').readFileSync('docs/recordings.csv','utf8').split('\n').filter(x=>x.startsWith('snow,')).map(x=>[x.split(',')[1],+x.split(',')[4]]))
  for(const pace of [2,8]){
    const stats={},hist=[0,0,0,0,0]
    for(const color of [1,2])for(const {id,moves} of games){
      const g=newGame(id,color),book={}
      let at=0,end=0,last=-100,count=0
      for(const m of moves){
        const user=play(g,m)
        at+=user?pace:2
        const local=J.read(g)
        if(user)J.record(book,g,local)
        const a=policy.step(g,null,{local,book,round:0,elapsed:at-last,blocked:at<end})
        if(!a)continue
        g.shore.spoken.push([a.ply,a.key,a.tag,a.k])
        last=at;end=at+(duration[a.key]||3)
        if(a.tag==='joseki'){
          assert(user&&voices[a.key])
          stats[a.key]=(stats[a.key]||0)+1
          count++
        }
      }
      hist[count]++
    }
    console.log({pace,hist,stats})
  }
}
