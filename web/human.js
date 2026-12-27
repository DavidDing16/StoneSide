// 19x19 only. The desktop assistant is always an explicit choice.
const humanRanks=Array.from({length:9},(_,i)=>({id:'human'+(i+1),label:(i+1)+'D · 人类棋风'}))
function humanMode(g){
  return !localEngine&&!g.two&&g.mode==='go'&&g.n===19&&/^human[1-9]$/.test(g.level)
}
let rankWorker=null,readyRank=false,moveNumber=0,rankTask=null,loadSummary=''
// Reuse the same Worker and verified bytes when the player enters a game.
let warmRank=null,warmTimer=0
function rankNoteText(){
  if(readyRank)return '模型已就绪。'
  const d=warmRank?.snapshot
  if(d?.phase==='staged')return '模型已备好，开局即可使用。'
  if(d?.expected)return '后台加载 '+Math.min(99,Math.floor(100*d.received/d.expected))+'% · 约 61 MB'
  return '首次约 61 MB，可缓存，免安装。'
}
function stopWarmup(){
  clearTimeout(warmTimer)
  if(!warmRank)return
  clearTimeout(warmRank.timeout)
  warmRank.worker.terminate();warmRank=null
  const note=$('#rankNote')
  if(note)note.textContent=rankNoteText()
}
function rankLanes(){
  const c=navigator.connection
  return c?.saveData||['slow-2g','2g','3g'].includes(c?.effectiveType)?3:5
}
function canWarm(){
  const c=navigator.connection
  return !(typeof School!=='undefined'&&School.active)&&!document.hidden&&!readyRank&&!rankWorker&&!warmRank&&screen==='cover'&&
    humanMode(startCfg)&&!c?.saveData&&!['slow-2g','2g'].includes(c?.effectiveType)
}
function scheduleWarmup(){
  clearTimeout(warmTimer)
  if(document.readyState!=='complete'||!canWarm())return
  warmTimer=setTimeout(()=>{
    if(!canWarm())return
    let w
    try{w=new Worker(rankURL)}catch{return}
    const job=warmRank={worker:w,start:performance.now(),snapshot:null}
    const cancel=()=>{if(warmRank===job)stopWarmup()}
    const watchdog=()=>{
      clearTimeout(job.timeout)
      job.timeout=setTimeout(cancel,49000)
    }
    w.onerror=cancel
    w.onmessage=({data:d})=>{
      if(warmRank!==job)return
      if(d.error)return cancel()
      job.snapshot=d
      const note=$('#rankNote')
      if(note&&note.textContent!==rankNoteText())note.textContent=rankNoteText()
      if(d.phase==='staged')clearTimeout(job.timeout)
      else watchdog()
    }
    watchdog()
    w.postMessage({boot:true,prefetch:true,lanes:rankLanes()})
  },250)
}
window.addEventListener('load',scheduleWarmup,{once:true})
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden)scheduleWarmup()
})
window.addEventListener('pagehide',stopWarmup)
let rankStudy=null
function studyHuman(g,reply,remaining,done,check=false){
  const estimate=Math.max(100,Math.ceil(reply.total*1.2))
  if(!readyRank||!rankWorker||rankTask||rankStudy||!(remaining>estimate+45))return
  const id=++moveNumber
  rankStudy={id,done}
  try{
    rankWorker.postMessage({id,checkRank:check?Number(g.level.slice(5)):0,inspect:g.moves.at(-1),moves:g.moves.slice(0,-1),sym:0,
      estimate,deadline:Date.now()+remaining-45})
  }catch{rankStudy=null}
}
function dropRank(){
  rankStudy=null
  rankWorker?.terminate();rankWorker=null;readyRank=false
}
function humanMove(g){
  return new Promise((resolve,reject)=>{
    if(!readyRank)return reject(Error('请重试加载人类棋风'))
    const id=++moveNumber
    rankTask={id,resolve,reject}
    rankWorker.postMessage({id,moves:g.moves.slice(),rank:Number(g.level.slice(5)),calibrate:true,
      style:opt.style?companionStyle(comp()):'plain',sym:Math.floor(Math.random()*8)})
  })
}
function prepareRank(g){
  if(readyRank||!humanMode(g)||g.finished||g.status!=='play'){stopWarmup();return nextAI()}
  clearTimeout(warmTimer)
  const entered=performance.now()
  const dialog=document.createElement('dialog')
  dialog.className='rankLoad'
  dialog.setAttribute('aria-labelledby','rankTitle')
  dialog.innerHTML='<div class="rankTop"><i class="go"></i>19 路　·　'+g.level.slice(5)+'D 人类棋风<i class="go white"></i></div>'+
    '<h2 id="rankTitle" role="status">正在准备棋伴</h2>'+
    '<div class="rankMeter"><span id="rankAmount"></span><b id="rankPercent"></b></div>'+
    '<progress max="100" aria-label="模型下载进度"></progress>'+
    '<div id="rankDetail"></div><p id="rankTip"></p>'+
    '<div class="row"><button class="minor" id="rankExit">返回首页</button><button class="minor" id="rankSkip">改用轻量版</button>'+
    '<button class="primary" id="rankRetry" hidden>重试</button></div>'
  body.append(dialog)
  const el=s=>dialog.querySelector(s)
  const put=(key,text)=>{const n=el('#rank'+key);if(n.textContent!==text)n.textContent=text}
  const meter=el('progress'),retry=el('#rankRetry')
  let start,updated,tick,phase,received,expected,fromCache,retrying
  const mb=v=>(v/1e6).toFixed(1)
  const elapsed=()=>(performance.now()-start)/1000
  function draw(){
    const age=(performance.now()-updated)/1000,sec=elapsed(),wait=(performance.now()-entered)/1000
    if(age>49)return fail('连接超时')
    const setup=phase==='setup'
    const percent=expected?Math.min(retrying?99:100,Math.floor(received*100/expected)):0
    const cached=fromCache>0&&received===fromCache
    put('Title',setup?'正在初始化棋力':!received?'正在准备棋伴':cached?'正在读取本地缓存':'正在加载人类棋风')
    put('Amount',expected?mb(received)+' / '+mb(expected)+' MB':'正在连接模型文件')
    put('Percent',expected?percent+'%':'')
    if(expected)meter.value=percent
    const speed=(received-fromCache)/Math.max(.1,sec)
    const note=setup?'正在本机初始化模型':retrying?'网络波动，正在自动重试':age>5?'网络较慢，仍在等待响应':cached?'从本机读取':speed>0?mb(speed)+' MB/s':'首次加载约 61 MB'
    put('Detail',note+'　·　已等待 '+Math.floor(wait)+' 秒')
    put('Tip',setup?'准备好后会自动进入对局。':'浏览器会尽量缓存模型。也可以先用轻量版下棋，稍后从「更多」切回。')
    if(age>12)retry.hidden=false
  }
  function finish(){
    clearInterval(tick);dialog.close();dialog.remove()
  }
  function fail(reason){
    clearInterval(tick);dropRank();phase='error'
    retry.hidden=false
    put('Title','人类棋风暂未加载成功')
    put('Detail',reason)
    put('Tip','可以重试，已缓存的部分会保留。也可以切换到轻量版继续这盘棋。')
  }
  function beginLoad(){
    clearInterval(tick);dropRank()
    retry.hidden=true;phase='start';received=expected=fromCache=retrying=0
    const warm=warmRank
    if(warm){clearTimeout(warm.timeout);warmRank=null}
    updated=performance.now();start=warm?.start??updated
    if(warm?.snapshot)({phase,received,expected,fromCache,retrying}=warm.snapshot)
    if(phase==='staged')phase='setup'
    meter.removeAttribute('value')
    draw();tick=setInterval(draw,400)
    let w
    try{w=rankWorker=warm?.worker??new Worker(rankURL)}catch{return fail('浏览器无法启动计算线程')}
    w.onerror=()=>{
      if(rankWorker!==w)return
      if(!readyRank)return fail('无法启动棋力引擎，请检查网络或更新浏览器。')
      dropRank();rankTask?.reject(Error('计算线程已停止，请重试'));rankTask=null
    }
    w.onmessage=({data:d})=>{
      if(rankWorker!==w)return
      if(d.id){
        if(rankStudy?.id===d.id){
          const task=rankStudy;rankStudy=null
          if(d.profile)task.done(d.profile)
          return
        }
        if(rankTask?.id!==d.id)return
        const task=rankTask;rankTask=null
        return d.error?task.reject(Error(d.error)):task.resolve(d)
      }
      if(d.error)return fail(d.error.includes('WebAssembly')?'当前浏览器不支持此模型，请更新浏览器。':'模型读取失败，请检查网络后重试。')
      updated=performance.now()
      ;({phase,received,expected,fromCache,retrying}=d)
      if(phase!=='ready')return draw()
      readyRank=true
      loadSummary=(fromCache===expected?'本地缓存':'人类棋风')+'加载用时 '+elapsed().toFixed(1)+' 秒'
      if(warm)loadSummary+=' · 开局等待 '+((performance.now()-entered)/1000).toFixed(1)+' 秒'
      finish();toast(warm?'人类棋风已就绪':loadSummary,2500);nextAI()
    }
    w.postMessage(warm?{activate:true}:{boot:true,lanes:rankLanes()})
  }
  retry.onclick=beginLoad
  el('#rankSkip').onclick=()=>{
    dropRank();finish();g.level='1';saveSlot();update();nextAI()
  }
  el('#rankExit').onclick=()=>{dropRank();finish();home()}
  dialog.oncancel=e=>{e.preventDefault();el('#rankExit').click()}
  dialog.showModal();beginLoad()
}
