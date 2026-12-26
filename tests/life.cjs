// Pure Go rules and synthetic boards. No neural network inference or external SGF.
const assert=require('node:assert/strict')
const F=require('../rules/fullgo.js'),Life=require('../web/life.js')
const diagram=rows=>{
  assert(rows.every(row=>row.length===rows.length&&/^[.XO]+$/.test(row)))
  const b=Array.from(rows.join(''),s=>'.XO'.indexOf(s))
  assert(Life.chains(F,b).every(c=>c.libs.length))
  return b
}
const proof=(b,p)=>Life.solve(F,{h:[b]},p)
const proposals=(b,dead)=>Life.suggest(F,{h:[b]},dead)
function replay(h,at,branch){
  const path=h.slice(),color=path.at(-1)[at]
  if(branch.state==='unknown'){assert(!branch.line);return}
  for(const [k,p] of branch.line.entries()){
    const step=F.play(path.at(-1),p,k%2?3-branch.first:branch.first,path)
    assert(step.ok,'illegal variation '+step.reason)
    path.push(step.board)
  }
  const end=path.at(-1)
  if(branch.state==='take')assert.equal(end[at],0)
  else{
    assert.equal(branch.state,'live')
    assert.equal(end[at],color)
    assert(Life.chains(F,end).find(c=>c.stones.includes(at)).alive)
  }
}

// A weak boundary chain invalidates the second eye in the next iteration.
const falseEye=diagram(['XXXXXXX','X.XXXXX','XXX.XXX','OOOXOOO','OOOOOOO','.......','.......'])
assert(!Life.chains(F,falseEye).some(c=>c.alive))
const capture=F.play(falseEye,17,2,[falseEye])
assert.deepEqual(capture.captured,[24])
assert(F.play(capture.board,8,2).captured.includes(0))
// Shared vital regions are legal proof when both chains survive elimination.
const mutual=diagram(['XX.','X.X','.XX'])
assert(Life.chains(F,mutual).every(c=>c.alive&&c.eyes.length===3))
assert.deepEqual(proposals(mutual,[0,5]),[])

// The opponent at the center joins the two apparent eyes. Both players
// can punish the first fill. One eye per side plus a shared liberty is also uncertain.
for(const b of [diagram(['XXX','.O.','XXX']),
    diagram(['XXXXXXX','X.XXOOO','XXX.O.O','XXXXOOO','XXXXOOO','XXXXOOO','XXXXOOO'])]){
  assert(Life.chains(F,b).every(c=>!c.alive&&c.guard==='shared'))
  assert.deepEqual(proposals(b,b.map((_,p)=>p)),[])
  assert.equal(proof(b,0).why,'shared')
}
const ko=diagram(['...','.XO','X.X']),snap=diagram(['...','XXO','O.X'])
const rec=F.play(ko,7,2,[ko])
assert.equal(proof(ko,8).why,'ko')
assert.equal(F.play(rec.board,8,1,[ko,rec.board]).reason,'ko')
assert.equal(Life.solve(F,{h:[ko,rec.board]},7).why,'ko')
assert.deepEqual(Life.suggest(F,{h:[ko,rec.board]},[7]),[])
assert.equal(proof(snap,8).why,'snap')
const take=F.play(snap,7,2,[snap])
assert(F.play(take.board,8,1,[snap,take.board]).captured.length>1)
assert.deepEqual(proposals(snap,[8]),[])

