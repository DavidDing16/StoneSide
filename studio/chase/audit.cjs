// Run after fetching public fixtures. Prints aggregate counts and a few
// anonymized witnesses, never the underlying SGFs, player metadata or game.
const assert=require('node:assert/strict')
const F=require('../../rules/fullgo.js'),Chase=require('../../web/chase.js'),Ref=require('./reference.cjs')
const kinds=['ladder','breaker','escape','snapback','connect']
const point=i=>F.coord(19,i)
const sample=(g,p)=>[g.id,p,point(g.moves[p-1])]
const exact=(g,p,e)=>e.line.every((x,i)=>x===g.moves[p+i])

// These tests are defined by the board or the actual follow-up, independently
// of whether Chase emitted an event. Negative sets may overlap.
function challenges(g,p,events,stats,gaps){
  const b=g.h[p],x=g.moves[p-1],c=1+p%2
  if(x<0)return
  const h=g.h.slice(0,p+1),old=h[p-1],self=F.group(b,x)
  const count=(k,matches,detail=[],negative=false)=>{
    const row=stats[k]??={total:0,hits:0}
    row.total++
    if(matches)row.hits++
    else row.example??=[...sample(g,p),...detail].join(' ')
    if(negative)assert(!matches,'false positive '+k+' '+g.id+' '+p)
  }
  const note=why=>gaps[why]=(gaps[why]||0)+1
  if(g.loss[p]?.length===1&&g.loss[p][0]===g.moves[p+1]&&
    g.loss[p+1]?.length>1&&g.loss[p+1].includes(g.moves[p])){
    const hit=events.some(e=>e.kind==='snapback'&&exact(g,p,e))
    count('observedRecapture',hit)
    if(!hit){
      const i=g.moves[p],j=g.moves[p+1]
      const r=F.play(g.h[p+2],i,c,g.h.slice(0,p+3))
      const prior=F.play(old,i,c,h.slice(0,-1))
      const back=prior.ok&&F.play(prior.board,j,3-c,[...h.slice(0,-1),prior.board])
      note(r.ok&&r.captured.includes(j)?'snapback:retaken':g.loss[p-1].length?'snapback:afterCapture':
        back?.captured?.length>=2?'snapback:alreadyAvailable':'snapback:other')
    }
  }
  if(self.stones.length===1&&self.libs.length===1){
    const m=self.libs[0],r=F.play(b,m,c,h)
    if(g.loss[p-1].length===1&&r.reason==='ko')count('ko',events.length,[point(m)],true)
    if(!g.loss[p-1].length&&r.ok&&r.captured.length===1&&r.captured[0]===x){
      const s=F.play(r.board,x,3-c,[...h,r.board])
      if(!s.ok||s.captured.length<2||!s.captured.includes(m))
        count('sacrifice',events.some(e=>e.kind==='snapback'&&e.sacrifice===x),[point(m)],true)
    }
  }
  if(g.loss[p-1].length)return
  let connected
  const seen=new Set()
  for(const q of [x-19,x+19,x-1,x+1]){
    if(b[q]!==c||Math.abs(x%19-q%19)>1||seen.has(q))continue
    const s=F.group(b,q)
    for(const i of s.stones)seen.add(i)
    if(s.libs.length!==1||F.group(old,q).libs.length!==2)continue
    const target=events.filter(e=>s.stones.includes(e.target))
    const chase=target.some(e=>['ladder','breaker','escape'].includes(e.kind))
    const i=s.libs[0],r=F.play(b,i,c,h)
    if(!r.ok)continue
    const t=F.group(r.board,q),detail=[point(q),point(i),t.libs.length]
    if(t.libs.length>=3)count('outInOne',chase,detail,true)
    if(r.captured.length||t.stones.length<=s.stones.length+1)continue
    const trap=events.some(e=>e.kind==='connect'&&e.line[0]===i)
    if(t.libs.length>=2)count('liveConnection',trap,detail,true)
    if(t.libs.length!==1)continue
    const other=[...Ref.saves(h,q)].filter(([m])=>m!==i)
    if(!connected&&g.moves[p]===i&&g.moves[p+1]===t.libs[0]&&g.loss[p+1]?.includes(q)){
      const grab=F.play(b,i,3-c,h)
      connected=self.libs.length<2?'selfAtari':F.group(g.h[p+2],t.libs[0]).libs.length<2?'retakeRisk':
        other.length?'counterCapture':!grab.ok||F.group(grab.board,i).libs.length<2?'unsafeCapture':'other'
    }
    const alt=other.find(([,a])=>F.group(a.board,q).libs.length>=2)
    if(alt)count('counterCapture',trap,[...detail,point(alt[0])],true)
  }
  if(connected){
    const hit=events.some(e=>e.kind==='connect'&&exact(g,p,e))
    count('observedConnection',hit)
    if(!hit)note('connect:'+connected)
  }
}

function audit(games,name){
  const result={},negatives={},gaps={},times=[]
  for(const k of kinds)result[k]={count:0,games:0,sameFirst:0,sameLine:0,longest:0}
  let positions=0,emitted=0
  for(const g of games){
    const present=new Set()
    let total=0
    for(let p=1;p<=g.moves.length;p++){
      positions++
      const begin=performance.now()
      const events=Chase.at(F,g,p)
      total+=performance.now()-begin
      if(events.length)emitted++
      challenges(g,p,events,negatives,gaps)
      for(const e of events){
        try{Ref.check(g,e)}
        catch(err){console.error('Failed',name,g.id,p,e.kind);throw err}
        assert.equal(e.ply,p)
        const z=result[e.kind]
        z.count++;present.add(e.kind)
        if(e.line[0]===g.moves[p])z.sameFirst++
        if(exact(g,p,e)){
          z.sameLine++
          z.example??=sample(g,p).join(' ')
        }
        z.longest=Math.max(z.longest,e.line.length)
      }
    }
    times.push(total)
    for(const k of present)result[k].games++
  }
  times.sort((a,b)=>a-b)
  const ms=f=>Math.round(times[Math.min(times.length-1,Math.floor(times.length*f))]*10)/10
  console.log(name,{games:times.length,positions,emitted,medianMs:ms(.5),p95Ms:ms(.95),maxMs:ms(1)})
  console.table(result)
  console.table(negatives)
  console.log('Broader observed lines omitted by the strict reader',gaps)
}
if(require.main===module){
  const arg=process.argv[2]||'pro'
  if(arg==='pro')audit(require('../positions.cjs').games(),'CWI')
  else if(arg==='first'||arg==='last')audit(require('./fox.cjs').games(arg),'9k '+arg)
  else throw Error('Pass pro, first or last')
}
