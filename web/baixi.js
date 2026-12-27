// Local companion journal. No board, nickname or dialogue is sent to the server.
const Baixi=(()=>{
  const policy=whiteTide(F,makeObserver(F,readCorner))
  const active=g=>policy.eligible(g)&&Object.hasOwn(people,g.who)&&comp()===g.who
  const day=()=>new Date().toLocaleDateString('sv-SE')
  // Resolve at event time: resuming a game can seat a different companion.
  const journals={snow:'baixi03',gem:'gem04',deep:'deep04',yan:'yanJournal',ye:'yeJournal',zhou:'zhouJournal'}
  const books=new Map()
  function book(who=comp()){
    const id=journals[who]
    if(!books.has(id))books.set(id,read(id,{}))
    return books.get(id)
  }
  function vacant(who){
    // A storage event from another tab may still be in the queue.
    return !Object.keys(book(who)).length&&!Object.keys(read(journals[who],{})).length
  }
  function replace(who,next){
    const id=journals[who]
    if(!id||!store(id,next))return false
    books.set(id,next)
    return true
  }
  if(typeof window!=='undefined')window.addEventListener('storage',e=>{
    if(!e.key)books.clear()
    else books.delete(e.key.replace('onemove.v1.',''))
  })
  function markOf(p){return {id:p.id,ply:p.moves.length,point:p.moves.at(-1),date:p.date,n:p.n}}
  const marks=b=>b.kept||(b.page?[markOf(b.page)]:[])
  function newEra(g,b,from){
    // v0.5 could clear the journal while leaving an old active game behind.
    const blank=!b.era&&!b.since&&!b.firstEnd&&!b.last&&!b.rounds
    if((g.era||'')!==(b.era||'')||blank&&g.shore){
      if(blank||g.era?.startsWith('archive-'))delete g.shore
      g.memoryFrom=from
      g.era=b.era
      delete g.day
      delete g.josekiRows
    }
  }
  let clock=null
  const write=()=>store(journals[comp()],book())
  const stories={
    ...(typeof menStories==='undefined'?{}:menStories),
    snow:{
      title:'风大，往我这边坐',last:'第二百零一朵浪花',place:'park',art:'baixiStory',
      intro:'她沿着水路旅行，随身只有一册棋谱。前几页写的都是地名。这一页，页眉还空着。',
      start:'观潮亭下，白汐把两只一样的棋罐排在桌上。你揭开第二只，里面空空的。',listen:'凑近听听',
      next:'一阵风从罐口钻出来，吹得她两边的流苏直晃。',
      page:'白汐把第 % 手画进册子，笔尖停在半页纸上。',
      return:'她听见脚步声，收回探出栏杆的尾巴尖。',answer:'两百零一',end:'她立刻回头，海面已经平了。'
    },
    gem:{
      title:'迟到的那颗星',last:'窗台上的双星',place:'bay',art:'gemStory',
      intro:'双星喜欢在屋顶摆棋。每到一个新地方，她就把最舍不得收的一手画进星图。她说，等这些点连起来，就知道怎么回家了。',
      start:'天台上，双星捂着一只眼睛，把你拉到望远镜旁。夜空里只有一颗亮星。',listen:'再等一等',
      next:'风把薄云吹开，旁边果然亮起一个小点。她的耳朵也跟着竖了起来。',
      page:'双星在第 % 手旁边描了两道细线，又把整张纸举起来对着夜空看。',
      return:'天文台还没开灯。隔着玻璃，黑暗里一粉一金，两个小亮点正好挨在一起。',answer:'我也找到了',end:'两点亮光一齐眨了一下。'
    },
    deep:{
      title:'杯子里的小海',last:'咕噜一声',place:'cafe',art:'deepStory',
      intro:'大肥鱼在海边开了一间很小的茶铺，只摆得下一张棋桌。客人问怎么还不开门，她从门后递出一张纸条，上面写着「敲两下，再等我伸个懒腰」。',
      start:'你敲了两下。门开了一条缝，一只蓝瓷杯先探了出来，里面一滴茶都没有。',listen:'把杯子贴近耳朵',
      next:'潮声从小小的杯子里一阵一阵漫出来。她歪着头，像是也在听。',
      page:'她把第 % 手描在纸上，折了条小锦鲤夹在这一页。尾巴尖露在了外面。',
      return:'你拿起上次的蓝瓷杯。没等贴到耳边，一声响亮的咕噜就从桌子那头传来。',answer:'今天的浪好大',end:'她红着脸掰开一块饼干，把大的一半推了过来。'
    }
  }
  const story=()=>stories[comp()]
  const quote=k=>'「'+voiceBook()[k][1]+'」'
  const waiting=()=>!!book().firstEnd&&book().firstEnd!==day()&&!book().waves
  function greeting(){
    if(slot?.who===comp()&&!slot.finished&&slot.moves?.length&&policy.eligible(slot))return 'resume'
    if(!book().last)return 'hello'
    if(comp()==='gem'){
      // "Yesterday's stars" only makes sense on the day after the first story.
      const yesterday=new Date()
      yesterday.setDate(yesterday.getDate()-1)
      if(book().wind&&book().firstEnd===yesterday.toLocaleDateString('sv-SE')&&waiting())return 'bxWaves'
      if(Date.now()-book().last>=14*86400000)return 'bxBack'
    }else if(Date.now()-book().last>=14*86400000)return book().waves?'bxWaves':'bxBack'
    return 'bxFamiliar'
  }
  let greetingTime=null
  function enter(g,key){
    clock=null
    if(active(g))newEra(g,book(),g.moves.length+1)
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
  function surprise(g,profile){
    if(game!==g||screen!=='game'||g.finished||g.status!=='play'||!active(g)||
       opt.quiet||document.hidden||sheet.open)return false
    if(!g.shore.probes.at(-1)?.major&&Date.now()-lastSpeak<3800)return false
    const check=!activeVoice&&Date.now()-lastSpeak>=5500&&
      Joseki.doubt(g,g.moves.length-1,profile,g.shore.probes.at(-1))
    const action=check||policy.surprise(g,!!activeVoice)
    if(!action)return false
    g.shore.spoken.push([action.ply,action.key,action.tag,action.k])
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
    const local=Joseki.read(g,j)
    const check=!!local?.expected
    if((j>=9||check)&&remaining>=1000&&Number.isInteger(r.move)&&r.move>=0&&r.move<g.n*g.n&&point>=0&&
       !document.hidden&&g.shore?.seen.includes(j)){
      const b=g.h[j],next=F.play(b,r.move,3-g.color,g.h)
      if(next.ok){
        const ms=Math.round(Math.max(540,Math.min(1800,budget*42/56)))
        const result=work('judge',{h:[...g.h,next.board],b:next.board,color:g.color,budget:ms}).catch(()=>null)
        forecasts.set(b,{token:serial,level:g.level,move:r.move,ms,result})
      }
    }
    if((!check&&(j<=20||local?.depth>=3))||point<0||r.move<0||document.hidden||opt.quiet||sheet.open||!g.shore?.seen.includes(j))return
    const root=samplesByBoard.get(g.h[j-1]),board=g.h[j],token=serial,level=g.level
    if(!check&&root&&!root.choices?.slice(0,3).some(c=>c.move===point&&c.visits>=3))return
    studyHuman(g,r,remaining,profile=>{
      if(token===serial&&game===g&&g.level===level&&g.h[j]===board&&g.moves.length<=j+1)
        profiles.set(board,profile)
    },check)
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
    if(p?.rank)return
    if(p)probe.easy=p.low>=.3
    const grade=policy.grade(g,j,p,...samples)
    if(grade)probe.grade=grade
    if(celebrate(g)||grade)saveSlot()
  }
  let judging=false,pendingPair=null,budget=1050,lastReply=0
  async function judge(g,replied){
    const j=g.moves.length-Number(replied)
    if(!rankURL||!humanMode(g)||(j<9&&!Joseki.read(g,j)?.expected)||document.hidden||g.moves.slice(j-1).some(m=>m<0))return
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
            // On a cold worker the first search also pays for model setup.
            // Give a missing pre-move root the existing ceiling, without delaying the reply.
            const cold=pos===j-1&&!samplesByBoard.has(g.h[j-2])&&Joseki.read(g,j)?.expected
            const ms=reuse?plan.ms:cold?1800:Math.round(Math.max(540,Math.min(1800,budget*target/56)))
            try{a=reuse?await plan.result:await work('judge',{h:g.h.slice(0,pos+1),b,color:pos%2+1,budget:ms})}
            catch{break} // Optional analysis must never delay a move.
            if(!valid()||a?.backend!=='katago'||!(a.visits>0))break
            budget=ms*56/a.visits
            samplesByBoard.set(b,a)
          }
          samples.push(a)
        }
        if(samples.length===3&&valid()&&policy.assess(g,j,...samples,samplesByBoard.get(g.h[j-2]))){
          if(Date.now()-at<=4000&&!surprise(g,profiles.get(g.h[j])))praise(g,j,samples,valid,at)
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
    const local=Joseki.read(g)
    if(!mine&&g.moves.at(-1)>=0){
      const b=book()
      if(!b.since){
        if(!b.firstEnd&&!b.last&&!b.rounds&&!b.era)b.era=g.id
        b.since=b.firstEnd||day()
        write()
      }
      newEra(g,b,g.moves.length)
      if(!g.day&&!g.shore?.seen.some(j=>j>=(g.memoryFrom||1)&&j%2===g.color%2&&g.moves[j-1]>=0))g.day=day()
      if(Joseki.record(b,g,local))write()
    }
    const action=policy.step(g,mine?g.pulse?.reading:null,{local,book:book(),pulse,thought,blocked,greeting,round:g.shore?.round??book().rounds??0,elapsed:(Date.now()-lastSpeak)/1000})
    if(!pulse)void judge(g,mine)
    if(mine&&pulse&&(surprise(g,pulse.joseki)||celebrate(g)))return
    if(!mine&&g.moves.at(-1)>=0&&(!book().last||book().lastId!==g.id||Date.now()-book().last>300000)){
      book().last=Date.now();book().lastId=g.id;write()
    }
    if(mine&&g.moves.at(-1)<0&&!document.hidden&&!sheet.open&&!opt.quiet&&!activeVoice){say('pass');return}
    if(!action)return
    const speak=()=>{
      g.shore.spoken.push([action.ply,action.key,action.tag,action.k])
      say(action.key)
    }
    if(!activeVoice)return speak()
    // Only the greeting may delay an opening reaction. Don't talk over it or
    // ask which way to block once a reply is already on the board.
    if(!['approach','invade','enclose','joseki'].includes(action.tag))return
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
    if(!personal(g).some(i=>i>=(g.memoryFrom||1))||(g.era||'')!==(book().era||''))return
    book().firstEnd??=day()
    book().rounds=(book().rounds||0)+1
    book().last=Date.now();book().lastId=g.id
    // Match prior sessions, which excluded the first 30 moves.
    const samples=g.shore.probes.filter(a=>a.ply>=Math.max(31,g.memoryFrom||1))
    const source=samples[0]?.source,setting=g.n+'-'+g.level+'-'+source
    if(source&&samples.length>=30&&samples.every(s=>s.source===source&&s.level===String(g.level))){
      const history=(book().recent||[]).filter(h=>h.setting===setting&&h.day!==day())
      const n=history.reduce((sum,h)=>sum+h.n,0),lost=history.reduce((sum,h)=>sum+h.lost,0)
      const current={setting,n:samples.length,lost:samples.filter(a=>a.loss).length,day:day()}
      const today=(book().recent||[]).filter(h=>h.setting===setting&&h.day===day()).concat(current)
      const rate=today.reduce((s,h)=>s+h.lost,0)/today.reduce((s,h)=>s+h.n,0)
      if(history.length>=5&&n>=150&&lost>=5&&rate<=.5*lost/n)g.shore.steady=true
      book().recent=[current,...(book().recent||[])].slice(0,30)
    }
    write()
  }
  const link=()=>btn('<span>'+pal()+'的棋册'+(waiting()?' · '+story().last:'')+'<small id="nextVisit"></small></span>','book','tide:diary','tideEntry')
  function after(g){
    if(!active(g)||!personal(g).length)return ''
    return btn('留一手','book','tide:choose','link tideKeep')
  }
  const pair=(r,i)=>keepable(r,i)&&i>=(r.memoryFrom||1)&&r.moves[i]>=0&&r.shore.seen.includes(i+1)
  function reviewTools(r,i,trying){
    if(trying||!active(r)||!r.finished||!r.shore)return
    const area=$('#asideInfo .analysis')
    const picked=keepable(r,i)
    if(busy||msg||!personal(r).length)return
    const probes=r.shore.probes
    const current=probes.find(a=>a.ply===i)
    area.classList.add('personalReview')
    area.innerHTML=picked?btn('留第 '+i+' 手<span> · '+F.coord(r.n,r.moves[i-1])+'</span>','book','tide:save','link'):probes.length?'':'拖到你想留下的那一手。'
    if(probes.length||pair(r,i)){
      const tag=current?.loss?'值得再摆':current?.grade==='fine'?'妙手':current?.grade==='good'?'好棋':current?.top?'前三候选':''
      const label=pal()+'复盘'+(tag?'<span> · '+tag+'</span>':'')
      area.innerHTML+=btn(label,'eye','tide:report','link')
    }
  }
  function report(r){
    const samples=r.shore.probes
    const top=samples.filter(a=>a.top),loss=samples.filter(a=>a.loss)
    const sources=[...new Set(samples.map(a=>a.source==='browser'?'浏览器轻量 KataGo':'本机 KataGo'))]
    const list=(arr,study)=>arr.map(a=>button('第 '+a.ply+' 手 · '+F.coord(r.n,r.moves[a.ply-1]),(study?'study-':'view-')+a.ply)).join('')
    const i=review.idx
    modal(pal()+'复盘',(pair(r,i)?button('复核第 '+i+' 手 · '+F.coord(r.n,r.moves[i-1]),'check',true)+
      '<p>比较你落子前后和我应手后的局面。这次复核只供参考，不计入棋册统计。</p>':'')+
      (samples.length?'<p>'+sources.join('、')+' 复核了你下的 '+samples.length+' 手，其中 '+top.length+' 手进入前三候选。</p>':'<p>这盘还没有足够的自动复核记录。</p>')+
      '<small>通常从第 9 手起，定式疑点可提前复核。跳过停着和搜索不足的局面。浅搜索仅供参考，快棋可能漏评。</small>'+
      ['fine','good'].map(k=>{
        const picks=samples.filter(a=>a.grade===k)
        return picks.length?'<h3>'+(k==='fine'?'妙手':'好棋')+'</h3><div class="tideList">'+list(picks,false)+'</div>':''
      }).join('')+
      (loss.length?'<h3>值得再摆</h3><p>落子后形势下滑，'+pal()+'应手后差距仍在。点一下，从落子前试下。</p><div class="tideList">'+list(loss,true)+'</div>':'')+
      (top.length?'<h3>前三候选</h3><div class="tideList">'+list(top,false)+'</div>':'')+
      '<div class="row">'+btn('回棋谱','','close','minor')+'</div>')
  }
  function card(title,body,actions,scene='book'){
    const panel={wind:0,book:50,waves:100}[scene]
    const picture=panel==null?'<div class="tideArt" style="background-image:url('+art[scene]+')"><img alt="" src="'+art['key'+comp()]+'"></div>':
      '<div class="tideScene" style="background-image:url('+art[story().art]+');background-position:center '+panel+'%"></div>'
    modal(title,picture+
      '<div class="tideText">'+body+'</div><div class="row">'+actions+'</div>','tideCard')
  }
  const button=(text,k,primary=false)=>btn(text,'','tide:'+k,primary?'primary':'minor')
  const canResume=()=>slot?.who===comp()&&!slot.finished&&slot.moves?.length&&policy.eligible(slot)
  const seat=label=>canResume()?btn('和'+pal()+'续弈','play','continue','primary'):btn(label,'play','setup','primary')
  function trim(g){
    policy.trim(g)
    if(!active(g))return
    newEra(g,book(),g.moves.length+1)
    if(Joseki.trim(book(),g))write()
  }
  function diary(){
    const locked=(name,hint)=>'<div class="tideLocked"><span>'+name+'</span><small>'+hint+'</small></div>'
    const page=book().page
    const mark=page?'第 '+page.moves.length+' 手　'+F.coord(page.n,page.moves.at(-1)):''
    const memory=Joseki.summary(book())
    const lines='<p>'+story().intro+'</p>'+ (memory.length?
      '<p class="gold">记得你下过　'+memory.slice(0,3).map(([name,n])=>name+' · '+n+' 盘').join('　')+'</p>':'')
    const saved=page?'<p class="gold"><span translate="no">'+esc(book().name||'●　○')+'</span>　·　'+esc(mark)+'</p>':''
    const count=book().rounds||0,kept=marks(book()).length
    const entry=btn('<span><b>同行录</b><small>'+(count?'一起下完 '+count+' 盘':'从第一盘开始写')+(kept?'　·　珍藏 '+kept+' 手':'')+'</small></span>'+icon('next'),'history','album:story','tile albumEntry')
    card(pal()+'的棋册',entry+lines+saved+
      '<div class="tideChapters">'+btn('一　'+story().title+icon('next'),'wave','tide:wind','tile')+
      (page?btn('二　这一手，先别收'+icon('next'),'book','tide:open','tile'):locked('二　这一手，先别收','和'+pal()+'下完一盘围棋，点「留一手」保存后开启。'))+
      (waiting()||book().waves?btn('三　'+story().last+icon('next'),'wave','tide:waves','tile'):locked('三　'+story().last,book().firstEnd?'明天再来翻翻棋册。':'和'+pal()+'下完一盘围棋，次日开启。'))+'</div>'+
      '<small>只保存在本浏览器。换设备前，请在「我的棋谱」里备份。'+(book().last||book().wind||kept||count||book().since||book().name?btn('清空棋册','','tide:forget','link'):'')+'</small>',
      seat('开局设置'),story().place)
  }
  function action(k){
    if(k==='choose'&&screen==='game'&&active(game)&&game.finished){
      const target=personal(game).at(-1)
      if(!target)return
      goReplay(pack(game));seek(target)
      if(game.shore.steady&&!opt.quiet)say('bxSteady')
      return
    }
    if(screen==='review'&&active(review.record)&&review.record.finished&&review.record.shore){
      if(k==='report')return report(review.record)
      if(!review.try&&pair(review.record,review.idx)){
        if(k==='check')return checkMove(review.record,review.idx)
        if(k==='before'){closeModal();seek(review.idx-1);return vary()}
      }
      const [op,num]=k.split('-')
      const sample=review.record.shore.probes.find(a=>a.ply===Number(num))
      if(op==='study'&&sample?.loss){
        closeModal();seek(sample.ply-1);vary();say('bxStudy');return
      }
      if(op==='view'&&sample?.top){closeModal();seek(sample.ply);return}
    }
    if(k==='save'&&screen==='review'&&!review.try&&keepable(review.record,review.idx)){
      const r=review.record
      const page={id:r.id,n:r.n,mode:'go',who:r.who,color:r.color,level:r.level,two:false,
        moves:r.moves.slice(0,review.idx),date:r.date,dead:[],status:'play',finished:false}
      const b=book(),entries=marks(b)
      const same=m=>m.id===r.id&&m.ply===review.idx
      const kept=[entries.find(same)||markOf(page),...entries.filter(m=>!same(m))]
      const legacy=b.kept?b.legacy:b.page
      if(!replace(comp(),{...b,legacy,kept,page}))return
      say('bxKeep')
      return card('这一手，先别收','<p>'+story().page.replace('%',review.idx)+'</p><p>'+quote('bxKeep')+'</p><small>已收进「同行录」，现在共珍藏 '+kept.length+' 手。</small>',
        btn('继续复盘','','close','minor')+btn('写一句话','','album:note:0','minor')+button('落个款','sign',true))
    }
    if(k==='sign'){
      say('bxSign')
      return card('落款','<p>'+(typeof menStories!=='undefined'&&Object.hasOwn(menStories,comp())?'他把笔递了过来。':'她把笔递了过来。')+quote('bxSign')+'</p><input id="tideName" maxlength="12" aria-label="棋册落款" placeholder="留空就画一颗黑子" value="'+esc(book().name||'')+'">',button('写好了','signed',true))
    }
    if(k==='signed'){
      book().name=$('#tideName').value.trim().slice(0,12)
      if(write()){say('bxName');card('落款','<p class="gold"><span translate="no">'+esc(book().name||'●')+'</span>　○</p><p>'+quote('bxName')+'</p>',btn('合上棋册','','close','primary'))}
      return
    }
    if(screen!=='cover')return
    if(k==='diary')return diary()
    if(k==='wind'){
      say('bxWind')
      return card(story().title,'<p>'+story().start+'</p><p>'+quote('bxWind')+'</p>',seat('先下棋')+button(story().listen,'listen',true),'wind')
    }
    if(k==='listen'){
      book().wind=true;write();say('bxEmpty')
      return card(story().title,'<p>'+story().next+'</p><p>'+quote('bxEmpty')+'</p>',seat('入座'),'wind')
    }
    if(k==='waves'&&(waiting()||book().waves)){
      say('hello2')
      const line=comp()==='snow'?'「我没等多久。才数了两百朵浪花。」':quote('hello2')
      return card(story().last,'<p>'+story().return+'</p><p>'+line+'</p>',button(story().answer,'reply',true),story().place)
    }
    if(k==='reply'){
      book().waves=true;write();say('bxTrick')
      return card(story().last,'<p>'+story().end+'</p><p>'+quote('bxTrick')+'</p>',
        (book().page?button('重摆那一手','open'):'')+btn('开一盘新的','','setup','primary'),'waves')
    }
    if(k==='open'&&book().page){
      const page=book().page
      goReplay(page,'archive');seek(page.moves.length-1);vary()
      msg='上次你下在 '+F.coord(page.n,page.moves.at(-1))+'。这次换个地方试试？';showReplay()
      return
    }
    if(k==='forget')return modal('清空'+pal()+'的棋册？','<p>将清除定式偏好、落款、全部收藏与留言、相遇记录和对局摘要。我的棋谱与当前存档会保留。</p><div class="row">'+button('取消','diary')+button('确认清空','clear',true)+'</div>')
    if(k==='clear'&&replace(comp(),{era:'restart-'+Date.now().toString(36)}))diary()
  }
  return {...policy,book,marks,replace,vacant,trim,active,enter,replyTime,prepare,move,link,action,reviewTools,after,finish,greeting}
})()
