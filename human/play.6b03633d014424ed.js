"use strict";
const files={"fast.wasm": {"file": "fast.805b3297907a238e.wasm", "size": 20779, "sha": "805b3297907a238e993bbcddef4f90580e5a746850c1c5f6a16f4df92ac30dd1"}, "simd.wasm": {"file": "simd.af7c0fbc0efc92aa.wasm", "size": 20765, "sha": "af7c0fbc0efc92aa7ed67c86dd0c1b0b2920fbc36bc3f04e74a6176969f905a5"}, "normal.js": {"file": "normal.fd2402943791e30c.js", "size": 8094596, "sha": "fd2402943791e30cda3dbd6f82722390ec8ecfe06846df7b4a56f36af34bcfd5"}, "parts": [{"file": "rank.812ed5b1c2442e29.dat", "size": 4194304, "sha": "812ed5b1c2442e29da9bf72c2ada179e7193571326fcb242e5b7dbd5851d063b"}, {"file": "rank.fbd61b115f7352da.dat", "size": 4194304, "sha": "fbd61b115f7352dafc71dc65913b0864c26fed04cef9ed80f00a94c0fe051fa7"}, {"file": "rank.3d26521e3d37d933.dat", "size": 4194304, "sha": "3d26521e3d37d93309cd12ccbcfd502370e49bb791f1f2efb693bc266b26e823"}, {"file": "rank.22370b334310d414.dat", "size": 4194304, "sha": "22370b334310d4145fa2706c2ae7156a8fa30e17856ffc6a56eac615a081fa22"}, {"file": "rank.6cd4d0eeff9a736f.dat", "size": 4194304, "sha": "6cd4d0eeff9a736fc88a06dbf4f5e232a78406360b52d63335ddb9b04fcd3f7b"}, {"file": "rank.83d7974ced8c0dfe.dat", "size": 4194304, "sha": "83d7974ced8c0dfe9a38e75cbabc1f0f4f30d39d3a7dfb8ec31e9327f283ec3e"}, {"file": "rank.9d42ab1ce808fb48.dat", "size": 4194304, "sha": "9d42ab1ce808fb48bc402b51ae9727fd356bfe1b92f69efa35af359a975635a4"}, {"file": "rank.cfc6b4f464d9b050.dat", "size": 4194304, "sha": "cfc6b4f464d9b0500ec114460608d77e47ad97b6167047eda992d379085e7cc9"}, {"file": "rank.ecdeff18fa8b099e.dat", "size": 4194304, "sha": "ecdeff18fa8b099ebd502c7b3f251fab53c475cc03797b659980af3766eed1f4"}, {"file": "rank.06ad9b556f7acc3d.dat", "size": 4194304, "sha": "06ad9b556f7acc3d6b801e1ead43fa2278ed9f9622b4259c463e8400dc060766"}, {"file": "rank.01875c6c83bbf62d.dat", "size": 4194304, "sha": "01875c6c83bbf62d1789d4d5303aa474f6403dd9a509ae4da099094fd60be1ad"}, {"file": "rank.223f7dc929020bbf.dat", "size": 4194304, "sha": "223f7dc929020bbff50998da903bbef7fb459ad7bc60fcf8ea2632912e9efc8f"}, {"file": "rank.659df58ba218e88a.dat", "size": 2252546, "sha": "659df58ba218e88acdcc22422f711f2f2a6bd2027e49f26f2673d665ca3b238c"}]};
/* 留一手 · 手谈 | Offline Go, no dependencies.
 * Weights from KataGo g170 b10c128, David J. Wu (CC0).
 * https://katagotraining.org/network_license/
 * Custom inference, search, scoring & game implementation.
 */
