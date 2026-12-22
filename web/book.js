const chapters=[
 ['枕头底下','半夜，小眠从枕头底下摸到一个信封。封口画了一只张牙舞爪的猫，旁边写着「不许用剪刀」。','第一枚爪印浮了起来。小眠把信翻过来，背面密密麻麻，像一张被雨淋过的棋谱。'],
 ['两种墨水','把信举到窗前。黑点是墨水，白点却有一点黏。小眠低头闻了闻。','「牛奶。」她转过脸去，没忍住笑了。窗台上有一圈湿漉漉的小脚印。'],
 ['窗外来客','小猫蹲在窗外，一动不动地盯着杯垫。小眠把棋盘挪过去，它便伸爪按住一个角。','小猫让开了。它刚才趴过的地方，正好有一枚反着写的「开」字。'],
 ['爪印未干','小眠轻轻呵了一口气，信封上的爪印慢慢变成黑子。你刚碰到一颗，另一颗就跟着动了。','封口松开，里面只有一张白纸。「不可能，」她小声说，「我明明写了好久。」'],
 ['关灯以后','这下你知道是谁写的信了。你装作没听见，帮她按灭台灯。纸面亮起一串细小的星。','最后一行写着「请把这盘棋下完」。星星旁边画着一只小手，掌心空着。'],
 ['留一手','小眠把棋罐倒过来，摇了又摇。猫也跟着歪了歪头。最后一颗白子究竟去了哪里？','你摊开手。她把那颗棋子放回你的掌心，合上你的手指。「明晚来还我，记得哦。」']
]
function sceneOf(j){return ['bay','room','cafe','grove','bus','room','dawn'][j]}
function library(short=false){
  const all=short?B.daily:B.story
  let s='<p>'+(short?'黑先，先提到一子即胜。可随时打开提示。':'一封打不开的信，一只会下棋的猫。陪小眠解开六局一吃棋。')+'</p><div class="chapterGrid '+(short?'puzzles':'')+'">'
  for(const [j,p] of all.entries()){
    let name=short?p.title:chapters[j][0],done=progress[p.id]
    s+='<button data-act="chapter:'+p.id+'" class="chapter '+(done?'done':'')+'">'+
    (!short?'<img alt="" src="'+art[sceneOf(j+1)]+'">':'')+
    '<span><small>'+String(j+1).padStart(2,'0')+(short?'  /  '+p.n+' 路':'  /  '+p.title)+'</small><b>'+name+'</b><small>黑 '+((p.plies+1)/2)+' 手内</small></span>'+(done?icon('mark'):'')+'</button>'
  }
  s+='</div>'
  if(!short&&progress.s6)s+=btn('再听一次《月光》','music','coda','tile')
  modal(short?'十八道棋题':'枕边六局',s,'wide')
}
function openChapter(id){
  const p=puzzleById(id),j=Number(id[1])
  if(!p)return
  if(id.startsWith('d'))return startPuzzle(p)
  const [title,story]=chapters[j-1]
  modal('第'+('一二三四五六'[j-1])+'局 · '+title,'<img class="chapterArt" src="'+art[sceneOf(j)]+'" alt="'+title+'"><p class="prose">'+story+'</p><div class="row">'+btn('选局','book','story','minor')+btn('落座','next','solve:'+id,'primary')+'</div>','wide storyIntro')
}
function startPuzzle(p){
  const story=p.id.startsWith('s')
  let g=newGame({mode:'puzzle',pid:p.id,color:1,two:false,who:story?'mian':comp()})
  enter(g,story?'t'+p.id[1]:'startF')
  if(story&&p.id==='s3')fx('bell')
}
function puzzleMove(g,b,i,r){
  const p=puzzleById(g.pid),reply=B.reply(p,b,i)
  if(r.winner===1){
    finish(1,'','',p.id.startsWith('s')?'a'+p.id[1]:pick('right',3));return
  }
  busy='白棋应手';update()
  later(()=>{
    busy=''
    if(reply.move>=0){
      const res=apply(g,reply.move)
      if(res.ok)postMove(reply.move,res,g)
    }
    msg=reply.text
    if(!reply.correct){g.status='miss';say(pick('wrong',3))}
    else if(!activeVoice)showFace(g.moves.length%4===0?'lan':'think')
    update()
  },530)
}
function nextPuzzle(){
  const id=game.pid,s=id[0]==='s',set=s?B.story:B.daily
  if(s){
    const j=+id[1]
    modal(chapters[j-1][0],'<p class="prose">'+chapters[j-1][2]+'</p><div class="row">'+btn('复盘','history','review','minor')+btn(j===6?'听终曲':'下一局','next',j===6?'coda':'chapter:s'+(j+1),'primary')+'</div>')
  }else{
    const p=set[set.indexOf(puzzleById(id))+1]
    if(p)startPuzzle(p);else library(true)
  }
}
function recordsMenu(){
  const items=records.flatMap((r,j)=>r.pid?[]:[{r,j}]).map(({r,j})=>'<button class="tile" data-act="record:'+j+'">'+pair()+'<span><b>'+esc(gameTitle(r))+' · '+esc(r.result||'未完')+'</b><small>'+esc(r.date)+'　'+r.moves.length+' 手　'+esc(r.imported?'导入':r.two?'同屏':people[r.who]?.[0]||'')+'</small></span>'+icon('fwd')+'</button>').join('')
  modal('我的棋谱',btn('导入 SGF','book','openFile','tile')+'<input hidden type="file" id="sgfInput" accept=".sgf"><small>当前浏览器保留最近 64 份棋谱。重要对局可以导出 SGF。</small>'+(slot?btn(resumeLabel(slot)+' · '+slot.moves.length+' 手','play','continue','tile'):'')+(items||'<p>终局后，整盘棋会收在这里。</p>'))
}
function goReplay(obj,from='current'){
  invalidate();msg=''
  const record=JSON.parse(JSON.stringify(obj))
  review={record,from,idx:record.moves.length,try:false,g:inflate(record)}
  screenTo('review','复盘 · '+gameTitle(obj));boardLayout(review.g)
  say('review');showReplay()
}
function seek(k){
  if(!review)return
  invalidate();msg='';review.try=false
  review.idx=Math.max(0,Math.min(review.record.moves.length,k))
  review.g=inflate(review.record,review.idx)
  if(review.idx<review.record.moves.length){review.g.scoreDone=false;review.g.dead=[]}
  showReplay()
}
function showReplay(){
  const {record:r,idx,try:trying,g}=review,n=r.moves.length,t=g.moves.at(-1)
  const back=btn(review.from==='current'?'回棋局':'棋谱夹','back','leaveReview','action')
  const trace=t==null?'初始局面':colorName(3-whoTurn(g))+' '+F.coord(g.n,t)
  const status=$('#status')
  if(trying)status.innerHTML='<b>试下 · '+colorName(whoTurn(g))+'先</b><span>'+trace+'</span>'
  else {
    // 保留拖动中的节点，避免浏览器丢掉滑块的指针捕获和键盘焦点。
    if(!status.querySelector('#seek'))status.innerHTML='<span></span><input aria-label="复盘进度" id="seek" type="range" min="0"><b></b>'
    const slider=status.querySelector('#seek')
    if(+slider.max!==n||!slider.max)slider.max=n
    if(+slider.value!==idx)slider.value=idx
    status.firstElementChild.textContent=trace
    status.lastElementChild.textContent=idx+' / '+n
  }
  $('#actions').innerHTML=trying?ab('退一手','undo','tryUndo',g.moves.length===idx)+ab('回原谱','back','original')+ab('分析','hint','hint',!!busy||g.finished):
    ab('上手','prev','prev',idx===0)+ab('下手','fwd','fwd',idx===n)+(r.pid?'':ab('试下','fork','vary',!!busy||!!r.scoreDone&&idx===n||r.mode==='quick'&&idx===n&&r.finished))+back
  if(trying&&compactBoard.matches&&pending>=0&&canMove(g))
    $('#actions').innerHTML=moveButton(g)+ab('取消','back','clearMove')
  const note=$('#asideInfo')
  note.className='note replayNote'
  const p=puzzleById(r.pid)
  note.innerHTML='<div class="analysis">'+(busy||msg||(p?(p.explain):trying?(pending>=0&&compactBoard.matches?'已选 '+F.coord(g.n,pending)+'，点下方确认落子。':'点棋盘摆变化，原谱不变。'):r.desc||'拖动进度条，或按左右方向键逐手复盘。'))+(analysis?.choices?.length?btn('详看','eye','details','link detail'):'')+'</div>'+
    (trying?'':'<div class="rTools">'+(!p?btn('分析','hint','hint','link',busy?'disabled':''):'')+(r.mode==='go'&&n>=2?btn('找转折','wave','turning','link',busy?'disabled':''):'')+
    btn('导出','save','sgf','link')+(r.mode==='go'?btn('接手','play','pickUp','link'):!r.finished&&review.from!=='current'?btn('续弈','play','resumeRecord','link'):'')+tool('开头','skip','zero')+tool('末手','pass','end')+'</div>')
  Baixi.reviewTools(r,idx,trying)
  redraw()
}
function vary(){
  const g=review.g
  review.try=true;g.finished=false;g.status='play';g.dead=[];g.scoreDone=false
  msg='';analysis=null;shading=false;suggested=-1;showReplay();say('branch')
}
function variation(i){
  const g=review.g,r=apply(g,i)
  if(!r.ok)return invalidMove(r.reason)
  postMove(i,r,g)
  if(r.winner||r.draw){g.finished=true;msg='试下结束。'}
  showReplay()
}
function leaveReview(){
  const r=review
  if(r.from==='current'){
    const g=game
    invalidate();msg='';screenTo(g.pid?.startsWith('s')?'story':'game',gameTitle(g));review=null
    boardLayout(g);update();nextAI();refreshName()
    say(returnLine(g))
  }else{cover(true);recordsMenu()}
}
function sgf(obj){
  const n=obj.n,p=puzzleById(obj.pid),abc='abcdefghijklmnopqrstuvwxyz',pt=i=>i<0?'':abc[i%n]+abc[Math.floor(i/n)]
  const player=c=>obj.imported?colorName(c)+'棋':obj.two?colorName(c)+'棋':obj.color===c?'执棋人':people[obj.who]?.[0]||'棋伴'
  let s='(;GM[1]FF[4]CA[UTF-8]AP[StoneSide:0.2]SZ['+n+']KM['+(obj.mode==='go'?'7.5':'0')+']RU['+(obj.mode==='go'?'Chinese':'First Capture')+']PB['+player(1)+']PW['+player(2)+']GN[留一手 · '+gameTitle(obj)+']'
  if(obj.finished&&!p&&!obj.imported){
    const res=obj.winner?(obj.winner===1?'B':'W')+'+'+(obj.scoreDone?F.score(boardNow(inflate(obj)),obj.dead).margin:obj.mode==='quick'?'':'R'):'0'
    s+='RE['+res+']'
  }
  if(p){
    for(let c of [1,2])s+=(c===1?'AB':'AW')+p.board.map((k,i)=>k===c?'['+pt(i)+']':'').join('')
    s+='PL[B]'
  }
  obj.moves.forEach((i,j)=>s+=';'+(j%2?'W':'B')+'['+pt(i)+']')
  const url=URL.createObjectURL(new Blob([s+')'],{type:'application/x-go-sgf;charset=utf-8'})),a=document.createElement('a')
  a.href=url;a.download='留一手-'+obj.id+'.sgf';a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
}
let codaClock=0,codaStep=-2
const notes=[107.9249,108.8529,110.6358,111.9871,113.7462,115.4967,115.9186,116.3435,116.7557,118.0281,119.3582,121.6396,124.1442]
function coda(){
  invalidate();hush();screenTo('coda','终曲 · 月光')
  landscape('dawn');codaStep=-2
  view.innerHTML='<section class="endpage"><div id="letter"></div><div id="lastBoard">'+boardHTML('scoreboard')+'</div><div class="endControls">'+btn('暂停','pause','toggleSong','minor')+btn('听十三手','music','jump','minor')+btn('回到首页','home','home','minor')+'</div></section>'
  tune('years',true);music.loop=false;music.play().catch(()=>{})
  drawCoda()
}
function drawCoda(){
  if(screen!=='coda')return
  let t=music.currentTime
  const seq=[
   [0,'小眠的信','其实，信封里的题，<br>我自己也解了很久。'],
   [15.4,'第一遍','猫把棋盘踩乱了。<br>我花了好久，才把那一角摆回来。'],
   [29,'第二遍','我偷偷给你留了一条出路。<br>你没走。'],
   [42,'第三遍','我决定不让你了。<br>结果输得比上次还要快。'],
   [54.5,'还有一遍','我把每一颗棋子<br>都换成了琴键。'],
   [67.84,'你听','等最开始那句旋律回来，<br>就轮到你执黑。'],
   [92.94,'十三手','刚才那盘棋，藏在了下一段钢琴里。<br>黑白相差八度，纵横决定音长和音高。']]
  const j=seq.findLastIndex(a=>t>=a[0])
  const k=notes.filter(x=>x<=t).length
  let idx=k?20+k:j
  if(idx!==codaStep){
    codaStep=idx
    $('#letter').innerHTML=k?'<h2>'+k+' / 13　'+F.coord(5,B.story[5].solution[k-1])+'</h2>':'<h2>'+seq[j][1]+'</h2><p>'+seq[j][2]+'</p>'
    $('#lastBoard').hidden=!k
    if(k){
      const p=B.story[5],g=newGame({mode:'puzzle',pid:p.id})
      for(let i of p.solution.slice(0,k))apply(g,i)
      boardDraw($('#scoreboard'),boardNow(g),{last:g.moves.at(-1),coords:true})
    }
  }
  if(music.ended){
    $('#letter').innerHTML='<h2>留一手</h2><p>最后一颗，明晚记得还我。</p>'
    $('#lastBoard').hidden=true
    $('.endControls').innerHTML=btn('重新听','retry','coda','minor')+btn('回到首页','back','home','primary')
    return
  }
  codaClock=requestAnimationFrame(drawCoda)
}
function stopCoda(){cancelAnimationFrame(codaClock);if(screen==='coda'){music.pause();musicKey=''}}


