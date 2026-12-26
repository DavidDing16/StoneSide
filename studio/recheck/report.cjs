// Describe repeatability, never use these comparisons as a correctness label.
const fs=require('node:fs'),assert=require('node:assert/strict')
const crypto=require('node:crypto'),path=require('node:path')
const {cases,settings,dir}=require('./run.cjs')
const grades=['skip','other','top','loss','major']
const flagged=({result})=>result==='loss'||result==='major'
const drop=a=>a.leads[0]-a.leads[2]  // Positive = estimated lead fell after the reply.
const mid=xs=>{
  const a=xs.slice().sort((x,y)=>x-y),m=Math.floor(a.length/2)
  return m*2===a.length?(a[m]+a[m-1])/2:a[m]
}
function samples(limit=48,includeGames=false){
  assert(Number.isInteger(limit)&&limit>=4&&limit%4===0&&limit<=48)
  const rows=[],unique=new Set()
  const hash=content=>crypto.createHash('sha256').update(content).digest('hex')
  const build=hash(['../../rules/fullgo.js','../../web/baixi-core.js','../../web/joseki.js','run.cjs']
    .map(file=>hash(fs.readFileSync(path.join(__dirname,file)))).join(':'))
  for(const {key,group,g,j} of cases(limit)){
    const r=JSON.parse(fs.readFileSync(path.join(dir,key+'.json'),'utf8'))
    const order={key,build,group,id:g.id,sig:g.sig,ply:j,color:j%2?'black':'white'}
    for(const k in order)assert.equal(r[k],order[k],k+' on '+g.id)
    assert(!unique.has(r.sig));unique.add(r.sig)
    for(const [kind,n] of settings){
      const a=r[kind]
      assert(grades.includes(a.result))
      for(const v of [a.wins,a.leads])assert(v.length===3&&v.every(Number.isFinite))
      assert(a.wins.every(v=>Math.abs(v)<=50))
      assert([a.playedVisits,...a.choiceVisits].every(v=>Number.isInteger(v)&&v>=0&&v<=n))
    }
    rows.push(includeGames?{...r,g}:r)
  }
  assert.equal(rows.length,limit*2)
  return rows
}
function compare(rows,x,y){
  const table=Object.fromEntries(grades.map(i=>[i,Object.fromEntries(grades.map(j=>[j,0]))]))
  const count=f=>rows.filter(r=>f(r[x],r[y])).length
  for(const r of rows)table[r[x].result][r[y].result]++
  const diff=rows.map(r=>Math.abs(drop(r[x])-drop(r[y])))
  return {n:rows.length,table,
    same:count((a,b)=>a.result===b.result),
    neitherSkipped:count((a,b)=>a.result!=='skip'&&b.result!=='skip'),
    initial:count(a=>flagged(a)),final:count((a,b)=>flagged(b)),
    persist:count((a,b)=>flagged(a)&&flagged(b)),
    change:count((a,b)=>flagged(a)&&!flagged(b)&&b.result!=='skip'),
    abstain:count((a,b)=>flagged(a)&&b.result==='skip'),
    new:count((a,b)=>!flagged(a)&&flagged(b)),
    top:count(a=>a.result==='top'),topAgain:count((a,b)=>a.result==='top'&&b.result==='top'),
    topToLoss:count((a,b)=>a.result==='top'&&flagged(b)),
    medianDrift:mid(diff),over2:diff.filter(d=>d>2).length,
    signFlips:count((a,b)=>drop(a)*drop(b)<0),
    flipsOver2:count((a,b)=>drop(a)*drop(b)<0&&Math.abs(drop(a)-drop(b))>2)}
}
function measure(rows){
  const both=rows.filter(r=>flagged(r.shortA)&&flagged(r.shortB))
  const flags=both.filter(r=>flagged(r.deeper)).length
  const skip=both.filter(r=>r.deeper.result==='skip').length
  return {ab:compare(rows,'shortA','shortB'),ad:compare(rows,'shortA','deeper'),bd:compare(rows,'shortB','deeper'),
    dual:{shortBoth:both.length,alsoDeeper:flags,deeperAbstains:skip,deeperUnflagged:both.length-flags-skip},
    totalVisits:rows.length*settings.reduce((n,[,v])=>n+3*v,0)}
}
module.exports={samples,measure,drop,flagged,compare}
if(require.main===module){
  const rows=samples(Number(process.argv[2]||48))
  const report=Object.fromEntries(['all','cwi','fox9k'].map(k=>[k,measure(rows.filter(r=>k==='all'||r.group===k))]))
  for(const [k,{ab,ad,bd,dual,totalVisits}] of Object.entries(report)){
    console.log(k,totalVisits,'visits')
    for(const [type,{table,...counts}] of Object.entries({ab,ad,bd}))console.log(type,JSON.stringify(counts))
    console.log('dual',dual)
  }
  const file=path.join(dir,'report-'+rows.length+'.json')
  fs.writeFileSync(file,JSON.stringify(report,null,2)+'\n')
}
