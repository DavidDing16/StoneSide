const $=q=>document.querySelector(q),tabs=[...document.querySelectorAll('nav button')]
const canvas=$('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true})
const ground=woodPixels(ctx,1000)
const selector=$('#pick'),heading=$('#title'),slider=$('#step')
const AB='ABCDEFGHJKLMNOPQRST'
const remembered=[0,1,2,7,11]
const partner=[1,0,7,9,11,12,8,4,6,3,4,4,5]
let active=0,index=0
function paint(g,f){
  const c=ctx,step=101,loc=i=>96+step*i,lo=i=>i?loc(-.38):loc(0),hi=i=>i+9<g.n?loc(8.38):loc(8)
  c.putImageData(ground,0,0)
  c.textAlign='center';c.textBaseline='middle';c.font='600 32px Arial,sans-serif'
  c.fillStyle=c.strokeStyle='#553519'
  for(let i=0;i<9;i++){
    const x=g.x+i,y=g.y+i
    c.lineWidth=x===0||x===g.n-1?5:2.5
    c.beginPath();c.moveTo(loc(i),lo(g.y));c.lineTo(loc(i),hi(g.y));c.stroke()
    c.lineWidth=y===0||y===g.n-1?5:2.5
    c.beginPath();c.moveTo(lo(g.x),loc(i));c.lineTo(hi(g.x),loc(i));c.stroke()
    for(const a of [23,977]){
      c.fillText(AB[x],loc(i),a)
      c.fillText(g.n-y,a,loc(i))
    }
  }
  const stars=g.n===9?[2,4,6]:[3,9,15]
  for(let i=0;i<81;i++){
    const x=loc(i%9),y=loc(Math.floor(i/9)),k=Number(f.cells[i])
    if(!k){
      const col=g.x+i%9,row=g.y+Math.floor(i/9)
      if(stars.includes(col)&&stars.includes(row)&&(g.n===19||(col===4)===(row===4)))
        circle(c,x,y,7,'#593b1f')
      if(f.removed.includes(i)){
        c.setLineDash([12,9])
        circle(c,x,y,33,'#ffeab665','#963a24',5)
        c.setLineDash([])
      }
      if(f.libs.includes(i))circle(c,x,y,14,'#006257','#ffefc5',4)
      continue
    }
    put(c,x,y,47,k,1,true)
    if(i===g.anchor)circle(c,x,y,30,null,'#df4e28',7)
    if(f.marked[i]){
      c.font='bold 45px Georgia,serif';c.fillStyle=k===1?'#fff4d7':'#163544'
      c.fillText(f.marked[i],x,y+2)
    }
    if(i===f.last)circle(c,x,y,41,null,k===1?'#ffcc74':'#bb4c24',5)
  }
  canvas.setAttribute('aria-label',g.title+'。'+f.cue+'。'+g.target+
    (f.count?' 这串棋有 '+f.count+' 气。'+f.liberties:' 这串棋已被提走。'))
}
function show(j){
  const g=samples[active],last=g.frames.length-1
  index=Math.max(0,Math.min(j,last))
  const f=g.frames[index],hand=g.start+index-1
  paint(g,f)
  $('#location').textContent=g.chapter===4?'推演 · '+f.cue:
    g.n===19?'第 '+hand+' 手'+(index?' · '+f.cue+'':'后'):f.cue
  $('#count').textContent=f.count?g.target+'　'+f.count+' 气':'目标棋串已被提走'
  $('#why').textContent=f.tips
  $('#holes').textContent=f.count?'气在 '+f.liberties:'本手提走 '+f.removed.length+' 子，虚线圈标示原位'
  $('#progress').textContent=index+' / '+last
  slider.value=index
  $('#prev').disabled=$('#start').disabled=index===0
  $('#next').disabled=$('#end').disabled=index===last
  const compare=$('#compare')
  compare.textContent=g.chapter===0?'换成一路点并，再摆这一形 →':
    g.chapter===1?'换成外侧挡，再摆这一形 →':
    g.chapter===4?'回到推演前的实战 →':
    samples[partner[active]].chapter===4?'从第 '+(g.start+last-1)+' 手后另摆，试着救白 →':
    g.chapter===2?'对照容易认错的一局 →':'对照同类的实战 →'
}
function select(id,j){
  const g=samples[id]
  active=id;remembered[g.chapter]=id
  tabs.forEach((t,i)=>t.setAttribute('aria-pressed',String(i===g.chapter)))
  selector.hidden=g.chapter<2;heading.hidden=g.chapter>=2
  heading.textContent=g.title
  selector.replaceChildren()
  if(!selector.hidden)samples.forEach((s,i)=>{
    if(s.chapter===g.chapter)selector.add(new Option(s.title,String(i),false,i===id))
  })
  slider.max=g.frames.length-1
  show(j??(g.chapter===4?0:g.chapter===0?4:g.hit))
}
tabs.forEach((b,i)=>b.onclick=()=>select(remembered[i]))
selector.onchange=()=>select(+selector.value)
slider.oninput=()=>show(+slider.value)
$('#prev').onclick=()=>show(index-1)
$('#next').onclick=()=>show(index+1)
$('#start').onclick=()=>show(0)
$('#end').onclick=()=>show(+slider.max)
$('#compare').onclick=()=>{
  if(active<2)return select(1-active,Math.min(index,5))
  const id=partner[active]
  select(id,samples[active].chapter===4?samples[id].frames.length-1:undefined)
}
document.addEventListener('keydown',e=>{
  if(e.target.matches('input,select')||e.metaKey||e.ctrlKey||e.altKey)return
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault()
    show(index+(e.key==='ArrowLeft'?-1:1))
  }
})
canvas.addEventListener('contextrestored',()=>show(index))
document.addEventListener('visibilitychange',()=>{if(!document.hidden)show(index)})
select(0)
