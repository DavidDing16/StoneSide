// Optional, separate native KataGo reading of the exact same position triples.
// Only the request's prefix is passed to the engine. No SGF is ever uploaded.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const crypto=require('node:crypto'),readline=require('node:readline'),{spawn}=require('node:child_process')
const F=require('../../rules/fullgo.js'),{cases,classify,dir}=require('./run.cjs')
const binary=path.join(dir,'cpu'),cfg=path.join(__dirname,'analysis.cfg')
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const version='26cd577b80600e07de45a691104fcdedd9e26b8709e2fb7af860ec90e5f18bac'
const model='9d7a6afed8ff5b74894727e156f04f0cd36060a24824892008fbb6e0cba51f1d'
const rules={ko:'POSITIONAL',scoring:'AREA',tax:'NONE',suicide:false,whiteHandicapBonus:'N'}
const limits={komi:7.5,maxVisits:48,boardXSize:19,boardYSize:19}
const loc=i=>i===-1?'pass':F.coord(19,i)
function pos(s){
  if(s==='pass')return -1
  const n='ABCDEFGHJKLMNOPQRST'.indexOf(s[0])+19*(19-Number(s.slice(1)))
  assert(n>=0&&n<361&&s===loc(n))
  return n
}
const hashes=()=>[model,version,digest(cfg),digest(__filename),digest(path.join(__dirname,'run.cjs')),
  digest(path.join(__dirname,'../../web/baixi-core.js')),digest(path.join(__dirname,'../../web/joseki.js'))]
function replies(g,i,r){
  const z=r.rootInfo
  assert.equal(r.turnNumber,i);assert.equal(r.isDuringSearch,false)
  assert.equal(z.currentPlayer,i%2?'W':'B')
  assert.equal(z.visits,limits.maxVisits)
  assert(Number.isFinite(z.scoreLead)&&z.winrate>=0&&z.winrate<=1)
  const choices=r.moveInfos.map(({move,visits,order})=>({move:pos(move),visits,order}))
    .sort((a,b)=>b.visits-a.visits||a.order-b.order)
  assert(choices.length)
  for(const c of choices){
    assert(Number.isInteger(c.visits)&&c.visits>=0&&c.visits<=z.visits)
    assert(F.play(g.h[i],c.move,i%2+1,g.h.slice(0,i+1)).ok)
  }
  return {backend:'katago',visits:z.visits,blackLead:z.scoreLead,blackWin:z.winrate,choices}
}
async function block(rows,build){
  const log=fs.openSync(path.join(binary,'analysis-'+rows[0].key+'.log'),'w')
  const proc=spawn('./squashfs-root/AppRun',['analysis','-config',cfg,'-model','b18.bin.gz'],
    {cwd:binary,stdio:['pipe','pipe',log]})
  fs.closeSync(log)
  const output=readline.createInterface({input:proc.stdout})[Symbol.asyncIterator]()
  const exit=new Promise(resolve=>proc.on('exit',resolve))
  async function ask(m){
    proc.stdin.write(JSON.stringify(m)+'\n')
    const {done,value}=await output.next()
    assert(!done,'KataGo stopped. Inspect .proof/recheck/cpu/analysis-*.log')
    const a=JSON.parse(value)
    assert(!a.error&&!a.warning,a.error||a.warning)
    assert.equal(a.id,m.id)
    return a
  }
  // Each block begins in a fresh process, so either shard may be resumed.
  try{
    for(const {key,group,g,j} of rows){
      const start=Date.now(),results=[]
      for(const i of [j-1,j,j+1]){
        await ask({id:'purge-'+key+'-'+i,action:'clear_cache'})
        const moves=g.moves.slice(0,i).map((v,k)=>[k%2?'W':'B',loc(v)])
        const answer=await ask({id:key+'-'+i,moves,rules,...limits})
        results.push(replies(g,i,answer))
      }
      const reference=classify(g,j,results)
      const ofInterest=results[0].choices.slice(0,3).map(c=>[loc(c.move),c.visits])
      const record={key,build,group,id:g.id,sig:g.sig,ply:j,color:j%2?'black':'white',reference,ofInterest}
      const file=path.join(binary,key+'.json')
      fs.writeFileSync(file+'.part',JSON.stringify(record)+'\n')
      fs.renameSync(file+'.part',file)
      console.log(key,g.id,j,reference.result,Math.round((Date.now()-start)/1000)+'s')
    }
    proc.stdin.end()
    assert.equal(await exit,0)
  }finally{if(proc.exitCode===null)proc.kill()}
}
async function run(part){
  assert([0,1].includes(part))
  assert.equal(digest(path.join(binary,'engine.zip')),version)
  assert.equal(digest(path.join(binary,'b18.bin.gz')),model)
  const build=hashes(),pool=Array.from(cases()).filter(r=>r.key%2===part)
  assert.equal(pool.length,48)
  for(let i=0;i<pool.length;i+=4){
    const rows=pool.slice(i,i+4)
    if(rows.every(({key,g,j})=>{
      const file=path.join(binary,key+'.json')
      if(!fs.existsSync(file))return false
      const row=JSON.parse(fs.readFileSync(file,'utf8'))
      assert(row.key===key&&row.ply===j&&row.sig===g.sig&&row.reference)
      assert.deepEqual(row.build,build)
      return true
    }))continue
    await block(rows,build)
  }
}
module.exports={binary,hashes,limits,rules,replies}
if(require.main===module)run(Number(process.argv[2])).catch(error=>{console.error(error);process.exitCode=1})
