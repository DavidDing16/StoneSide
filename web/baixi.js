// Local companion journal. No board, nickname or dialogue is sent to the server.
const Baixi=(()=>{
  const policy=whiteTide(F,makeObserver(F,readCorner))
  const active=g=>policy.eligible(g)&&g.who==='snow'&&comp()==='snow'
  const day=()=>new Date().toLocaleDateString('sv-SE')
  let journal=read('baixi03',{}),clock=null
  const write=()=>store('baixi03',journal)
  const waiting=()=>!!journal.firstEnd&&journal.firstEnd!==day()&&!journal.waves
  function greeting(){
    if(slot?.who==='snow'&&!slot.finished&&slot.moves?.length&&policy.eligible(slot))return 'resume'
    if(!journal.last)return 'hello'
    if(Date.now()-journal.last>=14*86400000)return journal.waves?'bxWaves':'bxBack'
    return 'bxFamiliar'
  }
  let greetingTime=null
  function enter(g,key){
    clock=null
    if(active(g)&&key==='resume'&&!g.shore)key='bxContinue'
    say(key)
    greetingTime=active(g)?lastSpeak:null
  }
  function tick(){
    if(screen!=='game'||!active(game)||!canMove(game)||game.failed||document.hidden||sheet.open||$('.rankLoad[open]')){
      clock=null;return
    }
    const now=performance.now(),n=game.moves.length
    if(clock?.g!==game||clock.n!==n||now-clock.last>2500)clock={g:game,n,start:now}
    clock.last=now
  }
  setInterval(tick,1000)
  document.addEventListener('visibilitychange',()=>{clock=null})
  // The live reaction is only meaningful until the player moves again.
  // say() stops the old clip before starting another on the same audio element.
  function surprise(g){
    if(game!==g||screen!=='game'||g.finished||g.status!=='play'||!active(g)||
       opt.quiet||document.hidden||sheet.open)return false
    if(!g.shore.probes.at(-1)?.major&&Date.now()-lastSpeak<3800)return false
    const action=policy.surprise(g,!!activeVoice)
    if(!action)return false
    g.shore.spoken.push([action.ply,action.key,action.tag])
    say(action.key)
    return true
  }
  // Human SL plays independently. Begin checking as soon as the player moves,
  // reuse the previous root, then confirm the swing after Bai Xi's reply.
  const samplesByBoard=new WeakMap(),profiles=new WeakMap()
  // The human model has already chosen a move. Evaluate its board in the
  // normal worker, without exposing the move or changing the live position.
  const forecasts=new WeakMap()
  // Use the actual reply, never a tempting alternative. Local KataGo provides
  // visit counts for the current board in the middle of the three snapshots.
  function replyTime(g,r,roll=Math.random()){
    const {moves,h,n}=g,m=r.move,j=moves.length
    const range=(lo,hi)=>lo+Math.floor((hi-lo)*roll)
    if(m<0)return range(1150,1750)
    const corner=j<24&&readCorner(h[j],m,1+j%2)
    if(['star','komoku','open33'].includes(corner?.key))return range(850,1350)
    const x=m%n,y=Math.floor(m/n),u=Math.min(x,n-1-x),v=Math.min(y,n-1-y)
    const local=p=>p>=0&&Math.abs(p%n-x)<=4&&Math.abs(Math.floor(p/n)-y)<=4
    // High and outside corner openings, including 4-5 and 3-5.
    if(j<8&&u>=2&&v>=2&&Math.max(u,v)===4&&Math.min(u,v)<4&&!moves.some(local))
      return range(950,1450)
    if(corner)return range(1600,2200)
    let {chosen,other}=r.confidence||{}
    const root=r.pulse?.evidence?.[1]
    if(!r.confidence&&root?.visits>=16&&root.candidates?.length){
      chosen=other=0
      for(const [point,visits] of root.candidates){
        if(point===m)chosen=visits/root.visits
        else other=Math.max(other,visits/root.visits)
      }
    }
    if(chosen>=.72&&other<=.18)return range(1450,1900)
    // Approximate a familiar corner sequence only when the selected move
    // stands out. A difficult branch or a tenuki should still get time.
    const sequence=j>=2&&j<60&&u<7&&v<7&&local(moves[j-1])&&local(moves[j-2])
    if(sequence&&chosen>=.30&&chosen>=other*1.5)return range(1550,2100)
    const quietOpening=j<20&&Math.min(u,v)<5&&moves.filter(local).length<=1
    if(quietOpening||(j<8&&chosen==null)||(chosen>=.22&&chosen>=other*1.4))return range(2200,2900)
    return range(3000,5001)
  }
  function prepare(g,r,remaining){
    const j=g.moves.length,point=g.moves.at(-1)
    if(j>=9&&remaining>=1000&&Number.isInteger(r.move)&&r.move>=0&&r.move<g.n*g.n&&point>=0&&
       !document.hidden&&g.shore?.seen.includes(j)){
      const b=g.h[j],next=F.play(b,r.move,3-g.color,g.h)
      if(next.ok){
        const ms=Math.round(Math.max(540,Math.min(1800,budget*42/56)))
        const result=work('judge',{h:[...g.h,next.board],b:next.board,color:g.color,budget:ms}).catch(()=>null)
        forecasts.set(b,{token:serial,level:g.level,move:r.move,ms,result})
      }
    }
    if(j<=20||point<0||r.move<0||document.hidden||opt.quiet||sheet.open||!g.shore?.seen.includes(j))return
    const root=samplesByBoard.get(g.h[j-1]),board=g.h[j],token=serial,level=g.level
    if(root&&!root.choices?.slice(0,3).some(c=>c.move===point&&c.visits>=3))return
    studyHuman(g,r,remaining,profile=>{
      if(token===serial&&game===g&&g.level===level&&g.h[j]===board&&g.moves.length<=j+1)
        profiles.set(board,profile)
    })
  }
  function celebrate(g){
    if(game!==g||screen!=='game'||g.finished||g.status!=='play'||!active(g)||
       opt.quiet||document.hidden||sheet.open)return false
    const a=policy.compliment(g)
    if(!a)return false
    const prev=g.shore.spoken.at(-1)
    if(a.tag!=='caught'&&(activeVoice||Date.now()-lastSpeak<3200||prev&&a.ply-prev[0]<3))return false
    g.shore.spoken.push([a.ply,a.key,a.tag])
    say(a.key)
    return true
  }
  function praise(g,j,samples,valid,at){
    const probe=g.shore.probes.at(-1),p=profiles.get(g.h[j])
    const live=valid()&&g.moves.length===j+1&&
      !sheet.open&&!opt.quiet&&!busy&&Date.now()-at<6500
    if(!probe.top||!live)return
    if(probe.caught)return celebrate(g)
    if(p)probe.easy=p.low>=.3
    const grade=policy.grade(g,j,p,...samples)
    if(grade)probe.grade=grade
    if(celebrate(g)||grade)saveSlot()
  }
  let judging=false,pendingPair=null,budget=1050,lastReply=0
  async function judge(g,replied){
    const j=g.moves.length-Number(replied)
    if(!rankURL||j<9||!humanMode(g)||document.hidden||g.moves.slice(j-1).some(m=>m<0))return
    const at=Date.now(),target=replied||at-lastReply<3000?42:56
    if(replied)lastReply=at
    pendingPair={g,j,token:serial,level:g.level,end:g.h.at(-1),replied,at,target}
    if(judging)return
    judging=true
    try{
      while(pendingPair){
        const {g,j,token,level,end,replied,at,target}=pendingPair
        pendingPair=null
        const stop=j+Number(replied)
        const valid=()=>token===serial&&g===game&&screen==='game'&&!document.hidden&&
          !g.finished&&g.status==='play'&&active(g)&&humanMode(g)&&level===g.level&&g.h[stop]===end
        const samples=[]
        for(let pos=j-1;pos<=stop;pos++){
          if(!valid()||g.moves.length>j+1)break
          const b=g.h[pos]
          let a=samplesByBoard.get(b)
          if(!a){
            const plan=pos===j+1&&forecasts.get(g.h[j])
            const reuse=plan&&plan.token===serial&&plan.level===level&&plan.move===g.moves[j]
            const ms=reuse?plan.ms:Math.round(Math.max(540,Math.min(1800,budget*target/56)))
            try{a=reuse?await plan.result:await work('judge',{h:g.h.slice(0,pos+1),b,color:pos%2+1,budget:ms})}
            catch{break} // Optional analysis must never delay a move.
            if(!valid()||a?.backend!=='katago'||!(a.visits>0))break
            budget=ms*56/a.visits
            samplesByBoard.set(b,a)
          }
          samples.push(a)
        }
        if(samples.length===3&&valid()&&policy.assess(g,j,...samples,samplesByBoard.get(g.h[j-2]))){
          if(Date.now()-at<=4000&&!surprise(g))praise(g,j,samples,valid,at)
          saveSlot()
        }
      }
    }finally{judging=false}
  }
  function move(g,mine=false,pulse){
    const thought=!mine&&clock?.g===g&&clock.n===g.moves.length-1&&performance.now()-clock.last<2500?
      (performance.now()-clock.start)/1000:0
    clock=null
    if(mine)reactToPosition(g,pulse&&{...pulse},true)
    const greeting=greetingTime===lastSpeak
    const blocked=opt.quiet||document.hidden||sheet.open||!!activeVoice&&!greeting
    const action=policy.step(g,mine?g.pulse?.reading:null,{pulse,thought,blocked,greeting,round:g.shore?.round??journal.rounds??0,elapsed:(Date.now()-lastSpeak)/1000})
    if(!pulse)void judge(g,mine)
    if(mine&&pulse&&(surprise(g)||celebrate(g)))return
    if(!mine&&g.moves.at(-1)>=0&&(!journal.last||journal.lastId!==g.id||Date.now()-journal.last>300000)){
      journal.last=Date.now();journal.lastId=g.id;write()
    }
    if(mine&&g.moves.at(-1)<0&&!document.hidden&&!sheet.open&&!opt.quiet&&!activeVoice){say('pass');return}
    if(!action)return
    const speak=()=>{
      g.shore.spoken.push([action.ply,action.key,action.tag])
      say(action.key)
    }
    if(!activeVoice)return speak()
    // Only the greeting may delay an opening reaction. Don't talk over it or
    // ask which way to block once a reply is already on the board.
    if(!['approach','invade','enclose'].includes(action.tag))return
    const token=serial,started=lastSpeak,at=Date.now()
    voice.addEventListener('ended',()=>{
      if(token!==serial||game!==g||screen!=='game'||g.finished||g.status!=='play'||!active(g)||
        lastSpeak!==started||activeVoice||opt.quiet||document.hidden||sheet.open||Date.now()-at>3000)return
      const extra=g.moves.length-action.ply
      if(extra!==0&&!(extra===1&&action.tag==='approach'&&g.moves.at(-1)>=0))return
      speak();saveSlot()
    },{once:true})
  }
  function keepable(r,i){
    return active(r)&&r.finished&&i>0&&i%2===r.color%2&&r.moves[i-1]>=0&&r.shore?.seen.includes(i)
  }
  const personal=r=>r.shore?.seen.filter(i=>keepable(r,i))||[]
  function finish(g){
    if(!personal(g).length)return
    journal.firstEnd??=day()
    journal.rounds=(journal.rounds||0)+1
    journal.last=Date.now();journal.lastId=g.id
    // Match prior sessions, which excluded the first 30 moves.
    const samples=g.shore.probes.filter(a=>a.ply>=31)
    const source=samples[0]?.source,setting=g.n+'-'+g.level+'-'+source
    if(source&&samples.length>=30&&samples.every(s=>s.source===source&&s.level===String(g.level))){
      const history=(journal.recent||[]).filter(h=>h.setting===setting&&h.day!==day())
      const n=history.reduce((sum,h)=>sum+h.n,0),lost=history.reduce((sum,h)=>sum+h.lost,0)
      const current={setting,n:samples.length,lost:samples.filter(a=>a.loss).length,day:day()}
      const today=(journal.recent||[]).filter(h=>h.setting===setting&&h.day===day()).concat(current)
      const rate=today.reduce((s,h)=>s+h.lost,0)/today.reduce((s,h)=>s+h.n,0)
      if(history.length>=5&&n>=150&&lost>=5&&rate<=.5*lost/n)g.shore.steady=true
      journal.recent=[current,...(journal.recent||[])].slice(0,30)
    }
    write()
  }
  const link=()=>btn(waiting()?'白汐的棋册 · 第二百零一朵浪花':'白汐的棋册'+(journal.page?' · 第 '+journal.page.moves.length+' 手':''),'book','tide:diary','tideEntry')
  function after(g){
    if(!active(g)||!personal(g).length)return ''
    return btn('留一手','book','tide:choose','link tideKeep')
  }
  function reviewTools(r,i,trying){
    if(trying||!active(r)||!r.finished||!r.shore)return
    const area=$('#asideInfo .analysis')
    const picked=keepable(r,i)
    if(busy||msg||!personal(r).length)return
    const probes=r.shore.probes
    const current=probes.find(a=>a.ply===i)
    area.innerHTML=picked?btn('留下第 '+i+' 手 · '+F.coord(r.n,r.moves[i-1]),'book','tide:save','link'):'拖到你想留下的那一手。'
    if(probes.length){
      const label='白汐复盘'+(current?.loss?' · 值得再摆':current?.grade==='fine'?' · 妙手':current?.grade==='good'?' · 好棋':current?.top?' · 前三候选':'')
      area.innerHTML+=btn(label,'eye','tide:report','link')
    }
  }
  function report(r){
    const samples=r.shore.probes
    const top=samples.filter(a=>a.top),loss=samples.filter(a=>a.loss)
    const sources=[...new Set(samples.map(a=>a.source==='browser'?'浏览器轻量 KataGo':'本机 KataGo'))]
    const list=(arr,study)=>arr.map(a=>button('第 '+a.ply+' 手 · '+F.coord(r.n,r.moves[a.ply-1]),(study?'study-':'view-')+a.ply)).join('')
    modal('白汐复盘','<p>'+sources.join('、')+' 复核了你下的 '+samples.length+' 手，其中 '+top.length+' 手进入前三候选。</p>'+
      '<small>从第 9 手起，跳过停着和搜索不足的局面。浅搜索仅供参考，快棋可能漏评。</small>'+
      ['fine','good'].map(k=>{
        const picks=samples.filter(a=>a.grade===k)
        return picks.length?'<h3>'+(k==='fine'?'妙手':'好棋')+'</h3><div class="tideList">'+list(picks,false)+'</div>':''
      }).join('')+
      (loss.length?'<h3>值得再摆</h3><p>落子后形势下滑，白汐应手后差距仍在。点一下，从落子前试下。</p><div class="tideList">'+list(loss,true)+'</div>':'')+
      (top.length?'<h3>前三候选</h3><div class="tideList">'+list(top,false)+'</div>':'')+
      '<div class="row">'+btn('回棋谱','','close','primary')+'</div>')
  }
  function card(title,body,actions,scene='book'){
    const panel={wind:0,book:50,waves:100}[scene]
    const picture=panel==null?'<div class="tideArt" style="background-image:url('+art[scene]+')"><img alt="" src="'+art.keysnow+'"></div>':
      '<div class="tideScene" style="background-image:url('+art.baixiStory+');background-position:center '+panel+'%"></div>'
    modal(title,picture+
      '<div class="tideText">'+body+'</div><div class="row">'+actions+'</div>','tideCard')
  }
  const button=(text,k,primary=false)=>btn(text,'','tide:'+k,primary?'primary':'minor')
  const canResume=()=>slot?.who==='snow'&&!slot.finished&&slot.moves?.length&&policy.eligible(slot)
  const seat=label=>canResume()?btn('和白汐续弈','play','continue','primary'):btn(label,'play','setup','primary')
  function diary(){
    const locked=(name,hint)=>'<div class="tideLocked"><span>'+name+'</span><small>'+hint+'</small></div>'
    const page=journal.page
    const mark=page?'第 '+page.moves.length+' 手　'+F.coord(page.n,page.moves.at(-1)):''
    const lines='<p>她沿着水路旅行，随身只有一册棋谱。前几页写的都是地名。这一页，页眉还空着。</p>'
    const saved=page?'<p class="gold">'+esc(journal.name||'●　○')+'　·　'+esc(mark)+'</p>':''
    card('白汐的棋册',lines+saved+
      '<div class="tideChapters">'+btn('一　风大，往我这边坐'+icon('next'),'wave','tide:wind','tile')+
      (page?btn('二　这一手，先别收'+icon('next'),'book','tide:open','tile'):locked('二　这一手，先别收','和白汐下完一盘围棋，点「留一手」保存后开启。'))+
      (waiting()||journal.waves?btn('三　第二百零一朵浪花'+icon('next'),'wave','tide:waves','tile'):locked('三　第二百零一朵浪花',journal.firstEnd?'明天再来翻翻棋册。':'和白汐下完一盘围棋，次日开启。'))+'</div>'+
      '<small>仅在本浏览器记住相遇、对局摘要和你选的这一页。'+(journal.last||journal.wind?btn('清空棋册','','tide:forget','link'):'')+'</small>',
      seat('开局设置'),'park')
  }
  function action(k){
    if(comp()!=='snow')return
    if(k==='choose'&&screen==='game'&&active(game)&&game.finished){
      const target=personal(game).at(-1)
      if(!target)return
      goReplay(pack(game));seek(target)
      if(game.shore.steady&&!opt.quiet)say('bxSteady')
      return
    }
    if(screen==='review'&&active(review.record)&&review.record.finished&&review.record.shore){
      if(k==='report')return report(review.record)
      const [op,num]=k.split('-')
      const sample=review.record.shore.probes.find(a=>a.ply===Number(num))
      if(op==='study'&&sample?.loss){
        closeModal();seek(sample.ply-1);vary();say('bxStudy');return
      }
      if(op==='view'&&sample?.top){closeModal();seek(sample.ply);return}
    }
    if(k==='save'&&screen==='review'&&!review.try&&keepable(review.record,review.idx)){
      const r=review.record
      const page={id:r.id,n:r.n,mode:'go',who:'snow',color:r.color,level:r.level,two:false,
        moves:r.moves.slice(0,review.idx),date:r.date,dead:[],status:'play',finished:false}
      const old=journal.page
      journal.page=page
      if(!write()){journal.page=old;return}
      say('bxKeep')
      return card('这一手，先别收','<p>白汐把第 '+review.idx+' 手画进册子，笔尖停在半页纸上。</p><p>「这一页，给你留一半。下次来，咱们换个下法试试。」</p><small>棋册只留最新的一页，完整对局仍在「我的棋谱」中。</small>',
        btn('继续复盘','','close','minor')+button('落个款','sign',true))
    }
    if(k==='sign'){
      say('bxSign')
      return card('落款','<p>她把笔递了过来。「写个名字吧。或者，你画一颗黑子，我画一颗白子。」</p><input id="tideName" maxlength="12" aria-label="棋册落款" placeholder="留空就画一颗黑子" value="'+esc(journal.name||'')+'">',button('写好了','signed',true))
    }
    if(k==='signed'){
      journal.name=$('#tideName').value.trim().slice(0,12)
      if(write()){say('bxName');card('落款','<p class="gold">'+esc(journal.name||'●')+'　○</p><p>「这样，过一百年，我也认得出这一盘。」</p>',btn('合上棋册','','close','primary'))}
      return
    }
    if(screen!=='cover')return
    if(k==='diary')return diary()
    if(k==='wind'){
      say('bxWind')
      return card('风大，往我这边坐','<p>观潮亭下，白汐把两只一样的棋罐排在桌上。你揭开第二只，里面空空的。</p><p>「一罐盛棋子，一罐盛风。你把耳朵凑近一点。」</p>',btn('先下棋','',canResume()?'continue':'setup','minor')+button('凑近听听','listen',true),'wind')
    }
    if(k==='listen'){
      journal.wind=true;write();say('bxEmpty')
      return card('风大，往我这边坐','<p>一阵风从罐口钻出来，吹得她两边的流苏直晃。</p><p>「听见没有？……你还真听啊。」</p>',seat('入座'),'wind')
    }
    if(k==='waves'&&(waiting()||journal.waves)){
      say('hello2')
      return card('第二百零一朵浪花','<p>她听见脚步声，收回探出栏杆的尾巴尖。</p><p>「我没等多久。才数了两百朵浪花。」</p>',button('两百零一','reply',true),'bay')
    }
    if(k==='reply'){
      journal.waves=true;write();say('bxTrick')
      return card('第二百零一朵浪花','<p>她立刻回头，海面已经平了。</p><p>「哪儿？……好啊，学会骗龙了。」</p>',
        (journal.page?button('重摆那一手','open'):'')+btn('开一盘新的','','setup','primary'),'waves')
    }
    if(k==='open'&&journal.page){
      const page=journal.page
      goReplay(page,'archive');seek(page.moves.length-1);vary()
      msg='上次你下在 '+F.coord(page.n,page.moves.at(-1))+'。这次换个地方试试？';showReplay()
      return
    }
    if(k==='forget')return modal('清空白汐的棋册？','<p>将清除落款、留的一手、相遇记录和对局摘要。我的棋谱与当前存档会保留。</p><div class="row">'+button('取消','diary')+button('确认清空','clear',true)+'</div>')
    if(k==='clear'&&store('baixi03',{})){journal={};diary()}
  }
  return {...policy,active,enter,replyTime,prepare,move,link,action,reviewTools,after,finish,greeting}
})()
