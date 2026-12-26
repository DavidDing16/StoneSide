// Bounded, offline capture proofs. The attacker needs one legal witness for
// every legal defender move. A failed search proves nothing about survival.
const assert=require('node:assert/strict')
const F=require('../../rules/fullgo.js'),{example}=require('./examples.cjs'),{game}=require('./cases.cjs')

function position({g,start,anchor},ply){
  const [a,s,b]=g.moves.slice(start-1,start+2),x=(b-a)/3,y=a+x-s
  const u=a+x,v=b-x,d=a-y,e=b-y,m=a-x,n=b+x,l=m-y,r=n-y,t=s+x
  const h=g.h.slice(0,ply+1),side=h.at(-1)[anchor]
  assert.equal(side,1+ply%2)
  assert(g.moves[ply-1]>=0)
  return {h,side,anchor,points:{u,v,d,e,m,n,l,r,s,t}}
}

function solve({h,side,anchor,points},limit,budget=500000){
  const {u,v,d,e,m,n,l,r}=points
  const edge=Object.values(points)
  const order=new Set([...edge,-1,...h[0].keys()])
  const block=new Map([[u,m],[v,n],[d,l],[e,r],[m,u],[n,v],[l,d],[r,e]])
  function visit(history,left){
    const b=history.at(-1),strategy=new Map()
    if(F.group(b,anchor).libs.length>left)return
    for(const move of order){
      if(move>=0&&b[move])continue
      if(--budget<0)return
      const defense=F.play(b,move,side,history)
      if(!defense.ok)continue
      const chain=F.group(defense.board,anchor)
      if(chain.libs.length>left)return
      const next=history.concat([defense.board]),tryFirst=[]
      if(chain.libs.length===1)tryFirst.push(chain.libs[0])
      if(block.has(move))tryFirst.push(block.get(move))
      else if(strategy.has(-1))tryFirst.push(strategy.get(-1).answer)
      else if(b[d]===side)tryFirst.push(v)
      // Only the attacker's choices are pruned. Trying the same answer as
      // against pass never bypasses checking its legality or all continuations.
      for(const answer of new Set([...tryFirst,...chain.libs,...edge])){
        if(defense.board[answer])continue
        if(--budget<0)return
        const result=F.play(defense.board,answer,3-side,next)
        if(!result.ok)continue
        if(result.captured.includes(anchor)){
          strategy.set(move,{answer})
          break
        }
        if(left===1)continue
        const replies=visit(next.concat([result.board]),left-1)
        if(replies){
          strategy.set(move,{answer,replies})
          break
        }
      }
      if(!strategy.has(move))return
    }
    return strategy
  }
  return visit(h,limit)
}

// Recompute all legal defenses independently of ordering, attack candidates
// and search budget. A missing reply, wrong color, ko or false capture fails.
function verify({h,side,anchor},tree,limit){
  let leaves=0,longest=0
  function inspect(history,branch,round){
    assert(round<=limit)
    const b=history.at(-1)
    assert.equal(b[anchor],side)
    const legal=[-1,...F.legal(b,side,history)]
    assert.equal(branch.size,legal.length)
    for(const move of legal){
      const defense=F.play(b,move,side,history)
      assert(defense.ok&&branch.has(move))
      const {answer,replies}=branch.get(move),next=history.concat([defense.board])
      const attack=F.play(defense.board,answer,3-side,next)
      assert(attack.ok&&answer>=0)
      if(replies)inspect(next.concat([attack.board]),replies,round+1)
      else{
        assert(attack.captured.includes(anchor)&&!attack.board[anchor])
        leaves++
        longest=Math.max(longest,round)
      }
    }
  }
  inspect(h,tree,1)
  return {firstMoves:tree.size,leaves,longest}
}

function proof(id,fetch=false){
  const exercise=id==='exercise'
  const source=exercise?example('asbt'):game(id,fetch)
  const ply=exercise?source.g.moves.length:source.end+2
  const pos=position(source,ply),limit=exercise?6:2
  const tree=solve(pos,limit)
  assert(tree,'No proof for '+id+' within this search')
  const counts=verify(pos,tree,limit)
  // Also certify the exact short branch used in the teaching sheet.
  const line=[]
  let branch=tree
  for(const key of exercise?'uvdes':'ud'){
    const move=pos.points[key],{answer,replies}=branch.get(move)
    line.push(move,answer)
    branch=replies
  }
  assert(!branch)
  return {ply,line,counts}
}
if(require.main===module){
  for(const id of ['exercise','jud45','cj83']){
    const {ply,line,counts}=proof(id,process.argv.includes('--fetch'))
    console.log(id,'after',ply,counts,line.map(i=>F.coord(id==='exercise'?9:19,i)).join(' '))
  }
  const plusOne=example('asbt',{shape:'outer'})
  assert.equal(solve(position(plusOne,plusOne.g.moves.length),6),undefined)
  console.log('One extra outside liberty: inconclusive')
}
module.exports={position,solve,verify,proof}
