'use strict'
const browserWorker=typeof importScripts==='function'
if(browserWorker)importScripts('features.js')
else require('./features.js')
const {empty,play,encode}=HumanFeatures
const bytes=async path=>{
  if(!browserWorker)return require('fs').readFileSync(require('path').join(__dirname,path))
  const r=await fetch(path,{cache:'force-cache'})
  if(!r.ok)throw Error(path+' HTTP '+r.status)
  return new Uint8Array(await r.arrayBuffer())
}
const now=()=>performance.now()
let wasm,inputs,logits,loading
async function init(force,calibrate){
  const start=now()
  if(calibrate)importScripts('normal.js','style.js')
  const fast=await bytes('fast.wasm')
  const mode=force==='simd'||!WebAssembly.validate(fast)?'simd':'fast'
  const file=mode==='fast'?fast:await bytes('simd.wasm')
  const model=await bytes('human.f16')
  const downloaded=now()
  if(model.length!==52584194)throw Error('人类模型长度错误')
  wasm=(await WebAssembly.instantiate(file)).instance.exports
  new Uint8Array(wasm.memory.buffer,wasm.model(),model.length).set(model)
  if(wasm.setup()!==26292097)throw Error('模型格式错误')
  const view=(name,n)=>new Float32Array(wasm.memory.buffer,wasm[name](),n)
  inputs={input:view('input',361*22),glob:view('globals',19)}
  logits=view('logits',362)
  return {mode,downloadMs:downloaded-start,setupMs:now()-downloaded,memory:wasm.memory.buffer.byteLength}
}
function predict({rank,moves,sym=0,calibrate=false,style="plain",inspect=-1,checkRank=0}){
  const t=now(),h=[empty(19)]
  for(let j=0;j<moves.length;j++){
    const v=play(h.at(-1),moves[j],1+j%2,h)
    if(!v.ok)throw Error('非法手顺 '+j)
    h.push(v.board)
  }
  const {map,valid}=encode(inputs,h.at(-1),1+moves.length%2,h,sym,moves.at(-1))
  const t1=now()
  if(wasm.run(rank)!==1)throw Error('无效段位或权重布局')
  const t2=now()
  const prob=new Float64Array(362)
  valid.push(361)
  let max=-Infinity,total=0
  for(const i of valid)max=Math.max(max,logits[map[i]??361])
  for(const i of valid)total+=prob[i]=Math.exp(logits[map[i]??361]-max)
  if(!Number.isFinite(total)||total<=0)throw Error('无效的预测结果')
  for(const i of valid)prob[i]/=total
  const raw=now()-t
  // Look at a player's decision without sampling a reply or applying style.
  if(inspect>=0){
    if(rank===9&&!checkRank)return {high:prob[inspect]}
    let alt=-1
    for(const i of valid)if(i<361&&i!==inspect&&(alt<0||prob[i]>prob[alt]))alt=i
    const base=FullGo.baseline(h.at(-1),1+moves.length%2,h,sym,moves.at(-1))
    if(checkRank)return {rank,human:prob[inspect],ai:base.prob[inspect]}
    return {low:prob[inspect],ai:base.prob[inspect],alt}
  }
  const weights=new Float64Array(prob)
  weights[361]=0
  const board=h.at(-1),c=1+moves.length%2,prev=moves.at(-1)??-1
  let pass=false,policy
  if(calibrate){
    const base=FullGo.baseline(board,c,h,sym,moves.at(-1))
    pass=base.pass
    policy=base.prob
    for(const i of valid)if(i<361){
      if(rank<=7)weights[i]*=Math.max(1e-6,base.prob[i])**(-.08)
      if(style!=='plain')weights[i]*=styleBias(i,board,c,prev,style)
    }
  }
  const sum=weights.reduce((s,w)=>s+w,0)
  let u=Math.random(),move=-1
  if(sum>0&&!pass)for(let i=0;i<361;i++){
    weights[i]/=sum
    if((u-=weights[i])<=0&&move===-1&&weights[i]>0)move=i
  }
  // Timing only. Reuse the unstyled KataGo policy after sampling the Human SL reply.
  let confidence
  if(policy&&move>=0){
    let other=0
    for(let i=0;i<361;i++)if(i!==move)other=Math.max(other,policy[i])
    confidence={chosen:policy[move],other}
  }
  return {prob,weights,move,confidence,raw,prep:t1-t,eval:t2-t1,total:now()-t}
}
if(browserWorker)self.onmessage=async({data})=>{
  try{
    loading??=init(data.force,data.calibrate)
    const ready=await loading
    const result=data.moves?predict(data):ready
    postMessage({id:data.id,...result})
  }catch(e){postMessage({id:data.id,error:e.message})}
}
else module.exports={init,predict}
