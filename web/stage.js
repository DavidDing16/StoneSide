'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const body=document.body,view=$('#view'),sheet=$('#sheet'),F=FullGo,B=BayGo
const path={
  share:'M9 12l7-5m-7 5 7 5M3 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M15 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0M15 19a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  feedback:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-6 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM7 9h10M7 13h6',
  home:'M14 5l-7 7 7 7M7 12h14',
  back:'M5 12h14M12 5l-7 7 7 7', next:'M4 12h16m-7-7 7 7-7 7',prev:'M15 5l-7 7 7 7',fwd:'M9 5l7 7-7 7',
  close:'M6 6l12 12M6 18 18 6',full:'M3 9V4h6m6 0h6v5m0 6v5h-6m-6 0H3v-5',
  sound:'M4 9h4l5-4v14l-5-4H4zM16 9q3 3 0 6m3-9q6 6 0 12',mute:'M4 9h4l5-4v14l-5-4H4zM17 10l5 5m0-5-5 5',
  gear:'M4 7h3m4 0h9M4 17h9m4 0h3M7 7a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0M12.6 17a2.3 2.3 0 1 0 4.6 0 2.3 2.3 0 1 0-4.6 0',
  book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14M5 9h4m6 0h4',
  history:'M3 11a9 9 0 1 1 2 7M3 5v6h5m4-4v6l3 1.5',
  puzzle:'M4 4h16v16H4zM4 12h16M12 4v16M6 8a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 16a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  hint:'M9 17c0-4-4-4-4-9a7 6.5 0 0 1 14 0c0 5-4 5-4 9H9zM10 21h4',
  undo:'M4 10h10c8 0 8 10 1 10h-4M10 4l-6 6 6 6',
  pass:'M5 4l11 8-11 8zM20 4v16',
  star:'M12 2C11 9 9 11 2 12c7 1 9 3 10 10 1-7 3-9 10-10-7-1-9-3-10-10z',
  music:'M9 17V5l11-2v12M9 17a3.5 2.8 0 1 0-7 0 3.5 2.8 0 1 0 7 0m11-2a3.5 2.8 0 1 0-7 0 3.5 2.8 0 1 0 7 0',
  wave:'M1 12c4 0 5-7 11-7 4 0 5 4 3 6-1 1-3 1-4 0M2 16q4 1 7-2 2 4 12-1M4 20q4-2 8 0t10-2',
  mark:'M4 12l5 5L20 6', flag:'M5 21V4q3-3 7 0t8 0v10q-4 3-8 0t-7 0',
  more:'M5 12h.1m6.9 0h.1m6.9 0h.1',save:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',retry:'M3 10a9 9 0 1 1 1 7M3 4v6h6',
  pause:'M8 5v14m8-14v14',play:'M6 4v16l13-8z',eye:'M2 12Q12-4 22 12 12 28 2 12m7 0a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  fork:'M12 22V9l-5-5m5 13 6-6V5M3 4h4v4m8-4h4v4',skip:'M5 5v14M19 5 9 12l10 7z'
}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+(k==='more'?4:1.65)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+(path[k]||path.star)+'"/></svg>'
const btn=(label,key,act,cls='',extra='')=>'<button type="button" class="'+cls+'" data-act="'+act+'" '+extra+'>'+(key?icon(key):'')+label+'</button>'
const tool=(label,key,act)=>btn('',key,act,'tool','title="'+label+'" aria-label="'+label+'"')
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem('onemove.v1.'+k))??d}catch{return d}}
let saved=true
function store(k,v){try{localStorage.setItem('onemove.v1.'+k,JSON.stringify(v));return true}catch{if(saved)toast('浏览器限制存储。请导出棋谱留存。');saved=false;return false}}
let opt={voice:96,bgm:30,fx:70,mute:false,quiet:false,quickBaixi:false,coords:true,num:false,confirm:false,drift:true,scene:'park',who:'snow',natural:true,style:true,...read('setting',{})}
let progress=read('progress',{}),slot=read('active',null),slotDirty=false
function clearSlot(id){
  if(read('active')?.id===id)store('active',null)
}
async function withoutSlot(rows){
  const a=slot
  if(a&&rows.some(r=>r.id===a.id&&r.finished)){
    const done=await Shelf.get(a.id)
    if(slot===a&&done?.finished){
      const current=read('active',null)
      const same=current&&Travel.prefix(current,a)&&current.moves.length===a.moves.length
      if(Travel.prefix(done,a)){
        if(same)clearSlot(a.id)
        slot=same?null:current;slotDirty=false
      }else{
        // An older tab (or an interrupted import) can reuse an ID with
        // different moves. Preserve the whole position under its own ID.
        const fork={...a,id:gameId()}
        delete fork.josekiRows
        if(current&&!same){remember(fork);slot=current;slotDirty=false}
        else{
          slot=fork;slotDirty=!store('active',fork)
          if(slotDirty)remember(fork)
        }
      }
    }
  }
  return rows.filter(c=>c.finished||c.id!==slot?.id)
}
window.addEventListener('storage',e=>{
  if(e.key!=='onemove.v1.active'||slotDirty)return
  const current=read('active',null)
  if((screen==='game'||screen==='review'&&review?.from==='current')&&game&&!game.finished&&!game.pid)
    return forkIfStale(current)
  const before=slot
  slot=current
  if(screen==='cover'&&!sheet.open&&(before?.id!==slot?.id||!before?.moves.length!==!slot?.moves.length))cover(true)
})
let screen='cover',msgTimer,activeVoice=0,spoken='hello',lastSpeak=0,roamTimer,lastTap=Date.now()
const music=new Audio,voice=new Audio
let musicKey='',awakened=false,shot=0,utterances={},talk=$('#talk'),portrait=$('#portrait')
// A WebKit media pipeline can reject a URL but decode the same MP3 in
// memory. Only retry files in our own build, never a blocked autoplay.
const recordings=new WeakMap()
function pauseRecording(player){
  const clip=recordings.get(player)
  if(!clip)return
  clip.attempt?.abort()
  player.onended=player.onerror=null
  player.pause()
}
function stopRecording(player){
  const clip=recordings.get(player)
  if(!clip)return
  pauseRecording(player)
  recordings.delete(player)
  if(clip.source?.startsWith('blob:'))URL.revokeObjectURL(clip.source)
}
function loadRecording(player,url){
  stopRecording(player)
  // Linux WebKit can also stall before reporting an error on longer
  // streams. On that path do not attach the failing HTTP source at all.
  const local=/^assets\/(voice|sound)\//.test(url)
  const buffered=local&&player.canPlayType?.('audio/mpeg')==='maybe'&&
    globalThis.navigator?.platform?.startsWith('Linux')
  recordings.set(player,{url,local,buffered})
  if(buffered){player.removeAttribute('src');player.load()}
  else player.src=url
}
// Pass a URL for a new line. Resuming music keeps the clip and its position.
async function playRecording(player,url,finish){
  if(url)loadRecording(player,url)
  const clip=recordings.get(player)
  if(!clip)return
  clip.attempt?.abort()
  clip.attempt=new AbortController()
  const {signal}=clip.attempt
  function done(){
    if(signal.aborted)return
    stopRecording(player)
    finish?.()
  }
  player.onended=done
  try{
    if(!clip.buffered||clip.source){
      try{
        await player.play()
        if(!signal.aborted)player.onerror=done
        return
      }catch(e){
        if(signal.aborted)return
        if(e.name!=='NotSupportedError'||clip.source||!clip.local)return done()
      }
    }
    const r=await fetch(clip.url,{cache:'force-cache',signal})
    if(!r.ok)return done()
    const bytes=await r.blob()
    if(signal.aborted)return
    // WebKit's GStreamer source may seek past the end of a long blob.
    // Use the offline player's data URL format for that case.
    let inline
    if(clip.buffered&&clip.url.startsWith('assets/sound/')){
      inline=await new Promise((resolve,reject)=>{
        const reader=new FileReader()
        reader.onload=()=>resolve(reader.result)
        reader.onerror=reject
        reader.readAsDataURL(bytes)
      })
      if(signal.aborted)return
    }
    const offset=player.currentTime
    clip.source=inline||URL.createObjectURL(bytes)
    player.src=clip.source
    if(offset)player.currentTime=offset
    await player.play()
    if(!signal.aborted)player.onerror=done
  }catch{done()}
}
let tuneTarget=1,deferredMusic=false
function volume(){
  music.muted=opt.mute||!opt.bgm
  voice.muted=opt.mute||!opt.voice
  music.volume=opt.mute?0:opt.bgm/100*tuneTarget
  voice.volume=opt.mute?0:opt.voice/100
  if(deferredMusic&&!music.muted){
    deferredMusic=false
    playRecording(music)
  }
}
function tune(key,force=false){
  if(!art['bgm'+key]||!awakened)return
  if(key!==musicKey||force||!recordings.has(music)){
    music.preload='none'
    loadRecording(music,art['bgm'+key]);musicKey=key;music.loop=true
  }
  // Don't start streaming a silent track on a phone. The ending has its
  // own clock and explicitly plays whether or not the player can hear it.
  deferredMusic=music.paused&&screen!=='coda'
  volume()
}
function fx(k){
  if(!art[k]||opt.mute||!opt.fx)return
  let a=new Audio(art[k]); a.volume=opt.fx/100;a.play().catch(()=>{})
}
function pick(key,n){const id=comp()+key;return key+((utterances[id]=(utterances[id]||0)%n+1))}
function stoneFx(){fx('stone'+(++shot%3+1))}
function speakEnd(){activeVoice=0;talk.classList.remove('playing');tuneTarget=1;volume()}
function hush(){stopRecording(voice);speakEnd()}
function say(k,mode='event'){
  const line=voiceBook()[k]
  if(!line)return
  const [exp,text,url]=line,now=Date.now()
  if(mode==='aside'&&(opt.quiet||activeVoice||now-lastSpeak<7500))return
  lastSpeak=now;spoken=k;hush()
  const entrance=mode==='silent'&&screen==='cover'||k==='hello'||k==='resume'||k.startsWith('start')
  const alternate={tap2:'wink',tap8:'wink',got3:'wink',right3:'wink'}
  const reaction=praiseExpression(k)||alternate[k]||exp
  showFace(edition()==='cel'&&entrance?'hero':reaction)
  $('#subtitle').textContent=text
  $('#listen').disabled=!url
  $('#listen').title=url?'重听':'字幕试演'
  $('#listen').setAttribute('aria-label',url?'重听这句话':'字幕试演，暂无录音')
  talk.classList.remove('enter');void talk.offsetWidth;talk.classList.add('enter')
  if(url&&!opt.mute&&opt.voice&&awakened&&mode!=='silent'){
    activeVoice=now;tuneTarget=.37;volume()
    talk.classList.add('playing')
    playRecording(voice,url,speakEnd)
  }
}
function hello(){
  if(awakened)return
  awakened=true;tune('qin')
  if(screen==='cover')say(spoken)
}
function touch(){
  if(screen==='coda')return
  const first=!awakened;hello()
  if(first)return
  say(pick('tap',10))
}
function toast(text,ms=2200){
  const n=$('#notice')
  n.innerText=text;n.classList.add('show')
  clearTimeout(msgTimer); msgTimer=setTimeout(()=>n.classList.remove('show'),ms)
}
function landscape(key){
  if(!art[key])key='bay'
  const land=$('#land')
  if(land.dataset.key===key)return
  land.dataset.key=key;land.style.backgroundImage='url('+art[key]+')'
}
function topbar(title=''){
  $('#brand').innerHTML=screen==='cover'?(online?bridgeBadge():'<div class="signature">'+icon('wave')+' 灯下棋约</div>'):tool('返回首页','back','home')+'<strong>'+title+'</strong>'
  $('#tools').innerHTML=(online?btn('<span>分享</span>','share','share','tool shareLink','aria-label="分享给朋友" title="分享给朋友"'):'')+
    (online&&screen==='cover'?btn('<span>反馈建议</span>','feedback','feedback','tool feedbackLink','aria-label="反馈建议" title="反馈建议"'):'')+((screen==='cover'||screen==='theatre')?btn('换棋伴','star','cast','changeRole'):'')+tool(opt.mute?'打开声音':'静音',opt.mute?'mute':'sound','mute')+(screen==='cover'?I18n.picker(true):'')+tool('偏好设置','gear','settings')+(document.fullscreenEnabled?tool('切换全屏','full','full'):'')
}
function modal(title,content,cls=''){
  sheet.className=cls
  $('#sheetBody').innerHTML='<div class="dialogHead"><h2 id="sheetTitle">'+title+'</h2>'+tool('关闭','close','close')+'</div>'+content
  if(!sheet.open)sheet.showModal()
  sheet.scrollTop=0
  sheet.querySelector('.dialogHead button')?.focus({preventScroll:true})
}
function closeModal(){if(sheet.open&&!sheet.hasAttribute('aria-busy'))sheet.close()}
function screenTo(next,title){
  if(online){countPlayTime();$('#starInvite')?.remove()}
  closeModal();screen=body.dataset.screen=next;view.innerHTML=''
  if(rankURL&&next!=='cover'&&!(next==='game'&&game&&humanMode(game)))stopWarmup()
  topbar(title);lastTap=Date.now()
  $('#companion').classList.remove('wide')
}
function pair(){return '<span class="pair"><i></i><i></i></span>'}
function resumeLabel(r){return !r.two&&Object.hasOwn(people,r.who)?'和'+people[r.who][0]+'续弈':'续上这盘棋'}
const releaseVersion='v0.6.0'
function releaseNotes(){
  modal('更新说明','<div class="releaseNotes"><small>开发试玩</small>'+
    '<h3>学围棋</h3><p>选好棋伴，从吃子开始。三堂课、九道练习，答错时可以看白棋怎样应对。练完来一局九路一吃棋。</p>'+
    '<p>双星、大肥鱼换了新造型。沈砚、陆野、闻舟各有五句普通话试听，其余对白先看字幕。首页点地球切换文字。</p>'+
    '<small>'+releaseVersion+'</small>'+
    '<h3>一起下过的棋</h3><p>翻开棋伴的棋册，在「同行录」重看初遇、半目之差和你留下的每一手。棋伴也会记住有据可查的开局习惯。你可以在收藏旁写下当时的想法。</p>'+
    '<p>「我的棋谱」不再只留 64 盘。新旧对局按站点保存在本机。换设备前请先备份，早已被旧版清掉的棋谱无法找回。</p>'+
    '<h3>摆给你看</h3><p>复盘点「棋形」，逐手看征子、引征、倒扑和接不归。黄莺扑蝶、两扳长一气只认部分手顺。想先试试？去「我的棋谱」打开棋形小课。终局时可以逐串核对死活，再确认结果。</p>'+
    '<p>数棋时先看「核对结果」。有分歧的棋串能逐串点开，比较保留和取下的分差。单人围棋结束后，拖到你下过、棋伴也应过的一手。和白汐下棋时，点「白汐复盘」里的「复核」，再换一手试试。双星和大肥鱼也可以一起看。</p>'+
    '<h3>听听白汐</h3><p>重新录制了 106 句基础对白。现在白汐的 205 句普通话配音都使用千问龙安灵心。</p>'+
    '<h3>角上见</h3><p>三位棋伴学会了 40 条局部变化，补录了 99 句定式对白。19 路对弈时，她们偶尔会聊聊你爱下的定式，或者发现你换了招。各自的棋册里可以看看她们记住了什么。</p>'+
    '<p>人类棋风下，只有所选段位很少这样走、没对上已知变化，且常规引擎复核后仍明显吃亏，才会对定式提出疑问。</p>'+
    '<h3>刚才这步真好</h3><p>三位棋伴补录了 33 句棋评，夸你时会说清楚是刚才那一步，还是连着几手好棋。她们会从棋盘上抬起头来，再冲你笑一笑。</p>'+
    '<h3>三位棋伴</h3><p>双星竖起猫耳，大肥鱼打着瞌睡。两人都有了新立绘、独立配音和自己的棋册。她们也会读棋、夸妙手、记住你留下的一手。旧棋伴的未完棋局由当前棋伴接着下。</p>'+
    '<h3>手机棋色</h3><p>修复部分手机在夜间模式或高对比度下把白棋标记显示成黑色的问题。对局和存档不受影响。</p>'+
    '<h3>白汐在读棋</h3><p>白汐占角时落子很快，遇到复杂变化会低头看棋、闭目推演，想好后再抬手。19 路人类棋风对局中，她会趁思考时复核局面，更及时地回应好棋和妙手。想下快棋，可在偏好设置里打开「快速应手」。</p>'+
    '<h3>好棋，白汐看见了</h3><p>第 21 手起，白汐会留意难想到的好棋、妙手和连续好棋。抓住她的失误时，她也会认栽。到「偏好设置 → 留声簿 → 潮声」可试听 15 句新配音。</p>'+
    '<h3>手机棋盘</h3><p>修复部分手机中途只剩选点和红圈的问题。切回前台时，会按当前棋局重新画出棋盘和棋子。</p>'+
    '<h3>局势变化</h3><p>结合应手后的胜率和目数判断失误，后半盘更看重胜率。普通提醒不会打断语音，快棋来不及复核就跳过。</p>'+
    '<h3>白汐 · 嗯？</h3><p>这手棋让她有些意外。白汐多了六句短问话，复核到明显损失时，偶尔会打断自己。翻到偏好设置里的「留声簿 → 潮声」就能试听。</p>'+
    '<h3>白汐的应答</h3><p>开局问候后，挂角、守角和点三三都能更快得到回应。中盘遇到扳、长、提子或解围，她也会多说几句。喜欢安静的话，可以在偏好设置里打开「少说几句」。</p>'+
    '<h3>白汐的棋册</h3><p>选中白汐后，首页「我的棋谱」旁就能翻开棋册。有未下完的棋也能看第一章，不会影响续弈。</p>'+
    '<h3>三段故事，六十五句新配音</h3><p>听一罐风，留一手棋，等她数到第二百零一朵浪花。新插画和千问灵心配音已加入，默认配乐换成了古琴风格的《留白》。</p>'+
    '<h3>白汐复盘</h3><p>19 路人类棋风对弈中，浏览器从第 9 手起在后台复核。终局后可回看前三候选和值得再摆的棋。</p></div>'+
    '<div class="row">'+btn('关闭','','close','minor')+btn('打开'+pal()+'的棋册','book','openDiary','primary')+'</div>')
}
function cover(silent=false){
  invalidate();stopCoda();screenTo('cover');landscape(opt.scene)
  if(rankURL)scheduleWarmup()
  const res=slot?.moves?.length
  view.innerHTML='<section class="cover"><div class="tit"><img src="'+art.logo+'" alt="留一手"><span class="seal">白<br>汐</span></div>'+
    '<div class="dedicate"><i></i><span id="tagline">与龙同弈</span><i></i></div>'+
    '<div class="menu"><div class="homeChoices">'+btn('学围棋','book','school','studyStart')+
    btn(pair()+'<span id="startLabel">'+(res?resumeLabel(slot):'下围棋')+'</span>','',res?'continue':'setup','primary start')+'</div>'+
    '<nav>'+(res?btn('新开一盘','play','setup'):'')+btn('我的棋谱','history','records')+
    btn(pal()+'的棋册','book','tide:diary','homeDiary','id="homeDiary"')+'</nav></div></section>'+
    btn('<span>开发试玩</span> '+releaseVersion+icon('next'),'','releaseNotes','versionLink','title="查看更新说明" aria-label="'+releaseVersion+'，查看更新说明"')
  if(online)showStarInvite()
  say(Baixi.greeting(),'silent')
  tune('qin')
  refreshName()
}
const drift=$('#wind'),wctx=drift.getContext('2d')
const dust=Array.from({length:74},()=>[Math.random(),Math.random(),Math.random()*6.28,.1+Math.random()*1.9])
function sizeWind(){drift.width=innerWidth;drift.height=innerHeight}
sizeWind();window.addEventListener('resize',sizeWind)
let drawAt=0
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
function driftFrame(t){
  requestAnimationFrame(driftFrame)
  if(t-drawAt<41||typeof School!=='undefined'&&School.active)return
  drawAt=t
  const g=wctx,w=drift.width,h=drift.height
  g.clearRect(0,0,w,h)
  if(!opt.drift||reduce.matches||document.hidden||sheet.open)return
  for(let [x,y,b,s] of dust){
    let a=t*.00032+b,px=((x*w+t*.003*s+Math.sin(a)*18)%(w+30))-12,py=h-((y*h+t*.005*s+Math.cos(a)*14)%(h+20))
    g.fillStyle='rgba(255,221,149,'+(.32+.31*Math.sin(a*2+s))+')'
    g.beginPath();g.ellipse(px,py,s*1.36,s*.72,a*1.5,0,Math.PI*2);g.fill()
  }
}
requestAnimationFrame(driftFrame)

