// Optional local comparison with independently submitted reviews.
// No answer is inferred from a missing record, an abstention or a skip.
let opinions=[]
const author=i=>i?'乙':'甲'
const titleOf=g=>'第 '+(Math.floor((g.number-1)/8)+1)+' 组 · 第 '+((g.number-1)%8+1)+' 题'
const paper=$('#papers'),question=$('#question'),summary=$('#summary')
function opinion(g){
  const slot=$('#opinion')
  slot.hidden=!opinions.length
  if(slot.hidden){slot.textContent='';return}
  const labels=opinions.map((m,i)=>{
    const p=m.get(g.code)
    return author(i)+'　'+(p?(Ballot.value[p[0]]||'未选')+'，'+(Ballot.time[p[1]]||'未选'):'未评')
  })
  slot.textContent=titleOf(g)+'　'+labels.join('　')
}
function showOpinions(maps){
  const {out,joint}=Ballot.stats(samples,maps)
  const available=samples.filter(s=>maps.some(m=>m.has(s.code))).sort((a,b)=>a.number-b.number)
  opinions=maps
  opinion(samples.find(s=>s.key===state.key))
  $('#forget').hidden=$('#responses').hidden=!maps.length
  question.replaceChildren(...available.map(g=>new Option(titleOf(g),g.key)))
  $('#notice').textContent=maps.length?'已读入 '+maps.length+' 份，涉及 '+available.length+' 手。':'已移除本页的记录。'
  summary.replaceChildren()
  if(!maps.length)return
  const overlap=maps.length===2&&(Ballot.contains(maps[0],maps[1])||Ballot.contains(maps[1],maps[0]))
  if(overlap){
    $('#notice').textContent='两份记录相同或一份包含另一份，可能是同一人的不同进度。请核对来源，暂不比较读者之间的一致性。'
  }
  const text=value=>{
    const p=document.createElement('p')
    p.textContent=value;summary.append(p)
  }
  text('以下只用 B10 · 48 A 作参照。「没提醒」包括获标前三和判断后未触发损失的棋。判断是否一致，和棋下得好不好是两个问题。')
  for(const [i,m] of out.entries()){
    const table=document.createElement('table')
    const caption=table.createCaption()
    caption.textContent=author(i)+'评完 '+m.n+' 手，其中引擎跳过 '+m.skipped+' 手。'
    const line=(section,values,isHead=false)=>{
      const tr=section.insertRow()
      for(const [j,v] of values.entries()){
        const c=document.createElement(!j||isHead?'th':'td')
        if(!j||isHead)c.scope=isHead?'col':'row'
        c.textContent=v;tr.append(c)
      }
    }
    line(table.createTHead(),['引擎',...Ballot.value],true)
    const body=table.createTBody()
    line(body,['提醒',...m.alert])
    line(body,['没提醒',...m.miss])
    line(body,['跳过',...m.seen.map((x,j)=>x-m.alert[j]-m.miss[j])])
    line(body,['合计',...m.seen])
    summary.append(table)
    text(author(i)+'希望的时机　'+Ballot.time.map((s,j)=>s+' '+m.when[j]).join('，')+'。')
  }
  if(out.length===2&&!overlap){
    const {n,value,time,doubt,undecided}=joint
    if(!n)text('两份记录没有共同评完的题。')
    else text('两份记录共同评完 '+n+' 手。第一问双方都明确判断的 '+(n-doubt)+' 手中，选项相同 '+value+' 手。第二问双方都明确选择时机的 '+(n-undecided)+' 手中，选项相同 '+time+' 手。任一方拿不准的题按问题分别排除。')
  }
}
$('#panel').hidden=false
$('#load').onclick=()=>paper.click()
$('#forget').onclick=()=>showOpinions([])
paper.onchange=async()=>{
  const files=[...paper.files]
  if(!files.length)return
  paper.value=''
  if(files.length>2){$('#notice').textContent='一次只可选一份或两份记录。';return}
  $('#load').disabled=$('#forget').disabled=true
  try{showOpinions(await Promise.all(files.map(f=>Ballot.read(f,samples))))}
  catch{$('#notice').textContent='请选择这份棋评对应的盲看记录。原有对照保留。'}
  finally{$('#load').disabled=$('#forget').disabled=false}
}
$('#browse').onclick=()=>{
  change({tab:'all',key:+question.value,i:2,local:false})
  scrollTo(0,0);pick.focus({preventScroll:true})
}
