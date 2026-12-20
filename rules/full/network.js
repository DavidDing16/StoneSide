// The same b10c128 weights back both WASM implementations. Use relaxed SIMD
// only when supported. The app performs zero requests, including on file://.
let net, tried=false
function bytes(data) {
  if(global.Uint8Array.fromBase64)return Uint8Array.fromBase64(data)
  const s=global.atob(data), out=new Uint8Array(s.length)
  for(let k=0;k<s.length;k++)out[k]=s.charCodeAt(k)
  return out
}
function engine(){
  if(!tried){
    tried=true
    try{
      const fast=bytes('@@FAST@@')
      const code=WebAssembly.validate(fast)?fast:bytes('@@SIMD@@')
      const mod=new WebAssembly.Module(code)
      const m=new WebAssembly.Instance(mod).exports
      const raw=bytes('@@WEIGHTS@@')
      new Uint8Array(m.memory.buffer,m.model(),raw.length).set(raw)
      if(m.setup()*2!==raw.length)throw new Error('模型长度不符')
      const arr=(key,size)=>new Float32Array(m.memory.buffer,m[key](),size)
      net={input:arr('input',361*22),glob:arr('globals',19),area:arr('area',361),
        logits:arr('logits',362),value:arr('value',7),run:m.run}
    }catch(_){net=null}
  }
  return net?'katago':'rules'
}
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
function evaluate(board,c,h,cache,s,last,komi=7.5) {
  const {map,valid,n}=features(board,c,h,cache,s,last,komi)
  if(net.run(n)!==120679)throw Error('推理数据不匹配')
  const sign=c===1?1:-1
  const win=1/(1+Math.exp(sign*(net.value[1]-net.value[0])))
  const lead=sign*20*net.value[5]
  const ownership=map.map(j=>sign*Math.tanh(net.area[j]))
  const moves=valid.map(i=>({move:i,logit:net.logits[map[i]]}))
  moves.push({move:-1,logit:net.logits[board.length]})
  moves.sort((a,b)=>b.logit-a.logit)
  return {win,lead,ownership,moves}
}
