// Local tactics, never a judgement about the move or the life of the group.
// g.h[ply] is the board AFTER the triggering atari or throw-in. No lookahead.
const Chase=(()=>{
  // Resolve equal-length lines in an orientation fixed by the prefix, never
  // by absolute board coordinates or a move later in the record.
  const frames=new Map()
  function frame(g,ply){
    const n=g.n
    if(!frames.has(n)){
      const neighbors=Array.from({length:n*n},(_,i)=>[
        i>=n?i-n:-1,i%n?i-1:-1,(i+1)%n?i+1:-1,i+n<n*n?i+n:-1
      ].filter(x=>x>=0))
      frames.set(n,Array.from({length:8},(_,m)=>{
        const index=neighbors.map((_,i)=>{
          let x=i%n,y=Math.floor(i/n)
          if(m&1)[x,y]=[y,x]
          return (m&2?n-1-x:x)+n*(m&4?n-1-y:y)
        })
        const order=(a,b)=>index[a]-index[b]
        return {index,order,adj:neighbors.map(row=>row.slice().sort(order))}
      }))
    }
    let choices=frames.get(n)
    for(let k=0;k<ply&&choices.length>1;k++){
      const p=g.moves[k]
      if(!Number.isInteger(p)||p<0||p>=n*n)continue
      const low=Math.min(...choices.map(t=>t.index[p]))
      choices=choices.filter(t=>t.index[p]===low)
    }
    if(choices.length>1&&g.h[0].some(Boolean)){
      // The full game starts empty. A composed study may have setup stones.
      const key=t=>{
        const seq=[]
        for(const [p,c] of g.h[0].entries())seq[t.index[p]]=c===0?0:c===2-ply%2?1:2
        return seq.join('')
      }
      choices=choices.slice().sort((a,b)=>key(a).localeCompare(key(b)))
    }
    return choices[0]
  }
  const color=c=>c===1?'黑':'白'
  function ko(F,r,i){
    if(r.captured.length!==1)return false
    const g=F.group(r.board,i)
    return g.stones.length===1&&g.libs.length===1
  }

  // Defend a string in atari by extending or capturing ANY adjacent attacker.
  function replies(F,b,q,s,{adj,order}){
    const moves=new Set(),seen=new Set()
    for(const i of s.stones)for(const x of adj[i])if(b[x]===3-b[q]&&!seen.has(x)){
      const g=F.group(b,x)
      for(const stone of g.stones)seen.add(stone)
      if(g.libs.length===1)moves.add(g.libs[0])
    }
    // Prefer an available countercapture over running into an artificial chase.
    moves.delete(s.libs[0])
    return [...[...moves].sort(order),s.libs[0]]
  }
  function take(F,h,q,i){
    const b=h.at(-1),r=F.play(b,i,3-b[q],h)
    if(r.ok&&!r.board[q]&&F.group(r.board,i).libs.length>=2)return r
  }

  // A conditional snapback. The single sacrifice can be the move just played
  // or a stone offered earlier whose capturer has just lost a liberty.
  function snapbacks(F,h,ply,x,n,{adj}){
    const b=h.at(-1),a=b[x],points=new Set([x]),out=[]
    for(const t of adj[x]){
      const holes=b[t]===3-a?F.group(b,t).libs:!b[t]?[t]:[]
      if(holes.length===1)for(const y of adj[holes[0]])if(b[y]===a)points.add(y)
    }
    for(const y of points){
      const s=F.group(b,y)
      if(s.stones.length!==1||s.libs.length!==1)continue
      const i=s.libs[0],p=F.play(b,i,3-a,h)
      if(!p.ok||p.captured.length!==1||p.captured[0]!==y)continue
      const t=F.group(p.board,i)
      if(t.stones.length<2||t.libs.length!==1||t.libs[0]!==y)continue
      const r=take(F,[...h,p.board],i,y)
      if(!r||r.captured.length!==t.stones.length)continue
      const target=adj[i].find(j=>b[j]===3-a)
      out.push({kind:'snapback',ply,target,sacrifice:y,line:[i,y],title:'倒扑',
        detail:'若'+color(3-a)+'在 '+F.coord(n,i)+' 提一子，'+color(a)+'可在 '+F.coord(n,y)+' 回提 '+t.stones.length+' 子。对方也可以不提。'})
    }
    return out
  }
  function connect(F,h,ply,q,s,view){
    const {adj}=view
    const b=h.at(-1),c=b[q],i=s.libs[0]
    if(!adj[i].some(j=>b[j]===c&&!s.stones.includes(j)))return
    const p=F.play(b,i,c,h)
    if(!p.ok||p.captured.length)return
    const g=F.group(p.board,q),j=g.libs[0]
    if(g.libs.length!==1||!take(F,h,q,i))return
    // A double atari may allow just one of the two sides to capture out.
    // Don't collapse that difference into a lesson about the whole group.
    const seen=new Set()
    for(const t of adj[i])if(b[t]===c&&!seen.has(t)){
      const side=F.group(b,t)
      for(const x of side.stones)seen.add(x)
      if(side.libs.length!==1)continue
      for(const m of replies(F,b,t,side,view))if(m!==i){
        const alt=F.play(b,m,c,h)
        if(alt.ok||alt.reason==='ko')return
      }
    }
    const r=take(F,[...h,p.board],q,j)
    if(!r||r.captured.length!==g.stones.length)return
    return {kind:'connect',ply,target:q,line:[i,j],title:'接不归',
      detail:color(c)+'若把两边接上，整串仍只有一气，'+color(3-c)+'下一手能提掉 '+g.stones.length+' 子。'}
  }

  // Minimax for continuous atari only. A failed proof is NOT an escape.
  // The defender must get to three liberties against every legal chase.
  function solve(F,h,q,view){
    const c=h.at(-1)[q]
    let budget=360
    function read(attack,depth){
      if(--budget<0||depth>80)return
      const b=h.at(-1),s=F.group(b,q),n=s.libs.length
      if(n>=3)return {caught:false,line:[],libs:n}
      if(attack&&n===1){
        if(take(F,h,q,s.libs[0]))return {caught:true,line:[s.libs[0]]}
        return
      }
      if(!attack&&(n!==1||!take(F,h,q,s.libs[0])))return
      const moves=attack?s.libs.sort(view.order):replies(F,b,q,s,view)
      let uncertain=false,best,longest
      for(const i of moves){
        const p=F.play(b,i,attack?3-c:c,h)
        if(!p.ok){
          if(p.reason==='ko')uncertain=true
          continue
        }
        if(ko(F,p,i)){uncertain=true;continue}
        h.push(p.board)
        const tail=read(!attack,depth+1)
        h.pop()
        if(!tail){uncertain=true;continue}
        const result={...tail,line:[i,...tail.line]}
        if(result.caught===attack){
          if(!best||result.line.length<best.line.length)best=result
          if(best.line.length===(attack?3:1))return best
        }else if(!longest||result.line.length>longest.line.length)longest=result
      }
      if(best)return best
      if(uncertain)return
      if(!longest&&!attack)return {caught:true,line:[-1,s.libs[0]]}
      return longest
    }
    return read(false,0)
  }

  // Require visible stairs in the variation. Exclude short ataris, serial
  // connections and chases that depend on intervening captures.
  function stairs(F,h,q,res,adj){
    if(!res||res.line.length<6)return false
    const {line,caught}=res,c=h.at(-1)[q],path=h.slice()
    let last,step,turn=false
    for(let k=0;k<line.length;k++){
      const b=path.at(-1),i=line[k],final=k===line.length-1
      const r=F.play(b,i,k%2?3-c:c,path)
      if(!r.ok)return false
      if(final){
        if(caught)return turn&&!r.board[q]
        return turn&&F.group(r.board,q).libs.length>=3
      }
      if(r.captured.length)return false
      if(k%2===0){
        if(i===-1){
          if(!caught||k!==line.length-2)return false
          path.push(r.board)
          continue
        }
        if(last!==undefined){
          if(!adj[last].includes(i))return false
          if(step&&Math.abs(i-last)!==Math.abs(step))turn=true
          step=i-last
        }
        if(F.group(r.board,q).stones.length!==F.group(b,q).stones.length+1)return false
        last=i
      }
      path.push(r.board)
    }
    return false
  }

  // A breaker must change the reading, not merely lie in a diagonal band.
  // Replay the full intervening sequence with one earlier move replaced by a
  // pass. Reject any illegal move or any other change to those positions.
  function findBreaker(F,g,h,ply,q,res,view){
    const {adj}=view
    const b=h.at(-1),n=g.n,near=new Set(),target=F.group(b,q).stones
    const distance=(x,y)=>Math.abs(x%n-y%n)+Math.abs(Math.floor(x/n)-Math.floor(y/n))
    for(const x of res.line.slice(-4).reverse())for(const i of adj[x]){
      near.add(i)
      for(const j of adj[i])near.add(j)
    }
    let tries=0
    for(const y of near)if(b[y]===b[q]&&target.every(q=>distance(y,q)>=3)){
      let k=ply
      while(k>0&&g.moves[k-1]!==y)k--
      if(!k||g.moves[k-2]===-1||g.moves[k]===-1)continue
      if(++tries>4)break
      const path=h.slice(0,k)
      for(let j=k;j<=ply;j++){
        const r=F.play(path.at(-1),j===k?-1:g.moves[j-1],2-j%2,path)
        if(!r.ok||r.board.some((v,i)=>v!==(i===y?0:h[j][i])))break
        path.push(r.board)
      }
      if(path.length!==ply+1)continue
      const alt=solve(F,path,q,view)
      if(alt?.caught&&stairs(F,path,q,alt,adj))return {breaker:y,breakerPly:k,without:alt.line}
    }
  }
  function at(F,g,ply){
    if(!Number.isInteger(ply)||ply<1||!g?.moves||!g.h?.[ply]||!g.h[ply-1]||g.mode&&g.mode!=='go')return []
    const n=g.n,x=g.moves[ply-1],b=g.h[ply],a=2-ply%2
    if(!Number.isInteger(n)||n<2||n>19||!g.h[0]||!Number.isInteger(x)||x<0||b[x]!==a||b.length!==n*n)return []
    const h=g.h.slice(0,ply)
    const move=F.play(h[ply-1],x,a,h)
    if(!move.ok||move.captured.length||move.board.some((v,i)=>v!==b[i]))return []
    h.push(b)
    const view=frame(g,ply),{adj}=view
    const events=snapbacks(F,h,ply,x,n,view),done=new Set()
    if(F.group(b,x).libs.length<2)return events
    for(const q of adj[x])if(b[q]===3-a&&!done.has(q)){
      const s=F.group(b,q)
      for(const i of s.stones)done.add(i)
      if(s.libs.length!==1||F.group(h[ply-1],q).libs.length!==2)continue
      const trapped=connect(F,h,ply,q,s,view)
      if(trapped){
        // A double atari can describe the very same connection from both ends.
        if(!events.some(e=>e.kind==='connect'&&e.line[0]===trapped.line[0]))events.push(trapped)
        continue
      }
      const res=solve(F,h,q,view)
      if(!stairs(F,h,q,res,adj))continue
      const {line,caught,libs}=res
      const extra=caught?null:findBreaker(F,g,h,ply,q,res,view)
      const kind=caught?'ladder':extra?'breaker':'escape'
      const title=caught?'征子':extra?'引征':'征不住'
      const help=extra?'第 '+extra.breakerPly+' 手的 '+F.coord(n,extra.breaker)+' 起了作用。这手若停下，重摆至此就有征吃的办法。':''
      const stop=line.includes(-1)?'已无局部接应，用停一手示意脱先。':''
      const detail=caught?'沿途连续打吃，可以征到这串'+color(3-a)+'子。'+stop+'只看这一串，不计别处得失。':
        color(3-a)+'可增至 '+libs+' 气，连续打吃追不住。'+help+'脱征后仍要看周围死活。'
      events.push({kind,title,detail,ply,target:q,line,...extra})
    }
    return events
  }
  return {at}
})()
if(typeof module!=='undefined')module.exports=Chase
