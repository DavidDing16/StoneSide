// The lightweight opponent keeps the board playable when WebAssembly is disabled.
function simple(board,color,history=[],level=2,last) {
  const n=Math.sqrt(board.length),adj=edges(board.length), chains=groups(board)
  const map=Array(board.length)
  for(const g of chains) for(const i of g.stones) map[i]=g
  const total=chains.reduce((r,g)=>r+g.stones.length,0)
  const filled=total/(n*n)
  const begin=filled<0.14
  const own=new Set(), enemy=new Set(), opts=[]
  const passed=(last===undefined?previous(history):last)===-1
  const end=filled>.4 || passed&&filled>.26
  const owner=score(board).owner
  if(end&&!owner.includes(0))return {move:-1,blackWin:null,blackLead:null,ownership:null,visits:0,choices:[],backend:'rules'}
  const axes=n>=13?[3,n-4]:[2,n-3]
  for(let i=0;i<board.length;i++) if(!board[i]){
    let p=play(board,i,color,history)
    if(!p.ok) continue
    const g=collect(p.board,i,adj), liberty=g.libs.length
    if(liberty<2 && !p.captured.length) continue
    own.clear(); enemy.clear()
    for(const t of adj[i]) if(board[t]) (board[t]===color?own:enemy).add(map[t])
    let value=0
    const x=i%n,y=Math.floor(i/n)
    const line=Math.min(x,n-1-x,y,n-1-y)
    const star=axes.includes(x)&&axes.includes(y)
    if(begin) {
      value+=line<2?-5:line<=3?1:0
      if(star) value+=2
      if(n===9&&i===40)value+=2.3
      for(let j=0;j<board.length;j++) if(board[j]){
        const d=Math.abs(j%n-x)+Math.abs(Math.floor(j/n)-y)
        if(d<=1)value-=1.5
        if(d===3&&board[j]!==color)value+=.65
      }
    }
    let tactical=0
    for(const k of own){
      const s=Math.sqrt(k.stones.length)
      if(k.libs.length===1&&liberty>1)tactical+=4.3*s
      else if(k.libs.length===2&&liberty>2)tactical+=.9*s
    }
    for(const k of enemy){
      const s=Math.sqrt(k.stones.length)
      if(k.libs.length===1)tactical+=5*s
      else if(k.libs.length===2&&liberty>1)tactical+=1.4*s
    }
    value+=tactical
    if(liberty<=1)value-=3.5*g.stones.length
    if(own.size>1)value+=1.1
    if(enemy.size>1)value+=1.3
    if(own.size&&enemy.size)value+=1.5
    if(!begin&&line===0)value-=.6
    if(owner[i]===color && (end||adj[i].every(t=>board[t]===color)))value-=5
    if(owner[i]===3-color&&end)value-=4
    if(!owner[i]&&end)value+=2
    if(end&&value<.25)continue
    opts.push({move:i,value:value+(level<=1?2.4:.85)*Math.random()})
  }
  opts.sort((a,b)=>b.value-a.value)
  const move=opts.length?opts[0].move:-1
  return {move,blackWin:null,blackLead:null,ownership:null,visits:0,choices:opts.slice(0,5).map(({move})=>({move,visits:0})),backend:'rules'}
}
