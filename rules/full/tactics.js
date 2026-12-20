// Tactical observations for character reactions. Counts are stones rather than
// chains. Do not label a played-at ko as a blunder just because it has one liberty.
function tactics(board,i,color,history=[]) {
  const state={captured:0,atari:0,saved:0,atariGroups:0,ko:false,connected:false,
    cut:false,selfAtari:false,invade33:false,ladder:false}
  if(i===-1)return state
  const p=play(board,i,color,history)
  if(!p.ok)return state
  const adj=edges(board.length), n=Math.sqrt(board.length), moveGroup=collect(p.board,i,adj)
  const before=groups(board), old=Array(board.length)
  for(const g of before) for(const j of g.stones) old[j]=g
  state.captured=p.captured.length
  state.ko=p.captured.length===1&&moveGroup.stones.length===1&&moveGroup.libs.length===1
  state.selfAtari=!state.ko&&moveGroup.libs.length===1
  const touch=Array.from(new Set(adj[i].map(j=>old[j]).filter(Boolean)))
  state.connected=touch.filter(g=>g.color===color).length>1
  const foes=touch.filter(g=>g.color!==color&&g.libs.length>1)
  for(const g of before)if(g.color===color&&g.libs.length===1){
    if(collect(p.board,g.stones[0],adj).libs.length>1)state.saved+=g.stones.length
  }
  for(const [index,g] of foes.entries()){
    if(g.libs.length===2){
      state.atari+=g.stones.length
      state.atariGroups++
      const canRun=play(p.board,g.libs.find(t=>t!==i),3-color)
      if(canRun.ok&&collect(canRun.board,g.stones[0],adj).libs.length===2&&
          ladder(board,g,adj,144).moves.includes(i))state.ladder=true
    }
    for(const h of foes.slice(index+1)){
      if(!g.libs.some(t=>t!==i&&h.libs.includes(t)))state.cut=true
    }
  }
  if(n>=9){
    const x=i%n,y=(i/n)|0
    if(Math.min(x,n-1-x)===2&&Math.min(y,n-1-y)===2){
      const star=(y===2?3:n-4)*n+(x===2?3:n-4)
      state.invade33=board[star]===3-color
    }
  }
  return state
}
