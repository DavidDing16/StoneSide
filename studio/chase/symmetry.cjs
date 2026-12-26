// Compare all professional positions, including the absent labels. Normalize
// transformed results back to the original board before making assertions.
const assert=require('node:assert/strict')
const F=require('../../rules/fullgo.js'),Chase=require('../../web/chase.js')
const {games}=require('../positions.cjs')
const symmetries=Array.from({length:8},(_,m)=>{
  const index=Array.from({length:361},(_,i)=>{
    let x=i%19,y=Math.floor(i/19)
    if(m&1)x=18-x
    if(m&2)y=18-y
    if(m&4)[x,y]=[y,x]
    return x+19*y
  })
  const inverse=[]
  index.forEach((i,j)=>inverse[i]=j)
  return {index,inverse}
})
let all=0,found=0
for(const g of games()){
  let reference
  for(const {index,inverse} of symmetries){
    const t={n:19,moves:g.moves.map(i=>index[i]??-1),h:g.h.map(b=>inverse.map(i=>b[i]))}
    const original=i=>inverse[i]??-1
    const normalized=[]
    for(let p=1;p<=t.moves.length;p++){
      for(const e of Chase.at(F,t,p))normalized.push({
        p,kind:e.kind,target:original(e.target),sacrifice:original(e.sacrifice),line:e.line.map(original),
        breaker:original(e.breaker),when:e.breakerPly,without:e.without?.map(original)
      })
      all++
    }
    if(reference)assert.deepEqual(normalized,reference,g.id)
    else {reference=normalized;found+=normalized.length}
  }
}
console.log('PASS',all,'transformed positions,',found,'original events, all target points and lines agree')
