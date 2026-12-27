// Feedback stays in this tab until explicitly submitted. Never include a game record.
let feedbackDraft=null,sending=false
function feedbackPanel(){
  if(!reportUsage)return modal('试玩版反馈','<p>此地址不发送反馈和访问统计。请把试玩感受直接告诉邀请你的人。</p>'+
    btn('知道了','mark','close','primary'))
  if(!feedbackDraft)feedbackDraft={topic:'棋力与棋风',message:'',contact:'',id:crypto.randomUUID()}
  modal('反馈建议',
    '<div id="feedbackBox"><label>想聊哪方面<select id="topic">'+
    ['棋力与棋风','棋伴与语音','使用问题','其他建议'].map(t=>'<option value="'+t+'"'+(feedbackDraft.topic===t?' selected':'')+'>'+t+'</option>').join('')+
    '</select></label><label>想对作者说的话<textarea id="message" maxlength="1000" rows="5" placeholder="比如选了几段、哪一手让你觉得奇怪，或希望增加什么功能…"></textarea></label>'+
    '<label>联系方式（选填）<input id="contact" maxlength="100" placeholder="邮箱或微信号，方便作者回复"></label>'+
    '<small>内容只发给作者，附带版本号，不会自动上传棋谱。</small>'+
    '<div id="feedbackBoxStatus" role="status"></div><div class="row">'+btn('返回','','close','minor')+
    btn('提交反馈','next','sendFeedback','primary')+'</div></div>','feedbackPanel')
  const box=$('#feedbackBox')
  for(const key of ['message','contact'])$('#'+key).value=feedbackDraft[key]
  box.oninput=e=>{
    feedbackDraft[e.target.id]=e.target.value
    feedbackDraft.id=crypto.randomUUID()
    $('#feedbackBoxStatus').textContent=''
  }
  feedbackBusy(sending)
}
function feedbackBusy(value){
  sending=value
  if(!$('#feedbackBox'))return
  for(const el of $$('#feedbackBox textarea,#feedbackBox input,#feedbackBox select,[data-act="sendFeedback"]'))el.disabled=value
  $('#feedbackBoxStatus').textContent=value?'正在发送…':''
}
async function submitFeedback(){
  if(!reportUsage||sending||!feedbackDraft)return
  if(!feedbackDraft.message.trim()){
    $('#feedbackBoxStatus').textContent='请先写下你的想法。'
    $('#message').focus()
    return
  }
  feedbackBusy(true)
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),18000)
  let error='未确认送达，内容已保留在当前页面，请稍后重试。'
  try{
    const r=await fetch('https://stoneside.pages.dev/api/feedback',{
      method:'POST',credentials:'omit',referrerPolicy:'no-referrer',signal:ac.signal,
      headers:{'Content-Type':'application/json'},body:JSON.stringify({...feedbackDraft,version:releaseVersion.slice(1).split('-')[0]})})
    if(r.status===429)error='提交较多，请稍候一分钟再试。'
    if(r.ok&&(await r.json()).ok===true){
      feedbackDraft=null
      error=''
    }
  }catch{}finally{clearTimeout(timer);feedbackBusy(false)}
  if(sheet.open&&$('#feedbackBox')){
    if(error)$('#feedbackBoxStatus').textContent=error
    else modal('反馈已送达','<p>谢谢你陪我们下棋，作者已收到你的留言。</p><div class="row">'+btn('知道了','mark','close','primary')+'</div>')
  }else if(!sheet.open)toast(error||'反馈已送达，谢谢你！',4000)
}

// Count only visible play after the first stone. Checkpoint locally, independent of the anonymous daily totals.
const starThreshold=20*60*1000
let played=Number(read('playedMs',0))||0, tickStart=null, lastSave=played
let starOff=read('starOff',false)
function countPlayTime(){
  if(starOff||played>=starThreshold)return
  const now=performance.now()
  if(tickStart!==null)played+=Math.min(now-tickStart,6000)
  const active=screen==='game'&&game?.moves.length&&!game.pid&&!game.finished&&game.status==='play'&&
    !game.failed&&!document.hidden&&!sheet.open&&!$('.rankLoad[open]')
  tickStart=active?now:null
  if(played-lastSave>=30000||played>=starThreshold||(!active&&played>lastSave)){
    store('playedMs',played);lastSave=played
  }
}
setInterval(countPlayTime,3000)
document.addEventListener('visibilitychange',countPlayTime)
window.addEventListener('pagehide',()=>{countPlayTime();tickStart=null;if(played>lastSave)store('playedMs',played)})
function dismissStar(){
  starOff=true;store('starOff',true)
  $('#starInvite')?.remove()
}
function showStarInvite(){
  if(played<starThreshold||starOff||read('starOff',false)||$('#starInvite'))return
  const home=screen==='cover'
  if(!home&&(!game?.finished||innerWidth<1024))return
  const host=home?$('.cover .menu'):$('header')
  const invite=document.createElement('div')
  invite.id='starInvite'
  invite.innerHTML='<a target="_blank" rel="noopener noreferrer" href="https://github.com/DavidDing16/StoneSide">'+
    icon('star')+'喜欢《留一手》？去 GitHub 点个 Star</a>'+tool('不再提醒','close','dismissStar')
  invite.querySelector('a').addEventListener('click',()=>setTimeout(dismissStar,0))
  if(home)host.append(invite)
  else host.insertBefore(invite,$('#tools'))
}

