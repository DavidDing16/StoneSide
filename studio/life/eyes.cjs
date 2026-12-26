// Enumerate free polyominoes of sizes 1–6 in an interior, sealed eye.
// Run separately from CI; tests/life.cjs exercises a representative subset.
const assert=require('node:assert/strict')
const F=require('../../rules/fullgo.js'),Life=require('../../web/life.js')
function rotate(points,d){
  const turned=points.map(([x,y])=>{
    if(d&1)x=-x
    if(d&2)y=-y
    return d&4?[y,x]:[x,y]
  })
  const x0=Math.min(...turned.map(p=>p[0])),y0=Math.min(...turned.map(p=>p[1]))
  return turned.map(([x,y])=>[x-x0,y-y0]).sort(([a,b],[c,d])=>b-d||a-c)
}
const key=points=>Array.from({length:8},(_,d)=>JSON.stringify(rotate(points,d))).sort()[0]
function grow(forms){
  const next=new Set()
  for(const data of forms){
    const points=JSON.parse(data)
    for(const [x,y] of points)for(const [u,v] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])
      if(!points.some(p=>p[0]===u&&p[1]===v))next.add(key([...points,[u,v]]))
  }
  return next
}
const standard=new Map()
function mark(outcome,rows){
  const points=rows.flatMap((row,y)=>Array.from(row,(c,x)=>c==='.'?[x,y]:null).filter(Boolean))
  standard.set(key(points),outcome)
}
for(const rows of [['.'],['..'],['..','..']])mark('take',rows)
for(const rows of [['...'],['..','O.'],['...','O.O'],['...','..O'],['O.O','...','O.O'],['O.O','...','..O']])
  mark('first',rows)
assert.equal(standard.size,9)
const n=13,limit=Number(process.argv[2]||1400)
let forms=new Set([key([[0,0]])]),trials=0
for(const k of [1,2,3,4,5,6]){
  assert.equal(forms.size,[0,1,1,2,5,12,35][k])
  const stats={}
  for(const id of forms){
    const outcomes=new Set()
    for(let d=0;d<8;d++)for(const color of [1,2]){
      const shape=rotate(JSON.parse(id),d),b=F.empty(n).fill(3-color)
      const w=3+Math.max(...shape.map(p=>p[0])),h=3+Math.max(...shape.map(p=>p[1]))
      for(let y=1;y<=h;y++)for(let x=1;x<=w;x++)b[y*n+x]=color
      for(const [x,y] of shape)b[(2+y)*n+x+2]=0
      b[n*(n-1)+1]=b[n*(n-1)+3]=0
      const r=Life.solve(F,{h:[b]},n+1,limit)
      const expected=standard.get(id)||'live'
      if(r.state!=='unknown')assert.equal(r.state,expected,id+' transform '+d)
      outcomes.add(r.state)
      trials++
    }
    const result=[...outcomes].sort().join('/')
    stats[result]=(stats[result]||0)+1
    if(outcomes.has('unknown'))console.log('Inconclusive',k,id,result)
  }
  console.log(k,'points,',forms.size,'shapes',stats)
  if(k<6)forms=grow(forms)
}
console.log(trials,'trials,',limit,'node budget per starting color')
