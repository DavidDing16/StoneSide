const assert=require('node:assert/strict')
const F=require('../rules/fullgo.js'),T=require('../web/tesuji.js')
const {example,play}=require('../studio/tesuji/examples.cjs')
const {position,solve,verify}=require('../studio/tesuji/proof.cjs')
const read=(g,ply=g.moves.length)=>T.at(F,g,ply)
const one=(g,kind,first,ply=g.moves.length)=>{
  const hits=read(g,ply)
  assert.equal(hits.length,1)
  const event=hits[0]
  assert.deepEqual([event.kind,event.start,event.ply],[kind,first,ply])
  assert(!/必杀|杀死|已死|必活|必胜|妙手/.test(event.detail))
  return event
}
let studied=0,negative=0,alternatives=0
for(const n of [9,13,19])for(const side of [1,2])for(let sym=0;sym<8;sym++){
  const options={n,side,sym}
  for(const seq of ['asbt','ambnu','ambnv']){
    const {g,start,anchor,spots}=example(seq,options)
    for(let p=0;p<g.moves.length;p++)assert.deepEqual(read(g,p),[])
    const pair=seq==='asbt',kind=pair?'butterfly':'twoHanes'
    const event=one(g,kind,start)
    const group=F.group(g.h.at(-1),anchor)
    assert.equal(group.libs.length,pair?2:3)
    assert.equal(group.stones.length,pair?3:5)
    assert(event.detail.includes(F.coord(n,g.moves.at(-1))))
    if(pair)assert(event.detail.includes(F.coord(n,spots.s)))
    const ply=g.moves.length
    play(g,spots.x)
    assert.deepEqual(read(g),[])
    assert.deepEqual(read(g,ply),[event])
    // Rewinding and a changed future cannot change the recognition.
    const guard=(arr,last)=>new Proxy(arr,{get:(a,key)=>{
      if(typeof key==='string'&&/^\d+$/.test(key)&&+key>last)throw Error('Read a future move')
      return a[key]
    }})
    const prefix={...g,h:guard(g.h,ply),moves:guard(g.moves,ply-1)}
    assert.deepEqual(read(prefix,ply),[event])
    assert.deepEqual(read({...g,mode:'quick'},ply),[])
    assert.deepEqual(read({...g,mode:'puzzle'},ply),[])
    assert.deepEqual(read({...g,pid:'daily'},ply),[])
    // Inject a forbidden board repetition and an inconsistent history separately.
    const h=g.h.slice()
    h[1]=g.h[ply]
    assert.deepEqual(read({...g,h},ply),[])
    h[1]=undefined
    assert.deepEqual(read({...g,h},ply),[])
    h[1]=g.h[1];h[ply]=g.h[ply-1]
    assert.deepEqual(read({...g,h},ply),[])
    studied++
  }
  for(const [seq,setting] of [
    ['atbs',{}],['asbnv',{}],['asbx',{}],['axysbt',{}],['a--sbt',{}],
    ['ambnv',{shape:'two'}],['ambnu',{shape:'outer'}],['asbt',{shape:'oneSide'}],
    ['asbt',{shape:'blocked'}],['asbt',{inset:1}],['ambnu',{inset:1}]
  ]){
    const {g}=example(seq,{...options,...setting})
    assert.deepEqual(read(g),[],seq+' '+JSON.stringify(setting));negative++
  }
}
for(const [seq,wanted] of [['asb','t'],['ambn','uv']]){
  const {g,spots}=example(seq)
  const expected=Array.from(wanted,k=>spots[k]).sort((a,b)=>a-b)
  const found=[]
  for(let m=-1;m<g.n*g.n;m++){
    const r=F.play(g.h.at(-1),m,1+g.moves.length%2,g.h)
    if(!r.ok)continue
    const branch={...g,h:g.h.concat([r.board]),moves:g.moves.concat(m)}
    if(read(branch).length)found.push(m)
    alternatives++
  }
  assert.deepEqual(found,expected)
}
// What the shape allows is distinct from what actually happens next.
for(const seq of ['asbtumvndlerst','asbtvnumerdlts']){
  const {g,start,anchor}=example(seq)
  assert.equal(g.loss.at(-4).length,2)
  assert.equal(g.loss.at(-1).length,10)
  assert(g.loss.at(-1).includes(anchor))
  one(g,'butterfly',start,start+3)
}
const outer=example('asbt',{shape:'outer'})
assert(one(outer.g,'butterfly',outer.start).detail.includes('1 气在别处'))
// A small capture proof, independently checked. A missing pass branch or
// a one-ply shortfall must never be accepted as a universal result.
const sample=example('asbtumvndler'),pos=position(sample,sample.g.moves.length)
assert.equal(solve(pos,2,1),undefined)
assert.equal(solve(pos,1),undefined)
const tree=solve(pos,2)
assert.deepEqual(verify(pos,tree,2),{firstMoves:56,leaves:2919,longest:2})
assert.throws(()=>verify(pos,tree,1))
const corrupt=new Map(tree)
corrupt.delete(-1)
assert.throws(()=>verify(pos,corrupt,2))
corrupt.set(-1,{answer:pos.anchor})
assert.throws(()=>verify(pos,corrupt,2))
assert.equal(solve(position(outer,outer.g.moves.length),2),undefined)
console.log('Edge reading:',studied,'transformed positives,',negative,'near misses,',alternatives,'legal next moves checked')
