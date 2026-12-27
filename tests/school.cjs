// Check every intersection independently of the UI, including alternative
// answers and White's actual replies. Text hints describe the original view.
const assert = require('node:assert/strict')
const F = require('../rules/fullgo.js')
const {lessons,diagram} = require('../web/school.js')

const answers = [
  ['C2','C4','B3','E2'],
  ['C2 D2','C4 C3','D2','B5'],
  ['C3','B3','C2','D3 C2']
]
const points = Array.from({length:25},(_,i)=>F.coord(5,i))
const ids = s => s.split(' ').map(p=>points.indexOf(p))
function transform(s,sym) {
  return ids(s).map(i => {
    let x=i%5, y=Math.floor(i/5)
    if(sym&1) [x,y]=[y,x]
    return points[(sym&2?4-x:x)+5*(sym&4?4-y:y)]
  }).join(' ')
}
let solved=0, misses=0, illegal=0
assert.equal(lessons.length,3)
const seen = new Set()
for(const [l,unit] of lessons.entries()) {
  assert.equal(unit.rounds.length,4)
  for(const [r,q] of unit.rounds.entries()) {
    assert.ok(q.ask && q.win && q.goal && (!r || q.hint))
    assert.ok(!seen.has(q.black+'/'+q.white))
    seen.add(q.black+'/'+q.white)
    for(let k=0;k<8;k++){
      const turn = diagram(F,{...q,black:transform(q.black,k),white:transform(q.white,k)})
      const expected = ids(transform(answers[l][r],k)).sort((a,b)=>a-b)
      assert.deepEqual(turn.solutions,expected,[l,r,k].join('/'))
      const {board,targets} = turn
      const start = board.slice()
      assert.equal(board.filter(Boolean).length,ids(q.black).length+ids(q.white).length)
      for(const point of [-1,-7,25,4.5,null]) assert.equal(turn.tryPoint(point).reason,'outside')
      for(let p=0;p<25;p++){
        if(board[p]) assert.ok(F.group(board,p).libs.length>0,'zero liberties in diagram')
        const check=F.play(board,p,1,[board])
        const attempt=turn.tryPoint(p)
        if(!check.ok){
          illegal++
          assert.equal(attempt.reason,check.reason)
          assert.equal(attempt.solved,undefined)
          continue
        }
        assert.deepEqual(attempt.play,check)
        const a=F.group(check.board,targets[0])
        assert.equal(attempt.solved,expected.includes(p))
        assert.deepEqual(attempt.libs,a.libs)
        if(attempt.solved){
          solved++
          assert.equal(attempt.reply,undefined)
          switch(q.kind){
            case 'take':
              assert.deepEqual(check.captured,targets)
              assert.equal(check.board[targets[0]],0)
              break
            case 'atari':
              assert.equal(a.stones.length,2)
              assert.equal(a.libs.length,1)
              assert.deepEqual(F.play(check.board,a.libs[0],1).captured.sort(),targets.slice().sort())
              break
            case 'escape':
            case 'rescue':
              assert.equal(a.libs.length,q.kind==='escape'?3:2)
              // A one-turn reprieve is not an escape. If White can still put
              // the pair in atari, Black must be able to join its support.
              if(q.kind==='rescue'){
                const [chase,connect]=ids(transform('A2 A5',k))
                const h=[board,check.board]
                const reply=F.play(check.board,chase,2,h)
                assert.ok(reply.ok)
                assert.deepEqual(F.group(reply.board,targets[0]).libs,[connect])
                const joined=F.play(reply.board,connect,1,[...h,reply.board])
                assert.ok(joined.ok)
                assert.ok(F.group(joined.board,targets[0]).libs.length>=3)
              }
              assert.equal(check.captured.length,q.kind==='rescue'?1:0)
              for(const w of F.legal(check.board,2)){
                const reply=F.play(check.board,w,2,[board,check.board])
                assert.ok(targets.every(t=>reply.board[t]===1),'White can immediately capture the saved pair')
              }
              break
            case 'join':
              assert.ok(targets.every(t=>a.stones.includes(t)))
              assert.equal(a.stones.length,3)
              if(turn.bridges.length===2){
                const unused=turn.bridges.find(u=>u!==p)
                assert.equal(a.libs.filter(t=>t===unused).length,1,'count a shared liberty once')
              }
              break
            case 'cut':
              assert.ok(!a.stones.includes(targets[1]))
              for(const w of F.legal(check.board,2)){
                const next=F.play(check.board,w,2,[board,check.board]).board
                assert.ok(!F.group(next,targets[0]).stones.includes(targets[1]))
              }
              break
            default: assert.fail('unknown round type')
          }
        } else {
          misses++
          const {move,play}=attempt.reply
          assert.ok(play.ok)
          assert.deepEqual(play,F.play(check.board,move,2,[board,check.board]))
          switch(q.kind){
            case 'take':
            case 'atari':
              assert.equal(a.libs.length,q.kind==='take'?1:2)
              assert.ok(F.group(play.board,targets[0]).stones.includes(move))
              break
            case 'rescue':
            case 'escape':
              assert.equal(a.libs.length,1)
              assert.ok(targets.every(t=>play.captured.includes(t)))
              break
            case 'cut':
              assert.ok(F.group(play.board,targets[0]).stones.includes(targets[1]))
              break
            case 'join':
              assert.ok(!F.group(play.board,targets[0]).stones.includes(targets[1]))
              assert.ok(turn.bridges.includes(move))
              if(turn.bridges.length===2){
                const remaining=turn.bridges.find(u=>u!==move)
                const continuation=F.play(play.board,remaining,1,[board,check.board,play.board])
                assert.ok(continuation.ok)
                assert.ok(F.group(continuation.board,targets[0]).stones.includes(targets[1]))
              }
          }
        }
      }
      assert.deepEqual(board,start)
    }
  }
}
assert.equal(solved+misses+illegal,12*25*8)
console.log('Go school: 3 guided diagrams, 9 exercises × 8 symmetries.',{solved,misses,illegal})
