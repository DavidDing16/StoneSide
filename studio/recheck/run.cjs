// Offline experiment. The shipped search engine and policy remain unchanged.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const F=require('../../rules/fullgo.js'),policy=require('../../web/baixi-core.js')(F,require('../../web/events.js').observe)
const hash=s=>crypto.createHash('sha256').update(s).digest('hex')
const seed=s=>parseInt(hash(s).slice(0,8),16)||1
const dir=path.join(__dirname,'../../.proof/recheck')
const settings=[['shortA',48],['shortB',48],['deeper',192]]
// Use one tick per root visit, including the first, and seed only the symmetry
// draws. No position or result is cached between any two searches.
function search(g,i,visits,id){
  const prior=Math.random,now=Object.getOwnPropertyDescriptor(performance,'now')
  let state=seed(id),ticks=0
  try{
    Math.random=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296}
    Object.defineProperty(performance,'now',{configurable:true,value:()=>ticks++})
    const a=F.analyze(g.h[i],i%2+1,g.h.slice(0,i+1),visits)
    assert.equal(a.backend,'katago')
    assert.equal(a.visits,visits)
    assert(Number.isFinite(a.blackLead)&&a.blackWin>=0&&a.blackWin<=1)
    return a
  }finally{
    Math.random=prior
    if(now)Object.defineProperty(performance,'now',now)
    else delete performance.now
  }
}
// One preassigned turn per eligible game, balanced in blocks of four.
// Pick both colors and both sides of move 100 before inspecting any scores.
function* cases(limit=48){
  const pools=[require('../positions.cjs').games(),require('../chase/fox.cjs').games('last')]
  for(let i=0;i<limit;i++)for(const [index,pool] of pools.entries()){
    for(;;){
      const {value:g,done}=pool.next()
      assert(!done)
      const j=(i%4<2?31:101)+2*(seed('06-turn-'+g.sig)%25)+i%2
      if(g.moves.length<151||g.moves.slice(j-2,j+1).includes(-1))continue
      yield {key:i*2+index,group:index?'fox9k':'cwi',g,j}
      break
    }
  }
}
function classify(g,j,results){
  const color=j%2?1:2,sign=color===1?1:-1
  const pos={mode:'go',n:19,moves:g.moves.slice(0,j+1),h:g.h.slice(0,j+2),level:'human5',color,
    shore:{seen:[j,j+1],probes:[],spoken:[],invasions:[]}}
  const ok=policy.assess(pos,j,...results)
  const a=pos.shore.probes[0]
  const result=!ok?'skip':a.top?'top':a.major?'major':a.loss?'loss':'other'
  const leads=results.map(z=>sign*z.blackLead),wins=results.map(z=>sign*(z.blackWin-.5)*100)
  return {result,leads,wins,choiceVisits:results[0].choices.map(c=>c.visits),
    playedVisits:results[0].choices.find(c=>c.move===g.moves[j-1])?.visits||0}
}
function run(part=0,parts=1,limit=48){
  assert(Number.isInteger(part)&&Number.isInteger(parts)&&part>=0&&part<parts)
  assert(Number.isInteger(limit)&&limit>=1&&limit<=48)
  fs.mkdirSync(dir,{recursive:true})
  const build=hash(['../../rules/fullgo.js','../../web/baixi-core.js','../../web/joseki.js','run.cjs']
    .map(file=>hash(fs.readFileSync(path.join(__dirname,file)))).join(':'))
  for(const {key,group,g,j} of cases(limit)){
    if(key%parts!==part)continue
    const file=path.join(dir,key+'.json')
    const entry={key,build,group,id:g.id,sig:g.sig,ply:j,color:j%2?'black':'white'}
    if(fs.existsSync(file)){
      const row=JSON.parse(fs.readFileSync(file,'utf8'))
      assert(Object.keys(entry).every(k=>entry[k]===row[k]),'Use a fresh .proof/recheck folder after changing the study')
      if(row.deeper)continue
    }
    const start=Date.now()
    for(const [kind,visits] of settings){
      const results=[j-1,j,j+1].map(i=>search(g,i,visits,[kind,g.sig,i].join(':')))
      entry[kind]=classify(g,j,results)
    }
    fs.writeFileSync(file+'.part',JSON.stringify(entry)+'\n')
    fs.renameSync(file+'.part',file)
    console.log(key,group,g.id,j,...settings.map(([kind])=>entry[kind].result),Math.round((Date.now()-start)/1000)+'s')
  }
}
module.exports={search,cases,classify,run,settings,dir}
if(require.main===module)run(...process.argv.slice(2).map(Number))
