// Focused reading: compare recommendations or scan a completed game's trajectory.
let traceId=0, scan=null
// A player-selected comparison is independent of the live sample and diary.
async function checkMove(r,i){
  const title='第 '+i+' 手 · '+F.coord(r.n,r.moves[i-1]),id=serial
  modal(title,'<p role="status" id="checking"></p><small>浏览器轻量 KataGo 正在读棋，关闭后停止后续搜索。</small>'+btn('取消','','close','minor'))
  const el=$('#checking'),valid=()=>serial===id&&el.isConnected&&sheet.open
  const h=inflate(r,i+1).h,samples=[],names=['落子前','你下 '+F.coord(r.n,r.moves[i-1]),pal()+' '+F.coord(r.n,r.moves[i])]
  try{
    for(let j=0;j<3;j++){
      const k=i-1+j
      el.textContent='正在复核 '+(j+1)+' / 3　'+names[j]
      const run=budget=>work('judge',{b:h[k],h:h.slice(0,k+1),color:k%2+1,budget})
      let a=await run(3800)
      if(!valid())return
      if(a.backend==='katago'&&a.visits<32&&!document.hidden)a=await run(6000)
      if(!valid())return
      if(document.hidden||a.backend!=='katago'||!(a.visits>=32)||!Number.isFinite(a.blackLead))throw Error()
      samples.push(a)
    }
    const lead=samples.map(a=>a.blackLead*(r.color===1?1:-1))
    const points=lead.map((v,j)=>'<div><small>'+names[j]+'</small><strong>'+v.toFixed(1)+'</strong><small>'+samples[j].visits+' 次</small></div>')
    const picks=samples[0].choices.filter(c=>c.visits>=3&&c.move>=0).slice(0,3)
    modal(title,'<p>估计目差，正数表示你领先。</p><div class="metrics">'+points.join('')+'</div>'+
      (picks.length?'<p>落子前搜索较多的点　'+picks.map(c=>F.coord(r.n,c.move)).join('、')+'</p>':'')+
      '<small>三次轻量搜索都有误差。局部弃子、转换和对手的选择都会影响目差。</small><div class="row">'+
      btn('回棋谱','','close','minor')+btn('换一手试试','','tide:before','primary')+'</div>')
  }catch{
    if(valid())el.textContent='这次搜索不足，暂不判断。可以回到棋谱后重试。'
  }
}
const pts=x=>x==null?'—':(x>0?'黑':'白')+' +'+Math.abs(x).toFixed(1)
function details(){
  if(!analysis)return
  const a=analysis,g=screen==='review'?review.g:game,n=g.n
  const top=a.choices.slice(0,3)
  let content='<div class="metrics"><div><small>黑棋胜率</small><strong>'+(a.blackWin==null?'—':(100*a.blackWin).toFixed(1)+'%')+'</strong></div><div><small>预计目差</small><strong>'+pts(a.blackLead)+'</strong></div><div><small>搜索次数</small><strong>'+(a.visits||'—')+'</strong></div></div>'
  content+='<p>轮到'+colorName(whoTurn(g))+'棋。'+(top[0]?.pv?.length?'点选推荐着，查看后续变化。':'盘面以星号标出首选着。')+'</p>'
  content+=top.map((v,j)=>'<button data-act="line:'+j+'" class="tile" '+(!v.pv?.length?'disabled':'')+'><b>'+['✦','B','C'][j]+'</b><span><strong>'+F.coord(n,v.move)+'</strong><small>'+v.visits+' 次搜索</small></span>'+pts(v.blackLead)+(v.pv?.length?icon('fwd'):'')+'</button>').join('')
  if(a.ownership?.length)content+='<small>形势图用黑白方点标出预计归属，方点越大，判断越明确。</small>'
  if(localEngine&&a.ownership?.length)content+=btn('点选一块棋看死活','eye','inspect','tile')
  content+='<div class="row">'+(a.ownership?.length?btn(shading?'关闭形势图':'看形势图','eye','zone','minor'):'')+btn('回棋盘','mark','close','primary')+'</div>'
  modal('局面分析',content)
}
let variationData=null
function branchPreview(j){
  const source=screen==='review'?review.g:game,p=analysis?.choices?.[j]?.pv
  if(!p?.length)return
  variationData={g:pack(source),pv:p}
  modal('推荐变化',boardHTML('variation')+'<div class="row branchBar">'+tool('上一步','prev','lineBack')+'<input id="lineLength" aria-label="变化手数" type="range" min="0" max="'+p.length+'" value="'+p.length+'">'+tool('下一步','fwd','lineNext')+'</div><p id="lineMove"></p><div class="row">'+btn('其他选点','prev','details','minor')+btn('回棋盘','mark','close','primary')+'</div>','lineDialog')
  drawLine(p.length)
}
function drawLine(v){
  $('#lineLength').value=v
  const count=+$('#lineLength').value,g=inflate(variationData.g),nums={},sequence=[]
  for(let j=0;j<count;j++){
    const i=variationData.pv[j],c=whoTurn(g),r=apply(g,i)
    if(!r.ok)break
    sequence.push(colorName(c)+F.coord(g.n,i));nums[i]=j+1;r.captured.forEach(l=>delete nums[l])
  }
  boardDraw($('#variation'),boardNow(g),{nums})
  $('#lineMove').textContent=count?sequence.join('  ·  '):'原局面'
}
function scanStats(r){
  const losses=[]
  for(let i=1;i<r.length;i++){
    const who=i%2===1?1:2
    if(scan.record.moves[i-1]<0)continue
    const g=scan.record
    if(!g.two&&!g.imported&&(who!==g.color||(g.shore?.seen?!g.shore.seen.includes(i):i<=g.branch)))continue
    const loss=(r[i-1].blackLead-r[i].blackLead)*(who===1?1:-1)
    losses.push({i,loss,who})
  }
  return losses.sort((a,b)=>b.loss-a.loss).filter(x=>x.loss>.5).slice(0,4)
}
function plotScan(){
  const p=scanCache(),c=$('#chart')
  if(!c||p!==scan)return
  const g=c.getContext('2d'),a=scan.data,n=scan.record.moves.length
  const w=c.width,h=c.height,bound=Math.max(5,...a.map(z=>Math.abs(z.blackLead)))
  const xy=(v,i)=>[i*w/n,h/2-v.blackLead*(h/2-19)/bound]
  g.clearRect(0,0,w,h)
  g.lineWidth=1;g.strokeStyle='#b4e4dc66';g.beginPath();g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke()
  g.fillStyle='#6adbd4';g.font='22px sans-serif';g.fillText(typeof I18n==='undefined'?'黑领先':I18n.t('黑领先'),8,29)
  g.fillStyle='#ffcb8a';g.fillText(typeof I18n==='undefined'?'白领先':I18n.t('白领先'),8,h-10)
  let grad=g.createLinearGradient(0,0,0,h)
  grad.addColorStop(.495,'#6adbd4');grad.addColorStop(.505,'#ffcb8a')
  g.lineJoin='round';g.strokeStyle=grad;g.lineWidth=4;g.beginPath()
  a.forEach((v,i)=>g.lineTo(...xy(v,i)));g.stroke()
  const top=scanStats(a)
  for(let {i} of top)circle(g,...xy(a[i],i),7,'#f75c32','#fff4cf',3)
  $('#chartStatus').textContent=scan.error||((a.length===n+1?'共分析 ':scan.running?'正在分析 ':'暂停于 ')+Math.max(0,a.length-1)+' / '+n+' 手')
  $('#losses').innerHTML=top.map(({i,loss,who})=>'<button class="tile" data-act="selectLoss:'+(i-1)+'"><b>第 '+i+' 手</b><span>'+colorName(who)+' '+F.coord(scan.record.n,scan.record.moves[i-1])+'</span><small>约损 '+loss.toFixed(1)+' 目</small>'+icon('fwd')+'</button>').join('')||'<p>暂未发现超过半目的回落。</p>'
  $('#pauseRow').innerHTML=a.length===n+1?'':btn(scan.running?'暂停分析':'继续分析',scan.running?'pause':'play',scan.running?'stopScan':'turning','minor')
}
const cacheKey=()=>(localEngine?'native.':'web.')+review.record.id+'.'+review.record.moves.map(i=>String.fromCharCode(65+i+1)).join('')
function scanCache(){
  if(!review)return null
  return review.scan
}
function pauseScan(){
  traceId++
  if(scan)scan.running=false
  if($('#chart'))plotScan()
}
async function findTurns(){
  if(!review||review.record.mode!=='go')return
  const r=review.record
  if(!review.scan)review.scan={data:read('turns.'+cacheKey(),[]),record:r}
  scan=review.scan
  if(!$('#chart'))modal('找转折','<small>用短搜索估算每一手的目差，'+(r.two||r.imported?'标出双方':'只看你的')+'几处明显回落。点选一手，回到落子前深入分析。</small><canvas id="chart" width="840" height="230" aria-label="黑白双方领先目数随手数的变化"></canvas><small id="chartStatus"></small><div id="losses"></div><div id="pauseRow" class="row"></div>')
  const id=++traceId
  scan.running=true;scan.error=null
  const a=scan.data
  plotScan()
  try{
    for(let j=a.length;j<=r.moves.length;j++){
      if(traceId!==id||!sheet.open||!$('#chart'))break
      const g=inflate(r,j),z=await engine('scan',g)
      if(id!==traceId)return
      if(!Number.isFinite(z.blackLead))throw Error('当前浏览器不支持形势估计')
      a.push({blackLead:+z.blackLead.toFixed(3)})
      if(j%5===0||j===r.moves.length)store('turns.'+cacheKey(),a)
      plotScan()
    }
  }catch(e){if(id===traceId)scan.error=e.message}
  if(id===traceId){scan.running=false;plotScan()}
}
function selectLoss(i){pauseScan();closeModal();seek(i);hint()}
sheet.addEventListener('close',()=>{
  if(scan?.running)pauseScan()
})
document.addEventListener('input',e=>{if(e.target.id==='lineLength')drawLine(+e.target.value)})
document.addEventListener('click',e=>{
  const act=e.target.closest('button')?.dataset.act
  if(act==='lineBack'||act==='lineNext')drawLine(+$('#lineLength').value+(act==='lineNext'?1:-1))
})
