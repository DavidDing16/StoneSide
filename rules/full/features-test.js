// Check the feature encoder's fast legal-move filter against the public rules.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const G=require('./diagnostics')
let seed=1989
Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
assert.equal(G.engine(),'katago')
let count=0,labels=0
const check=(h,c,symmetry)=>{
  const b=h.at(-1),cache=new Map(),f=G.features(b,c,h,cache,symmetry,undefined,7.5)
  const net=G.netWorker()
  assert.deepEqual([...f.valid],[...G.legal(b,c,h)])
  for(let i=0;i<b.length;i++){
    const ch=f.map[i]*22
    assert.equal(net.input[ch],1)
    assert.equal(net.input[ch+1],Number(b[i]===c))
    assert.equal(net.input[ch+2],Number(b[i]===3-c))
    assert.equal(net.input[ch+6],Number(G.play(b,i,c,h).reason==='ko'))
    if(b[i]!==0){
      const libs=G.group(b,i).libs.length
      for(let j=1;j<=3;j++)assert.equal(net.input[ch+j+2],Number(libs===j))
    }
    labels++
  }
  const k=c===1?-7.5:7.5
  assert.equal(net.glob[5],k/20)
  assert.equal(net.glob[18],c===1?-.5:.5)
  const lastIsPass=h.length>1&&b.join('')===h.at(-2).join('')
  assert.equal(net.glob[0],Number(lastIsPass))
  assert.equal(net.glob[14],Number(lastIsPass))
  count++
}
for(let sym=0;sym<8;sym++){
  const ko=Array.from('.XO..XO.O..XO............',v=>'.XO'.indexOf(v))
  const next=G.play(ko,7,1,[ko]).board
  check([ko,next],2,sym)
}
for(let n of [9,13,19]){
  for(let k=0;k<2;k++){
    let h=[G.empty(n)]
    for(let j=0;j<n*n*1.15;j++){
      const c=j%2+1, b=h.at(-1)
      if(j%2===0||j%7===0)check(h,c,j%8)
      let legal=G.legal(b,c,h)
      const m=legal.length&&Math.random()>.04?legal[Math.floor(Math.random()*legal.length)]:-1
      h.push(G.play(b,m,c,h).board)
    }
  }
}
const summary={boards:count,points:labels}
console.log(summary)
fs.writeFileSync('features-testing.json',JSON.stringify(summary,null,2))
