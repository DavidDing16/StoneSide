const $=q=>document.querySelector(q),list=q=>[...document.querySelectorAll(q)]
const controls=list('[data-filter]'),slots=list('[data-stage]'),units=list('[data-unit]')
const pick=$('#pick')
const headings=['B10 · 48 A','B10 · 48 B','B10 · 192','B18 · 48']
const meaning={skip:'跳过',other:'未提示',loss:'再摆',major:'大幅',top:'前三'}
const askN=g=>g.result.filter(x=>x.ask).length
const topN=g=>g.result.filter(x=>x.kind==='top').length
const groups={
  split:samples.filter(s=>askN(s)>0&&askN(s)<4),
  agree:samples.filter(s=>askN(s)===4),
  top:samples.filter(s=>topN(s)>0&&topN(s)<4),
  all:samples
}
const which=g=>g.group==='cwi'?'职业':'野狐九级'
const label=g=>which(g)+' · '+g.id
const move=g=>color(g.ply%2+1)+' '+(g.ply+1)+' '+coord(g.anchor)
const reply=g=>color(2-g.ply%2)+' '+(g.ply+2)+' '+coord(g.frames[2].move)
let state
function parseState(s){
  const [group,key,stage,unit,local]=s.replace(/^#/,'').split('.')
  const tab=Object.hasOwn(groups,group)&&groups[group].length?group:groups.split.length?'split':'all'
  const current=groups[tab].find(g=>String(g.key)===key)||groups[tab][0]
  return {tab,key:current.key,i:/^[012]$/.test(stage)?Number(stage):1,unit:unit==='win'?'win':'lead',local:local==='z'}
}
function change(patch){
  const {tab,key,i,unit,local}={...state,...patch}
  location.hash=[tab,key,i,unit,local?'z':'g'].join('.')
}
function words(s){
  const count=askN(s),top=topN(s),skip=s.result.filter(a=>a.kind==='skip').length
  const [a,b,d,n]=s.result
  if(skip===4)return '四次都跳过了。没有足够证据评价，不宜据此给人打分。'
  if(count&&s.result.every(x=>x.win.every(w=>w>=95)||x.win.every(w=>w<=5))){
    if(s.result.every(x=>x.win.every(w=>w>=95)))return '四轮中有 '+count+' 轮提示。各轮估计胜率始终不低于 95%，适合留到盘后看。'
    if(s.result.every(x=>x.win.every(w=>w<=5)))return '四轮中有 '+count+' 轮提示。各轮估计胜率始终不高于 5%，此时一句鼓励也许更好。'
  }
  if(count===4)return '四次搜索都建议重摆。可以一起再看一个候选点，别急着给这手棋定性。'
  if(count){
    let note='四次里有 '+count+' 次提示再摆。'
    if(a.ask!==b.ask)note+='同样搜 48 次，重跑一次，提醒就变了。'
    else if(a.ask&&!d.ask)note+=d.kind==='skip'?'192 次这一轮选择跳过。':'两次浅搜都提示，192 次这一轮没有提示。'
    else if(!a.ask&&d.ask)note+='两次浅搜都没提示，192 次这一轮给了提醒。'
    else if(n.ask!==a.ask)note+=n.kind==='skip'?'换模型后跳过了这一手。':'换了模型和搜索程序，意见也变了。'
    else note+='先看看对手实际怎样应，再决定要不要说。'
    return note
  }
  if(top===4)return '四次都通过了「前三」的条件。知道它在候选之中，离称赞一手妙手还差一步。'
  if(top)return '四次里有 '+top+' 次获标「前三」。'+(skip?'另有 '+skip+' 次跳过。被跳过的棋也可能排在第一。':'这只是搜索中的候选变化，不代表实战好坏。')
  return '四次都没发出提醒。'+(skip?'其中 '+skip+' 次没有足够证据，选择了跳过。':'仍然值得结合全局看看这手的用意。')
}
function draw(hash=location.hash){
  state=parseState(hash)
  const {tab,key,i,unit,local}=state,pool=groups[tab],g=samples.find(a=>a.key===key)
  zoom=local
  $('#reader').hidden=false
  for(const b of controls){
    b.disabled=!groups[b.dataset.filter].length
    b.setAttribute('aria-pressed',String(b.dataset.filter===tab))
  }
  if(pick.dataset.tab!==tab){
    pick.replaceChildren(...pool.map((row,j)=>new Option((j+1)+'/'+pool.length+'　'+which(row)+' · '+move(row),row.key)))
    pick.dataset.tab=tab
  }
  pick.value=String(key)
  $('#prev').disabled=pick.selectedIndex===0
  $('#next').disabled=pick.selectedIndex===pool.length-1
  for(const b of units)b.setAttribute('aria-pressed',String(b.dataset.unit===unit))
  const subject=move(g),response=reply(g)
  slots[1].textContent=subject;slots[2].textContent=response
  for(const b of slots)b.setAttribute('aria-pressed',String(+b.dataset.stage===i))
  $('#zoom').setAttribute('aria-pressed',String(local));$('#zoom').textContent=local?'全盘':'放大'
  $('#subject').textContent='第 '+(g.ply+1)+' 手 · '+color(g.ply%2+1)+' '+coord(g.anchor)
  const side=color(g.ply%2+1)
  $('#unit').textContent=unit==='win'?side+'方估计胜率（%）':side+'方估计目差，正数表示'+side+'领先'
  const format=x=>Math.abs(x)<.05?'0.0':(unit==='lead'&&x>0?'+':'')+x.toFixed(1)
  const body=$('#values tbody');body.replaceChildren()
  const ranks=$('#rankings tbody');ranks.replaceChildren()
  for(const [j,a] of g.result.entries()){
    const tr=body.insertRow(),th=document.createElement('th')
    th.scope='row';th.textContent=headings[j];tr.append(th)
    for(const [k,n] of a[unit].entries()){
      const td=tr.insertCell()
      td.textContent=format(n)
      td.classList.toggle('chosen',i===k)
    }
    const grade=tr.insertCell()
    grade.textContent=meaning[a.kind];grade.classList.toggle('flag',a.ask)
    const row=ranks.insertRow()
    row.append(th.cloneNode(true))
    for(const v of [a.visits[0],a.visits[1],a.visits[2],a.visits[3],a.played]){
      row.insertCell().textContent=v||'—'
    }
  }
  list('#values thead th').forEach((th,k)=>th.classList.toggle('chosen',i===k-1))
  $('#why').textContent=words(g)
  opinion(g)
  $('#note').textContent='A、B 和 192 各用不同随机种子。B18 换了模型和搜索程序。再摆和大幅都算提醒。'
  const a=$('#original')
  a.textContent=g.group==='cwi'?'原谱 · '+g.id+' ↗':'匿名棋谱库 · '+g.id+' ↗'
  a.href=g.source
  const desc=['落子前','本手后','对方应手后'][i]
  $('canvas').setAttribute('aria-label',[label(g),subject,response,desc].join('，'))
  paint(g,i,g.frames[i])
}
for(const b of controls)b.onclick=()=>change({tab:b.dataset.filter,key:groups[b.dataset.filter][0].key,i:1,local:false})
for(const b of slots)b.onclick=()=>change({i:+b.dataset.stage})
for(const b of units)b.onclick=()=>change({unit:b.dataset.unit})
pick.onchange=()=>change({key:+pick.value})
const step=d=>{
  const item=groups[state.tab][pick.selectedIndex+d]
  if(item)change({key:item.key})
}
$('#prev').onclick=()=>step(-1)
$('#next').onclick=()=>step(1)
$('#zoom').onclick=()=>change({local:!zoom})
$('#evidence').onclick=e=>{e.preventDefault();$('#sources').scrollIntoView();$('#sources h2').setAttribute('tabindex','-1');$('#sources h2').focus({preventScroll:true})}
$('#return').onclick=()=>{scrollTo(0,0);pick.focus({preventScroll:true})}
for(const [id,why,unit,votes] of [
  ['9k-04bd9a3f97f4','先说「再摆」，重跑却进了前三','lead',true],
  ['Hon-2016-2','四次都排第一，三次被跳过','lead',true],
  ['9k-0496bb52ccf8','少了二十多目，胜率仍然超过 98%','win',false],
  ['Hon-2025-4','胜负接近，四轮都建议再看','lead',false]
]){
  const g=samples.find(s=>s.id===id)
  if(!g)continue
  const b=document.createElement('button')
  b.textContent=move(g)+'　'+why+' ↗'
  b.onclick=()=>{
    change({tab:'all',key:g.key,i:2,unit,local:false})
    $('#votes').open=votes
    $('#return').click()
  }
  $('#examples').hidden=false
  $('#examples').append(b)
}
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.target.matches('select,a'))return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();step(e.key==='ArrowRight'?1:-1)}
})
window.addEventListener('hashchange',()=>draw())
$('canvas').addEventListener('contextrestored',()=>draw())
