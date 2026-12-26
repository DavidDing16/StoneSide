// The study board has its own history. Neither the active game nor a replay
// can be changed by viewing a hypothetical answer, including a ladder breaker.
const Variations=(()=>{
  const wall=[21,20,22,23,30,29,72,31,73,32,74,19,75,24,76,39]
  const examples={
    ladder:[11,20,19,7,12,8,29],
    breaker:[11,20,19,7,12,41,29],
    snapback:[11,12,0,29,2,10,18,1,19],
    connect:[27,0,10,18,1],
    butterfly:[...wall,11,3,14,4],
    twoHanes:[...wall,11,10,14,15,12]
  }
  const questions={ladder:'这串白棋能跑出去吗？',breaker:'把 F5 这颗子拿开会怎样？',snapback:'提掉一子，为什么反而亏了？',
    connect:'两串棋接上，气就够了吗？',butterfly:'一路点并后，D7 这串黑棋还有几气？',twoHanes:'从两边扳，气长在哪里？'}
  function replay(F,n,moves){
    const h=[F.empty(n)],loss=[]
    for(const [i,x] of moves.entries()){
      const r=F.play(h.at(-1),x,1+i%2,h)
      if(!r.ok)throw Error('推演中有不合法的落点')
      h.push(r.board);loss.push(r.captured)
    }
    return {n,moves,h,loss}
  }
  function firstGap(g,e){
    return e.start?-1:e.line.findIndex((x,k)=>x!==g.moves[e.ply+k])
  }
  function matches(g,e){return firstGap(g,e)<0}
  function add(out,g,e){
    // Do not count each atari of a single ladder as a fresh encounter.
    const index=e.line?out.findIndex(a=>a.kind===e.kind&&a.ply<e.ply&&a.ply+a.line.length===e.ply+e.line.length&&
       a.line.every((x,i)=>x===(i+a.ply<e.ply?g.moves[i+a.ply]:e.line[i+a.ply-e.ply]))):-1
    if(index>=0){
      // Keep the first personal atari if a resumed pursuit predates the player.
      const mine=p=>p>=(g.memoryFrom||1)&&p%2===g.color%2&&g.shore?.seen.includes(p)
      if(e.kind==='ladder'&&!mine(out[index].ply)&&mine(e.ply))out[index]=e
      return
    }
    out.push(e)
  }
  function walk(F,g,e,mode){
    const start=e.start?e.start-1:e.ply,opening=g.moves.slice(0,start)
    if(mode==='without')opening[e.breakerPly-1]=-1
    const line=e.start?g.moves.slice(start,e.ply):mode==='actual'?g.moves.slice(start,start+e.line.length):
      mode==='without'?e.without:e.line
    const path=replay(F,g.n,[...opening,...line])
    return {path,line,start}
  }
  let gallery=[],study,origin,job=0
  const go=(title,icon,action,css='link',extra='')=>btn(title,icon,'reading:'+action,css,extra)
  function demo(){
    origin='demo'
    gallery=Object.entries(examples).map(([k,moves])=>{
      const g=replay(F,9,moves),i=moves.length
      const e=[...Chase.at(F,g,i),...Tesuji.at(F,g,i)].find(e=>e.kind===k)
      return {g,e}
    })
    list()
  }
  async function inspect(){
    if(!review||review.try||busy||review.record.mode!=='go')return
    const ticket=++job,r=review.record
    origin='review'
    if(!review.readings){
      const g=inflate(r),out=[]
      modal('棋形推演','<p id="readingProgress" role="status">正在沿原谱摆棋…</p>')
      const loading=$('#readingProgress')
      for(let i=1;i<=g.moves.length;i++){
        for(const e of [...Chase.at(F,g,i),...Tesuji.at(F,g,i)])add(out,g,e)
        if(i%24===0){
          loading.textContent='已查看 '+i+' / '+g.moves.length+' 手'
          await new Promise(done=>setTimeout(done,0))
          if(job!==ticket||!loading.isConnected||!sheet.open||review?.record!==r)return
        }
      }
      review.readings=out.map(e=>({g,e}))
    }
    gallery=review.readings.slice().sort((a,b)=>Math.abs(a.e.ply-review.idx)-Math.abs(b.e.ply-review.idx))
    list()
  }
  function list(){
    study=null
    const sample=origin==='demo'
    const intro=sample?'六个九路小局，试着先猜下一手。例题不会记进棋册。':'按离当前手数的远近排列。推演只看局部，原谱里的应对可能不同。'
    const rows=gallery.map(({g,e},i)=>{
      const label=sample?questions[e.kind]:(matches(g,e)?'实战已走':'局部推演')+' · 第 '+e.ply+' 手 '+F.coord(g.n,g.moves[e.ply-1])
      return go('<span><b>'+e.title+'</b><small>'+label+'</small></span>'+icon('fwd'),'','open:'+i,'tile folioRow')
    })
    modal(sample?'棋形小课':'棋形推演','<small>'+intro+'</small>'+
      (rows.join('')||'<p>这盘没找到把握足够的变化。复杂劫争、其它手顺和读不清的局面会跳过。</p>')+
      '<div class="pageTurn">'+(sample?go(screen==='review'?'回本局':'回棋谱','prev','return'):btn('回原谱','prev','close','link')+go('棋形小课','book','demo'))+'</div>','folio')
  }
  function show(i,mode='line',count=0){
    const {g,e}=gallery[i],sample=origin==='demo',gap=firstGap(g,e),real=gap<0
    const sequence=walk(F,g,e,mode)
    study={...sequence,index:i,mode,e}
    const choice=(k,label)=>go(label,'','mode:'+k,'','aria-pressed="'+(mode===k)+'"')
    const alt=e.without?choice('without','无引征子'):''
    const actual=!sample&&!real&&g.moves.length>e.ply?choice('actual','看实战'):''
    const suffix=mode==='without'?'对照推演 · 第 '+e.breakerPly+' 手改为停手':
      mode==='actual'?'原谱应手 · 不作优劣判断':sample?'示例 · '+questions[e.kind]:
      real?'实战手顺 · 与原谱相同':gap>0?'本段前 '+gap+' 手与原谱相同，其余为假想':
      g.moves.length===e.ply?'假想手顺 · 原谱到此结束':'假想手顺 · 从第 '+e.ply+' 手后推演'
    const line=mode==='actual'?(e.ply+gap===g.moves.length?
      '原谱只记到第 '+g.moves.length+' 手。这一段与推演相同。':
      '原谱和推演在第 '+(e.ply+gap+1)+' 手首次出现不同走法。'):
      mode==='without'?'只把引征子换成停手，其余着法不变，重摆至第 '+e.ply+' 手。这次连续打吃能提掉这一串。':e.detail
    modal(e.title+(sample?'':' · 第 '+e.ply+' 手'),'<div class="readLayout"><section>'+
      '<canvas id="studyBoard" width="900" height="900" role="img" aria-label="棋形变化示意图"></canvas>'+
      '<div class="lineBar">'+go('','prev','prev','tool','aria-label="上一手"')+
      '<input id="studySeek" aria-label="推演进度" type="range" min="0" max="'+sequence.line.length+'" value="0">'+
      go('','fwd','next','tool','aria-label="下一手"')+go('','play','play','tool','aria-label="连续播放"')+'</div>'+
      '<div class="lineBar">'+go('起点','','first')+'<b id="studyCount" aria-live="polite"></b>'+go('末手','','end')+'</div></section>'+
      '<section><small id="studyKind">'+suffix+'</small>'+
      (actual||alt?'<div class="folioTabs">'+choice('line',e.without?'有引征子':'摆变化')+alt+actual+'</div>':'')+
      '<p>'+esc(line)+'</p><small>数字从本段第一手算起。'+(e.target!=null?'红圈标出目标，虚线标出刚提的子。':'')+'</small>'+
      '<div class="pageTurn">'+go('返回列表','prev','list')+(sample?'':go('定位第 '+e.ply+' 手','history','locate'))+'</div></section></div>','readPanel')
    const slider=$('#studySeek')
    slider.oninput=()=>{stop();paint(+slider.value)}
    paint(count)
  }
  function stop(){
    if(!study?.timer)return
    clearTimeout(study.timer);study.timer=null
    const btn=sheet.querySelector('[data-act="reading:play"]')
    if(btn){btn.innerHTML=icon('play');btn.setAttribute('aria-label','连续播放')}
  }
  function toggle(){
    if(study.timer)return stop()
    const now=study,btn=sheet.querySelector('[data-act="reading:play"]')
    btn.innerHTML=icon('pause');btn.setAttribute('aria-label','暂停播放')
    if(now.pos===now.line.length)paint(0)
    function step(){
      if(study!==now||!btn.isConnected)return
      if(!sheet.open||document.hidden)return stop()
      paint(now.pos+1)
      if(now.pos===now.line.length)return stop()
      now.timer=setTimeout(step,680)
    }
    now.timer=setTimeout(step,450)
  }
  function paint(k){
    const {line,start,path,e}=study
    k=study.pos=Math.max(0,Math.min(k,line.length))
    const idx=start+k,b=path.h[idx],nums={},p=path.moves[idx-1],taken=path.loss[idx-1]?.length
    let target=e.target??-1
    for(let i=0;i<k;i++){
      if(line[i]>=0)nums[line[i]]=i+1
      for(const q of path.loss[start+i]){
        delete nums[q]
        if(q===target)target=-1
      }
    }
    boardDraw($('#studyBoard'),b,{nums,last:p,focus:target,coords:true,taken:k?path.loss[idx-1]:null})
    $('#studySeek').value=k
    $('#studyCount').textContent=k+' / '+line.length+'　'+(k?colorName(2-idx%2)+' '+F.coord(path.n,p)+(taken?' · 提 '+taken+' 子':''):'起始局面')
    for(const op of ['first','prev','next','end'])
      sheet.querySelector('[data-act="reading:'+op+'"]').disabled=op==='first'||op==='prev'?k===0:k===line.length
  }
  function action(op,v){
    if(op==='play'&&study)return toggle()
    stop()
    if(op==='demo')return demo()
    if(op==='inspect')return inspect()
    if(op==='return')return screen==='review'?inspect():Album.action('back')
    if(op==='open')return show(+v)
    if(op==='list')return list()
    if(!study)return
    if(op==='locate'){closeModal();seek(study.e.ply);return}
    if(op==='mode')return show(study.index,v,study.pos)
    if(op==='next'||op==='prev')return paint(study.pos+(op==='next'?1:-1))
    if(op==='first'||op==='end')return paint(op==='first'?0:study.line.length)
  }
  return {action,replay,walk,add,matches,examples}
})()
if(typeof module!=='undefined')module.exports=Variations
