// Daily counters only. No cookie, session ID, board, referrer or visitor key.
let pendingOpening=null
function watchOpening(g){pendingOpening=g}
function recordOpening(g){
  if(g!==pendingOpening)return
  pendingOpening=null
  sampleUsage();usageDelta.games++;flushUsage()
}
const reportUsage=['https://stoneside.pages.dev','https://davidding16.github.io'].includes(location.origin)
const chinaDay=()=>new Date(Date.now()+28800000).toISOString().slice(0,10)
function emptyUsage(){return {day:chinaDay(),opens:0,games:0,visible:0,playing:0}}
let usageDelta=emptyUsage(),opened=false,usageTick=null,wasPlaying=false
function flushUsage(){
  const d=usageDelta
  if(!reportUsage||!(d.opens||d.games||d.visible))return
  usageDelta=emptyUsage()
  // Plain text avoids a preflight on the backup site. Do not retry an ambiguous write.
  try{
    fetch('https://stoneside.pages.dev/api/usage',{method:'POST',credentials:'omit',
      referrerPolicy:'no-referrer',keepalive:true,body:JSON.stringify(d)}).catch(()=>{})
  }catch{}
}
function sampleUsage(){
  if(!reportUsage)return
  const now=performance.now()
  if(usageTick!==null){
    const dt=Math.max(0,Math.min(6000,Math.round(now-usageTick)))
    usageDelta.visible+=dt
    if(wasPlaying)usageDelta.playing+=dt
  }
  if(usageDelta.day!==chinaDay()){flushUsage();usageDelta=emptyUsage()}
  usageTick=document.hidden?null:now
  wasPlaying=screen==='game'&&!!game?.moves.length&&!game.pid&&!game.finished&&game.status==='play'&&
    !game.failed&&!sheet.open&&!$('.rankLoad[open]')
  if(!opened&&!document.hidden){opened=true;usageDelta.opens++}
  if(document.hidden||usageDelta.opens||usageDelta.visible>=120000)flushUsage()
}
if(reportUsage){
  setInterval(sampleUsage,3000)
  document.addEventListener('visibilitychange',sampleUsage)
  window.addEventListener('pagehide',()=>{sampleUsage();usageTick=null;flushUsage()})
  window.addEventListener('pageshow',sampleUsage)
  sampleUsage()
}
