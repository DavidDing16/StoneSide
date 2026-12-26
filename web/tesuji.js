// Only two complete, consecutive edge sequences. A name never implies a kill.
const Tesuji=(()=>{
  // Local coordinates from the first hane, x along the edge, y into the board.
  //    O X X O      X is trying to gain liberties.
  //  m a u v b n    a,b are hane. m,n are outside blocks. u,v connect.
  //    . s t .      s,t are the first-line replies instead of m,n.
  function match(F,g,ply,pair){
    const {n,moves,h}=g
    const first=ply-(pair?4:5) // zero-based index, h[first] is the position BEFORE a
    if(first<0||!h[first]||!h[ply])return
    const a=moves[first],b=moves[first+2]
    if(![a,b].every(i=>Number.isInteger(i)&&i>=0&&i<n*n))return
    const x=a%n,y=Math.floor(a/n),dx=(b%n-x)/3,dy=(Math.floor(b/n)-y)/3
    if(!(Math.abs(dx)===1&&!dy||Math.abs(dy)===1&&!dx))return
    const edge=dx?y:x
    if(edge!==1&&edge!==n-2)return
    const inward=edge===1?1:-1
    const p=(i,j)=>{
      const col=x+i*dx+(dx?0:j*inward),row=y+i*dy+(dy?0:j*inward)
      if(col<0||col>=n||row<0||row>=n)return -1
      return row*n+col
    }
    const u=p(1,0),v=p(2,0),s=p(1,-1),t=p(2,-1),m=p(-1,0),z=p(4,0)
    if(moves[first+1]!==(pair?s:m)||moves[first+3]!==(pair?t:z))return
    if(!pair&&moves[first+4]!==u&&moves[first+4]!==v)return
    const pre=h[first],side=first%2+1,anchor=p(1,1)
    if(pre[anchor]!==side||pre[p(2,1)]!==side||
       pre[p(0,1)]!==3-side||pre[p(3,1)]!==3-side)return
    if([m,a,u,v,b,z,p(0,-1),s,t,p(3,-1)].some(i=>pre[i]!==0))return
    // Recheck the exact prefix, including historical ko. Do not inspect later moves.
    for(let i=0;i<=ply;i++)if(h[i]?.length!==n*n)return
    for(let i=first;i<ply;i++){
      const r=F.play(h[i],moves[i],i%2+1,h.slice(0,i+1))
      if(!r.ok||r.captured.length||r.board.some((c,k)=>c!==h[i+1][k]))return
    }
    const before=F.group(pre,anchor),after=F.group(h[ply],anchor)
    const start=first+1,turn=side===1?'黑':'白',other=side===1?'白':'黑',at=i=>F.coord(n,i)
    if(pair){
      if(F.group(h[ply],s).stones.length!==2||before.libs.length!==after.libs.length)return
      const extra=after.libs.length-2
      const detail=turn+'棋两边扳，'+other+'棋在一路点入 '+at(s)+'，再并到 '+at(t)+'。'+turn+
        '棋原来那串仍有 '+after.libs.length+' 气'+(extra?'，其中 '+extra+' 气在别处':'')+'。还要接着算。'
      return {kind:'butterfly',start,ply,title:'黄莺扑蝶',detail}
    }
    if(before.stones.length!==3||before.libs.length!==2||after.stones.length!==5||after.libs.length!==3)return
    const detail=turn+'棋从两边扳，到 '+at(moves[ply-1])+' 接回时，原先三子的气才从 2 变成 3。对杀结果还要看后续。'
    return {kind:'twoHanes',start,ply,title:'两扳长一气',detail}
  }
  function at(F,g,ply){
    if(!Array.isArray(g?.h)||!Array.isArray(g.moves)||g.pid||g.mode&&g.mode!=='go'||![9,13,19].includes(g.n)||
       !Number.isInteger(ply)||ply<4||ply>g.moves.length)return []
    const row=match(F,g,ply,true)||match(F,g,ply,false)
    return row?[row]:[]
  }
  return {at}
})()
if(typeof module!=='undefined')module.exports=Tesuji
