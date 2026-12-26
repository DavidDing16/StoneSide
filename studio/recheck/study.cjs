const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {samples,measure,flagged,compare}=require('./report.cjs')
const {binary,hashes,limits}=require('./native.cjs')
const {dir,settings}=require('./run.cjs')
const {coord}=require('./excerpts.cjs')
const engines=[...settings.map(([k])=>k),'reference']
const ids=['short_a','short_b','deeper','native']
function load(limit=48){
  const build=hashes(),records=samples(limit,true)
  for(const row of records){
    const check=JSON.parse(fs.readFileSync(path.join(binary,row.key+'.json'),'utf8'))
    for(const k of ['key','sig','ply','group','id','color'])assert.equal(check[k],row[k])
    assert.deepEqual(check.build,build)
    const a=row.reference=check.reference
    assert(['other','skip','top','loss','major'].includes(a.result))
    for(const arr of [a.leads,a.wins])assert(arr.length===3&&arr.every(Number.isFinite))
    assert(a.wins.every(w=>w>=-50&&w<=50))
    assert([a.playedVisits,...a.choiceVisits].every(v=>Number.isInteger(v)&&v>=0&&v<=limits.maxVisits))
    assert(row.g.moves[row.ply-1]>=0&&row.g.moves[row.ply]>=0)
  }
  return records
}
// Exploratory timing rule only. Do not relabel any move or the shipped policy.
// Stored win deltas are signed percentage points relative to 50%.
function far(a){
  if(a.wins.every(v=>v>=45))return 'ahead'
  if(a.wins.every(v=>v<=-45))return 'behind'
  return null
}
function timing(rows){
  return Object.fromEntries(engines.map(k=>{
    const prompts=rows.filter(r=>flagged(r[k]))
    const detached=prompts.filter(r=>far(r[k]))
    const same=detached.filter(r=>engines.every(j=>far(r[j])===far(r[k])))
    return [k,{flagged:prompts.length,ahead:detached.filter(r=>far(r[k])==='ahead').length,
      behind:detached.filter(r=>far(r[k])==='behind').length,confirmFar:same.length,
      allAgree:detached.filter(r=>engines.every(j=>flagged(r[j]))).length,
      remaining:prompts.length-detached.length}]
  }))
}
function summarize(rows){
  const m=measure(rows)
  const allFlags=r=>engines.filter(k=>flagged(r[k])).length
  const any=rows.filter(r=>allFlags(r)>0)
  const every=any.filter(r=>allFlags(r)===engines.length)
  const top=rows.filter(r=>engines.some(k=>r[k].result==='top'))
  return {...m,timing:timing(rows),an:compare(rows,'shortA','reference'),dn:compare(rows,'deeper','reference'),
    nativeVisits:rows.length*3*limits.maxVisits,any:any.length,every:every.length,debated:any.length-every.length,
    everyoneSkips:rows.filter(r=>engines.every(k=>r[k].result==='skip')).length,
    anyTop:top.length,everyTop:top.filter(r=>engines.every(k=>r[k].result==='top')).length,
    unanimous:rows.filter(r=>engines.every(k=>r[k].result===r.shortA.result)).length}
}
function aggregates(rows){
  const out={all:summarize(rows)}
  for(const group of ['cwi','fox9k']){
    const split=rows.filter(r=>r.group===group)
    assert.equal(split.length,rows.length/2)
    for(const color of ['black','white'])for(const early of [true,false]){
      assert.equal(split.filter(r=>r.color===color&&(r.ply<100)===early).length,rows.length/8)
    }
    out[group]=summarize(split)
  }
  return out
}
function csv(rows){
  const header=['source','game','ply','player','played','reply',
    ...ids.flatMap(k=>['grade','lead_before','lead_played','lead_replied','win_before','win_played','win_replied','played_visits'].map(s=>k+'_'+s))]
  const lines=rows.map(r=>{
    const moves=r.g.moves.slice(r.ply-1,r.ply+1).map(coord)
    const line=[r.group,r.id,r.ply,r.color,...moves,...engines.flatMap(k=>{
      const a=r[k]
      return [a.result,...a.leads.map(n=>n.toFixed(4)),...a.wins.map(n=>(n+50).toFixed(4)),a.playedVisits||'NA']
    })]
    assert.equal(line.length,header.length)
    assert(line.every(x=>/^[a-zA-Z0-9.-]+$/.test(x)))
    return line.join(',')
  })
  return [header.join(','),...lines].join('\n')+'\n'
}
// This projection is also the entire data contract of the blind reader.
// Do not include the SGF, metadata, later moves or any engine result in it.
function position(g,ply){
  const frames=[]
  for(const i of [ply-1,ply,ply+1]){
    const start=i===ply-1
    frames.push({move:start?-1:g.moves[i-1],libs:[],removed:start?[]:g.loss[i-1],size:i===ply||i===ply+1&&!g.loss[ply].includes(g.moves[ply-1])?1:0})
  }
  const diagram={ply:ply-1,anchor:g.moves[ply-1],start:g.h[ply-1].join(''),highlight:[],frames}
  const code=require('node:crypto').createHash('sha256').update(JSON.stringify(diagram)).digest('hex').slice(0,16)
  return {code,...diagram}
}
function compact(r){
  const {g,ply,key,group,id}=r
  const result=engines.map(k=>({
    kind:r[k].result,ask:flagged(r[k]),lead:r[k].leads,win:r[k].wins.map(w=>w+50),
    visits:r[k].choiceVisits.slice(0,4),played:r[k].playedVisits||null
  }))
  return {key,group,id,source:g.source,...position(g,ply),result}
}
module.exports={load,summarize,aggregates,csv,compact,position,engines,far,timing}
if(require.main===module){
  const rows=load(Number(process.argv[2]||48))
  const report=aggregates(rows)
  for(const [k,m] of Object.entries(report)){
    console.log(k,m.any,'any',m.every,'unanimous',m.debated,'split',m.unanimous,'same grades')
    for(const pair of ['ab','ad','an','dn']){
      const {table,...counts}=m[pair]
      console.log(k,pair,JSON.stringify(counts))
    }
  }
  fs.writeFileSync(path.join(dir,'scores-'+rows.length+'.csv'),csv(rows))
  fs.writeFileSync(path.join(dir,'all-'+rows.length+'.json'),JSON.stringify(report,null,2)+'\n')
}
