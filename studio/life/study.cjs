// Check local proofs against independently replayed, anonymized records.
// Usage: node studio/life/study.cjs pro|first|last [--examples]
const assert=require('node:assert/strict')
const F=require('../../rules/fullgo.js'),Life=require('../../web/life.js')
const split=process.argv[2]||'pro'
assert(['pro','first','last'].includes(split))
const sample=split==='pro'?require('../positions.cjs').games():require('../chase/fox.cjs').games(split)
const counts={},evidence={},timings={suggest:[],detail:[]}
function add(key,n=1){counts[key]=(counts[key]||0)+n}
function example(key,g,c,suffix='',ply=g.moves.length){
  const row=[g.id,ply,'BW'[c.color-1]+F.coord(g.n,c.at),c.stones.length,suffix].join(' ')
  const items=evidence[key]??=[]
  if(items.length<5&&!items.some(s=>s.startsWith(g.id+' ')))items.push(row)
}
const list=(n,line)=>line.map(p=>p<0?'pass':F.coord(n,p)).join('-')
const adjacent=(n,p)=>[p-n,p-1,p+1,p+n].filter(q=>q>=0&&q<n*n&&
  Math.abs(q%n-p%n)+Math.abs(Math.floor(q/n)-Math.floor(p/n))===1)
function start(g,first){
  const h=g.h.slice(),turn=1+g.moves.length%2
  if(first!==turn)h.push(F.play(h.at(-1),-1,turn,h).board)
  return h
}

