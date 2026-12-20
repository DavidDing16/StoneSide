const assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const src=fs.readFileSync(path.join(__dirname,'../web/play.js'),'utf8')
const calls=[],notes=[]
const send=vm.runInNewContext(src.slice(src.indexOf('async function withStyle'),src.indexOf('function engine(action'))+'\nwithStyle',{toast:t=>notes.push(t)})
const turn={action:'move',style:'claude',n:19,level:'4d',moves:[72]}
const legacy=async data=>{
  calls.push(data)
  if(data.style!=='plain')throw Error('棋风无效')
  return {move:288}
}
async function test(){
  assert.equal((await send(legacy,turn)).move,288)
  assert.deepEqual(calls.map(c=>c.style),['claude','plain'])
  assert.ok(calls.every(c=>c.moves===turn.moves&&c.level==='4d'))
  assert.equal(notes.length,1)
  calls.length=0
  await send(legacy,turn,['plain'])
  assert.deepEqual(calls.map(c=>c.style),['plain'])
  assert.equal(turn.style,'claude')
  const normal=async d=>d.style
  assert.equal(await send(normal,turn,['claude','plain']),'claude')
  let n=0
  await assert.rejects(send(async()=>{n++;throw Error('连接异常')},turn),/连接异常/)
  assert.equal(n,1)
  await assert.rejects(send(async()=>{n++;throw Error('棋风无效')},{...turn,style:'plain'}),/棋风无效/)
  assert.equal(n,2)
  console.log('Style compatibility checks passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