;(function(global){
'use strict'
const neigh = new Map()
function edges(length) {
  if (neigh.has(length)) return neigh.get(length)
  const n = Math.sqrt(length)
  if (!Number.isInteger(n) || n<1) throw new RangeError('棋盘应为正方形')
  const edges = Array.from({length}, (_,i) => {
    const a=[]
    if (i>=n) a.push(i-n)
    if (i%n>0) a.push(i-1)
    if (i%n<n-1) a.push(i+1)
    if (i<length-n) a.push(i+n)
    return a
  })
  neigh.set(length,edges)
  return edges
}
function empty(n=9) {return Array(n*n).fill(0)}
function coord(n,i) {return i===-1?'停一手':'ABCDEFGHJKLMNOPQRSTUVWXYZ'[i%n]+(n-Math.floor(i/n))}
function collect(b,i,adj) {
  const stones=[i], libs=[], c=b[i], seen=new Uint8Array(b.length)
  seen[i]=1
  for(let j=0;j<stones.length;j++){
    for(const t of adj[stones[j]]) if (!seen[t]) {
      seen[t]=1
      if (b[t]===c) stones.push(t)
      else if(!b[t]) libs.push(t)
    }
  }
  return {stones,libs}
}
function group(board,i){
  return Number.isInteger(i)&&board[i] ? collect(board,i,edges(board.length)) : {stones:[],libs:[]}
}
function groups(b) {
  const seen=new Uint8Array(b.length), data=[], adj=edges(b.length)
  for(let i=0;i<b.length;i++) if(b[i]&&!seen[i]) {
    const g=collect(b,i,adj)
    g.color=b[i]
    for(const t of g.stones) seen[t]=1
    data.push(g)
  }
  return data
}
function same(a,b) {
  if (a===b) return true
  if (!a||!b||a.length!==b.length) return false
  for(let i=0;i<a.length;i++) if (a[i]!==b[i]) return false
  return true
}
function play(board,i,color,history=[]) {
  const fail=reason=>({ok:false,board,captured:[],reason})
  if(color!==1&&color!==2) return fail('color')
  if(i===-1) return {ok:true,board:board.slice(),captured:[],reason:''}
  if(!Number.isInteger(i)||i<0||i>=board.length) return fail('outside')
  if(board[i]) return fail('occupied')
  const b=board.slice(), adj=edges(b.length), captured=[]
  b[i]=color
  let hasLib=false
  for(const t of adj[i]) {
    if (!b[t]) hasLib=true
    else if (b[t]!==color) {
      const g=collect(b,t,adj)
      if(!g.libs.length){
        for(const j of g.stones){b[j]=0;captured.push(j)}
        hasLib=true
      }
    }
  }
  if (!hasLib&&!collect(b,i,adj).libs.length) return fail('suicide')
  // Compare complete positions. Passes are exempt, all captures and non-captures are checked.
  for(let j=history.length-1;j>=0;j--) {
    if(history[j][i]===color && same(history[j],b)) return fail('ko')
  }
  return {ok:true,board:b,captured,reason:''}
}
function score(board,dead=[],komi=7.5) {
  const b=board.slice(), adj=edges(board.length), removed=[]
  for(const i of dead) if(Number.isInteger(i)&&b[i]){
    for(const j of collect(b,i,adj).stones) {
      removed.push(j);b[j]=0
    }
  }
  const owner=b.slice(), seen=new Uint8Array(b.length)
  for(let i=0;i<b.length;i++) if(!b[i]&&!seen[i]){
    let surround=0
    seen[i]=1
    const q=[i]
    for(let k=0;k<q.length;k++) {
      for(const j of adj[q[k]]) if(b[j]) surround|=b[j]
      else if(!seen[j]) {seen[j]=1;q.push(j)}
    }
    if(surround===1||surround===2) for(const j of q) owner[j]=surround
  }
  let black=0, white=Number(komi)
  for(const c of owner) {if(c===1) black++; else if(c===2) white++}
  const winner=black>white?1:black<white?2:0
  return {black,white,komi,winner,margin:Math.abs(black-white),owner,board:b,dead:removed}
}
function previous(history) {
  const current=history[history.length-1], before=history[history.length-2]
  if(!before) return undefined
  for(let i=0;i<before.length;i++) if(!before[i]&&current[i]) return i
  return same(before,current)?-1:undefined
}
function withCurrent(history,board) {
  return same(history[history.length-1],board)?history:[...history,board]
}
function legal(board,color,history=[]) {
  const out=[]
  for(let i=0;i<board.length;i++) if(!board[i]&&play(board,i,color,history).ok) out.push(i)
  return out
}

let net;
const maps=new Map()
function symmetry(n,s) {
  const key=n*8+s
  if(maps.has(key))return maps.get(key)
  const map=Array.from({length:n*n},(_,i)=>{
    let x=i%n,y=(i/n)|0
    if(s&1) x=n-1-x
    if(s&2) y=n-1-y
    return s&4?x*n+y:y*n+x
  })
  maps.set(key,map)
  return map
}
// Conservative Benson-style pass-alive regions. This extra owner feature
// never overrides a player's manual scoring marks.
function secureRegions(board,chains,chainAt,owner,adj){
  for(const c of [1,2]){
    const live=new Set(chains.filter(g=>g.color===c))
    if(!live.size)continue
    const seen=new Uint8Array(board.length),regions=[]
    for(let i=0;i<board.length;i++)if(!seen[i]&&board[i]!==c){
      const q=[i], empty=[], border=new Set()
      let interior=0
      seen[i]=1
      for(let k=0;k<q.length;k++){
        const j=q[k]
        if(!board[j])empty.push(j)
        let touches=false
        for(const t of adj[j])if(board[t]===c){border.add(chainAt[t]);touches=true}
        else if(!seen[t]){q.push(t);seen[t]=1}
        if(!touches)interior++
      }
      if(!empty.length)continue
      const walls=Array.from(border)
      const vital=walls.filter(g=>empty.length<=g.libs.length&&empty.every(j=>adj[j].some(t=>chainAt[t]===g)))
      if(vital.length||interior<=1)regions.push({q,walls,vital,interior})
    }
    for(;;){
      const eyes=new Map()
      for(const r of regions)if(r.walls.every(g=>live.has(g)))
        for(const g of r.vital)eyes.set(g,(eyes.get(g)||0)+1)
      let changed=false
      for(const g of live)if((eyes.get(g)||0)<2){live.delete(g);changed=true}
      if(!changed||!live.size)break
    }
    if(live.size) for(const r of regions) if(r.interior<=1&&r.walls.every(g=>live.has(g)))
      for(const j of r.q) owner[j]=c
  }
}
// Attack/escape reading for ladder-related planes. Cutoffs are classified
// as escapes, including repeating positions and fights needing an actual ko.
function ladder(board,g,adj,limit) {
  const c=g.color,start=g.stones[0], path=[board]
  let budget=limit
  function caught(b,attack,depth){
    if(!b[start]||b[start]!==c)return true
    if(--budget<0||depth>80)return false
    const a=collect(b,start,adj)
    if(a.libs.length>=3)return false
    if(attack){
      if(a.libs.length===1)return true
      if(a.libs.every(i=>adj[i].filter(t=>!b[t]).length>=3)&&!adj[a.libs[0]].includes(a.libs[1]))return false
      return a.libs.some(i=>works(b,i,true,depth))
    }
    if(a.libs.length!==1)return false
    const defenses=new Set(a.libs),seen=new Set()
    for(const x of a.stones)for(const i of adj[x])if(b[i]===3-c&&!seen.has(i)){
      const k=collect(b,i,adj)
      for(const t of k.stones)seen.add(t)
      if(k.libs.length===1)defenses.add(k.libs[0])
    }
    for(const i of defenses)if(!works(b,i,false,depth))return false
    return true
  }
  function works(b,i,attack,depth){
    const p=play(b,i,attack?3-c:c)
    if(!p.ok)return !attack
    if(p.captured.length===1&&adj[i].every(t=>p.board[t]!==p.board[i])&&adj[i].filter(t=>!p.board[t]).length===1)return false
    if(p.captured.length&&path.some(z=>same(p.board,z)))return false
    path.push(p.board)
    const result=caught(p.board,!attack,depth+1)
    path.pop()
    return result
  }
  if(g.libs.length===1)return {captured:caught(board,false,0),moves:[]}
  const moves=g.libs.filter(i=>works(board,i,true,0))
  return {captured:!!moves.length,moves}
}
function staticFeatures(board,cache) {
  if(cache.has(board))return cache.get(board)
  const adj=edges(board.length), chains=groups(board), chainAt=Array(board.length)
  const victims=[],working=[],owner=score(board).owner
  for(const g of chains){
    for(const j of g.stones)chainAt[j]=g
    if(g.libs.length>2)continue
    const r=ladder(board,g,adj,96)
    if(r.captured){
      victims.push(...g.stones)
      for(const i of r.moves)working.push([i,g.color])
    }
  }
  secureRegions(board,chains,chainAt,owner,adj)
  const data={chains,chainAt,owner,victims,working}
  cache.set(board,data)
  return data
}
function features(board,c,h,cache,s,last,komi) {
  const n=Math.sqrt(board.length), adj=edges(board.length), map=symmetry(n,s)
  const {input:x,glob:z}=net
  const f=staticFeatures(board,cache)
  const put=(i,ch)=>{x[map[i]*22+ch]=1}
  const valid=[]
  x.fill(0);z.fill(0)
  for(let i=0;i<board.length;i++){
    put(i,0)
    if(board[i]){
      put(i,board[i]===c?1:2)
      const libs=f.chainAt[i].libs.length
      if(libs>=1&&libs<=3)put(i,libs+2)
    } else {
      // Local legality followed by a complete repetition check in play().
      if(adj[i].some(t=>!board[t]||(board[t]===c?f.chainAt[t].libs.length>1:f.chainAt[t].libs.length===1))){
        valid.push(i)
      }
    }
    if(f.owner[i]) put(i,f.owner[i]===c?18:19)
  }
  // Repetitions can only add our new stone while leaving every other
  // friendly stone untouched. Derive a short list of possible ko points.
  if(h.length>1){
    const check=new Set()
    earlier:for(let k=h.length-2;k>=0;k--){
      const b=h[k]
      let added=-1
      for(let i=0;i<board.length;i++)if(b[i]!==board[i]){
        if(board[i]===c||b[i]===3-c)continue earlier
        if(b[i]===c){
          if(added>=0||board[i]!==0)continue earlier
          added=i
        }
      }
      if(added>=0)check.add(added)
    }
    for(const i of check)if(play(board,i,c,h).reason==='ko'){
      put(i,6)
      const j=valid.indexOf(i)
      if(j>=0)valid.splice(j,1)
    }
  }
  let hIndex=h.length-1
  for(let j=0;j<5;j++){
    let move
    if(j===0&&last!==undefined)move=last
    else if(hIndex>0)move=previous([h[hIndex-1],h[hIndex]])
    if(move===undefined)break
    if(move<0)z[j]=1
    else put(move,9+j)
    hIndex--
  }
  for(let j=0;j<3;j++)for(const i of staticFeatures(h[Math.max(0,h.length-1-j)],cache).victims)put(i,j+14)
  for(const [i,color] of f.working)if(color!==c)put(i,17)
  const k=c===1?-komi:komi
  z[5]=k/20;z[6]=1;z[7]=.5
  z[14]=z[0]
  const delta=k-(board.length%2)
  const phase=delta-2*Math.floor(delta/2)
  z[18]=phase<.5?phase:phase<1.5?1-phase:phase-2
  return {map,valid,n}
}

global.HumanFeatures={empty,play,coord,encode(input,b,c,h,s,last){net=input;return features(b,c,h,new Map(),s,last,7.5)}}})(globalThis);;
const styles={"plain": [0, 0, 0, 0, 0], "mian": [0.19, 0, 0.16, 0.04, 0], "snow": [0, 0.04, -0.08, -0.04, 0.21], "claude": [-0.08, 0.16, 0.08, -0.04, 0.1], "gem": [0, 0, -0.22, -0.02, 0.12], "deep": [0, 0.2, 0.13, 0, 0], "run": [0.14, 0, -0.15, 0, 0.06], "ink": [-0.1, 0.1, 0, 0, 0.15], "jazz": [0, -0.08, -0.16, 0.13, 0]};
function styleBias(i,board,c,prev,style){
  const [a,d,r,s,t]=styles[style]||styles.plain
  const x=i%19,y=Math.floor(i/19),line=Math.min(x,y,18-x,18-y)+1
  const near=prev<0?0:Math.max(0,1-Math.hypot(x-prev%19,y-Math.floor(prev/19))/6)
  const around=[x?board[i-1]:0,x<18?board[i+1]:0,board[i-19],board[i+19]]
  const v=a*around.includes(3-c)+d*around.includes(c)+r*near+s*(line===3)+t*(line>=4)
  return Math.exp(Math.max(-.32,Math.min(.32,v)))
}
;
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
;
const {empty,play,encode}=HumanFeatures
const now=()=>performance.now()
let wasm,inputs,logits,loading
async function init(force,calibrate){
  const start=now()
  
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