const previewInvite=/^https:\/\/[a-z0-9-]+\.stoneside\.pages\.dev$/.test(location.origin)
const inviteLink=previewInvite?location.origin+'/':'https://stoneside.pages.dev/'
const inviteTitle='留一手 · 来下一盘围棋吧'
const inviteCopy='最近在玩《留一手》，想请你也来试一盘。\n白汐、双星、大肥鱼、沈砚、陆野、闻舟，六位棋伴陪你学围棋。三课九练，从吃子开始。19 路用 KataGo Human SL 模拟人类棋风，1D 到 9D 随你挑。\n手机、电脑打开就能下，免安装。你最想和谁下第一盘？'
const inviteQR='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAJQAAACUAQAAAABdRz15AAAD1UlEQVRIDV3BQbVsWRBCwY2CxMHxL+s6AAX0+6tnFaHxqxq/qvGrGr+q8asav6rxqxq/qvGrGr+q8asav6rxqxq/qvGrGr+qIbgy/ggu1RBcGX8El2oIrow/gks1BFfGH8GlGg4OIObgVMPBAcQcnGo4OICYg1MNBwcQc3Cq4R7fKT7okWq4x3eKD3qkGu7xneKDHqmGe3yn+KBHquEedLrgHqmGe9DpgnukGu5BpwvukWq4B50uuEeq4R6drhf3SDXco9P14h6phnt0ul7cI9Vwj07Xi3ukGg4mIpyDUw0HExHOwamGg4kI5+BUw8FEhHNwqiE4/le4VENw/K9wqYbg+F/hUg3B8b/CpRr/mPjjhT/V+MfEHy/8qcY/Jv544U81/jHxxwt/quG4RyGGOdVw3KMQw5xqOO5RiGFONRz3KMQwpxr+XtAFR3Cphr8XdMERXKrh7wVdcASXavh7QRccwaUajjtBHr041XDcCfLoxamG406QRy9ONRx3gjx6caqByCvxcPNSDUReiYebl2og8ko83LxUA5FX4uHmpRommrvi0aMaJpq74tGjGiaau+LRoxommrvi0aMaWs+fDz7DpRpaz58PPsOlGlrPnw8+w6UaWs+fDz7DpRouHET3vR6phgsH0X2vR6rhwkF03+uRarhwEN33eqQa5cXf+XvB30s1you/8/eCv5dqlBd/5+8Ffy/VKC/+zt8L/l6q4fT1CuHoUQ2nr1cIR49qOH29Qjh6VMPp6xXC0aMa7mrGH5GXarirGX9EXqrhrmb8EXmphrua8UfkpRrUR+P540yqQX00nj/OpBrUR+P540yqQX00nj/OpBqY7+o4j/SlGpjv6jiP9KUamO/qOI/0pRqY7+o4j/SlGuKIWF9hTjXEEbG+wpxqiCNifYU51RBHxPoKc6rxj9ZXLo5TjX+0vnJxnGr8o/WVi+NU4x+tr1wcpxqCa17co0eqIbjmxT16pBqCa17co0eqIbjmxT16pBoO/jh/j/h7qYaDP87fI/5equHgj/P3iL+Xajj44/w94u+lGu7BZ65AXqrhHnzmCuSlGu7BZ65AXqrhHnzmCuSlGu7xefQ116Ma7vF59DXXoxru8Xn0NdejGu7xefQ116Ma7hGtp1x9qYZ7ROspV1+q4R7ResrVl2q4R7SecvWlGg7+TlxM81INB38nLqZ5qYaDvxMX07xUw8HfiYtpXqohuI4/jr+jGoLr+OP4O6ohuI4/jr+jGoLr+OP4O6rxqxq/qvGrGr+q8asav6rxqxq/qvGrGr+q8asav6rxqxq/qvGrGr/6H3+Nq4IJG/gqAAAAAElFTkSuQmCC'
function sharePanel(){
  const qr=previewInvite?'':'<figure><img width="148" height="148" alt="留一手试玩二维码" src="'+inviteQR+'"><figcaption>扫码就能下棋</figcaption></figure>'
  modal(previewInvite?'分享这个试玩版':'分享给朋友','<div class="inviteCard"><div id="inviteText">'+esc(inviteCopy+'\n'+inviteLink)+'</div>'+qr+'</div>'+
    '<div id="inviteStatus" role="status">只分享试玩介绍和链接，不包含本局棋谱。</div>'+
    '<div class="row">'+btn('只复制链接','','invite:link','minor')+btn('复制文案和链接','','invite:copy','primary')+'</div>'+
    (typeof navigator.share==='function'?btn('系统分享','share','invite:system','minor inviteSystem'):''),
    'invitePanel')
}
async function shareInvite(mode){
  const status=$('#inviteStatus'),box=$('#inviteText')
  if(!status||!box)return
  const copy=typeof I18n==='undefined'?inviteCopy:I18n.t(inviteCopy)
  const text=mode==='link'?inviteLink:copy+'\n'+inviteLink
  try{
    if(mode==='system'){
      await navigator.share({title:typeof I18n==='undefined'?inviteTitle:I18n.t(inviteTitle),text:copy,url:inviteLink})
      return
    }
    await navigator.clipboard.writeText(text)
    status.textContent=mode==='link'?'试玩链接已复制。':'文案和链接已复制，粘贴给棋友吧。'
  }catch(err){
    if(mode==='system'){
      if(err.name!=='AbortError')status.textContent='系统分享不可用，请复制文案和链接。'
      return
    }
    const range=document.createRange(),sel=window.getSelection()
    range.setStart(box.firstChild,box.textContent.length-text.length)
    range.setEnd(box.firstChild,box.textContent.length)
    sel.removeAllRanges();sel.addRange(range)
    status.textContent='请长按选中文本或按 Ctrl+C 复制。'
  }
}
