const people={
  snow:['白汐','白瓷龙女','从容 · 取势'],
  gem:['双星','观星猞猁','灵巧 · 爱脱先'],
  deep:['大肥鱼','听潮锦鲤','软糯 · 先连络'],
  yan:['沈砚','修书人','温雅 · 取势'],
  ye:['陆野','攀岩教练','爽快 · 抢先'],
  zhou:['闻舟','提琴匠','沉稳 · 联络']
}
// Share the three calibrated strength-preserving policy nudges with old
// desktop helpers. Names, stories and memories always use the actual actor.
function companionStyle(k){return ({yan:'snow',ye:'gem',zhou:'deep'})[k]||k}
function voiceBook(){return voices[comp()]}
function seated(){return screen==='game'||screen==='review'||screen==='story'||screen==='coda'}
function comp(){
  const table=screen==='game'?game:screen==='review'?review?.record:null
  if(table&&!table.imported&&Object.hasOwn(people,table.who))return table.who
  return Object.hasOwn(people,opt.who)?opt.who:'snow'
}
const pal=()=>people[comp()][0]
function refreshName(){
  const name=pal()
  if($('#tagline'))$('#tagline').textContent=({snow:'与龙同弈',gem:'星落棋盘',deep:'听潮落子',yan:'落子成书',ye:'登高望远',zhou:'弦外有声'})[comp()]
  $('.who b').innerText=name.split('').join(' ')
  $('#figure').setAttribute('aria-label','和'+name+'说话')
  $('#figure').title='和'+name+'说话'
  $('#companion').setAttribute('aria-label','棋伴'+name)
  if($('.seal'))$('.seal').innerHTML=name.split('').join('<br>')
  if($('#homeDiary'))$('#homeDiary').innerHTML=icon('book')+name+'的棋册'
  if($('#startLabel')&&!slot?.moves?.length)$('#startLabel').innerText='下围棋'
}
function edition(){return 'cel'}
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
  return poses.slice(0,6)
}
// Only praise cues get this reaction. Surprise at a mistake has its own pose.
function praiseExpression(key){
  if(/^bxFine\d+$/.test(key))return 'brilliant'
  if(/^(bxRun\d+|bxTop)$/.test(key))return 'streak'
  if(/^(bxGood|sharp)\d+$/.test(key))return 'admire'
}
function frame(k,group,exp='lan'){
  if(group==='cel'&&exp==='hero')return ['key'+k,1,1,0]
  exp=({admire:'grin',brilliant:'wow',streak:'wink',soft:'grin',startled:'wow',ponder:'think',trace:'think',reflect:'think',poise:'lan'})[exp]||exp
  const i=expressions(k,group).indexOf(exp)
  return ['new'+k,3,2,i<0?0:i]
}
function paintCell(el,k,group,exp){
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
  if(exp!=='hero'&&screen!=='theatre'){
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
  content.className='portraitFrame'+(exp==='hero'?' keyArt':group==='cel'?' closeUp':'')
  const sprite=document.createElement('span')
  sprite.className='shotCell'
  paintCell(sprite,k,group,exp)
  content.append(sprite)
  if(body.dataset.series!==group||portrait.dataset.person!==k)portrait.replaceChildren()
  else if(old){old.classList.add('past');setTimeout(()=>old.remove(),225)}
  body.dataset.series=group
  portrait.dataset.face=tag;portrait.dataset.exp=exp;portrait.dataset.person=k
  portrait.append(content)
}
let moodIndex=0
function castMenu(){
  if(seated())return
  moodIndex=0
  const list=Object.keys(people),samples=voiceSamples[comp()]
  const tabs='<span>选择棋伴</span>'+btn('动态立绘 · '+(motionEnabled()?'开':'关'),'','motion','motionChoice','aria-pressed="'+motionEnabled()+'"')
  const cards=list.map(k=>{
    const [name,tag,timbre]=people[k],active=k===comp()
    return '<button type="button" data-act="who:'+k+'" class="castCard '+(active?'on':'')+'" aria-pressed="'+active+'" aria-label="'+name+'，'+tag+'"><i class="faceTile"><i></i></i><span><strong>'+name+'</strong> '+tag+'<small>'+timbre+'</small></span>'+(active?icon('mark'):'')+'</button>'
  }).join('')
  modal('今夜和谁下棋','<div class="seriesTabs">'+tabs+'</div><div class="castList drawn">'+cards+'</div><div id="quote">'+voiceBook().hello[1]+'</div><div class="row">'+
    btn(samples?'试听五句':'试听','sound',samples?'theatre:sample':'sample','minor')+btn(motionEnabled()?'试动作':'看表情','','mood','minor')+btn('就选这位','mark','close','primary')+'</div>','wardrobe')
  $$('.faceTile i').forEach((el,i)=>paintCell(el,list[i],'cel','hero'))
}
function previewMood(){
  if(edition()==='cel'&&motionEnabled()){
    closeModal()
    say('tap2')
    if(comp()==='deep'||comp()==='zhou')showFace('reflect')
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
  const choices=Object.entries(people).map(([k,[name]])=>
    '<option value="'+k+'" '+(!two&&comp()===k?'selected':'')+'>'+name+'</option>')
  return '<select id="'+id+'" aria-label="选择对手" class="rankSelect">'+
    (two?'<option disabled selected value="">选棋伴</option>':'')+choices.join('')+'</select>'
}
function setCompanion(k){
  if(seated()||!Object.hasOwn(people,k))return
  opt.who=k;store('setting',opt)
  say(screen==='cover'?Baixi.greeting():'hello')
}
function switchTo(k){
  if(seated())return
  setCompanion(k)
  if(screen==='theatre')showShelf()
  castMenu()
}
