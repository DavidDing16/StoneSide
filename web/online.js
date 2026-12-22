// Connections are opt-in. Changing the backend is only possible at the home screen.
const bridgeURL='http://127.0.0.1:18766'
let bridgeReturn='close',bridgeTicket=0,resumeTarget=null
function bridgeBadge(){
  return btn((localEngine?'本机 KataGo':'浏览器对弈')+icon('next'),'wave','bridge:close','signature bridgeBadge')
}
function engineChoice(){
  return '<div class="engineLinks">'+btn(localEngine?'切换引擎':'连接本机 KataGo','wave','bridge:setup','link')+
    ((srv?.human||rankURL&&humanMode(startCfg))?btn('段位依据','book','detailsRank','link'):'')+'</div>'
}
function resumeChoice(obj){
  resumeTarget=obj
  modal('继续这盘棋','<p>原棋力在当前引擎下不可用。可以重新连接原引擎，或确认用当前棋力继续。</p><div class="row">'+
    btn('选择引擎','wave','bridge:resume','minor')+btn(localEngine?'用 '+srv.default.toUpperCase()+' 继续':'用棋友档继续','next','bridge:accept','primary')+'</div>')
}
function returnToTable(){
  if(bridgeReturn==='resume')return resume(resumeTarget)
  dispatch(bridgeReturn)
}
function bridgePanel(note='',pending=false){
  const ready=srv&&localEngine
  const link=(href,label,attrs='target="_blank" rel="noopener noreferrer"')=>'<a href="'+href+'" '+attrs+'>'+label+'</a>'
  modal('对弈引擎',
    '<div class="engineCard '+(!ready?'selected':'')+'"><h3>浏览器对弈</h3><small>免安装。'+(rankURL?'19 路默认使用 5D 人类棋风，支持 1D 至 9D。另有初学、棋友、认真三档。':'初学、棋友、认真三档。')+'棋谱保存在当前浏览器。</small>'+
    btn(ready?'切换到浏览器':'继续使用浏览器','play','bridge:light','link')+'</div>'+
    '<div class="engineCard '+(ready?'selected':'')+'"><h3>本机 KataGo</h3><small>使用这台电脑的算力复盘、判断死活。加装人类模型后可选段位和棋风。</small>'+
    '<div class="bridgeSteps">'+link('StoneSide-Helper-x64.exe?v=0.2-preview.4','下载 Windows 助手','download')+
    '<a href="stoneside://start" id="wake">唤起助手</a>'+
    link(bridgeURL+'/','本机设置')+'</div>'+
    '<small>首次安装后，在助手里选好引擎，回到这里点连接。如浏览器询问，请允许访问本机。旧版助手连接主站前，请先退出助手，再下载安装新版。</small>'+
    '<p role="status">'+esc(note||(ready?srv.engine+(srv.human?' · 人类棋风已启用':' · 全力搜索'):'尚未连接'))+'</p>'+
    '<div class="row">'+btn(ready?'重新检测':'连接助手','retry','bridge:check','minor',pending?'disabled':'')+
    (ready?btn('使用 KataGo','mark','bridge:back','primary'):'')+'</div></div>','bridgePanel')
  $('#wake').onclick=()=>{setTimeout(()=>{if(onBridge())checkBridge()},1600)}
}
const onBridge=()=>sheet.open&&sheet.classList.contains('bridgePanel')
async function checkBridge(){
  const id=++bridgeTicket
  bridgePanel('正在连接本机助手…',true)
  try{
    const status=await api('status')
    if(!onBridge()||id!==bridgeTicket)return
    if(status.needsSetup){srv=null;localEngine=false;topbar();return bridgePanel('已找到助手。请打开「本机设置」，完成配置后再连接。')}
    if(status.protocol!==2||!status.levels?.length)throw Error('助手版本不匹配，请更新助手。')
    srv=status;localEngine=true
    if(rankURL)stopWarmup()
    if(startCfg.mode==='go')startCfg.level=status.levels.some(r=>r.id===preferredLevel)?preferredLevel:status.default
    topbar();badge();bridgePanel()
  }catch(e){
    if(onBridge()&&id===bridgeTicket){
      srv=null;localEngine=false;topbar()
      bridgePanel(e.message.includes('版本')?e.message:'连接失败。请启动助手，检查浏览器的本机访问权限后重试。')
    }
  }
}
function bridgeAction(key){
  if(screen!=='cover')return
  ++bridgeTicket
  if(key==='accept')return resume({...resumeTarget,level:localEngine?srv.default:'1'})
  if(key==='light'){
    localEngine=false;srv=null
    if(startCfg.mode==='go'&&!ranksFor(startCfg).some(r=>r.id===startCfg.level))startCfg.level=webLevel(startCfg.n)
    topbar();badge();if(rankURL)scheduleWarmup();return returnToTable()
  }
  if(key==='back')return returnToTable()
  if(key==='check')return checkBridge()
  bridgeReturn=key;bridgePanel()
}
