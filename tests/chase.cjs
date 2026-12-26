// These are small composed studies. Neither a model nor a private game is needed.
const assert=require('node:assert/strict')
const F=require('../rules/fullgo.js')
const Chase=require('../web/chase.js')
const read=g=>Chase.at(F,g,g.moves.length)

function play(g,i){
  const p=F.play(g.h.at(-1),i,1+g.moves.length%2,g.h)
  assert(p.ok,'illegal fixture move '+i+' '+p.reason)
  g.moves.push(i);g.h.push(p.board);g.loss.push(p.captured)
  return p
}
const start=(n,b=F.empty(n))=>({n,h:[b],moves:[],loss:[]})
function run(g,line){
  const path={n:g.n,h:g.h.slice(),moves:g.moves.slice(),loss:g.loss.slice()}
  for(const i of line)play(path,i)
  return path
}
function transform(n,mask,x,y){
  if(mask&1)[x,y]=[y,x]
  if(mask&2)x=n-1-x
  if(mask&4)y=n-1-y
  return x+n*y
}
function problem(rows,n=9,mask=0,swap=0){
  const b=F.empty(n)
  let x
  rows.forEach((row,i)=>[...row].forEach((ch,j)=>{
    const k=transform(n,mask,j,i)
    if(ch==='x')x=k
    if(ch==='B')b[k]=1+swap
    if(ch==='W')b[k]=2-swap
  }))
  for(const [i,c] of b.entries())if(c)assert(F.group(b,i).libs.length)
  const g=start(n,b)
  if(swap)play(g,-1)
  play(g,x)
  return g
}
function ladder(n,mask,swap,helper=null,setup=false){
  const pt=(x,y)=>transform(n,mask,x,y)
  const g=start(n)
  if(setup)g.h[0][pt(...helper)]=2-swap
  if(swap)play(g,-1)
  for(const m of [[1,2],[2,2],[2,1],setup?null:helper,[1,3],null,[3,2]])play(g,m?pt(...m):-1)
  return g
}
const snap=['x.B','WWB','BB.']
const prepared=['BWB','.WB','Bx.']
const connect=['W.W.','xBB.']
const double=['..B.','.xWB','BW..','.BB.']
const ko=['xW.','WB.','B..']
const rescue=['B....','Wx...','W.WB.','BBB..']
let checked=0
for(const n of [9,13,19])for(const swap of [0,1])for(let mask=0;mask<8;mask++){
  const pt=(x,y)=>transform(n,mask,x,y)
  for(const [rows,kind,line] of [
    [snap,'snapback',[pt(1,0),pt(0,0)]],
    [prepared,'snapback',[pt(0,1),pt(0,0)]], // creates an offer using an earlier stone
    [connect,'connect',[pt(1,0),pt(3,0)]],
    [double,'connect',[pt(2,2),pt(3,2)]]
  ]){
    const g=problem(rows,n,mask,swap),events=read(g)
    assert.equal(events.length,1)
    const [e]=events
    assert.equal(e.kind,kind);assert.equal(e.ply,1+swap)
    assert.deepEqual(e.line,line)
    const h=run(g,e.line)
    assert.equal(h.loss.at(-1).length,3)
    assert(h.loss.at(-1).includes(e.target))
    if(kind==='snapback')assert.deepEqual(h.loss.at(-2),[e.sacrifice])
    checked++
  }
  for(const rows of [
    ko,                              // a forbidden recapture
    ['x.B','WW.','BB.'],             // sacrifice without a larger return
    ['BWB','.WB','BB.','....x'],     // unrelated move near a pre-existing offer
    ['W.W.','xB..'],                 // connecting restores two liberties
    ['W..','x..'],                   // an ordinary atari
    ['..B.','.xWB','BW..','WBB.'],   // one side of a double atari can capture out
    rescue                           // connection fails but a distant capture saves
  ]){
    const g=problem(rows,n,mask,swap)
    assert.deepEqual(read(g),[])
    if(rows===rescue){
      const alt=run(g,[pt(1,0)])
      assert.equal(alt.loss.at(-1).length,1)
      assert.equal(F.group(alt.h.at(-1),pt(0,1)).libs.length,2)
      const trap=run(g,[pt(1,2),pt(2,1)])
      assert.equal(trap.h.at(-1)[pt(0,1)],0)
    }
    if(rows===ko){
      const p=F.play(g.h.at(-1),pt(0,1),2-swap,g.h)
      assert(!p.ok);assert.equal(p.reason,'ko')
    }
    checked++
  }
  for(const [helper,setup,kind] of [
    [null,false,'ladder'],[[4,0],false,'ladder'], // friendly stone on the wrong diagonal
    [[n-1,0],false,'ladder'], // unrelated stone
    [[5,5],false,'breaker'],[[5,5],true,'escape'] // no recorded play to omit in a setup
  ]){
    const g=ladder(n,mask,swap,helper,setup),original=JSON.stringify(g)
    const [e,...rest]=read(g)
    assert.equal(rest.length,0)
    assert.equal(e?.kind,kind);assert.equal(e.target,pt(2,2))
    const end=run(g,e.line)
    if(kind==='ladder'){
      assert(end.loss.at(-1).includes(pt(2,2)))
      assert(e.line.length>=10)
    }else assert(F.group(end.h.at(-1),pt(2,2)).libs.length>=3)
    if(kind==='breaker'){
      assert.equal(e.breakerPly,4+swap);assert.equal(e.breaker,pt(5,5))
      const alt=run(ladder(n,mask,swap),e.without)
      assert(alt.loss.at(-1).includes(e.target))
    }
    assert.equal(JSON.stringify(g),original,'reader mutated the game')
    assert.deepEqual(Chase.at(F,end,e.ply),[e],'later moves changed the finding')
    if(mask){
      const [canonical]=read(ladder(n,0,swap,helper,setup))
      const rotate=i=>i<0?i:pt(i%n,Math.floor(i/n))
      assert.deepEqual(e.line,canonical.line.map(rotate))
      if(e.without)assert.deepEqual(e.without,canonical.without.map(rotate))
    }
    checked++
  }
}

