// Original nine-line teaching position. Build every position by legal moves
// from an empty board, including the surrounding walls and distant stones.
const F=require('../../rules/fullgo.js')
function play(g,i){
  const r=F.play(g.h.at(-1),i,1+g.moves.length%2,g.h)
  if(!r.ok)throw Error('Illegal exercise '+F.coord(g.n,i)+' '+r.reason)
  g.moves.push(i)
  g.h.push(r.board)
  g.loss.push(r.captured)
}
function example(sequence,{n=9,sym=0,side=1,shape='three',inset=0}={}){
  const g={n,mode:'go',h:[F.empty(n)],moves:[],loss:[]}
  const point=(x,y)=>{
    if(sym&1)x=n-1-x
    if(sym&2)y=n-1-y
    if(sym&4)[x,y]=[y,x]
    return y*n+x
  }
  const P=(x,y)=>point(x,y+inset)
  const core=[P(3,2),P(4,2)]
  if(shape!=='two')core.push(P(3,3))
  const rim=[P(2,2),P(5,2),P(2,3),P(4,3),P(5,3),P(1,2),P(6,2)]
  if(shape==='three'||shape==='blocked'||shape==='oneSide')rim.push(P(3,4))
  if(shape==='two')rim.push(P(3,3))
  if(shape==='blocked')rim.push(P(2,0))
  if(shape==='oneSide')rim.splice(1,1)
  const far=[[2,n-3],[n-3,n-3],[2,n-4],[n-3,n-4],[4,n-3],[5,n-2]]
  // Neither a setup node nor an artificial pass is needed to get the right turn.
  for(let i=0;i<rim.length;i++){
    if(side===2)play(g,rim[i])
    if(side===1||i<rim.length-1)play(g,core[i]??point(...far[i-core.length]))
    if(side===1)play(g,rim[i])
  }
  const spots={a:P(2,1),b:P(5,1),m:P(1,1),n:P(6,1),u:P(3,1),v:P(4,1),
    d:P(2,0),e:P(5,0),s:P(3,0),t:P(4,0),l:P(1,0),r:P(6,0),x:point(n-1,n-2),y:point(n-2,n-2),'-':-1}
  const start=g.moves.length+1
  for(const key of sequence)play(g,spots[key])
  return {g,start,spots,anchor:core[0]}
}
module.exports={example,play}