// A concrete counterexample to "two enclosed intersections must be two eyes".
// If the defender always passes, can the opponent take the target in <=6 plays?
// A failed bounded search is left unlabelled. Check full legality, including passes.
function witness(g,c){
  const {n}=g,attacker=3-c.color,h=start(g,attacker)
  let left=300
  function visit(depth){
    if(--left<0||!depth)return
    const b=h.at(-1),{libs}=F.group(b,c.at)
    if(libs.length>depth)return
    const moves=new Set(libs)
    for(const p of libs)for(const q of adjacent(n,p))if(b[q]===c.color){
      const support=F.group(b,q)
      if(support.libs.length<=depth)for(const t of support.libs)moves.add(t)
    }
    for(const p of moves){
      if(left<=0)break
      const r=F.play(b,p,attacker,h)
      if(!r.ok)continue
      if(r.captured.includes(c.at))return [p]
      h.push(r.board)
      h.push(F.play(r.board,-1,c.color,h).board)
      const line=visit(depth-1)
      h.pop();h.pop()
      if(line)return [p,...line]
    }
  }
  return visit(6)
}
function certify(g,c,proof){
  for(const x of proof.branches||[])if(x.line){
    const h=start(g,x.first)
    for(const [i,p] of x.line.entries()){
      const r=F.play(h.at(-1),p,i%2?3-x.first:x.first,h)
      assert(r.ok,'invalid branch '+g.id)
      h.push(r.board)
    }
    const b=h.at(-1)
    if(x.state==='take')assert.equal(b[c.at],0)
    else{
      assert.equal(x.state,'live')
      assert.equal(b[c.at],c.color)
      assert(Life.chains(F,b,h).some(q=>q.stones.includes(c.at)&&q.alive))
    }
    add('verifiedLines')
  }
}
// Save coordinates and claims only. The sources are re-read for every run.
function anchors(g){
  const b=g.h.at(-1),at=s=>b.findIndex((_,i)=>F.coord(g.n,i)===s)
  function line(first,seq){
    assert.equal(first,1+g.moves.length%2)
    const h=g.h.slice(),steps=[]
    for(const [k,loc] of seq.split(' ').entries()){
      const p=loc==='-'?-1:at(loc)
      assert(p>=0||loc==='-')
      const r=F.play(h.at(-1),p,k%2?3-first:first,h)
      assert(r.ok)
      steps.push(r);h.push(r.board)
    }
    return {h,steps}
  }
  if(g.id==='Hon-2016-2'){
    assert.equal(g.moves.length,230)
    assert.equal(b[at('C10')],2)
    assert.equal(Life.solve(F,g,at('C10')).state,'unknown')
    const {steps}=line(1,'C13 - B12 - C11 - C9')
    assert(steps.at(-1).captured.includes(at('C10')))
  }
  if(g.id==='Hon-2016-3'){
    assert.equal(g.moves.length,207)
    const pass=Life.solve(F,g,at('H7'))
    assert.equal(pass.state,'alive')
    assert.deepEqual(pass.eyes,[[at('H5')],[at('G4')]])
    const ko=line(2,'Q9')
    assert.equal(F.play(ko.h.at(-1),at('Q10'),1,ko.h).reason,'ko')
    assert.equal(Life.solve(F,g,at('Q10')).why,'ko')
    const {steps}=line(2,'- D6 D7')
    assert.deepEqual(steps.map(r=>r.captured.length),[0,1,3])
    assert.equal(Life.solve(F,g,at('D7')).why,'snap')
  }
  if(g.id==='Kis-2016-2'){
    assert.equal(g.moves.length,273)
    assert.equal(Life.solve(F,g,at('L2')).state,'take')
    for(const seq of ['- M1 M2 - L1','M1 M2 L1'])
      assert(line(2,seq).steps.at(-1).captured.includes(at('L2')))
  }
}
for(const g of sample){
  anchors(g)
  add('games');add('plies',g.moves.length)
  // Actual captures supply negatives. Never label a string pass-alive when
  // a legal move immediately following this very position captures it.
  for(const [i,removed] of g.loss.entries())if(removed.length){
    const groups=Life.chains(F,g.h[i],g.h.slice(0,i+1))
    add('captureMoves')
    for(const c of groups)if(removed.includes(c.at)){
      assert(!c.alive)
      assert.deepEqual(c.libs,[g.moves[i]])
      add('capturedGroups')
      if(c.guard){add('actualGuard');example('actualGuard',g,c,c.guard+' '+F.coord(g.n,g.moves[i]),i)}
      else{
        assert.equal(c.take,g.moves[i])
        add('actualDirect');example('actualDirect',g,c,F.coord(g.n,c.take),i)
      }
    }
  }
  const b=g.h.at(-1),all=Life.chains(F,b,g.h)
  const points=all.map(c=>c.at)
  const before=performance.now(),marks=Life.suggest(F,g,points)
  timings.suggest.push(performance.now()-before)
  const kept=new Set(marks)
  for(const c of all){
    add('finalGroups')
    const t=performance.now(),preview=Life.solve(F,g,c.at,1400,undefined,t+35)
    const ms=performance.now()-t
    timings.detail.push(ms)
    // Timings match the interactive reader. Classify positions with the
    // deterministic node budget even if this particular CPU got interrupted.
    const proof=ms>=35?Life.solve(F,g,c.at):preview
    if(ms>=35&&JSON.stringify(proof)!==JSON.stringify(preview))add('timedOut')
    const open=proof.branches?.some(x=>x.why==='size'||x.why==='wall')
    const key=open?'oneMoveOnly':proof.why||proof.state
    add(key)
    certify(g,c,proof)
    assert(c.stones.every(p=>kept.has(p)===kept.has(c.at)))
    if(c.alive||c.guard||proof.branches?.some(x=>x.state==='live'))assert(!kept.has(c.at))
    if(!kept.has(c.at))add('guarded')
    const summary=proof.eyes?proof.eyes.slice(0,2).map(e=>list(g.n,e)).join(' / '):
      (proof.branches||[]).map(x=>(x.first===1?'B':'W')+' '+(x.line?list(g.n,x.line):x.why)).join(' / ')
    example(key,g,c,summary)
    const enclosed=c.libs.filter(p=>adjacent(g.n,p).every(q=>b[q]===c.color))
    if(enclosed.length>=2){
      add('apparentEyes')
      if(c.alive)assert.equal(witness(g,c),undefined)
      else{
        add('apparentOnly')
        const line=witness(g,c)
        if(line){
          add('refuted')
          example('refuted',g,c,'apparent '+list(g.n,enclosed)+' attack '+list(g.n,line))
        }
      }
    }
  }
}
console.log(split,counts)
for(const [k,data] of Object.entries(timings)){
  data.sort((x,y)=>x-y)
  console.log(k,'ms p50 p95 max',...[.5,.95,1].map(q=>data[Math.ceil(q*data.length)-1].toFixed(3)))
}
if(process.argv.includes('--examples'))console.dir(evidence,{depth:3})
