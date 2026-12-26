// Same-origin, immutable assets. Keep verified blocks across retries and visits.
const browserWorker=true
let savedBlocks,packed,fromCache=0,expected=0,activate,waiting=false
let remaining=0,quickBlocks=0,spares=0
const counts=new Map(),retrying=new Set()
function report(phase='transfer'){
  postMessage({phase,received:[...counts.values()].reduce((a,b)=>a+b,0),expected,fromCache,retrying:retrying.size})
}
async function getBlock(item){
  for(let attempt=0;;attempt++){
    try{
      const block=await readBlock(item,attempt)
      if(retrying.delete(item.file))report()
      return block
    }catch(e){
      if(attempt>=2)throw e
      retrying.add(item.file)
      report()
      await new Promise(resolve=>setTimeout(resolve,800*(attempt+1)))
    }
  }
}
async function readBlock(item,attempt){
  const {file,size,sha}=item
  const url=new URL(file,self.location.href).href
  const matches=async a=>{
    if(a.length!==size)return false
    if(!self.crypto?.subtle)return true
    const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',a))
    return [...digest].map(n=>n.toString(16).padStart(2,'0')).join('')===sha
  }
  try{
    const hit=await savedBlocks?.match(url)
    if(hit){
      const a=new Uint8Array(await hit.arrayBuffer())
      if(await matches(a)){
        fromCache+=size;counts.set(file,size);report();return a
      }
      await savedBlocks.delete(url)
    }
  }catch{}
  const started=performance.now()
  const controllers=[]
  async function transfer(extra){
    const ac=new AbortController()
    controllers.push(ac)
    let timer
    const reset=()=>{clearTimeout(timer);timer=setTimeout(()=>ac.abort(),38000)}
    reset()
    try{
      const r=await fetch(extra?url+'?retry=1':url,{
        priority:waiting?'low':'auto',cache:attempt||extra?'reload':'no-cache',signal:ac.signal
      })
      if(!r.ok)throw Error('HTTP '+r.status)
      const stream=r.body.getReader(),data=new Uint8Array(size)
      let n=0
      for(;;){
        const {done,value}=await stream.read()
        if(done)break
        reset();data.set(value,n);n+=value.length
        counts.set(file,Math.max(counts.get(file)||0,n));report()
      }
      clearTimeout(timer)
      if(!await matches(data))throw Error('文件不完整')
      return data
    }finally{clearTimeout(timer)}
  }
  // Only duplicate a slow tail on an otherwise fast link, once the normal queue drains.
  let timer,data
  const first=transfer(false)
  try{
    const slow=Symbol()
    while(!attempt&&spares>0&&size>=2e6){
      const outcome=await Promise.race([first,new Promise(r=>{timer=setTimeout(()=>r(slow),2000)})])
      if(outcome!==slow){data=outcome;break}
      if((counts.get(file)||0)>.7*size)break
      if(remaining<=2&&quickBlocks>=2&&performance.now()-started>=8000&&spares>0){
        spares--
        retrying.add(file);report()
        data=await Promise.any([first,transfer(true)])
        break
      }
    }
    data??=await first
  }finally{
    clearTimeout(timer)
    for(const c of controllers)c.abort()
  }
  if(size>=2e6&&performance.now()-started<4000)quickBlocks++
  try{await savedBlocks?.put(url,new Response(data))}catch{}
  return data
}
let fastBytes,simdBytes
const bytes=async path=>path==='human.f16'?packed:path==='fast.wasm'?fastBytes:simdBytes
async function boot({prefetch=false,lanes=3}){
  const parallel=lanes===5?5:3
  waiting=prefetch
  const needed=new Promise(resolve=>{activate=()=>{waiting=false;resolve()}})
  if(!waiting)activate()
  const base=files['normal.js'],fast=files['fast.wasm']
  expected=base.size+fast.size+files.parts.reduce((s,p)=>s+p.size,0)
  report()
  try{savedBlocks=await caches.open('stoneside-human-v1')}catch{}
  fastBytes=await getBlock(fast)
  if(!WebAssembly.validate(fastBytes)){
    expected+=files['simd.wasm'].size
    simdBytes=await getBlock(files['simd.wasm'])
  }
  packed=new Uint8Array(52584194)
  let offset=0
  let script
  const pending=files.parts.map(item=>{
    const pos=offset;offset+=item.size
    return async()=>packed.set(await getBlock(item),pos)
  })
  pending.unshift(async()=>{script=await getBlock(base)})
  remaining=pending.length
  spares=parallel===5?2:0
  await Promise.all(Array.from({length:parallel},async()=>{
    while(pending.length){await pending.shift()();remaining--}
  }))
  // No WASM heap or JS engine compilation while the visitor is browsing the cast.
  if(waiting)report('staged')
  await needed
  report('setup')
  const u=URL.createObjectURL(new Blob([script],{type:'text/javascript'}))
  try{importScripts(u)}finally{URL.revokeObjectURL(u)}
  await init('',true)
  packed=fastBytes=simdBytes=null
  report('ready')
}
self.onmessage=async({data})=>{
  try{
    if(data.activate){activate();return}
    if(data.boot){await boot(data);return}
    if(data.inspect>=0){
      // Optional work only after the actual move has already been returned.
      const {id,deadline}=data,start=Date.now()
      if(start+data.estimate>=deadline)return postMessage({id})
      if(data.checkRank>=1&&data.checkRank<=9)
        return postMessage({id,profile:predict({...data,rank:data.checkRank})})
      const profile=predict({...data,rank:5})
      if(profile.low<.10&&profile.ai<Math.max(.10,profile.low*3)&&
         Date.now()+Math.max(data.estimate,(Date.now()-start)*1.2)<deadline)
        Object.assign(profile,predict({...data,rank:9}))
      return postMessage({id,profile})
    }
    const {move,total,confidence}=predict(data)
    postMessage({id:data.id,move,total,confidence})
  }catch(e){
    postMessage({id:data.id,error:e.name==='AbortError'?'网络响应超时':e.message})
  }
}
