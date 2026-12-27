let backendErr=''
async function connect(){
  backendErr=''
  try{
    const status=await api('status')
    if(status.needsSetup){
      srv=null;backendErr='请先在设置里选择本机 KataGo 和常规模型。'
      if(!sheet.open&&screen==='cover')return enginePanel('close')
    }else srv=status
  }
  catch(e){srv=null;backendErr=e.message}
  if(sheet.open&&sheet.classList.contains('setup'))setup()
  if(screen==='cover')badge()
}
function badge(){
  const el=$('.signature')
  if(el)el.title=(localEngine?(srv?srv.engine:'本机 KataGo'):rankURL?'浏览器 · Human SL 与轻量引擎':'便携版 · 内置轻量引擎')
}
function settings(){
  let content='<div class="prefsBody"><div>'+I18n.picker()+(online?(screen==='cover'?btn('对弈引擎','wave','bridge:settings','tile'):''):localEngine?btn('KataGo 设置','gear','config:settings','tile'):'')
  for(const [k,l] of [['voice','语音'],['bgm','音乐'],['fx','落子声']])content+=control(l,'<input type="range" aria-label="'+l+'" data-vol="'+k+'" min="0" max="100" value="'+opt[k]+'">')
  for(const [k,l] of [['natural','自然肤色'],['style','棋伴专属棋风'],['quiet','少说几句'],['quickBaixi',pal()+'快速应手'],...(compactBoard.matches?[]:[['confirm','点两次确认落子']]),['coords','显示棋盘坐标'],['num','显示手数'],['drift','流萤']])content+=control(l,btn(opt[k]?'开':'关','','toggle:'+k,'switch '+(opt[k]?'on':''),'aria-pressed="'+opt[k]+'"'))
  content+='<small>19 路人类棋风与本机对弈中，'+pal()+'占角和明显应手时会快下，复杂局面会想 3～5 秒。开启快速应手后会尽快落子，部分评价可能来不及说。</small>'
  const places={park:'深圳湾公园',cafe:'街角咖啡馆',room:'月光卧室',grove:'树荫小径',bay:'夜湾',teaStand:'茶摊',bus:'雨夜',dawn:'朝霞'}
  content+='</div><div><h3>对局场景</h3><div class="places">'+Object.entries(places).map(([k,v])=>'<button data-act="scene:'+k+'" class="'+(opt.scene===k?'on':'')+'"><img alt="" src="'+(art[k]||art.bay)+'"><span>'+v+'</span></button>').join('')+'</div></div></div>'
  modal('偏好设置',content+'<small>手机对局先点棋盘，再点「确认落子」或再点原处。悔棋、提示与停一手在「更多」里。语音为 AI 合成。</small><div class="row">'+(screen==='cover'?btn('留声簿','music','music','minor'):'')+btn('关于','book','about','minor')+btn('完成','mark','close','primary')+'</div>','preferences')
}
function about(){
  modal('留一手 · StoneSide','<p>六位棋伴各有自己的棋册、动态立绘和 205 句普通话配音。初次学棋可从「学围棋」开始。</p><p>'+esc(localEngine?(srv?.engine||'KataGo')+' · 本机运行。'+(srv?.note||''):rankURL?'19 路默认由浏览器运行 KataGo Human SL。对弈时可从「更多」切换段位或轻量引擎。复盘和形势判断可选本机助手。':'轻量引擎在浏览器内计算。连接本机助手并加载人类模型后，可选择段位和棋风。')+'</p><small>'+(online&&reportUsage?'本站按日匿名汇总打开次数、开局数、前台停留及对弈时长，不记录玩家标识或棋谱。':'')+'音乐《留白》《晚风》《劫》《月光》为本作原创。棋谱只存于当前浏览器。OneMove Contributors · MIT。模型与素材详见随附说明。</small><div class="row">'+btn('返回设置','prev','settings','minor')+btn('入座','mark','close','primary')+'</div>')
}
function help(){
  modal('落子与终局','<h3>围棋</h3><p>黑先白后，落子在交叉点。紧挨棋子的上下左右空点是气。同色相连共享气。最后一口气被堵，就把整块棋提走。禁止自杀和全局同形。</p><p>双方连续停一手进入数棋。检查红叉，点棋块可调整死活。中国规则，黑贴 7.5 目，空与活子都计入。也可以在「更多」里直接商定数棋。</p><h3>一吃棋</h3><p>九路快棋，先提到对方任意一颗棋子即胜。</p><small>键盘可用方向键选点、回车落子。手数小圆圈标记最后一手。</small><div class="row">'+btn('知道了','mark','setup','primary')+'</div>')
}
function album(){
  const tracks=[
    ['qin','留白','古琴风格独奏 · 弦音与余韵','3:24'],
    ['bay','晚风','海风、单车铃与棋摊','1:43'],
    ['ko','劫','五拍子里，谁先忍不住动手','1:47'],
    ['years','月光','最后十三个音，是一张棋谱','2:11']
  ]
  modal('留声簿','<p>对弈时默认播放《留白》。偏好设置里可以单独调低音乐。</p>'+
    tracks.map(([key,title,desc,length])=>'<button class="tile track" data-act="song:'+key+'">'+
      icon(musicKey===key&&!music.paused?'pause':'play')+'<span><b>'+title+'</b><small>'+desc+'</small></span>'+length+'</button>').join('')+
    btn('听棋伴说话 · 台词集','sound','theatre','tile')+btn('用棋子弹一首','music','keys','tile'))
}
function keyboard(){
  deferredMusic=false;hush();pauseRecording(music)
  modal('十三手之外','<p>每一列是一个音，黑白相隔八度。越靠下边，音留得越长。</p><div class="piano">'+Array.from({length:25},(_,i)=>btn('','','key:'+i,'key','aria-label="'+F.coord(5,i)+'"')).join('')+'</div><div class="row">'+btn('清空','retry','keys','minor')+btn('回到留声簿','music','music','primary')+'</div>','playingKeys')
}
let keyNum=0
function tone(i){
  const k=(keyNum++)%2
  const url=art['key'+([50,52,54,57,59][i%5]+12*k)]
  const a=new Audio(url)
  const el=$('[data-act="key:'+i+'"]')
  el.innerHTML='<i class="go '+(k?'white':'')+'"></i>'
  if(opt.mute)return
  a.volume=opt.fx*.008;a.play().catch(()=>{})
  setTimeout(()=>{let f=setInterval(()=>{a.volume=Math.max(0,a.volume-.065);if(a.volume===0||a.ended){clearInterval(f);a.pause()}},20)},300+440*Math.floor(i/5))
}
function saveOpt(){body.classList.toggle('natural',opt.natural);store('setting',opt);volume();const m=$('[data-act=mute]')
  if(m){m.innerHTML=icon(opt.mute?'mute':'sound');m.title=opt.mute?'打开声音':'静音';m.setAttribute('aria-label',m.title)}
}
function home(){
  hush();if(screen==='game')saveSlot()
  if(screen==='review'&&review.from==='current')return leaveReview()
  cover(true);badge()
}
// A lesson never replaces a live game or writes to its journal. Start from the
// usual setup dialog so the player can see their opponent and any saved game.
const lessonVoice=new Audio()
window.schoolVoice=cue=>{
  stopRecording(lessonVoice)
  if(cue==='stop'||!/^(?:right|wrong)[123]$/.test(cue)||opt.mute||!opt.voice||opt.quiet)return
  const url=voiceBook()[cue]?.[2]
  if(!url)return
  lessonVoice.volume=opt.voice/100
  playRecording(lessonVoice,url)
}
window.schoolMatch=()=>{
  const previous=startCfg
  startCfg={...previous,n:9,mode:'quick',level:'1',color:1,two:false}
  setup()
  sheet.addEventListener('close',()=>{
    if(screen==='cover')startCfg=previous
  },{once:true})
}
function dispatch(act){
  const [a,k,v]=act.split(':')
  switch(a){
    case 'releaseNotes':return releaseNotes()
    case 'openDiary':
      if(screen!=='cover')return
      return Baixi.action('diary')
    case 'tide':return Baixi.action(k)
    case 'home':return home()
    case 'mute':opt.mute=!opt.mute;saveOpt();if(opt.mute)hush();return
    case 'full':return (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>toast('当前浏览器未允许全屏'))
    case 'bridge':return bridgeAction(k)
    case 'config':return enginePanel(k)
    case 'cfg':return configAction(k,v)
    case 'pulse':return pulsePanel()
    case 'detailsRank':return rankDetails()
    case 'settings':return settings()
    case 'share':return sharePanel()
    case 'invite':return shareInvite(k)
    case 'feedback':return feedbackPanel()
    case 'sendFeedback':return submitFeedback()
    case 'dismissStar':return dismissStar()
    case 'about':return about()
    case 'cast':if(!seated())return castMenu();return
    case 'motion':
      opt.motion=!motionEnabled();store('setting',opt)
      showFace('lan');castMenu()
      return
    case 'mood':return previewMood()
    case 'who':return switchTo(k)
    case 'sample':return say('hello')
    case 'scene':opt.scene=k;saveOpt();if(!['story','coda'].includes(screen))landscape(k);return settings()
    case 'toggle':opt[k]=!opt[k];saveOpt();redraw();return settings()
    case 'close':closeModal();return
    case 'help':return help()
    case 'connect':return connect()
    case 'school':
      if(screen==='cover'){
        hush()
        if(rankURL)stopWarmup()
        School.open()
      }
      return
    case 'setup':return setup()
    case 'continue':return resume(slot)
    case 'pick':return chooseOpt(k,v)
    case 'start':return begin()
    case 'again':startCfg={n:game.n,mode:game.mode,color:game.color,level:game.level,two:game.two};return begin(true)
    case 'story':return library()
    case 'daily':return library(true)
    case 'chapter':return openChapter(k)
    case 'solve':return startPuzzle(puzzleById(k))
    case 'chooseP':return library(game.pid.startsWith('d'))
    case 'restart':return startPuzzle(puzzleById(game.pid))
    case 'nextPuzzle':return nextPuzzle()
    case 'helpP':undo();return hint()
    case 'confirmMove':return confirmMove(Number(k))
    case 'clearMove':pending=-1;return update()
    case 'hint':closeModal();return hint()
    case 'retry':game.failed=false;msg='';return rankURL?prepareRank(game):nextAI()
    case 'undo':closeModal();return undo()
    case 'pass':closeModal();return tryPoint(-1)
    case 'more':return more()
    case 'rank':return modal('更换棋力','<p>下一次应手起生效。</p>'+ranksFor(game).map(r=>btn(esc(r.label),r.id===String(game.level)?'mark':'','setRank:'+r.id,'tile')).join(''))
    case 'setRank':game.level=k;game.failed=false;msg='';saveSlot();closeModal();update();if(rankURL)prepareRank(game);return
    case 'askCount':return modal('现在数棋？','<p>可以先查看死子和点目，再决定是否续弈。</p><div class="row">'+btn('取消','','close','minor')+btn('数棋','mark','count','primary')+'</div>')
    case 'count':closeModal();return startCount()
    case 'unmark':game.dead=[];saveSlot();return update()
    case 'keep':game.countFrom=game.moves.length;delete game.proposal;delete game.reviewGroups;game.status='play';game.dead=[];msg='';saveSlot();update();return nextAI()
    case 'score':return Life.confirm()
    case 'life':return Life.action(k,v)
    case 'askResign':return modal('认输？','<p>'+colorName(game.two?whoTurn(game):game.color)+'棋将中盘认输，棋谱自动保留。</p><div class="row">'+btn('继续下','','close','minor')+btn('确认认输','','resign','primary')+'</div>')
    case 'resign':closeModal();return finish(3-(game.two?whoTurn(game):game.color),'中盘认输。','中盘胜')
    case 'openFile':return $('#sgfInput').click()
    case 'pickUp':return pickUp()
    case 'takeOver':return takeOver(+k)
    case 'acceptFile':return acceptFile()
    case 'details':return details()
    case 'inspect':return inspectPosition(k===undefined?-1:+k)
    case 'zone':shading=!shading;closeModal();redraw();return
    case 'line':return branchPreview(+k)
    case 'turning':return findTurns()
    case 'selectLoss':return selectLoss(+k)
    case 'stopScan':return pauseScan()
    case 'sgf':closeModal();return sgf(screen==='review'?review.record:pack(game))
    case 'review':return goReplay(pack(game))
    case 'records':return recordsMenu()
    case 'reading':return Variations.action(k,v)
    case 'album':return Album.action(k,v)
    case 'luggage':return Suitcase.action(k)
    case 'prev':return seek(review.idx-1)
    case 'fwd':return seek(review.idx+1)
    case 'zero':return seek(0)
    case 'end':return seek(review.record.moves.length)
    case 'vary':return vary()
    case 'tryUndo':{
      invalidate()
      const g=review.g
      if(g.moves.length>review.idx){g.h.pop();g.loss.pop();g.moves.pop();g.finished=false;msg='';suggested=-1;pending=-1;showReplay()}
      return
    }
    case 'original':return seek(review.idx)
    case 'leaveReview':return leaveReview()
    case 'resumeRecord':{
      if(!review?.archived||review.record.finished)return
      const record=review.record
      cover(true)
      return resume(record)
    }
    case 'theatre':return theatre(k==='sample')
    case 'shelf':
      shelf=+k;showShelf()
      return $('.theatre [aria-pressed=true]').focus({preventScroll:true})
    case 'listen':return playLine(k)
    case 'music':return album()
    case 'keys':keyNum=0;return keyboard()
    case 'key':return tone(+k)
    case 'song':if(k===musicKey&&!music.paused)pauseRecording(music);else tune(k);return album()
    case 'coda':return coda()
    case 'toggleSong':if(music.paused){playRecording(music);$('[data-act=toggleSong]').innerHTML=icon('pause')+'暂停'}else{pauseRecording(music);$('[data-act=toggleSong]').innerHTML=icon('play')+'播放'}return
    case 'jump':$('[data-act=toggleSong]').innerHTML=icon('pause')+'暂停';music.currentTime=105;playRecording(music);return
  }
}
sheet.addEventListener('click',e=>{
  if(e.target===sheet){let r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeModal()}
})
document.addEventListener('click',e=>{
  lastTap=Date.now()
  let b=e.target.closest('button')
  if(!b||b.disabled)return
  if(b.id==='figure')return touch()
  if(b.id==='listen'){if(!awakened)return hello();return say(spoken)}
  let act=b.dataset.act
  if(!act)return
  if(!awakened&&act!=='mute'){awakened=true;tune('qin');if(act==='setup')say(Baixi.greeting())}
  dispatch(act)
})
document.addEventListener('input',e=>{
  let el=e.target
  if(el.dataset.vol){opt[el.dataset.vol]=+el.value;opt.mute=false;saveOpt()}
  if(el.id==='seek')seek(+el.value)
})
document.addEventListener('change',e=>{
  if(e.target.id==='opponent'){
    setCompanion(e.target.value)
    if(sheet.classList.contains('setup')){
      startCfg.two=false
      setup()
      $('#opponent').focus({preventScroll:true})
    }
  }
  if(e.target.dataset.vol==='voice')say(spoken)
  if(e.target.dataset.vol==='fx')stoneFx()
})
document.addEventListener('keydown',e=>{
  if(sheet.open||$('.rankLoad[open]'))return
  if(e.key==='Escape'){
    if(pending>=0){pending=-1;update()}
    else if(screen==='review')leaveReview()
    else if(screen==='game'&&!game.pid&&!game.finished)more()
    else if(screen!=='cover')home()
  }
  if(screen==='review'&&e.target.id!=='seek'&&!review.try&&['ArrowLeft','ArrowRight'].includes(e.key))seek(review.idx+(e.key==='ArrowLeft'?-1:1))
})
function updateBoardLayout(){if($('#actions'))update()}
if(compactBoard.addEventListener)compactBoard.addEventListener('change',updateBoardLayout)
else compactBoard.addListener(updateBoardLayout)
window.addEventListener('resize',()=>{redraw();codaStep=-2})
window.addEventListener('pointerdown',()=>{lastTap=Date.now()},{passive:true})
setInterval(()=>{
  if(screen!=='game'||game.finished||game.two||opt.quiet||document.hidden||sheet.open||busy||game.status!=='play')return
  if(Baixi.active(game))return
  if(Date.now()-lastTap>69000&&Date.now()-lastSpeak>60000){say(pick('idle',3),'aside');lastTap=Date.now()+110000}
},5000)
$('#listen').innerHTML=icon('sound')
body.classList.toggle('natural',opt.natural);cover();badge()
if(localEngine)connect()

