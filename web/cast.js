const people={
  snow:['白汐','白瓷龙女','从容 · 取势'],
  claude:['克劳德','Claude 大小姐','矜贵 · 先补强'],
  gem:['双星','Gemini 猫娘','好奇 · 爱脱先'],
  deep:['沧沫','鲸鱼娘','周到 · 先连络'],
  mian:['小眠','月牙睡衣','机灵 · 爱缠斗'],
  run:['阿遥','夜跑归来','爽快 · 四处出击'],
  ink:['知秋','灯下读书','沉静 · 求厚势'],
  jazz:['晚晴','黑胶时光','随性 · 抢大场']
}
const lensKeys=['mian','run','ink','jazz']
function voiceBook(){return voices[comp()]}
const series={cel:'漫画',lens:'模拟镜头'}
function seated(){return screen==='game'||screen==='review'||screen==='story'||screen==='coda'}
function comp(){
  if(screen==='story'||screen==='coda'||(screen==='review'&&review?.record?.pid?.startsWith('s')))return 'mian'
  const table=screen==='game'?game:screen==='review'?review?.record:null
  if(table&&!table.imported&&Object.hasOwn(people,table.who))return table.who
  return Object.hasOwn(people,opt.who)?opt.who:'snow'
}
const pal=()=>people[comp()][0]
function refreshName(){
  const name=pal()
  if($('#tagline'))$('#tagline').textContent=({snow:'与龙同弈',claude:'书边对弈',mian:'枕边棋约',gem:'星落棋盘',deep:'听潮落子',run:'沿海夜跑',ink:'灯下手谈',jazz:'棋逢知音'})[comp()]
  $('.who b').innerText=name.split('').join(' ')
  $('#figure').setAttribute('aria-label','和'+name+'说话')
  $('#figure').title='和'+name+'说话'
  $('#companion').setAttribute('aria-label','棋伴'+name)
  if($('.seal'))$('.seal').innerHTML=name.split('').join('<br>')
  if($('#homeDiary'))$('#homeDiary').hidden=comp()!=='snow'
  if($('#startLabel')&&!slot?.moves?.length)$('#startLabel').innerText='和'+name+'对弈'
}
function edition(k=comp()){
  return lensKeys.includes(k)?'lens':'cel'
}
// Keep a stable, short URL for each embedded atlas. Only decode a sheet when it is first used.
const facePool=new Map()
function atlas(key){
  if(online)return art[key]
  if(!facePool.has(key)){
    const data=atob(art[key].split(',')[1]),bytes=new Uint8Array(data.length)
    for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i)
    facePool.set(key,URL.createObjectURL(new Blob([bytes],{type:'image/webp'})))
  }
  return facePool.get(key)
}
const poses=['lan','think','wow','grin','pout','wink','tea','soft','stone']
function expressions(k,group){
  if(group==='lens')return poses.slice(0,4)
  return poses.slice(0,6)
}
function frame(k,group,exp='lan'){
  if(group==='cel'&&exp==='hero')return ['key'+k,1,1,0]
  if(group==='lens')return [k,2,2,({think:1,pout:1,wow:3,grin:2,wink:2})[exp]||0]
  if(k==='snow')exp=({soft:'grin',startled:'wow',ponder:'think',trace:'think',reflect:'think',poise:'lan'})[exp]||exp
  const i=expressions(k,group).indexOf(exp)
  return ['new'+k,3,2,i<0?0:i]
}
function paintCell(el,k,group,exp){
  if(group==='cel'&&k!=='snow')return stillPortrait(el,k,exp)
  const [key,w,h,i]=frame(k,group,exp)
  el.style.backgroundImage='url("'+atlas(key)+'")'
  el.style.backgroundSize=w*100+'% '+h*100+'%'
  el.style.backgroundPosition=(100*(i%w)/(w-1||1))+'% '+(100*Math.floor(i/w)/(h-1||1))+'%'
  el.dataset.frame=key+'-'+i
}
let settleFace
function showFace(exp){
  const k=comp(),group=edition(k)
  clearTimeout(settleFace)
  if(group==='cel'&&exp==='lan')exp='hero'
  if(((group==='cel'&&exp!=='hero')||(group==='lens'&&exp!=='lan'))&&screen!=='theatre'){
    const place=screen
    settleFace=setTimeout(()=>{if(screen===place&&comp()===k&&edition()===group)showFace('lan')},4900)
  }
  const live=group==='cel'&&motionEnabled()
  const tag=[k,group,exp,live?'motion':'still'].join('.')
  refreshName()
  if(live){
    body.dataset.series=group
    Object.assign(portrait.dataset,{face:tag,exp,person:k})
    perform(k,exp)
    return
  }
  stopMotion()
  if(portrait.dataset.face===tag)return
  const old=portrait.lastElementChild
  const content=document.createElement('span')
  content.className='portraitFrame'+(exp==='hero'||(group==='cel'&&k!=='snow')?' keyArt':group==='cel'?' closeUp':'')
  const sprite=document.createElement('span')
  sprite.className='shotCell'
  paintCell(sprite,k,group,exp)
  content.append(sprite)
  if(group==='lens'){
    const badge=document.createElement('span')
    badge.className='lensBadge';badge.textContent='模拟镜头'
    content.append(badge)
  }
  if(body.dataset.series!==group||portrait.dataset.person!==k)portrait.replaceChildren()
  else if(old){old.classList.add('past');setTimeout(()=>old.remove(),225)}
  body.dataset.series=group
  portrait.dataset.face=tag;portrait.dataset.exp=exp;portrait.dataset.person=k
  portrait.append(content)
}
let browseSeries='cel',moodIndex=0
function castMenu(group=edition()){
  if(seated())return
  browseSeries=group;moodIndex=0
  const lens=group==='lens',list=Object.keys(people).filter(k=>lensKeys.includes(k)===lens)
  const selected=group===edition()
  let tabs=Object.entries(series).map(([s,label])=>btn(label,'','collection:'+s,s===group?'on':'','aria-pressed="'+(s===group)+'"')).join('')
  if(group==='cel'&&selected)tabs+=btn('动态立绘 · '+(motionEnabled()?'开':'关'),'','motion','motionChoice','aria-pressed="'+motionEnabled()+'"')
  const cards=list.map(k=>{
    const [name,tag,timbre]=people[k],active=selected&&k===comp()
    return '<button data-act="who:'+k+'" class="castCard '+(active?'on':'')+'" aria-pressed="'+active+'" aria-label="'+name+'，'+tag+'"><i class="faceTile"><i></i></i><span><strong>'+name+'</strong> '+tag+'<small>'+timbre+'</small></span>'+(active?icon('mark'):'')+'</button>'
  }).join('')
  const quote=selected?voiceBook().hello[1]:lens?'四位虚构棋伴，以离线立绘模拟视频画面。':'点选一位棋伴，听听她的问候。'
  modal('今夜和谁下棋','<div class="seriesTabs">'+tabs+'</div><div class="castList '+(lens?'lens':'drawn')+'">'+cards+'</div><div id="quote">'+quote+'</div><div class="row">'+
    (selected?btn('试听','sound','sample','minor')+btn(group==='cel'&&motionEnabled()?'试动作':'看表情','','mood','minor')+btn('就选她','mark','close','primary'):btn('返回当前棋伴','back','cast','minor'))+'</div>','wardrobe')
  $$('.faceTile i').forEach((el,i)=>paintCell(el,list[i],group,group==='cel'?'hero':'lan'))
}
function previewMood(){
  if(edition()==='cel'&&motionEnabled()){
    closeModal()
    say('tap2')
    if(comp()==='claude')showFace('think')
    return
  }
  const k=comp(),seq=expressions(k,edition()),el=$('.castCard.on .faceTile i')
  if(edition()==='cel')seq.unshift('hero')
  if(!el)return
  moodIndex=(moodIndex+1)%seq.length
  paintCell(el,k,edition(),seq[moodIndex])
  const tag=seq[moodIndex]==='hero'?'立绘':['相见','读棋','惊讶','笑颜','不服','眨眼','喝茶','温柔','执子'][poses.indexOf(seq[moodIndex])]
  $('#quote').textContent=pal()+'　'+tag+'　'+(moodIndex+1)+' / '+seq.length
}
function opponentSelect(two=false,id='opponent'){
  const groups=Object.entries(series).map(([group,title])=>{
    const choices=Object.entries(people).filter(([k])=>edition(k)===group)
    return '<optgroup label="'+title+'">'+choices.map(([k,[name]])=>
      '<option value="'+k+'" '+(!two&&comp()===k?'selected':'')+'>'+name+'</option>').join('')+'</optgroup>'
  })
  return '<select id="'+id+'" aria-label="选择对手" class="rankSelect">'+
    (two?'<option disabled selected value="">选棋伴</option>':'')+groups.join('')+'</select>'
}
function setCompanion(k){
  if(seated()||!Object.hasOwn(people,k))return
  opt.who=k;store('setting',opt)
  say(k==='snow'&&screen==='cover'?Baixi.greeting():'hello')
}
function switchTo(k){
  if(seated())return
  setCompanion(k)
  if(screen==='theatre')showShelf()
  castMenu()
}
