const $=q=>document.querySelector(q),tabs=[...document.querySelectorAll('nav button')]
const sel=$('#pick'),slider=$('#step')
const heads=new Map()
let current,index=0,timer=null
function stop(){
  clearInterval(timer);timer=null
  $('#auto').textContent='连播';$('#auto').setAttribute('aria-pressed','false')
}
function render(i){
  const g=current,n=g.frames.length-1
  index=Math.max(0,Math.min(n,i))
  if(index===n)stop()
  const f=g.frames[index],who=color((g.ply+index)%2?1:2),k=color(g.color)
  const last=f.move<0?'停一手':coord(f.move)
  const prompt=f.invalid?'禁着　'+who+' '+last:
    !index&&!g.without?'起点　'+who+' '+g.ply+' · '+last:
    (g.real?'实战　'+who+' '+(g.ply+index):'推演　'+who)+' · '+last
  $('#location').textContent=prompt
  $('#count').textContent=k+' '+coord(g.anchor)+(f.size?'　'+f.libs.length+' 气':'　已提')
  const action=f.move<0?who+'棋停一手。':who===k?k+'棋沿 '+last+' 长出，现在连成了 '+f.size+' 子。':who+' '+last+(f.libs.length===1&&g.frames[index-1]?.libs.length>1?' 打吃。':' 落子。')
  $('#why').textContent=g.tips[index]||(g.chapter==='死活'?
    action+'看一看围住这片空地的棋，哪里还可以下进去？':
    action+(f.libs.length===1?'只剩 '+coord(f.libs[0])+' 一气，再往前追一步看看。':'看青点，对方会堵住哪一口气？'))
  const holes=f.libs.map(coord).join('、')
  $('#holes').textContent=f.invalid?(f.invalid==='ko'?'全局同形，不能立即回提':'无气，不能在此落子'):
    f.size?'气在 '+holes:f.removed.length?'这手提走 '+f.removed.length+' 子':'原来的一串已经被提'
  $('#progress').textContent=index+' / '+n
  slider.max=n;slider.value=index
  slider.setAttribute('aria-valuetext',prompt+'，第 '+index+' 步，共 '+n+' 步')
  $('#start').disabled=$('#prev').disabled=index===0
  $('#end').disabled=$('#next').disabled=index===n
  $('#compare').textContent=g.compare[1]+' →'
  $('canvas').setAttribute('aria-label',[g.title,prompt,$('#count').textContent,$('#holes').textContent].join('，'))
  paint(g,index,f)
}
function go(i){stop();render(i)}
function openKey(key,i=0){
  current=samples.find(g=>g.key===key)
  const chapter=current.chapter
  heads.set(chapter,key)
  for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.textContent===chapter))
  const group=samples.filter(g=>g.chapter===chapter)
  sel.replaceChildren(...group.map((g,j)=>new Option((j+1)+' / '+group.length+'　'+g.title,g.key)))
  sel.value=key
  go(i)
}
for(const tab of tabs)tab.onclick=()=>{
  const cat=tab.textContent
  openKey(heads.get(cat)||samples.find(g=>g.chapter===cat).key)
}
sel.onchange=()=>openKey(sel.value)
slider.oninput=()=>go(+slider.value)
slider.onpointerdown=stop
$('#prev').onclick=()=>go(index-1)
$('#next').onclick=()=>go(index+1)
$('#start').onclick=()=>go(0)
$('#end').onclick=()=>go(current.frames.length-1)
$('#compare').onclick=()=>openKey(current.compare[0],current.chapter==='引征'?index:0)
$('#zoom').onclick=()=>{
  zoom=!zoom
  $('#zoom').setAttribute('aria-pressed',String(zoom))
  $('#zoom').textContent=zoom?'回全盘':'放大局部'
  go(index)
}
$('#auto').onclick=()=>{
  if(timer)return stop()
  if(index===current.frames.length-1)render(0)
  timer=setInterval(()=>render(index+1),820)
  $('#auto').textContent='暂停';$('#auto').setAttribute('aria-pressed','true')
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
document.addEventListener('keydown',e=>{
  if(e.target.matches('input,select,summary,a')||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();go(index+(e.key==='ArrowLeft'?-1:1))
  }
})
$('canvas').addEventListener('contextrestored',()=>go(index))
openKey(samples[0].key)
