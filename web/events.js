// Character-neutral facts at the instant a move has landed. No recommendations or future moves.
function makeObserver(F,readCorner){
function observe(g,reading){
  const {n,h,moves,loss}=g,ply=moves.length,point=moves.at(-1),side=ply%2?1:2
  const now=h.at(-1),before=h.at(-2),captured=loss.at(-1)
  const tactic=F.tactics(before,point,side,h.slice(0,-1))
  const corner=readCorner(before,point,side,tactic,g.mode)
  if(corner?.key==='invade33'){
    const previous=g.events?.find(e=>e.side===side&&e.corner?.key==='invade33'&&e.corner.corner!==corner.corner)
    if(previous)corner.previousInvasion={ply:previous.ply,point:previous.point}
  }
  // Old readPlay uses the just-played reply to confirm the preceding move.
  // A confirmed sequence is timestamped here, never backfilled at the earlier move.
  const confirmed=reading?{key:reading.key,label:reading.label,note:reading.note.replaceAll('棋伴',side===1?'黑棋':'白棋'),
    from:ply-1,previous:moves.at(-2)}:null
  const threats=[]
  if(point>=0&&tactic.atari){
    const around=[point-n,point+n]
    if(point%n)around.push(point-1)
    if(point%n<n-1)around.push(point+1)
    for(const adj of around){
      if(now[adj]!==3-side||threats.some(g=>g.stones.includes(adj)))continue
      const group=F.group(now,adj)
      if(group.libs.length===1&&F.group(before,adj).libs.length>1)
        threats.push({stones:group.stones,lib:group.libs[0]})
    }
  }
  // A string can be saved by capturing elsewhere even when filling its last liberty is suicide.
  // Probe legal replies on the current board only. This is not a life-and-death search.
  for(const t of threats)if(t.stones.length>=6){
    t.releases=[]
    for(let j=0;j<now.length;j++)if(!now[j]){
      const r=F.play(now,j,3-side,h)
      if(j===t.lib)t.blocked=r.reason||''
      if(r.ok&&F.group(r.board,t.stones[0]).libs.length>=2)t.releases.push(j)
    }
  }
  const sharedLib=threats.length>=2&&new Set(threats.map(t=>t.lib)).size===1?threats[0].lib:null
  // Count distinct substantial strings joined by this move.
  const connected=[]
  if(point>=0&&tactic.connected){
    const adj=[point-n,point+n]
    if(point%n)adj.push(point-1)
    if(point%n<n-1)adj.push(point+1)
    for(const j of adj){
      if(before[j]!==side||connected.some(chain=>chain.includes(j)))continue
      const chain=F.group(before,j).stones
      if(chain.length>=3)connected.push(chain)
    }
  }
  const lastEvent=g.previousEvent
  const join=lastEvent?.sharedLib===point&&point>=0&&lastEvent.threats.every(t=>F.group(now,point).stones.includes(t.stones[0]))
  return {ply,point,side,captured,corner,confirmed,threats,ko:tactic.ko,sharedLib,join,connected,
    saved:tactic.saved,selfAtari:tactic.selfAtari,atari:tactic.atari}
}
return observe
}
if(typeof module!=='undefined')module.exports={observe:makeObserver(require('../rules/fullgo.js'),require('./corner.js').readCorner)}
