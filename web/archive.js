// One transaction per game. The compact catalog powers the shelf without
// deserializing years of moves. The v0.5 array is a read-only migration source.
function openShelf(legacy,index,alert){
  const name='onemove.v1.archive',inbox=name+'.pending.'
  const pending=new Map(),old=new Map(),temporary=new Set()
  let db,blocked=false,bad=0,unreadable=false,serial=0
  function item(r){
    if(!r||r.pid)return false
    if(typeof r.id==='string'&&Array.isArray(r.moves)&&[9,13,19].includes(r.n))return true
    bad++;return false
  }
  const base=Date.now()
  if(Array.isArray(legacy))legacy.forEach((r,i)=>{
    if(item(r)&&!old.has(r.id))old.set(r.id,{...r,archived:r.archived||base-i-1})
  })
  else bad++
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i)
      if(k?.startsWith(inbox)){
        try{
          const r=JSON.parse(localStorage.getItem(k))
          if(item(r)&&k===inbox+r.id)pending.set(r.id,r)
        }catch{bad++}
      }
    }
  }catch{blocked=true}
  function open(){
    return new Promise((resolve,reject)=>{
      const r=indexedDB.open(name,1)
      r.onupgradeneeded=()=>{for(const key of ['games','catalog'])r.result.createObjectStore(key,{keyPath:'id'})}
      let done=false
      const timeout=setTimeout(fail,6000)
      function fail(){clearTimeout(timeout);done=true;reject(Error('档案库未打开'))}
      r.onerror=r.onblocked=fail
      r.onsuccess=()=>{
        clearTimeout(timeout)
        if(done){r.result.close();return}
        db=r.result
        db.onversionchange=()=>{db.close();db=null;unreadable=true}
        db.onclose=()=>{db=null;unreadable=true}
        resolve()
      }
    })
  }
  function fetchFrom(key,method,id){
    return new Promise((resolve,reject)=>{
      const q=db.transaction(key).objectStore(key)
      const r=id===undefined?q[method]():q[method](id)
      r.onsuccess=()=>resolve(r.result)
      r.onerror=()=>reject(r.error)
    })
  }
  function write(entries,method='put'){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['games','catalog'],'readwrite')
      const games=tx.objectStore('games'),catalog=tx.objectStore('catalog')
      tx.oncomplete=()=>resolve()
      tx.onabort=()=>reject(tx.error)
      try{
        for(const [r,c] of entries){
          if(method==='add'){games.add(r);catalog.add(c);continue}
          // A late save from another tab must not roll back a finished game.
          // Compare and replace within the same transaction, including retries.
          const read=catalog.get(r.id)
          read.onsuccess=()=>{
            const prior=read.result
            if(prior&&(prior.finished||!r.finished&&prior.archived>r.archived))return
            games.put(r);catalog.put(c)
          }
        }
      }catch(e){tx.abort();reject(e)}
    })
  }
  function clearPending(r){
    if(pending.get(r.id)!==r)return
    pending.delete(r.id);temporary.delete(r.id)
    try{
      const k=inbox+r.id
      if(localStorage.getItem(k)===JSON.stringify(r))localStorage.removeItem(k)
    }catch{}
  }
  function warn(){
    if(temporary.size)return '有棋谱只在本页暂存。请立即备份，再关闭页面。'
    if(unreadable)return '部分旧棋谱暂时无法读取。请保留站点数据，稍后重试。'
    if(bad)return '部分旧记录格式有误，原始存档已保留。'
    if(!db||pending.size||blocked)return '浏览器存储受限。已尝试用本机应急存档，请及时备份。'
    return ''
  }
  async function flush(r){
    try{
      if(!db)throw Error()
      await write([[r,index(r)]])
      clearPending(r)
    }catch{alert(warn())}
  }
  async function initial(){
    try{
      await open()
      const keys=new Set(await fetchFrom('catalog','getAllKeys'))
      // Insert only. A stale v0.5 tab may have left a shorter copy.
      const missing=[...old.values()].filter(r=>!keys.has(r.id))
      if(missing.length){
        const pairs=[]
        for(const r of missing){
          try{pairs.push([r,index(r)])}catch{bad++}
          if(pairs.length%8===0)await new Promise(ok=>setTimeout(ok,0))
        }
        if(pairs.length)await write(pairs,'add')
      }
      for(const r of [...pending.values()])await flush(r)
    }catch{if(db)bad++;else blocked=true}
  }
  let tail=initial()
  function put(obj,durable){
    if(!item(obj))return
    if(pending.get(obj.id)?.finished)return tail
    serial=Math.max(Date.now(),serial+1)
    // Snapshot before control returns to the game. A late evaluation or undo
    // must not be able to change an already saved record.
    const r=JSON.parse(JSON.stringify({...obj,archived:serial}))
    pending.set(r.id,r)
    try{localStorage.setItem(inbox+r.id,JSON.stringify(r));temporary.delete(r.id)}catch{temporary.add(r.id)}
    // Release the old active copy only after at least one durable write.
    if(!temporary.has(r.id)){durable?.();durable=null}
    tail=tail.then(async()=>{
      if(pending.get(r.id)===r)await flush(r)
      if(!pending.has(r.id))durable?.()
    })
    return tail
  }
  async function all(full=false){
    await tail
    const map=new Map()
    try{
      if(db)for(const r of await fetchFrom(full?'games':'catalog','getAll'))map.set(r.id,r)
    }catch{unreadable=true}
    const add=r=>{
      try{map.set(r.id,full?r:index(r))}catch{bad++}
    }
    for(const r of old.values())if(!map.has(r.id))add(r)
    for(const r of pending.values())add(r)
    return [...map.values()].sort((a,b)=>b.archived-a.archived||b.id.localeCompare(a.id))
  }
  async function get(id){
    await tail
    if(pending.has(id))return pending.get(id)
    try{if(db)return await fetchFrom('games','get',id)||old.get(id)}catch{unreadable=true}
    return old.get(id)
  }
  async function insert(rows,describe=index,progress){
    await tail
    if(!db||unreadable||pending.size)throw Error('存储不可用。请先备份本机资料，换用允许本地存储的浏览器。')
    const entries=[]
    for(const r of rows){
      entries.push([r,describe(r)])
      if(entries.length%128===0&&entries.length<rows.length){
        progress?.(entries.length,rows.length)
        await new Promise(ok=>setTimeout(ok,0))
      }
    }
    progress?.(entries.length,rows.length)
    if(entries.length)await write(entries,'add')
  }
  return {put,get,all,insert,warn,ready:()=>tail}
}
if(typeof module!=='undefined')module.exports=openShelf
