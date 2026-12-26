// Local fixtures for crosscheck.py. Files contain private study material.
// Keep them under .proof/, never in the repository or in a web build.
const assert=require('node:assert/strict')
const crypto=require('node:crypto')
const fs=require('node:fs')
const path=require('node:path')
const F=require('../../rules/fullgo.js'),Chase=require('../../web/chase.js')
const pro=require('../positions.cjs'),fox=require('./fox.cjs')
const folder=path.resolve(__dirname,'../../.proof/chase/crosscheck')
const selected={'9k-b052f3a865e6':[114,'ladder'],'9k-ceb5af2b420b':[73,'breaker'],'9k-2000d5f38594':[33,'escape']}
const sources={pro:pro.games,first:()=>fox.games('first'),last:()=>fox.games('last'),
  selected:()=>fox.games('stairs',Object.keys(selected))}
const hash=()=>crypto.createHash('sha256')
const indices=a=>[...a].sort((a,b)=>a-b)

function play(h,m){
  const r=F.play(h.at(-1),m,2-h.length%2,h)
  assert(r.ok)
  h.push(r.board)
  return r
}

// Export claims to test, not the starting board. Python must reach the
// position itself using just the sequence of player decisions.
function branch(h,line,q){
  const digest=hash()
  const steps=line.map(m=>{
    const r=play(h,m),s=F.group(r.board,q)
    digest.update(Buffer.from(r.board))
    return [m,indices(r.captured),s.stones.length,s.libs.length,F.group(r.board,m).libs.length]
  })
  return {steps,boards:digest.digest('hex')}
}
function event(g,e){
  const {kind,ply,target,sacrifice,breaker,breakerPly}=e
  const actual=e.line.every((m,j)=>g.moves[ply+j]===m)
  const line=branch(g.h.slice(0,ply+1),e.line,target)
  const item={kind,ply,target,sacrifice,breaker,breakerPly,actual,line}
  if(kind==='breaker'){
    const h=g.h.slice(0,breakerPly)
    for(let i=breakerPly;i<=ply;i++)play(h,i===breakerPly?-1:g.moves[i-1])
    item.without=branch(h,e.without,target)
  }
  return item
}

function exportSet(name){
  if(!Object.hasOwn(sources,name))throw Error('Choose pro, first, last or selected')
  fs.mkdirSync(folder,{recursive:true})
  const file=path.join(folder,name+'.jsonl'),partial=file+'.tmp'
  const fd=fs.openSync(partial,'w',0o600)
  const corpus=hash(),kinds={}
  let count=0,plies=0
  try{
    for(const g of sources[name]()){
      count++;plies+=g.moves.length;corpus.update(g.sig)
      const digest=hash(),events=[],ko=[]
      for(let ply=1;ply<=g.moves.length;ply++){
        const b=g.h[ply],m=g.moves[ply-1]
        digest.update(Buffer.from(b))
        if(g.loss[ply-1].length===1){
          const s=F.group(b,m)
          if(s.stones.length===1&&s.libs.length===1){
            const r=F.play(b,s.libs[0],1+ply%2,g.h.slice(0,ply+1))
            assert.equal(r.reason,'ko')
            ko.push(ply)
          }
        }
        if(name==='selected'&&ply!==selected[g.id][0])continue
        for(const e of Chase.at(F,g,ply)){
          if(name==='selected'&&e.kind!==selected[g.id][1])continue
          const row=event(g,e)
          events.push(row)
          kinds[e.kind]=(kinds[e.kind]||0)+1
        }
      }
      if(name==='selected')assert(events.length===1&&events[0].actual)
      const row={id:g.id,sig:g.sig,moves:g.moves,captures:g.loss.map(indices),boards:digest.digest('hex'),ko,events}
      fs.writeFileSync(fd,JSON.stringify(row)+'\n')
    }
  }finally{fs.closeSync(fd)}
  fs.renameSync(partial,file)
  console.log(JSON.stringify({name,count,plies,kinds,corpus:corpus.digest('hex')}))
}
for(const name of process.argv.slice(2).length?process.argv.slice(2):['pro'])exportSet(name)
