const assert=require('node:assert/strict')
const games=require('../../.proof/replay03/results.json')
const F=require('../../rules/fullgo.js')
const {describe,coordinate}=require('./facts.js')
const {draft}=require('../baixi/speech.cjs')
const {contextFacts}=require('../shared/context.cjs')
const {contextualLine}=require('../baixi/context.cjs')
const totals=[0,0,0]
let hands=0
assert.equal(new Set(games.map(g=>g.sig)).size,36)
for(const g of games){
  assert.equal(g.moves.length,g.events.length)
  const history=[F.empty(19)],board=Array(361).fill(0)
  for(const [i,e] of g.events.entries()){
    hands++
    assert.equal(e.ply,i+1);assert.equal(e.point,g.moves[i]);assert.equal(e.side,i%2+1)
    assert(!/白汐|棋伴|你/.test(JSON.stringify(describe(e))))
    assert(!('line' in e||'say' in e))
    const r=F.play(history.at(-1),e.point,e.side,history)
    assert(r.ok)
    history.push(r.board)
    if(e.point>=0)board[e.point]=e.side
    for(const j of e.captured)board[j]=0
    assert.deepEqual(board,Array.from(r.board))
    if(e.confirmed)assert.equal(e.confirmed.previous,g.moves[i-1])
    if(e.corner?.key==='invade33')assert.equal(board[e.corner.anchor],3-e.side)
    for(const t of e.threats){
      assert.deepEqual(F.group(board,t.stones[0]).libs,[t.lib])
      for(const p of t.releases||[]){
        const a=F.play(r.board,p,3-e.side,history)
        assert(a.ok&&F.group(a.board,t.stones[0]).libs.length>=2)
      }
    }
  }
  for(const [j,t] of g.tracks.entries()){
    let prev=-Infinity
    const used=new Set()
    for(const [i,d] of t.draft.entries()){
      if(t.legacy[i])totals[0]++
      if(t.trial[i]){totals[1]++;assert.notEqual(g.events[i].side,j+1)}
      if(!d.say)continue
      assert.deepEqual(draft(g.events.slice(0,i+1),j+1).at(-1),d)
      assert(!used.has(d.key)&&i-prev>=12)
      used.add(d.key);prev=i;totals[2]++
    }
  }
}
const game=id=>games.find(g=>g.id===id)
const fox=game('F9-3'),white=fox.tracks[1].draft,hon=game('Hon5')
assert.equal(coordinate(fox.events[136].sharedLib),'L17')
assert(!white[136].say&&fox.events[137].join&&white[137].key==='join'&&white[137].say)
const eight=hon.events[100].threats[0],seven=fox.events[240].threats[0]
assert.equal(eight.blocked,'suicide');assert.deepEqual(eight.releases,[])
assert(!hon.tracks[1].draft[100].say)
assert.equal(seven.blocked,'suicide');assert.deepEqual(seven.releases.map(coordinate),['E6'])
assert.equal(fox.moves[241],seven.releases[0]);assert.equal(fox.events[241].saved,7)
assert.equal(game('F8-6').events[28].corner.previousInvasion.ply,5)
assert.equal(game('F8-6').tracks[1].draft[28].key,'again')
assert.deepEqual(totals,[5236,70,170]);assert.equal(hands,7655)
const run=x=>contextualLine(contextFacts(x),x)
const sample=require('./examples.cjs')
assert(sample.slice(0,7).every(a=>a.line)&&!sample[7].line)
for(const x of [{},{phase:'welcome',daysAway:25},{phase:'welcome',playedTogether:true,daysAway:20,quiet:true},
  {phase:'afterMove',activeSeconds:96,timerContinuous:false,visible:true},
  {phase:'afterMove',activeSeconds:96,timerContinuous:true,visible:false},
  {phase:'afterReply',analysis:'search',recent:Array(5).fill({top:true,visits:60,ply:90,realChoice:false})},
  {phase:'afterReply',analysis:'search',loss:9,confirmedLoss:8,reviewPoint:99},
  {phase:'end',analysis:'search',sameSettings:false,pastGames:9,pastSamples:500,todaySamples:50,pastRate:.12,todayRate:0}])assert.equal(run(x),'')
console.log({games:games.length,hands,totals,scenarios:sample.length})