// At a sealed edge the defender has no legal way to gain a liberty. The
// illustrated pass should appear only then, immediately before the capture.
{
  const g=start(9)
  g.h[0][22]=g.h[0][80]=1
  for(const i of [19,20,11,-1,28,-1,21])play(g,i)
  const [e]=read(g)
  assert.equal(e.kind,'ladder')
  assert.equal(e.line.at(-2),-1)
  const edge=run(g,e.line.slice(0,-2)),b=edge.h.at(-1)
  for(let i=0;i<b.length;i++){
    const reply=F.play(b,i,2,edge.h)
    if(reply.ok)assert.equal(F.group(reply.board,e.target).libs.length,1)
  }
  assert(run(g,e.line).loss.at(-1).includes(e.target))
}

// White's helper at (5,5) captured a stone. Omitting it changes more than
// its own point, so the escape cannot be attributed by this experiment.
{
  const g=start(9)
  for(const [x,y] of [[1,2],[2,2],[2,1],[6,4],[6,5],[6,6],[0,8],[7,5],[1,3],[5,5],[3,2]])play(g,9*y+x)
  assert.equal(g.loss.at(-2).length,1)
  assert.deepEqual(read(g).map(e=>e.kind),['escape'])
}

// Positional superko must be checked against the whole history, including
// a board older than the triggering move. Synthetic histories isolate this test.
for(const rows of [snap,connect]){
  const g=problem(rows),[e]=read(g)
  const end=run(g,e.line).h.at(-1)
  g.h.unshift(end,end.slice());g.moves.unshift(-1,-1)
  assert.deepEqual(read(g),[])
}
{
  const g=ladder(9,0,0)
  const [e]=read(g)
  // The extension is forbidden by history. This is not evidence of a won ladder.
  const p=run(g,e.line.slice(0,1)).h.at(-1)
  g.h.unshift(p,p.slice());g.moves.unshift(-1,-1)
  assert.deepEqual(read(g),[])
}
{
  const g=problem(snap)
  for(const p of [0,-1,1.5,2,undefined])assert.deepEqual(Chase.at(F,g,p),[])
  assert.deepEqual(read({...g,mode:'quick'}),[])
  assert.deepEqual(read({...g,moves:[-1]}),[])
  const corrupted={...g,h:[g.h[0],F.empty(9)]}
  assert.deepEqual(read(corrupted),[])
}
console.log('PASS',checked,'tactical studies in 8 symmetries, 2 colors and 3 sizes, plus history and mode guards')
