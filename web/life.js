// Independent of the network's ownership estimate. Only the player ends the game.
const Life=(()=>{
  function near(i,n){
    const a=[]
    if(i>=n)a.push(i-n)
    if(i%n)a.push(i-1)
    if(i%n<n-1)a.push(i+1)
    if(i<n*n-n)a.push(i+n)
    return a
  }
  // A region joins empty points AND opponent stones. Splitting it at the
  // opponent stones would count some single eyes as two.
  function region(b,start,wall,seen=new Set(),limit=Infinity){
    const area=[start],rim=new Set(),n=Math.sqrt(b.length)
    seen.add(start)
    for(const p of area)for(const q of near(p,n)){
      if(b[q]===wall)rim.add(q)
      else if(!seen.has(q)){seen.add(q);area.push(q);if(area.length>limit)return {area,rim}}
    }
    return {area,rim}
  }
  function chains(F,b,h=[b]){
    const all=[],index=[]
    for(let i=0;i<b.length;i++)if(b[i]&&!index[i]){
      const c={at:i,color:b[i],...F.group(b,i),alive:true,eyes:[]}
      all.push(c)
      for(const p of c.stones)index[p]=c
    }
    // Benson fixed point. A candidate eye is vital to a chain only if
    // every empty point in it is a liberty of that very chain.
    for(const color of [1,2]){
      const seen=new Set()
      for(let i=0;i<b.length;i++)if(!b[i]&&!seen.has(i)){
        const {area,rim}=region(b,i,color,seen)
        const empty=area.filter(p=>!b[p]),border=[...new Set([...rim].map(p=>index[p]))]
        for(const c of border)if(empty.length<=c.libs.length&&empty.every(p=>c.libs.includes(p)))
          c.eyes.push({empty,border})
      }
    }
    let changed
    do{
      changed=false
      for(const c of all)if(c.alive){
        c.eyes=c.eyes.filter(e=>e.border.every(d=>d.alive))
        if(c.eyes.length<2){c.alive=false;changed=true}
      }
    }while(changed)
    for(const c of all){
      c.eyes=c.alive?c.eyes.map(e=>e.empty):[]
      if(c.libs.length!==1)continue
      const p=c.libs[0],r=F.play(b,p,3-c.color,h)
      if(r.reason==='ko')c.guard='ko'
      else if(r.ok){
        const put=F.group(r.board,p)
        if(put.libs.length===1)c.guard=r.captured.length===1&&put.stones.length===1?'ko':'snap'
        else c.take=p
      }
    }
    // Two shared liberties, or one eye each and a shared liberty. If each
    // first fill can be punished immediately, flag for review, not as alive.
    const pairs=all.filter(c=>!c.alive&&c.libs.length===2)
    function punish(c,p){
      const r=F.play(b,p,c.color,h),q=c.libs.find(x=>x!==p)
      if(!r.ok||r.captured.length)return false
      const t=F.play(r.board,q,3-c.color,[...h,r.board])
      return t.ok&&t.captured.includes(c.at)&&t.captured.includes(p)&&F.group(t.board,q).libs.length>1
    }
    for(const c of pairs)if(c.color===1)for(const d of pairs)if(d.color===2){
      const common=c.libs.filter(p=>d.libs.includes(p))
      if(!common.length||!common.every(p=>punish(c,p)&&punish(d,p)))continue
      if(common.length===1&&![c,d].every(x=>near(x.libs.find(p=>p!==common[0]),Math.sqrt(b.length)).every(p=>index[p]===x)))continue
      c.guard=d.guard='shared'
    }
    return all
  }
  // Share a small budget across ALL selected groups. A timeout in a
  // sealed fight calls for review, not an automatic dead stone.
  function check(F,g,all,dead){
    const marked=new Set(Array.isArray(dead)?dead:[])
    const pending=all.filter(c=>!c.alive&&!c.guard&&c.stones.some(p=>marked.has(p)))
    for(const c of pending)if(!c.checked){
      const {branches}=solve(F,g,c.at,Math.floor(800/pending.length),all)
      c.checked=true
      if(!branches)continue
      c.guard=branches.map(x=>x.why).find(k=>['ko','snap','limit','pass'].includes(k))
      if(!c.guard&&branches.some(x=>x.state==='live'))c.guard='reply'
    }
    return pending.filter(c=>!c.guard)
  }
  function suggest(F,g,dead){
    delete g.reviewGroups
    if(!Array.isArray(dead)||!dead.length){g.proposal=[];return []}
    const groups=chains(F,g.h.at(-1),g.h),safe=check(F,g,groups,dead)
    // Remember where the engine and local checks differed, even when the
    // player later toggles a string. Store one canonical point per string.
    const initial=new Set(dead)
    const held=groups.filter(c=>!safe.includes(c)&&c.stones.some(p=>initial.has(p)))
    if(held.length)g.reviewGroups=held.map(c=>c.at)
    g.proposal=safe.flatMap(c=>c.stones)
    return g.proposal.slice()
  }

  // Closed fights only. The wall has two vital regions outside the fight.
  // We prove capture of the original string or two solid eyes, never general
  // territory or a game's result. Each side may also decline to play locally.
  function solve(F,g,at,limit=1400,all=chains(F,g.h.at(-1),g.h),until=Infinity){
    const h=g.h.slice(),b=h.at(-1),n=Math.sqrt(b.length),color=b[at],foe=3-color
    const unknown=why=>({state:'unknown',why})
    if(!color)return unknown('empty')
    const target=all.find(c=>c.stones.includes(at))
    if(target.alive)return {state:'alive',eyes:target.eyes}
    if(target.guard)return unknown(target.guard)
    function open(why){
      if(target.take===undefined)return unknown(why)
      return {state:'unknown',branches:[1,2].map(first=>first===foe?
        {first,state:'take',line:[target.take]}:{first,...unknown(why)})}
    }
    const {area,rim}=region(b,at,foe,undefined,32)
    if(!rim.size||area.length>32||area.filter(p=>!b[p]).length>6)return open('size')
    for(const c of all)if(c.stones.some(p=>rim.has(p))&&c.eyes.filter(e=>!area.includes(e[0])).length<2)
      return open('wall')
    // Superko depends on the path. Reuse a proof only if no position
    // it needs (including all opponent replies) occurred on this path.
    // The outside of the sealed region and the original history are fixed.
    const memo=new Map(),trail=[],code=b=>area.map(p=>b[p]).join('')
    let left
    function visit(turn,depth,passed){
      if(until!==Infinity&&(limit-left)%16===0&&performance.now()>=until)left=0
      if(--left<0||depth===0)return unknown('limit')
      const board=h.at(-1),tag=code(board)+turn+Number(passed)+depth
      const old=memo.get(tag)
      if(old&&!trail.some(x=>old.need.has(x)))return old
      const save=(line,need)=>memo.set(tag,{...line,need}).get(tag)
      const union=new Set(),{stones,libs}=F.group(board,at)
      if(libs.filter(p=>near(p,n).every(q=>stones.includes(q))).length>=2)
        return {state:'live',line:[]}
      const want=turn===color?'live':'take'
      let delay,unsure
      const choices=area.filter(p=>!board[p])
      const degree=p=>near(p,n).filter(q=>!board[q]).length
      choices.sort((u,v)=>degree(v)-degree(u))
      if(turn===foe&&libs.length===1)choices.unshift(...choices.splice(choices.indexOf(libs[0]),1))
      choices.push(-1)
      for(const p of choices){
        if(left<0)return unknown('limit')
        if(p===-1&&passed){unsure??=unknown('pass');continue}
        const r=F.play(board,p,turn,h)
        if(!r.ok){
          if(r.reason==='ko')unsure=unknown('ko')
          continue
        }
        if(r.captured.length){
          const put=F.group(r.board,p)
          const ko=put.stones.length===1&&r.captured.length===1
          if(put.libs.length===1&&(ko||!r.board[at])){
            unsure=unknown(ko?'ko':'snap')
            continue
          }
        }
        let result
        if(!r.board[at])result={state:'take',line:[]}
        else{
          trail.push(code(board));h.push(r.board)
          result=visit(3-turn,depth-1,p===-1)
          h.pop();trail.pop()
        }
        if(result.state==='unknown'){unsure??=result;continue}
        const line={state:result.state,line:[p,...result.line]}
        const need=new Set(result.need)
        if(p>=0)need.add(code(r.board))
        if(line.state===want)return save(line,need)
        for(const x of need)union.add(x)
        if(!delay||p!==-1&&delay.line.length<line.line.length)delay=line
      }
      return unsure||save(delay,union)
    }
    const branches=[1,2].map(first=>{
      left=limit
      const {need,...answer}=visit(first,32,false)
      return {first,...answer}
    })
    const [a,d]=branches.map(x=>x.state)
    return {state:a===d?a:[a,d].includes('unknown')?'unknown':'first',branches}
  }

  const command=(label,key,cls='minor',attrs='')=>btn(label,'','life:'+key,cls,attrs)
  const points=s=>'黑 '+s.black+'　白 '+s.white
  function summary(g){
    const s=F.score(boardNow(g),g.dead)
    return '<div class="lifeBrief"><b class="gold">'+points(s)+'</b><br>'+(busy?'正在估算死子…':
      '已贴目 · 红叉 '+s.dead.length+' 子<br>'+(g.reviewGroups?.length?g.reviewGroups.length+' 串有分歧，请核对':'点棋子切换整串<span>，核对结果可看死活</span>'))+'</div>'
  }

  let panel
  const ready=()=>screen==='game'&&game?.status==='count'&&!busy&&!game.finished
  const name=c=>colorName(c.color)+' '+F.coord(game.n,c.at)+' · '+c.stones.length+' 子'
  function confirm(){
    if(!ready())return
    const b=boardNow(game)
    const groups=chains(F,b,game.h),held=groups.filter(c=>game.reviewGroups?.includes(c.at))
    panel={b,groups,held,tab:held.length?'held':game.dead.length?'marked':'all'}
    list()
  }
  // Compare both readings of the disputed strings only. All unrelated
  // manual edits must be identical. Neither calculation changes the board.
  function contrast(){
    const {held,b}=panel
    const disputed=new Set(held.flatMap(c=>c.stones))
    const rest=game.dead.filter(i=>!disputed.has(i))
    const keep=F.score(b,rest),take=F.score(b,[...rest,...disputed])
    const lead=s=>colorName(s.winner)+'领先 '+s.margin+' 目'
    return '<p class="lifeCompare">引擎建议取下这 '+held.length+' 串，局部检查有不同意见。<br>'+
      '全保留，'+lead(keep)+'。全取下，'+lead(take)+'。'+
      (keep.winner!==take.winner?'<br><b class="gold">两种标法会改变胜负。</b>':'')+'</p>'
  }
  function list(focus=-1){
    const {b,groups,held,tab}=panel,s=F.score(b,game.dead),dead=new Set(s.dead)
    check(F,game,groups,[...s.dead,...held.map(c=>c.at)])
    const out=groups.filter(c=>dead.has(c.at)),conflict=out.some(c=>c.alive||c.guard)
    const removed=color=>s.dead.filter(i=>b[i]===color).length
    const tabs=(t,k)=>command(t,k,'','aria-pressed="'+(tab===k)+'"')
    const proposed=Array.isArray(game.proposal),neutral=s.owner.filter(x=>!x).length
    const text=(tab==='all'?groups:tab==='held'?held:out).map(c=>{
      const marked=dead.has(c.at),flag=c.alive?'两眼可活':{ko:'核对劫争',shared:'核对双活',snap:'可能反提',reply:'有做活变化',limit:'试算未尽',pass:'尚未定型'}[c.guard]||
        (game.proposal?.includes(c.at)?'原建议取下':'待核对')
      const title='<span>'+name(c)+'<small>'+(marked?'已标死':'保留')+' · '+flag+'</small></span>'+icon('eye')
      return '<div>'+command(title,'view:'+c.at,'lifeRead','aria-label="'+name(c)+'，查看死活"')+
        command(marked?'保留':'标死','toggle:'+c.at,'minor','aria-label="'+(marked?'保留':'标死')+name(c)+'"')+'</div>'
    }).join('')
    const restore=proposed?command('恢复建议','restore','link'):''
    modal('核对死子','<div class="lifeScore"><strong>'+points(s)+'</strong><b>'+colorName(s.winner)+'暂胜 '+s.margin+' 目</b></div>'+
      '<small>白含贴目 7.5。标死黑 '+removed(1)+' 子、白 '+removed(2)+' 子。'+(neutral?'另有 '+neutral+' 点未归属。':'')+'</small>'+
      '<div class="lifeTabs">'+(held.length?tabs('分歧 '+held.length,'held'):'')+tabs('已标死 '+out.length,'marked')+tabs('全部 '+groups.length,'all')+restore+'</div>'+
      (tab==='held'?contrast():'')+
      '<div class="lifeList">'+(text||'<small>'+(groups.length?'未标死子。选「全部」可以逐串查看。':'棋盘上还没有落子。')+'</small>')+'</div>'+
      '<p class="'+(conflict?'gold':'')+'">'+(conflict?'可活或有争议的棋被标死，请先核对。':proposed?'点棋串看死活。引擎标记仅供参考，双活、劫争或边界未定时建议续弈。':'本局没有自动建议。请点棋串逐一核对，或回棋盘手动标记。')+'</p>'+
      '<div class="row">'+command('续弈','resume')+btn('回棋盘','','close','minor')+command('确认终局','end','primary')+'</div>','lifeCheck')
    const a=sheet.querySelector('[data-act="life:view:'+focus+'"]')
    if(a)a.focus()
  }
  const help={
    size:'范围较大或仍可向外出头。',wall:'外围棋块还没有两处独立的眼位保障。',
    shared:'双方共气，谁先填都可能被提。请核对双活。',
    ko:'有劫争或同形限制。',snap:'提子后可能被反提。',limit:'超过本次试算范围。',pass:'双方都在局部停手，结果未定。'
  }
  function view(c){
    const proof=solve(F,game,c.at,1400,undefined,performance.now()+35)
    const choose=proof.branches?.map(r=>command(colorName(r.first)+'先', 'first:'+r.first,'minor')).join('')
    panel.c=c;panel.proof=proof
    modal('局部死活','<div class="ownershipGrid">'+boardHTML('lifeBoard')+
      '<div class="ownershipCard"><h3>'+name(c)+' · '+c.libs.length+' 气</h3>'+
      (choose?'<div class="row">'+choose+'</div>':'')+
      '<div id="lifeNote" aria-live="polite"></div><div id="lifeSteps" class="row"></div>'+
      '<small>橙圈标出所选棋串，试算不改原局。</small>'+
      '<div class="row">'+command('回核对','back','primary')+'</div></div></div>','ownershipDialog lifeStudy')
    const canvas=$('#lifeBoard')
    canvas.setAttribute('aria-label',name(c)+'的局部死活')
    canvas.removeAttribute('tabindex')
    const first=whoTurn(game),known=proof.branches?.find(x=>x.line?.length)
    draw(proof.branches?.[first-1].line?first:known?.first||first,0)
  }
  function draw(first,step){
    const {b,c,proof}=panel
    const branch=proof.branches?.find(x=>x.first===first),line=branch?.line||[]
    if(step<0||step>line.length)return
    let desc='',trace=''
    if(proof.state==='alive'){
      desc='这串有两个独立眼区。即使连续停手也不会被提。'
      trace='眼区各标一点 '+proof.eyes.slice(0,2).map((e,i)=>'AB'[i]+' '+F.coord(game.n,e[0])).join('　')
    }else if(!line.length)desc=help[branch?.why||proof.why]+'这串暂不判断。'
    else{
      desc='若'+colorName(first)+'先，'+(branch.state==='live'?colorName(c.color)+'棋可做出两眼。':colorName(3-c.color)+'可提掉这串'+colorName(c.color)+'子。')
      trace=step?'第 '+step+' 手 · '+colorName(step%2?first:3-first)+' '+(line[step-1]<0?'局部脱先':F.coord(game.n,line[step-1])):'原局面 · 示例变化 '+line.length+' 手'
    }
    const numbers={},h=game.h.slice()
    for(let i=0;i<step;i++){
      const p=line[i],r=F.play(h.at(-1),p,i%2?3-first:first,h)
      if(!r.ok)return list(c.at)
      if(p>=0)numbers[p]=i+1
      r.captured.forEach(x=>delete numbers[x]);h.push(r.board)
    }
    panel.first=first
    for(const el of sheet.querySelectorAll('[data-act^="life:first:"]'))
      el.setAttribute('aria-pressed',String(el.dataset.act==='life:first:'+first))
    const status=$('#lifeNote'),buttons=$('#lifeSteps')
    status.innerHTML='<p>'+desc+'</p><small class="gold">'+trace+'</small>'
    const key=buttons.querySelector(':focus-visible')
    buttons.hidden=!line.length
    buttons.innerHTML=line.length?command('上一手','step:'+(step-1),'minor',step?'':'disabled')+
      command('下一手','step:'+(step+1),'minor',step<line.length?'':'disabled'):''
    if(key)([...buttons.children].find(x=>x.textContent===key.textContent&&!x.disabled)||buttons.querySelector(':enabled'))?.focus()
    boardDraw($('#lifeBoard'),h.at(-1),{coords:true,nums:numbers,selected:c.stones.filter(x=>h.at(-1)[x]===c.color),
      candidates:proof.eyes?.slice(0,2).map(e=>({move:e[0]}))})
  }
  function action(k,v){
    if(!ready()||!sheet.open||panel?.b!==boardNow(game))return
    const {groups,b}=panel
    const c=groups.find(x=>x.at===+v)
    if(k==='resume'){closeModal();panel=null;return dispatch('keep')}
    if(k==='view'&&c)return view(c)
    if(k==='back')return list(panel.c.at)
    if(k==='first')return draw(+v,0)
    if(k==='step')return draw(panel.first,+v)
    if(k==='toggle'&&c){
      game.dead=game.dead.includes(c.at)?game.dead.filter(p=>!c.stones.includes(p)):game.dead.concat(c.stones)
      saveSlot();update();return list(c.at)
    }
    if(k==='marked'||k==='all'||k==='held'&&panel.held.length){panel.tab=k;return list()}
    if(k==='restore'&&Array.isArray(game.proposal)){
      const held=game.reviewGroups||[]
      game.dead=suggest(F,game,game.proposal)
      // A new, stricter check can withhold more strings, never silently
      // promote one that had been withheld before the manual edit.
      if(held.length)game.reviewGroups=[...new Set([...held,...(game.reviewGroups||[])])]
      panel.held=groups.filter(x=>game.reviewGroups?.includes(x.at))
      saveSlot();update();return list()
    }
    if(k==='end'){
      const risk=groups.some(x=>(x.alive||x.guard)&&game.dead.includes(x.at))
      if(risk||panel.held.length){
        const score=F.score(b,game.dead)
        return modal('请再核对死子',(panel.held.length?contrast():'')+
          '<p>'+(risk?'有可活或待核对的棋被标死。':'')+'按当前标记，'+colorName(score.winner)+'胜 '+score.margin+' 目。</p>'+
          '<div class="row">'+command('重新核对',risk?'marked':'held','primary')+command('仍按标记结算','force')+'</div>')
      }
    }
    if(k==='end'||k==='force'){
      game.dead=F.score(b,game.dead).dead
      delete game.proposal;delete game.reviewGroups
      panel=null;closeModal();scoreFinal()
    }
  }
  return {chains,suggest,solve,summary,confirm,action}
})()
if(typeof module!=='undefined')module.exports=Life
