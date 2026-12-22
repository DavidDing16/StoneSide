// A saved game can be at the opening, in play, or waiting for dead-stone confirmation.
function returnLine(g) {
  if(g.finished)return g.pid?.startsWith('s')?'a'+g.pid[1]:g.pid?'right2':'more'
  if(g.status==='count')return 'count'
  if(g.pid)return g.status==='miss'?'retry':'hint2'
  if(g.two)return 'start2'
  if(!g.moves.length)return g.mode==='quick'?'startF':g.color===1?'startB':'startW'
  return 'resume'
}
function resultLine(g,winner,margin){
  if(!winner)return 'draw'
  if(winner===g.color)return pick('lost',3)
  // Some second takes refer to a narrow escape. Only use them after counting.
  if(g.mode==='go'&&Number.isFinite(margin)&&margin<=2.5)return 'won2'
  return pick('winGeneral',2)==='winGeneral1'?'won1':'won3'
}
function estimateLine(blackLead,color){
  const playerLead=color===1?blackLead:-blackLead
  return Math.abs(playerLead)<1.5?'even':playerLead>0?'ahead':'behind'
}
// Every score is relative to the same side (the companion). A positive
// delta across the human move is an opportunity, not necessarily a gain.
function cue(p){
  if(!p||p.moveNo<5)return ''
  const own=p.prior-p.before,human=p.now-p.before,kept=p.after-p.before
  if(own>=3.5&&human<1.6&&(p.top||human<-.7))return 'caught'
  if(own>=4&&human>=own*.78&&kept>=own*.55)return 'escape1'
  if(p.before<=-4&&p.after>=-1&&kept>=3)return 'relief1'
  if(human>=7&&kept>=4.5)return 'gift'
  if(human>=3.4&&kept>=2.2)return 'slip'
  if(p.prior>1&&p.now<-1.5&&p.after<0)return 'turn1'
  if(p.now<=-5&&p.after<=-4)return 'hard'
  if(p.top&&human<=-.9&&p.moveNo>=10)return 'sharp'
  if(p.moveNo>55&&Math.abs(p.now)<1.3&&Math.abs(p.after)<1.8)return 'close1'
  return ''
}
function reactToPosition(g,p,readOnly=false){
  const reading=readPlay(g,p)
  if(!p&&!reading){delete g.pulse;return false}
  // Only retain a short explanation in saves, never the engine's heatmaps.
  p=p||{moveNo:g.moves.length-1,shapeOnly:true}
  delete p.evidence
  if(reading)p.reading=reading
  g.pulse=p
  if(readOnly)return true
  const specific=reading?.key,urgent=['goTenuki','goLinger','goTrouble','goTrapped'].includes(specific)
  const generic=p.shapeOnly?'':cue(p)
  const k=urgent?specific:['caught','escape1','gift','slip','turn1'].includes(generic)?generic:specific||generic
  const prev=g.lastCue,major=urgent||['caught','gift','turn1','goCorner','goJoseki','goPoke'].includes(k)
  if(!k||opt.quiet)return false
  const interval=prev&&p.moveNo-prev.moveNo
  const waiting=prev&&(interval<(major?3:6)||(prev.key===k&&interval<(major?6:14)))
  if(waiting||activeVoice||Date.now()-lastSpeak<(major?2100:4900)){
    if(!activeVoice&&reading)showFace(voiceBook()[k]?.[0]||'think')
    if(!activeVoice&&k==='hard')showFace('think')
    return true
  }
  const count={slip:2,gift:2,caught:3,hard:3,sharp:2}[k]
  const line=count?pick(k,count):k
  p.line=voiceBook()[line][1]
  g.lastCue={key:k,moveNo:p.moveNo}
  if(reading?.group&&k===reading.key)(g.warnedGroups??=[]).push(reading.group)
  say(line)
  return true
}
function pulsePanel(){
  const g=game,p=g?.pulse
  if(!p)return
  const score=x=>Math.abs(x)<.05?'持平':(x>0?'棋伴':'你')+'领先 '+Math.abs(x).toFixed(1)+' 目'
  const row=(who,no,x)=>control(who+' · '+F.coord(g.n,g.moves[no-1]),'<b>'+score(x)+'</b>')
  modal('刚才那两手',(p.line?'<p class="gold">「'+esc(p.line)+'」</p>':'')+
    (p.reading?'<h3>'+esc(p.reading.label)+'</h3><p>'+esc(p.reading.note)+'</p>':'')+
    (p.shapeOnly?'':'<small>第 '+(p.moveNo-1)+' 手之前，'+score(p.prior)+'</small>'+
    row('棋伴',p.moveNo-1,p.before)+row('你',p.moveNo,p.now)+row('棋伴应手',p.moveNo+1,p.after)+
    '<small>KataGo 快速估计，会随搜索深度波动。复盘可检查不同应法。</small>')+'<div class="row">'+
    (p.reading?.group?btn('看死活','eye','inspect:'+p.reading.point,'minor'):'')+
    btn('复盘','history','review','minor')+btn('继续下','next','close','primary')+'</div>')
}
function rankDetails(){
  modal('段位依据','<p>默认 19 路、'+(rankURL&&!localEngine?'5D':'4D')+'。按所选段位使用 KataGo Human SL。人类棋风会有起伏，段位也可以在对局中更换。</p>'+
    '<p>取野狐历史同段棋局，1D 到 9D 每档抽取 500 个十九路局面。1D 到 7D 略微修正选点概率，8D、9D 沿用原分布。未通过野狐账号实战定段。</p>'+
    '<small>专属棋风只在相近候选间轻调偏好，可在偏好设置关闭。小棋盘不做野狐换算。全力档只取搜索首选点。</small>'+
    '<div class="row">'+btn('返回开局','back','setup','primary')+'</div>')
}
let panelSource='settings',draft,original,configTask=0,externalEngine=false,found={}
async function enginePanel(from){
  panelSource=from
  const id=++configTask
  modal('KataGo 设置','<p>读取配置中…</p>','enginePanel')
  try{
    const r=await api('config',{action:'read'})
    if(id!==configTask||!sheet.open||!sheet.classList.contains('enginePanel'))return
    draft=r.config;original=r.defaults;externalEngine=!!r.external;found={}
    renderConfig()
    if(externalEngine&&!srv)return configAction('discover')
  }catch(e){if(sheet.classList.contains('enginePanel'))$('#sheetBody p').textContent=e.message}
}
function renderConfig(note=''){
  const file=(k,name)=>{
    const value=draft[k],paths=[...new Set([value,...(found[k]||[])].filter(Boolean))]
    if(!value||k==='human')paths.push('')
    const label=p=>!p?(k==='human'?'不使用 · 仅全力搜索':'请选择文件'):p===original[k]?'内置 · '+p.split(/[\\/]/).pop():p
    const choice=p=>p&&p!==original[k]?p.split(/[\\/]/).pop()+' · '+p:label(p)
    const select='<select data-path="'+k+'" aria-label="'+name+'">'+paths.map(p=>'<option value="'+esc(p)+'" '+(value===p?'selected':'')+'>'+esc(choice(p))+'</option>').join('')+'</select>'
    return '<div class="filePick"><div><b>'+name+'</b>'+(paths.length>1?select:'')+
      '<small>'+esc(label(value))+'</small></div>'+btn('选择','','cfg:pick:'+k,'minor')+'</div>'
  }
  const field=(k,label,min,max)=>control(label,'<input type="number" aria-label="'+label+'" id="cfg-'+k+'" value="'+draft[k]+'" min="'+min+'" max="'+max+'">')
  modal('KataGo 设置','<small>'+(externalEngine?'自备引擎版会查找常用位置。核对文件来源后，点击测试才会运行新程序。':'已附带引擎和两种模型。更换时，请只选择可信的本机文件。')+'</small>'+
    file('exe','KataGo 程序')+file('network','常规模型')+file('human','Human SL · 可选，启用段位与棋风')+
    field('threads','搜索线程 · 1–32',1,32)+
    field('visits','全力与分析次数 · 16–2048',16,2048)+
    '<div class="engineLinks">'+btn('查找本机','','cfg:discover','link')+(externalEngine?'':btn('恢复内置','undo','cfg:default','link'))+btn('测试连接','play','cfg:test','link')+'</div>'+
    '<p id="cfgNote" role="status">'+esc(note||backendErr||srv?.model||'等待测试')+'</p><div class="row">'+
    btn(panelSource==='close'?'暂不配置':'返回','back',panelSource,'minor')+btn('测试并保存','mark','cfg:save','primary')+'</div>','enginePanel')
  for(const sel of $$('.enginePanel select'))sel.onchange=()=>{
    draft[sel.dataset.path]=sel.value
    sel.nextElementSibling.textContent=sel.value===original[sel.dataset.path]?sel.selectedOptions[0].textContent:sel.value
    $('#cfgNote').textContent='已更改选择，测试并保存后生效。'
  }
}
async function configAction(action,key){
  const el=$('#cfgNote')
  if(!el)return
  if(action==='default'){draft={...original};return renderConfig('已填入内置值，保存后生效。')}
  for(const k of ['threads','visits'])draft[k]=Number($('#cfg-'+k).value)
  const buttons=$$('.enginePanel button,.enginePanel input,.enginePanel select')
  for(const b of buttons)b.disabled=true
  el.textContent=action==='pick'?'请在系统窗口中选择文件…':action==='discover'?'正在查找 PATH 和常用目录…':'正在测试 19 路落子…'
  try{
    const r=await api('config',action==='pick'?{action,key}:action==='discover'?{action}:{action,config:draft})
    if(action==='save'){
      if(startCfg.mode==='go'&&r.status.human&&srv?.human===false)startCfg.level=preferredLevel
      srv=r.status;backendErr='';badge()
      if(screen==='game'&&game?.mode==='go'&&!srv.human)game.level='max'
    }
    if(!el.isConnected||!sheet.open)return
    if(action==='discover'){
      found=r.choices
      for(const k of ['exe','network','human'])if(!draft[k]&&found[k].length)draft[k]=found[k][0]
      return renderConfig(draft.exe&&draft.network?'请核对程序和模型路径，确认可信后再测试。':'还缺少程序或常规模型，请点「选择」手动指定。')
    }
    if(action==='pick'){if(r.path)draft[key]=r.path;renderConfig()}
    if(action==='test')el.textContent='测试通过 · '+r.engine+' · '+r.model+'。尚未保存。'
    if(action==='save'){
      if(screen==='game'&&game?.failed){game.failed=false;msg='';nextAI()}
      dispatch(panelSource);toast('KataGo 已就绪 · '+srv.threads+' 线程')
    }
  }catch(e){el.textContent=e.message}
  finally{for(const b of buttons)b.disabled=false}
}
