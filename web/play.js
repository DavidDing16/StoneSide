// Two engines. The desktop edition deliberately never swaps a KataGo game to the portable engine.
let localEngine=!online&&location.protocol==='http:'&&location.hostname==='127.0.0.1'
let srv=null,worker=null,serial=0,requestId=0,queue=new Map(),delayTimer
let shading=false,game=null,review=null,levelSet=[],msg='',suggested=-1,busy='',analysis=null,touched=0
let startCfg={n:19,mode:'go',color:1,level:localEngine?'4d':'1',two:false,...read('pref',{})}
function webLevel(n){return rankURL&&n===19?'human5':'1'}
if(rankURL&&startCfg.mode==='go'&&startCfg.n===19&&!read('rankPref',false))startCfg.level='human5'
// A regular model forces full search. Keep the player's actual rank preference.
let preferredLevel=startCfg.mode==='go'?startCfg.level:'4d'
const ranks=['初学','棋友','认真']
const portableRanks=ranks.map((label,k)=>({id:String(k),label}))
const shortRanks=[{id:'1',label:'轻松'},{id:'2',label:'认真'}]
function ranksFor(cfg){
  if(cfg.mode==='quick')return shortRanks
  if(!localEngine)return rankURL&&cfg.n===19?[...humanRanks,...portableRanks]:portableRanks
  return (srv?.levels||[]).map(r=>({...r,label:cfg.n===19?r.label:r.label.replace('野狐历史选点参考','人类棋风')}))
}
function labelFor(g){return ranksFor(g).find(r=>r.id===String(g.level))?.label.split(' · ')[0]||g.level}
function invalidate(){
  ++serial;shading=false;clearTimeout(delayTimer);busy='';analysis=null;pending=ghost=kb=suggested=-1
}
function work(action,data){
  if(!worker){
    const full=online?'const modelURL='+JSON.stringify(new URL(workerModel,document.baseURI).href)+';':$('#full').textContent
    let src=full+'\n;'+$('#short').textContent+'\n;'+
    '('+engineThread.toString()+')()'
    const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}))
    worker=new Worker(url);URL.revokeObjectURL(url)
    worker.onmessage=e=>{
      const {id,result,error}=e.data,q=queue.get(id)
      if(q)error?q.reject(Error(error)):q.resolve(result)
      queue.delete(id)
    }
    worker.onerror=e=>{for(let q of queue.values())q.reject(Error('本地线程出错 '+(e.message||'')));queue.clear();worker.terminate();worker=null}
  }
  return new Promise((resolve,reject)=>{
    let id=++requestId;queue.set(id,{resolve,reject});worker.postMessage({id,action,...data})
  })
}
function engineThread(){
  self.onmessage=function({data:d}){
    let {id,b,color,h,action,level,last}=d
    try{
      let result
      if(action!=='quick'&&typeof FullGo==='undefined')importScripts(modelURL)
      if(action==='move')result={move:FullGo.ai(b,color,h,+level,900,last)}
      if(action==='analyze'||action==='scan')result=FullGo.analyze(b,color,h,action==='scan'?60:610)
      if(action==='judge'){
        const {backend,visits,blackLead,blackWin,choices}=FullGo.analyze(b,color,h,d.budget)
        result={backend,visits,blackLead,blackWin,choices}
      }
      if(action==='dead')result={dead:FullGo.estimate(b)}
      if(action==='quick')result={move:BayGo.ai(b,color,+level,450)}
      self.postMessage({id,result})
    }catch(e){self.postMessage({id,error:e.message})}
  }
}
async function api(path,data){
  const ac=new AbortController(),t=setTimeout(()=>ac.abort(),90000)
  try{
    const r=await fetch((online?bridgeURL:'')+'/api/'+path,{cache:'no-store',signal:ac.signal,...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})})
    const json=await r.json()
    if(!json.ok)throw Error(json.error||'引擎没有响应')
    return json
  }catch(e){throw Error(e.name==='AbortError'?'等待 KataGo 超时':e instanceof TypeError?'本地服务已断开，请重新打开启动程序':e.message)}
  finally{clearTimeout(t)}
}
// A window left open during an upgrade can still serve the previous style list.
// Only retry an explicit style rejection. A move is applied once, by nextAI.
async function withStyle(request,body,styles){
  const neutral=()=>request({...body,style:'plain'}).then(result=>{
    if(body.action==='move')toast('当前服务不支持这位棋伴的棋风，已用通用棋风续弈。重启服务后可恢复。',5500)
    return result
  })
  if(body.style!=='plain'&&Array.isArray(styles)&&!styles.includes(body.style))return neutral()
  try{return await request(body)}
  catch(e){
    if(e.message!=='棋风无效'||body.style==='plain')throw e
    return neutral()
  }
}
function engine(action,g=game){
  const {h,moves,level,n,mode}=g
  if(rankURL&&action==='move'&&humanMode(g))return humanMove(g)
  if(localEngine&&mode==='go')return withStyle(data=>api('go',data),{
    ...(srv?.joseki&&action==='move'&&moves.length>=5&&!opt.quiet&&Joseki.read(g)?.expected?{checkJoseki:true}:{}),
    action,n,moves:moves.slice(),level:String(level),style:opt.style&&action==='move'?companionStyle(comp()):'plain'
  },srv?.styles)
  return work(mode==='quick'?'quick':action,{b:h.at(-1),h,color:whoTurn(g),level,last:moves.at(-1)})
}
function choose(key,options,value,act='pick'){
  return '<div class="segment">'+options.map(([v,label])=>btn(label,'',act+':'+key+':'+v,String(value)===String(v)?'on':'','aria-pressed="'+(String(value)===String(v))+'"')).join('')+'</div>'
}
function control(label,input){return '<div class="control"><span>'+label+'</span>'+input+'</div>'}
function levelChoices(c,rs){
  const row=items=>choose('level',items.map(r=>[r.id,esc(r.label.split(' · ')[0])]),c.level)
  if(rs.length<=3)return control('对手棋力',row(rs))
  const dan=rs.filter(r=>/^(human[1-9]|[1-9]d)$/.test(r.id))
  const other=rs.filter(r=>!dan.includes(r))
  return '<div class="strength" role="group" aria-label="对手棋力">'+
    control('对手棋力',row(dan))+
    (other.length?control(localEngine?'其他档位':'轻量版',row(other)):'')+'</div>'
}
function setup(){
  const c=startCfg,quick=c.mode==='quick',rs=ranksFor(c)
  if(!rs.some(r=>r.id===String(c.level)))c.level=(quick?'2':localEngine?srv?.default:webLevel(c.n))||rs[0]?.id
  const needs=localEngine&&!quick&&!srv&&!c.two
  if(rankURL){if(humanMode(c))scheduleWarmup();else stopWarmup()}
  modal('摆一盘棋',
   '<div class="row engine">'+icon('wave')+'<span>'+(c.two?'同屏轮流落子':quick?'一吃棋 · 先提到子的一方获胜':localEngine?'本机 KataGo · '+(srv?c.level==='max'?'全力搜索':'人类棋风':'等待连接'):rankURL&&humanMode(c)?'浏览器 · Human SL 人类棋风':'浏览器 · 轻量围棋引擎')+'</span></div>'+
    control('对手','<div class="segment rivals">'+opponentSelect(c.two)+
      btn('同屏双人','','pick:two:1',c.two?'on':'','aria-pressed="'+c.two+'"')+'</div>')+
    control('玩法',choose('mode',[['go','围棋'],['quick','一吃棋']],c.mode))+
    (quick?'':control('棋盘',choose('n',[[9,'9 路'],[13,'13 路'],[19,'19 路']],c.n)))+
    (c.two?'':control('我执',choose('color',[[1,'黑棋'],[2,'白棋'],[0,'猜先']],c.color))+
    (needs?'<p class="gold">'+esc(backendErr||'正在连接本机引擎…')+'</p>':levelChoices(c,rs)))+
    '<small>'+(quick?'九路小盘，黑先。禁止自杀，无合法着则和棋。':'中国规则，黑贴 7.5 目。双方连续停一手后标死子、数棋。')+'</small>'+
    (!quick&&!c.two&&localEngine&&srv?.note?'<small>'+esc(!srv.human?srv.note:c.level==='max'?'全力档使用常规搜索。':c.n===19?('段位为选点参考。'+(opt.style?pal()+' · '+people[comp()][2]:'已关闭棋伴专属棋风。')):'人类棋风在小棋盘上仅作参考。')+'</small>':'')+
    (rankURL&&humanMode(c)?'<small>段位为人类选点参考。<span id="rankNote">'+rankNoteText()+'</span></small>':'')+
    (online&&!quick&&!c.two?engineChoice():localEngine&&!quick&&!c.two?'<div class="engineLinks">'+btn('KataGo 设置','gear','config:setup','link')+btn('段位依据','book','detailsRank','link')+'</div>':'')+
    (!quick&&!c.two?Baixi.link():'')+
    (slot?'<p class="gold">原有对局将收进「我的棋谱」，可从那里继续。</p>':'')+
    '<div class="row">'+btn('规则','book','help','minor')+(needs?btn('重连','retry','connect','primary'):btn('开局','next','start','primary'))+'</div>','setup')
  if(!quick&&!c.two)Album.invite()
}
function chooseOpt(k,v){
  if(k==='two')v=v==='1'
  if(k==='n'||k==='color')v=+v
  if((k==='mode'||k==='n')&&startCfg[k]!==v)startCfg.level=v==='quick'?'2':(localEngine?srv?.default:webLevel(k==='n'?v:startCfg.n))
  startCfg[k]=v;setup()
  if(k==='level')sheet.querySelector('[data-act^="pick:level:"].on')?.focus({preventScroll:true})
}
const whoTurn=g=>g.moves.length%2?2:1
const colorName=c=>c===1?'黑':'白'
const boardNow=g=>g.h.at(-1)
const puzzleById=id=>B.story.concat(B.daily).find(p=>p.id===id)
const gameId=()=>Date.now().toString(36)+'-'+crypto.getRandomValues(new Uint32Array(1))[0].toString(36)
function newGame(cfg){
  const p=puzzleById(cfg.pid),n=p?.n||(cfg.mode==='quick'?9:+cfg.n)
  const g={id:gameId(),date:new Date().toLocaleString('zh-CN',{hour12:false}),who:comp(),...cfg,n,
    moves:[],h:[p?p.board.slice():F.empty(n)],loss:[],status:'play',finished:false,dead:[]}
  return g
}
function apply(g,i){
  const t=whoTurn(g),result=g.mode==='go'?F.play(boardNow(g),i,t,g.h):B.play(boardNow(g),i,t)
  if(!result.ok)return result
  g.moves.push(i);g.h.push(result.board);g.loss.push(result.captured)
  if(result.captured.length&&g.warnedGroups)g.warnedGroups=g.warnedGroups.filter(w=>!result.captured.some(i=>w.stones.includes(i)))
  return result
}
function pack(g){
  const {h,loss,...data}=g
  return {...data,moves:g.moves.slice(),dead:g.dead.slice()}
}
function inflate(obj,count=obj.moves.length){
  const g=newGame(obj)
  if(obj.shore)g.shore=JSON.parse(JSON.stringify(obj.shore))
  for(let i of obj.moves.slice(0,count))if(!apply(g,i).ok)throw Error('棋谱中有不合法的落子')
  return Object.assign(g,{finished:obj.finished,status:obj.status,dead:obj.dead||[]})
}
// Another tab has advanced or ended this very game. Keep both continuations,
// but never count the shared opening twice in the companion's journal.
function forkIfStale(current){
  if(slotDirty||slot?.id!==game.id||current&&(current.id!==game.id||
    current.moves.join()===slot.moves.join()&&current.status===slot.status))return
  game.id=gameId()
  game.branch=slot.moves.length
  game.memoryFrom=game.branch+1
  delete game.josekiRows
  slot=pack(game);slotDirty=true
  toast('另一窗口已更改这盘棋，接下来的变化将另存。')
}
function saveSlot(){
  if(!game||game.pid||game.finished||screen!=='game')return
  const current=read('active',null)
  forkIfStale(current)
  if(current?.moves.length&&current.id!==game.id&&current.id!==slot?.id)remember(current)
  const r=slot=pack(game)
  slotDirty=!store('active',r)
  if(slotDirty)remember(r,()=>{if(slot===r)clearSlot(r.id)})
}
function remember(obj,durable){
  if(!obj.pid)return Shelf.put(obj,durable)
}
function begin(again=false){
  if(slot?.moves.length)remember(slot)
  const c={...startCfg}
  if(localEngine&&c.mode==='go'&&srv?.human&&c.level)preferredLevel=c.level
  if(rankURL&&!localEngine&&c.n===19&&c.mode==='go'&&!c.two)store('rankPref',true)
  store('pref',localEngine&&c.mode==='go'?{...c,level:preferredLevel}:c)
  if(!c.color)c.color=1+Math.floor(Math.random()*2)
  if(c.two)c.color=1
  const g=newGame(c)
  if(online)watchOpening(g)
  enter(g,again&&!g.two?'again':returnLine(g))
}
function resume(obj){
  if(!obj)return cover()
  if(online&&obj.mode==='go'&&!obj.two&&!ranksFor(obj).some(r=>r.id===obj.level)){
    return resumeChoice(obj)
  }
  if(slot&&obj.id!==slot.id&&slot.moves.length)remember(slot)
  const g=inflate(obj)
  if(!Object.hasOwn(people,g.who))g.who=Object.hasOwn(people,opt.who)?opt.who:'snow'
  g.failed=false
  if(localEngine&&g.mode==='go'&&srv&&!ranksFor(g).some(r=>r.id===g.level))g.level=srv.default
  enter(g,returnLine(g))
}
function gameTitle(g){
  const p=puzzleById(g.pid)
  return p?(g.pid[0]==='s'?chapters[+g.pid[1]-1][0]+' · '+p.title:p.title):g.n+' 路 · '+(g.mode==='go'?'围棋':'一吃棋')
}
function enter(g,k){
  invalidate();game=g;review=null;msg='';touched=0
  const p=puzzleById(g.pid)
  screenTo(g.pid?.startsWith('s')?'story':'game',gameTitle(g))
  landscape(screen==='story'?sceneOf(+g.pid[1]):opt.scene)
  tune('qin')
  boardLayout(g)
  Baixi.enter(g,k)
  update();saveSlot();if(rankURL)prepareRank(g);else nextAI()
}
function boardLayout(g){
  view.innerHTML='<section class="arena"><div class="playArea"><div id="status"></div>'+boardHTML()+'<div id="actions"></div></div><div id="asideInfo"></div></section>'
  bindBoard(g.n,redraw,tryPoint)
}
function redraw(){
  if(!['story','game','review'].includes(screen))return
  const g=screen==='review'?review.g:game
  if(!g)return
  let score=g.status==='count'||g.scoreDone?F.score(boardNow(g),g.dead):null
  const nums={}
  if(opt.num||screen==='review'){
    for(let j=0;j<g.moves.length;j++){if(g.moves[j]>=0)nums[g.moves[j]]=j+1;for(let loss of g.loss[j])delete nums[loss]}
  }
  boardDraw($('#board'),boardNow(g),{focus:kb,ghost:canMove(g)?ghost:-1,pending,color:whoTurn(g),hint:suggested,nums,last:g.moves.at(-1),dead:score?.dead,owner:score?.owner,zone:shading?analysis?.ownership:null,candidates:analysis?.choices?.slice(0,3)})
}
function canMove(g){
  if(g.status!=='play'||busy||g.finished)return false
  if(screen==='review')return !!review.try
  return g.two||whoTurn(g)===g.color
}
const ab=(name,k,a,off=false)=>btn(name,k,a,'action',off?'disabled':'')
// Small screens and touch phones keep the primary move control in one place.
const compactBoard=matchMedia('(max-width: 760px), (pointer: coarse) and (max-width: 1024px)')
function mobileMatch(g){
  return compactBoard.matches&&screen==='game'&&!g.pid
}
function moveButton(g){
  const selected=pending>=0&&canMove(g)
  const label=selected?'确认落子 '+F.coord(g.n,pending):'确认落子'
  return btn(label,'mark','confirmMove:'+pending,'action moveConfirm'+(selected?' accent':''),selected?'':'disabled')
}
function confirmMove(point){
  const g=screen==='review'?review?.g:game
  if(!g||pending<0||pending!==point||!canMove(g)||boardNow(g)[point])return
  tryPoint(point,false,true)
}
function update(){
  if(screen==='review')return showReplay()
  if(online)countPlayTime()
  const g=game
  if(!g||!$('#status'))return
  const p=puzzleById(g.pid),black=g.loss.reduce((s,l,i)=>s+(i%2?0:l.length),0),white=g.loss.reduce((s,l,i)=>s+(i%2?l.length:0),0)
  const t=whoTurn(g),turn=g.failed?'暂停':g.finished?g.result:g.status==='count'?'校对死子':busy|| (g.status==='miss'?'试试别处':g.two?colorName(t)+'棋落子':t===g.color?'轮到你':pal()+'思考中')
  const player=c=>g.two?colorName(c)+'棋':c===g.color?'你':pal()
  const bar=(c,amount)=>'<span class="bar'+(t===c?' active':'')+'"><i class="go '+(c===1?'':'white')+'" role="img" aria-label="'+colorName(c)+'棋"></i>'+player(c)+'<small>提 '+amount+'</small></span>'
  $('#status').innerHTML=bar(1,black)+'<b>'+esc(turn)+'<small>'+(p?('黑 '+Math.ceil(g.moves.length/2)+' / '+((p.plies+1)/2)):(g.moves.length?'第 '+g.moves.length+' 手':'黑先'))+'</small></b>'+bar(2,white)
  let a='',info='',gocount=g.status==='count',q=g.mode==='quick'
  if(g.failed){
    a=ab('悔棋','undo','undo')+ab('重试','retry','retry')+ab('更多','more','more')
  }else if(g.finished){
    a=ab('复盘','history','review')+(p?ab('重做','retry','restart'):ab('导出','save','sgf'))+btn(p?(p.id==='s6'?'终曲':'下一题'):'再来一盘','next',p?'nextPuzzle':'again','action accent')
    info='<h3>'+esc(g.result)+'</h3>'+(p?p.explain:esc(g.desc||''))+Baixi.after(g)
  }else if(gocount){
    info=Life.summary(g)
    a=ab('续弈','undo','keep',!!busy)+ab('清标','retry','unmark',!!busy)+ab('核对结果','mark','score',!!busy)
  }else if(g.status==='miss'){
    a=ab('重做','retry','restart')+ab('提示','hint','helpP')+btn('退回重试','undo','undo','action accent')
  }else if(p){
    a=ab('退一手','undo','undo',!g.moves.length)+ab('提示','hint','hint',!!busy)+ab('重做','retry','restart')+ab('选题','book','chooseP')
  }else if(mobileMatch(g)){
    a=moveButton(g)+ab('更多','more','more')
  }else{
    a=ab('悔棋','undo','undo',!canUndo(g))+ab('提示','hint','hint',!canMove(g))+(q?'':ab('停一手','pass','pass',!canMove(g)))+ab('更多','more','more')
  }
  if(!info&&p)info='<h3>黑先 · '+((p.plies+1)/2)+' 手内提白</h3>'+(msg||p.intro)
  if(!info&&msg)info=msg+(analysis?.choices?.length?btn('详看','eye','details','link detail'):'')
  if(pending>=0&&canMove(g)){
    const coord=F.coord(g.n,pending)
    if(mobileMatch(g))info='已选 '+coord+'，点下方确认落子，或点别处重选。'
    else if(compactBoard.matches){
      a=moveButton(g)+ab('取消','back','clearMove')
      info='已选 '+coord+'，点下方确认落子。'
    }else info='再点 '+coord+' 确认，或点别处重选。'
  }
  if(!info&&!p){
    const last=g.moves.at(-1)
    info='<span class="meta">'+(g.two?'同屏双人':(q?'一吃棋':localEngine?'KataGo':rankURL&&humanMode(g)?'人类棋风':'轻量引擎')+' · '+esc(labelFor(g)))+'　'+(last===undefined?'黑先':colorName(3-t)+' '+F.coord(g.n,last))+'</span>'
  }
  if(!busy&&pending<0&&!msg&&!g.finished&&!gocount&&g.pulse?.reading)
    info='<span class="meta">'+btn(esc(g.pulse.reading.label)+' · 看解读','eye','pulse','link readingLink')+'</span>'
  $('#actions').innerHTML=a
  $('#asideInfo').className='note'+(info.includes('class="meta"')?' minimal':'')
  $('#asideInfo').innerHTML=info
  redraw()
}
function canUndo(g){return g.moves.length>(g.color===2&&!g.two?1:0)}
function tryPoint(i,fine=false,key=false){
  const g=screen==='review'?review.g:game
  if(!g||busy)return
  if(screen==='review'&&!review.try){return toast(g.pid?'请用上手、下手逐步复盘。':'点「试下」可以从这里摆变化')}
  if(g.status==='count'){
    const b=boardNow(g);if(!b[i])return
    const stones=F.group(b,i).stones
    g.dead=g.dead.includes(i)?g.dead.filter(x=>!stones.includes(x)):g.dead.concat(stones)
    saveSlot();update();stoneFx();return
  }
  if(!canMove(g))return
  if(i>=0&&!key&&(fine||opt.confirm||mobileMatch(g))&&pending!==i&&!boardNow(g)[i]){pending=i;update();return}
  pending=suggested=-1;msg='';analysis=null;shading=false
  if(screen==='review')return variation(i)
  const before=boardNow(g),t=whoTurn(g)
  const result=apply(g,i)
  if(!result.ok){invalidMove(result.reason);update();return}
  delete g.pulse
  postMove(i,result,g)
  if(g.pid)return puzzleMove(g,before,i,result)
  if(checkFinish(g,result))return
  if(Baixi.active(g))Baixi.move(g)
  else if(!localEngine||g.mode!=='go'||g.moves.length<5)reaction(g,t,i,result,true)
  saveSlot();update();nextAI()
}
function invalidMove(reason){
  if(reason==='ko'||reason==='suicide')say(reason)
  toast(({occupied:'这里已有棋子',ko:'禁全局同形，请先在别处落子',suicide:'禁入点，落子后没有气'})[reason]||'这里不能落子')
}
function postMove(i,r,g){
  if(online&&i>=0)recordOpening(g)
  if(i>=0)stoneFx()
  if(r.captured.length)setTimeout(()=>fx('take'),115)
  animatePiece(i,r.captured,g.n)
  if(i<0)msg=colorName(3-whoTurn(g))+'棋停了一手。'
}
function reaction(g,c,i,r,human){
  if(g.two)return
  if(i<0){if(!human)say('pass');return}
  const b=g.h.at(-2),a=F.tactics(b,i,c,g.h.slice(0,-1))
  const fresh=g.moves.length<4
  let k
  if(a.captured)k=human?(a.captured>1?'multi':pick('catch',3)):(a.captured>1?'many':pick('got',3))
  else if(a.atari)k=pick(human?'risk':'atari',3)
  else if(a.saved)k=human?'save':'escape'
  else if(human&&g.moves.length===1&&i===(g.n*g.n-1)/2)k='center'
  else if(human&&fresh&&g.n>=9){
    let x=i%g.n,y=Math.floor(i/g.n),u=g.n===9?2:3
    if(Math.min(x,g.n-1-x)===u&&Math.min(y,g.n-1-y)===u)k='star'
  }else if(human&&g.moves.length<12&&g.moves.length>2){
    const prev=g.moves.at(-2),d=Math.hypot(i%g.n-prev%g.n,Math.floor(i/g.n)-Math.floor(prev/g.n))
    if(prev>=0&&d===1)k='near'
    if(prev>=0&&d>g.n*.88)k='far'
  }
  if(!k&&!human&&g.mode==='go'&&!opt.quiet&&Date.now()-lastSpeak>24500){
    if(g.moves.length<=8)k=g.level==='max'?'startH':'startL'
    else if(g.moves.length%12<2)k=pick('idle',3)
  }
  if(k&&(!opt.quiet||a.captured>1)){
    if(!activeVoice&&(a.captured||Date.now()-lastSpeak>6200||fresh))say(k)
    else if(!activeVoice)say(k,'silent')
  }
}
function checkFinish(g,r){
  if(g.mode==='quick'&&(r.winner||r.draw)){finish(r.winner,r.draw?'没有合法落点。':'先提到对方棋子。');return true}
  if(g.mode==='go'&&g.moves.length-(g.countFrom||0)>=2&&g.moves.slice(-2).every(i=>i===-1)){startCount();return true}
  return false
}
function later(fn,ms){
  const token=serial
  clearTimeout(delayTimer)
  delayTimer=setTimeout(()=>{if(serial===token)fn()},ms)
}
async function nextAI(){
  const g=game
  if(!g||g.pid||g.finished||g.two||whoTurn(g)===g.color||g.status!=='play'||busy)return
  let id=serial,t=whoTurn(g),since=performance.now();g.failed=false
  busy=pal()+'读棋中';update()
  const unhurried=Baixi.active(g)&&g.n===19&&(localEngine||rankURL&&humanMode(g))&&!opt.quickBaixi
  const face=portrait.dataset.face
  const thinkingPoses=['trace','reflect','ponder']
  let pose=unhurried?'trace':'think'
  const present=()=>id===serial&&game===g&&!document.hidden&&!sheet.open&&!activeVoice
  const thinking=setTimeout(()=>{
    if(present()&&face===portrait.dataset.face&&Date.now()-lastSpeak>1300)showFace(pose)
  },unhurried?550:260)
  let ready
  try{
    const r=await engine('move',g)
    if(id!==serial||game!==g)return
    const pace=unhurried?Baixi.replyTime(g,r):890
    if(unhurried&&pace>=3000&&performance.now()-since<550)
      pose=thinkingPoses[Math.floor(Math.random()*thinkingPoses.length)]
    const remaining=Math.max(0,pace-performance.now()+since)
    if(unhurried&&pace>=2200&&remaining>900&&r.move>=0)ready=setTimeout(()=>{
      if(present()&&Date.now()-lastSpeak>1300&&motionEnabled())showFace('poise')
    },remaining-760)
    const display=new Promise(end=>setTimeout(end,remaining))
    if(rankURL&&humanMode(g)&&Baixi.active(g)){
      try{Baixi.prepare(g,r,remaining)}catch{} // Optional commentary cannot cancel a chosen move.
    }
    await display
    if(id!==serial||game!==g)return
    busy=''
    if(!Number.isInteger(r.move)||r.move< -1||r.move>=g.n*g.n)throw Error('返回落点无效')
    if(g.mode==='quick'&&r.move<0){finish(0,'没有合法落点。');return}
    const res=apply(g,r.move)
    if(!res.ok)throw Error('返回落点不合法，请重试')
    msg='';postMove(r.move,res,g)
    if(checkFinish(g,res))return
    if(!activeVoice&&[pose,'poise'].includes(portrait.dataset.exp))showFace('lan')
    if(Baixi.active(g))Baixi.move(g,true,r.pulse)
    else if(!reactToPosition(g,r.pulse))reaction(g,t,r.move,res,false)
    saveSlot();update()
  }catch(e){
    if(id===serial){busy='';g.failed=true;msg='引擎暂停 · '+esc(e.message);update()}
  }finally{clearTimeout(thinking);clearTimeout(ready)}
}
function undo(){
  const g=game
  if(!canUndo(g))return
  invalidate();msg='';g.failed=false
  const take=()=>{g.moves.pop();g.h.pop();g.loss.pop()}
  take()
  if(!g.two&&whoTurn(g)!==g.color&&g.moves.length)take()
  if(g.countFrom)g.countFrom=Math.min(g.countFrom,g.moves.length)
  if(g.branch)g.branch=Math.min(g.branch,g.moves.length)
  if(g.memoryFrom)g.memoryFrom=Math.min(g.memoryFrom,g.moves.length+1)
  Baixi.trim(g)
  g.status='play';delete g.pulse;delete g.lastCue;delete g.warnedGroups
  if(!g.pid){say(pick('undo',4));saveSlot()}else say('retry')
  update();nextAI()
}
async function hint(){
  const g=screen==='review'?review.g:game
  if(busy||!g)return
  if(g.pid){
    pending=-1
    const z=B.guide(puzzleById(g.pid),boardNow(g))
    if(z){msg=z.hint;suggested=z.move;say('hint');update()}
    return
  }
  const token=serial;busy='分析中';pending=-1;shading=false;analysis=null;update()
  try{
    const r=await engine('analyze',g)
    if(token!==serial)return
    suggested=r.move;analysis=r;shading=false
    const delta=r.blackLead
    msg='建议 '+F.coord(g.n,r.move)+(delta!=null?'　估计'+(delta>0?'黑':'白')+'领先 '+Math.abs(delta).toFixed(1)+' 目':'')
    if(!g.two&&delta!=null&&screen!=='review')say(estimateLine(delta,g.color))
    else say('show')
  }catch(e){if(token===serial)msg=esc(e.message)}
  if(token===serial){busy='';update()}
}
async function startCount(){
  const g=game;invalidate();const token=serial
  delete g.proposal;delete g.reviewGroups
  g.failed=false;g.status='count';busy='标记死子';g.dead=[];update();saveSlot()
  try{
    const r=await engine('dead',g)
    if(token!==serial)return
    g.dead=Life.suggest(F,g,r.dead||[])
  }catch{if(token===serial)toast('自动标记未完成，请手动校对')}
  if(token===serial){busy='';say('count');saveSlot();update()}
}
function finish(winner,desc,suffix='胜',voiceKey='',margin=null){
  const g=game;invalidate()
  const current=read('active',null)
  if(!g.pid)forkIfStale(current)
  if(online)countPlayTime()
  g.failed=false;g.finished=true;g.status='done';g.winner=winner;g.desc=desc
  g.result=winner?colorName(winner)+suffix:'和棋'
  if(g.pid){
    g.result='解开了'
    progress[g.pid]=Date.now();store('progress',progress)
  }else{slot=current?.id===g.id?null:current;slotDirty=false}
  if(Baixi.active(g))Baixi.finish(g)
  remember(pack(g),()=>clearSlot(g.id))
  if(voiceKey)say(voiceKey)
  else if(!g.two)say(resultLine(g,winner,margin))
  update()
  if(online&&!g.pid)showStarInvite()
}
function scoreFinal(){
  const g=game,s=F.score(boardNow(g),g.dead)
  g.scoreDone=true
  finish(s.winner,'黑 '+s.black+' 点，白 '+s.white+' 点（含贴目）。','胜 '+s.margin+' 目','',Number(s.margin))
}
function more(){
  const g=game
  const shortcuts=mobileMatch(g)&&!g.finished&&!g.failed&&g.status==='play'?
    '<div class="moveTools">'+ab('悔棋','undo','undo',!canUndo(g))+ab('提示','hint','hint',!canMove(g))+
    (g.mode==='quick'?'':ab('停一手','pass','pass',!canMove(g)))+'</div>':''
  modal('对局',shortcuts+(rankURL&&humanMode(g)&&loadSummary?'<small>'+esc(loadSummary)+'</small>':'')+btn('复盘当前棋局','history','review','tile')+btn('导出 SGF 棋谱','save','sgf','tile')+
    (g.pulse?btn('刚才那两手','eye','pulse','tile'):'')+
    (localEngine&&g.mode==='go'?btn('看死活 · 区域归属','eye','inspect','tile',busy?'disabled':''):'')+
    (!g.two?btn('更换棋力 · '+esc(labelFor(g)),'gear','rank','tile',busy?'disabled':''):'')+
    (online?btn('分享给朋友','share','share','tile')+btn('反馈建议','feedback','feedback','tile'):'')+
    (g.mode==='go'?btn('双方同意数棋','mark','askCount','tile'):'')+btn('认输','flag','askResign','tile')+btn('保留棋局，回到首页','back','home','tile'))
}
