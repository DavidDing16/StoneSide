// Browser-only experiment. No requests to localhost, no native engine fallback.
const humanRanks=Array.from({length:9},(_,i)=>({id:'human'+(i+1),label:(i+1)+'D · 人类棋风'}))
const humanMode=g=>g.n===19&&g.mode==='go'&&/^human[1-9]$/.test(g.level)
let humanWorker,humanID=0,lastHuman=null
const humanQueue=new Map()
function researchWorker(){
  if(online)return new Worker('worker.js')
  const uri=URL.createObjectURL(new Blob([document.getElementById('humanSource').textContent],{type:'text/javascript'}))
  const w=new Worker(uri)
  URL.revokeObjectURL(uri)
  return w
}
function humanMove(g){
  if(!humanWorker){
    humanWorker=researchWorker()
    humanWorker.onmessage=({data:d})=>{
      const entry=humanQueue.get(d.id)
      if(!entry)return
      humanQueue.delete(d.id)
      if(d.error){entry.reject(Error(d.error));return}
      lastHuman={rank:entry.rank,calc:d.total,elapsed:performance.now()-entry.start,move:d.move}
      entry.resolve({move:d.move})
    }
    humanWorker.onerror=()=>{
      for(const entry of humanQueue.values())entry.reject(Error('人类棋风加载失败，请使用支持 WebAssembly SIMD 的浏览器'))
      humanQueue.clear();humanWorker.terminate();humanWorker=null
    }
  }
  return new Promise((resolve,reject)=>{
    const rank=Number(g.level.slice(5)),id=++humanID
    humanQueue.set(id,{rank,start:performance.now(),resolve,reject})
    humanWorker.postMessage({id,moves:g.moves.slice(),rank,calibrate:true,style:opt.style?comp():'plain',sym:Math.floor(Math.random()*8)})
  })
}
function researchInfo(){
  modal('浏览器人类棋风','<p>选 19 路围棋，可用 1D 至 9D 人类棋风。默认 5D。段位参考人类棋谱中的落点，不是野狐实战定段。</p>'+
    '<p>每一手都在此浏览器内计算。对局中可从「更多」更换棋力。形势分析仍用轻量模型。</p>'+
    '<small>'+(lastHuman?'最近一手 '+lastHuman.rank+'D · 计算 '+Math.round(lastHuman.calc)+' 毫秒 · 含加载与通信 '+Math.round(lastHuman.elapsed)+' 毫秒':'首次使用会初始化人类模型，首次应手稍慢。')+'</small>'+
    '<div class="row">'+btn('开局设置','next','setup','primary')+'</div>')
}
