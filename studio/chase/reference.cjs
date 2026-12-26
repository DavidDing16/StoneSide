// Offline second implementation of the tactical contract. The public rules
// are shared. Save moves are discovered by trying every empty intersection,
// without reading the production neighbor, group-capture or minimax helpers.
const assert=require('node:assert/strict')
const F=require('../../rules/fullgo.js')

function* saves(h,target){
  const b=h.at(-1),c=b[target],{libs}=F.group(b,target)
  assert.equal(libs.length,1)
  for(let m=0;m<b.length;m++)if(!b[m]){
    const p=F.play(b,m,c,h)
    if(!p.ok)continue
    if(m===libs[0]||p.captured.length&&F.group(p.board,target).libs.length>1)yield [m,p]
  }
}
function safe(h,target){
  const b=h.at(-1),[i]=F.group(b,target).libs
  const p=F.play(b,i,3-b[target],h)
  return p.ok&&!p.board[target]&&F.group(p.board,i).libs.length>1
}

// Prove one side's claim. All of the opponent's pertinent legal choices
// must pass. One witness suffices for the side whose claim we are testing.
function prove(h,target,capture){
  const run=h.at(-1)[target],win=capture?3-run:run
  let budget=10000
  function visit(c,depth){
    if(--budget<0||depth>80)return false
    const b=h.at(-1),s=F.group(b,target)
    if(s.libs.length>=3)return !capture
    if(c===run&&(s.libs.length!==1||!safe(h,target)))return false
    const choices=c===run?saves(h,target):s.libs.map(i=>[i,F.play(b,i,c,h)])
    let played=false
    for(const [m,p] of choices)if(p.ok){
      played=true
      const group=F.group(p.board,m)
      let success=false
      if(!p.board[target])success=capture&&group.libs.length>1
      else if(p.captured.length!==1||group.stones.length!==1||group.libs.length!==1){
        h.push(p.board)
        success=visit(3-c,depth+1)
        h.pop()
      }
      if(c===win&&success)return true
      if(c!==win&&!success)return false
    }
    if(!played)return c===run&&capture
    return c!==win
  }
  return visit(run,0)
}

function variation(h,e,line,capture){
  const q=e.target,c=h.at(-1)[q]
  assert.equal(F.group(h.at(-1),q).libs.length,1)
  const path=h.slice()
  for(const [j,i] of line.entries()){
    const b=path.at(-1),s=F.group(b,q),next=j%2?3-c:c
    const p=F.play(b,i,next,path)
    assert(p.ok,'illegal variation '+p.reason)
    if(j%2){
      assert(s.libs.includes(i))
      if(p.board[q])assert.equal(F.group(p.board,q).libs.length,1)
    }else{
      assert.equal(s.libs.length,1)
      if(i<0)assert.equal([...saves(path,q)].length,0)
      else assert(s.libs.includes(i)||p.captured.length&&F.group(p.board,q).libs.length>1)
    }
    path.push(p.board)
  }
  if(capture)assert.equal(path.at(-1)[q],0)
  else assert(F.group(path.at(-1),q).libs.length>=3)
  assert(prove(h,q,capture),'second reader did not confirm the claim')
}

function check(g,e){
  const {ply:p,kind,target:q,line}=e
  const b=g.h[p],h=g.h.slice(0,p+1),d=1+p%2
  assert.equal(b[q],d)
  if(kind==='snapback'||kind==='connect'){
    assert.equal(line.length,2)
    const [i,j]=line,x=F.play(b,i,d,h)
    assert(x.ok)
    const y=F.play(x.board,j,3-d,[...h,x.board])
    assert(y.ok&&y.captured.includes(i)&&y.captured.includes(q))
    assert(F.group(y.board,j).libs.length>=2)
    if(kind==='snapback'){
      assert.deepEqual(x.captured,[j])
      assert.equal(j,e.sacrifice)
      assert(y.captured.length>1)
      // Exclude a pre-existing threat that the triggering play didn't create.
      if(j!==g.moves[p-1]){
        const old=h.slice(0,p),a=F.play(old.at(-1),i,d,old)
        if(a.ok&&a.captured.length===1&&a.captured[0]===j){
          const r=F.play(a.board,j,3-d,[...old,a.board])
          assert(!r.ok||!r.captured.includes(i)||r.captured.length<2)
        }
      }
    }else{
      assert(safe(h,q))
      assert.deepEqual([...saves(h,q)].map(([m])=>m),[i])
      const joined=F.group(x.board,q)
      assert.deepEqual(joined.libs,[j])
      assert(joined.stones.length>F.group(b,q).stones.length+1)
      assert.equal(y.captured.length,joined.stones.length)
    }
    return
  }
  assert(['ladder','breaker','escape'].includes(kind))
  variation(h,e,line,kind==='ladder')
  if(kind==='breaker'){
    const k=e.breakerPly,t=e.breaker,alt=[g.h[0]]
    assert.equal(g.moves[k-1],t);assert.equal(b[t],d)
    for(let j=1;j<=p;j++){
      const m=F.play(alt.at(-1),j===k?-1:g.moves[j-1],2-j%2,alt)
      assert(m.ok)
      const expected=g.h[j].slice()
      if(j>=k)expected[t]=0
      assert.deepEqual(m.board,expected)
      alt.push(m.board)
    }
    variation(alt,e,e.without,true)
  }
}
module.exports={check,prove,saves}
