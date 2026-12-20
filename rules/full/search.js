// A conservative dead-group proposal for the scoring editor. Engines have no
// power to end a game unilaterally: the UI can offer correction and resumption.
function deadFrom(board,ownership,threshold=.58) {
  const answer=[]
  for(const g of groups(board)){
    const foe=g.color===1?-1:1
    const s=g.stones.reduce((a,k)=>a+foe*ownership[k],0)/g.stones.length
    if(s>=threshold)answer.push(...g.stones)
  }
  return answer
}
function estimate(board) {
  if(!board.some(Boolean)||board.length>361||engine()!=='katago')return []
  const cache=new Map()
  const a=evaluate(board,1,[board],cache,0)
  const b=evaluate(board,2,[board],cache,5)
  return deadFrom(board,a.ownership.map((x,i)=>(x+b.ownership[i])*.5))
}
const clock=()=>typeof performance!=='undefined'?performance.now():Date.now()
function distribution(moves,temp) {
  const peak=moves[0].logit
  let total=0
  for(const p of moves){
    p.prior=Math.exp((p.logit-peak)/temp)
    total+=p.prior
  }
  for(const p of moves)p.prior/=total
  return moves
}
function sample(opts,temp){
  distribution(opts,temp)
  let pick=Math.random()
  for(const p of opts)if((pick-=p.prior)<=0)return p.move
  return opts[0].move
}
// Area scoring does not reward filling settled points. The raw network is
// trained to play out captures, so don't let it chase an already dead stone
// when *all* points are settled and its lead agrees with the scoring editor.
function settled(board,ev,passed) {
  if(board.filter(Boolean).length<.22*board.length)return false
  const s=score(board,deadFrom(board,ev.ownership,.7))
  const decisive=s.margin>1.5*Math.sqrt(board.length)&&(s.black-s.white)*ev.lead>0
  if(!decisive&&Math.abs(s.black-s.white-ev.lead)>Math.max(2.8,Math.sqrt(board.length)*.3))return false
  const min=passed?.64:.82
  for(let k=0;k<board.length;k++){
    if(!s.owner[k]||ev.ownership[k]*(s.owner[k]===1?1:-1)<min)return false
  }
  return true
}
function requestedEnd(board,history,last,ev){
  if(settled(board,ev,last===-1))return true
  if(last!==-1||history.length<4||!same(history[history.length-3],history[history.length-4]))return false
  if(board.filter(Boolean).length<.28*board.length)return false
  // The player has passed on two or more turns. If borders are settled,
  // let them judge the remaining dead stones rather than filling territory.
  const s=score(board,deadFrom(board,ev.ownership))
  const decisive=s.margin>Math.sqrt(board.length)&&(s.black-s.white)*ev.lead>0
  return !s.owner.includes(0)&&(decisive||Math.abs(s.black-s.white-ev.lead)<Math.max(5,s.margin*.25))
}
// A net can recommend passing when it predicts an overwhelming win, even
// though an unresolved chain would leave large regions undecided in area
// scoring. Check against the same two-way estimate used by the editor.
function readyToScore(board,h,last,ev) {
  if(ev.moves.length===1||h.length>board.length*1.65)return true
  if(last!==-1&&h.length<board.length*.4&&board.filter(Boolean).length<board.length*.24)return false
  const s=score(board,estimate(board))
  let unresolved=0
  for(let i=0;i<board.length;i++)if(!s.owner[i])unresolved++
  if(unresolved===0)return true
  // Small residual neutral points can be seki. Never force a capture there.
  return unresolved<=Math.max(2,Math.sqrt(board.length)*.25)
    &&Math.abs(s.black-s.white-ev.lead)<=Math.max(3,.15*s.margin)
}
function node(board,c,last){
  return {board,c,last,children:[],count:0,wins:0,leads:0,utility:0,seen:0,done:false}
}
function choose(p,atRoot){
  const dir=p.c===1?1:-1
  const scale=(atRoot?1.22:1.04)*Math.sqrt(p.count)
  const first=dir*p.utility/p.count-(atRoot?.07:.16)*Math.sqrt(p.seen)
  let action, best=-Infinity
  for(const m of p.moves){
    const ch=m.child
    const q=ch?dir*ch.utility/ch.count:first
    const u=q+scale*m.prior/(1+(ch?ch.count:0))
    if(u>best){best=u;action=m}
    if(!ch)break // policies sorted. Later unexpanded edges cannot improve.
  }
  return action
}
function search(board,color,history,ms,last) {
  history=withCurrent(history,board).slice()
  if(last===undefined)last=previous(history)
  const root=node(board,color,last), cache=new Map()
  const budget=Number.isFinite(ms)?Math.max(0,Math.min(60000,ms)):400
  const n=Math.sqrt(board.length), own=new Float64Array(board.length)
  const start=clock()
  let count=0,netCalls=0,center=0
  const path=[]
  do {
    let p=root
    path.length=0;path.push(p)
    while(p.count&&!p.done){
      const edge=choose(p,p===root)
      if(!edge.child){
        const after=play(p.board,edge.move,p.c,history)
        if(!after.ok)throw Error('棋盘历史不一致')
        const child=node(after.board,3-p.c,edge.move)
        if(edge.move===-1&&p.last===-1){
          child.done=true
          const end=score(p.board,deadFrom(p.board,p.ev.ownership))
          child.ev={win:end.winner===1?1:end.winner===2?0:.5,
            lead:end.black-end.white,ownership:end.owner.map(c=>c===1?1:c===2?-1:0)}
        }
        p.seen+=edge.prior
        edge.child=child
      }
      p=edge.child
      path.push(p); history.push(p.board)
    }
    if(!p.done){
      const ev=evaluate(p.board,p.c,history,cache,Math.floor(Math.random()*8),p.last)
      netCalls++
      if(p===root){
        const stop=requestedEnd(board,history,last,ev)
        if(stop||ev.moves[0].move===-1||last===-1){
          if(!readyToScore(board,history,last,ev)){
            ev.moves=ev.moves.filter(m=>m.move!==-1)
          } else if(stop){
            return {move:-1,blackWin:ev.win,blackLead:ev.lead,ownership:ev.ownership,visits:1,
              choices:[{move:-1,visits:1,probability:1,blackWin:ev.win,blackLead:ev.lead}],backend:'katago'}
          }
        }
      }
      p.ev=ev
      p.moves=distribution(ev.moves,p===root?1.12:1)
      if(p===root)center=ev.lead
    }
    const {win,lead,ownership}=p.ev
    // Search emphasizes winning, with extra resolution on point changes
    // even when either side already has a decisive lead.
    const value=(win-.5)*2+.23*Math.tanh((lead-center)/(.68*n))+.11*Math.tanh(lead/n)
    for(const current of path){
      current.count++;current.wins+=win;current.leads+=lead;current.utility+=value
    }
    for(let i=0;i<own.length;i++)own[i]+=ownership[i]
    history.length-=path.length-1
    count++
    if(count>4000||netCalls>1600||root.moves.length===1&&root.last===-1)break
    if(p.done&&path.length===2&&p.count>=8&&p.count>count*.92)break
    const spent=clock()-start
    if(spent+spent/Math.max(1,netCalls)*.55>=budget)break
  }while(true)
  const sorted=root.moves.slice().sort((a,b)=>(b.child?.count||0)-(a.child?.count||0)||b.prior-a.prior)
  const choices=sorted.slice(0,5).map(p=>({move:p.move,visits:p.child?.count||0,probability:p.prior,
    blackWin:p.child?p.child.wins/p.child.count:null,blackLead:p.child?p.child.leads/p.child.count:null}))
  let move=choices[0].move
  if(move===-1&&!readyToScore(board,history,last,root.ev)){
    const alternative=choices.findIndex(p=>p.move>=0)
    if(alternative>=0){choices.unshift(choices.splice(alternative,1)[0]);move=choices[0].move}
  }
  return {move,blackWin:root.wins/count,blackLead:root.leads/count,ownership:Array.from(own,v=>v/count),
    visits:count,choices,backend:'katago'}
}
function analyze(board,color,history=[],ms=400) {
  if(board.length>361||engine()!=='katago')return simple(board,color,history)
  return search(board,color,history,ms)
}
// In a teaching game, the player can invite an end by passing twice on
// their own turns. One pass alone does not settle an open board. The network
// helps identify settled territory while simple() supplies the moves.
function novice(board,color,history,last){
  const passed=last===-1
  if(passed&&history.length>=4&&same(history[history.length-3],history[history.length-4]))return -1
  const result=simple(board,color,history,0,last)
  const late=history.length>.41*board.length||board.filter(Boolean).length>.38*board.length
  if(!passed&&!late)return result.move
  if(board.length<=361&&engine()==='katago'){
    const ev=evaluate(board,color,history,new Map(),0,last)
    if(result.move===-1||ev.moves[0].move===-1||settled(board,ev,passed)){
      if(readyToScore(board,history,last,ev))return -1
      if(result.move===-1)return ev.moves.find(m=>m.move!==-1)?.move??-1
    }
    if(passed&&late){
      const marked=score(board,deadFrom(board,ev.ownership))
      if(!marked.owner.includes(0)&&Math.abs(marked.black-marked.white-ev.lead)<4&&readyToScore(board,history,last,ev))return -1
    }
    // Avoid a doomed invasion after the opponent has surrounded the whole
    // region. Keep captures and rescues available while there is a fight.
    if(late&&Math.abs(ev.ownership[result.move])>.97){
      const active=result.choices.find(p=>Math.abs(ev.ownership[p.move])<=.9)
      if(active)return active.move
    }
  }
  return result.move
}
function ai(board,color,history=[],level=2,ms=900,last=undefined){
  history=withCurrent(history,board)
  if(last===undefined)last=previous(history)
  if(level===0)return novice(board,color,history,last)
  if(board.length>361||engine()!=='katago')return simple(board,color,history,level,last).move
  if(level===1){
    const ev=evaluate(board,color,history,new Map(),Math.floor(Math.random()*8),last)
    if((ev.moves[0].move===-1||requestedEnd(board,history,last,ev))&&readyToScore(board,history,last,ev))return -1
    // A plausible, beatable sparring partner. No deliberately illegal moves.
    const candidates=ev.moves.filter(m=>m.move!==-1)
    const opts=candidates.filter(m=>m.logit>=candidates[0].logit-5.2).slice(0,16)
    return sample(opts,1.42)
  }
  return search(board,color,history,ms,last).move
}