function pocket(eyes,n=9){
  const b=F.empty(n).fill(1),w=eyes[0].length+2,h=eyes.length+2
  for(let y=1;y<=h;y++)
    for(let x=1;x<=w;x++)b[n*y+x]=eyes[y-2]?.[x-2]==='.'?0:2
  b[n*(n-1)+1]=b[n*(n-1)+3]=0
  return b
}
function symmetry(n,xform,p){
  let x=p%n,y=Math.floor(p/n)
  if(xform&1)x=n-1-x
  if(xform&2)y=n-1-y
  return xform&4?n*x+y:n*y+x
}
// A solid external wall with two independent eyes. '.' denotes empty eye
// space and 'O' is part of the defender. All patterns are away from the edge.
const cases=[
  ['one point',['.'],'take'],['two points',['..'],'take'],
  ['straight three',['...'],'first',21],['bent three',['..','O.'],'first',21],
  ['straight four',['....'],'live'],['bent four',['...','OO.'],'live'],
  ['square four',['..','..'],'take'],['pyramid four',['...','O.O'],'first',21],
  ['straight five',['.....'],'live'],['bulky five',['...','..O'],'first',21],
  ['cross five',['O.O','...','O.O'],'first',30],
  ['rabbity six',['O.O','...','..O'],'first',30],
  ['extended cross',['O.O','...','O.O','O.O'],'live']
]
for(const [name,space,state,vital] of cases){
  const original=pocket(space)
  for(let d=0;d<8;d++)for(const swap of [0,1]){
    const b=[],at=symmetry(9,d,10)
    original.forEach((v,i)=>b[symmetry(9,d,i)]=v&&swap?3-v:v)
    const h=Object.freeze([Object.freeze(b)])
    const result=Life.solve(F,{h},at)
    assert.equal(result.state,state,name+' '+d+' '+swap)
    for(const branch of result.branches){
      const attack=branch.first!==b[at]
      assert.equal(branch.state,state==='first'?(attack?'take':'live'):state)
      if(vital&&attack)assert.equal(branch.line[0],symmetry(9,d,vital),name)
      replay(h,at,branch)
    }
    if(state!=='take')assert.deepEqual(proposals(b,[at]),[],name)
  }
}
for(const n of [9,13,19]){
  const b=pocket(['...'],n)
  assert.equal(proof(b,n+1).state,'first')
  const limited=Life.solve(F,{h:[b]},n+1,0)
  assert(limited.branches.every(branch=>branch.state==='unknown'&&branch.why==='limit'))
  const timeout=Life.solve(F,{h:[b]},n+1,1400,undefined,0)
  assert(timeout.branches.every(branch=>branch.state==='unknown'&&branch.why==='limit'))
  const vital=n*2+3,old=F.play(b,vital,1).board
  // Inject a conflicting historical position. The shape cannot override superko.
  const blocked=Life.solve(F,{h:[old,b]},n+1)
  assert.equal(blocked.branches[0].state,'unknown')
  assert.equal(blocked.branches[0].why,'ko')
  b[n*(n-1)+1]=1
  assert.equal(proof(b,n+1).why,'wall')
}
const corner=diagram(['...OXXXXX','.OOOXXXXX','OOOOXXXXX','XXXXXXXXX','XXXXXXXXX','XXXXXXXXX','XXXXXXXXX','XXXXXXXXX','X.X.XXXXX'])
assert.equal(proof(corner,3).branches[0].why,'ko','bent four in a corner')
assert.deepEqual(proposals(corner,[3]),[])
const open=diagram(['.....','..X..','.XO..','..X..','.....'])
const tentative=proof(open,12)
assert.equal(tentative.state,'unknown')
assert.equal(tentative.branches[0].state,'take')
replay([open],12,tentative.branches[0])
const g={h:[pocket(['..'])]},marks=Life.suggest(F,g,[0,10,11,10,null,-1,500,'0'])
assert.equal(marks.length,10)
assert(!marks.includes(0))
marks.pop()
assert.equal(g.proposal.length,10,'the engine snapshot must not track edits')
assert.deepEqual(proposals(g.h[0],null),[])
assert.deepEqual(g.reviewGroups,[0])
// An engine suggestion can disagree with a ko warning. Keep one anchor,
// including when an estimator supplies a single point from a larger string.
const conflict={h:[F.empty(9)]}
for(const [i,m] of [80,71,70,0,78].entries()){
  const r=F.play(conflict.h.at(-1),m,i%2+1,conflict.h)
  assert(r.ok)
  conflict.h.push(r.board)
}
assert.deepEqual(Life.suggest(F,conflict,[80,0,80]),[0])
assert.deepEqual(conflict.reviewGroups,[80])
assert.equal(Life.solve(F,conflict,80).why,'ko')
assert.deepEqual(Life.suggest(F,conflict,[]),[])
assert(!conflict.reviewGroups)

// Independent oracle. Exhaust every legal board coloring without zero-liberty
// strings on 3x3. The defender always passes. The attacking stone count
// strictly increases, so these paths cannot repeat and need no history.
const memo=[null,new Map(),new Map()]
function vulnerable(b,attacker){
  const key=b.join(''),m=memo[attacker]
  if(m.has(key))return m.get(key)
  let mask=0
  for(let p=0;p<9;p++)if(!b[p]){
    const r=F.play(b,p,attacker)
    if(!r.ok)continue
    for(const t of r.captured)mask|=1<<t
    mask|=vulnerable(r.board,attacker)
  }
  m.set(key,mask)
  return mask
}
let boards=0,checked=0,alive=0
for(let i=0;i<3**9;i++){
  const b=Array.from(i.toString(3).padStart(9,'0'),Number)
  if(b.some((color,p)=>color&&!F.group(b,p).libs.length))continue
  boards++
  const all=Life.chains(F,b)
  assert.equal(all.reduce((n,c)=>n+c.stones.length,0),b.filter(Boolean).length)
  for(const c of all){
    const expected=!(vulnerable(b,3-c.color)&(1<<c.at))
    assert.equal(c.alive,expected,'pass-alive '+b.join('')+' at '+c.at)
    checked++;if(expected)alive++
  }
}
assert.deepEqual([boards,checked,alive],[12675,39122,2224])
console.log('Life:',checked,'strings vs pass-only oracle,',cases.length*16,'closed fights, seki, ko, false eyes, snapback and safe suggestions')
