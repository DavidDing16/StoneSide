// Offline analysis plumbing. No corpora, third-party executables or live engines.
const assert=require('node:assert/strict')
const F=require('../rules/fullgo.js'),V=require('../web/variations.js')
const {replies}=require('../studio/recheck/native.cjs')
const {compare}=require('../studio/recheck/report.cjs')
const {summarize,aggregates,csv,compact,engines,far}=require('../studio/recheck/study.cjs')
const g=V.replay(F,19,[1,0,19])
const trial={turnNumber:1,isDuringSearch:false,rootInfo:{visits:48,scoreLead:-3,winrate:.4,currentPlayer:'W'},
  moveInfos:[{move:'pass',visits:1,order:0},{move:'A19',visits:46,order:1}]}
const a=replies(g,1,trial)
assert.equal(a.blackLead,-3);assert.equal(a.blackWin,.4)
assert.deepEqual(a.choices.map(c=>c.move),[0,-1])
assert.throws(()=>replies(g,0,trial))
assert.throws(()=>replies(g,1,{...trial,moveInfos:[{move:'B19',visits:4,order:0}]}))
assert.throws(()=>replies(g,1,{...trial,rootInfo:{...trial.rootInfo,currentPlayer:'B'}}))
assert.throws(()=>replies(g,1,{...trial,rootInfo:{...trial.rootInfo,visits:47}}))
const kinds=[
  ['loss','major','loss','major'],
  ['loss','other','skip','top'],
  ['top','skip','other','skip'],
  ['skip','loss','loss','other'],
  ['other','other','other','other'],
  ['skip','skip','skip','skip'],
  ['top','top','top','top'],
  ['major','skip','other','loss']
]
const rows=kinds.map((line,key)=>{
  const readings=Object.fromEntries(engines.map((k,i)=>[k,{result:line[i],leads:[0,-.5,i===0?-1:1.1],
    wins:key===0?[45,49,48]:key===1?[-46,-45,-48]:[0.1,-3,20],playedVisits:i===1?4:0,choiceVisits:[20,11,4,3,3]}]))
  return {key,group:key<4?'cwi':'fox9k',id:'case'+key,color:key%2?'white':'black',ply:[31,32,101,102][key%4],g,...readings}
})
const ab=compare(rows,'shortA','shortB')
assert.deepEqual([ab.initial,ab.final,ab.persist,ab.change,ab.abstain,ab.new],[3,2,1,1,1,1])
assert.equal(ab.over2,8);assert.equal(ab.flipsOver2,8);assert.equal(ab.medianDrift,2.1)
assert.equal(ab.table.top.skip,1)
assert.equal(far({wins:[45,45,44.99]}),null)
assert.equal(far({wins:[45,-45,45]}),null)
const result=summarize(rows)
assert.deepEqual([result.any,result.every,result.debated,result.unanimous,result.everyoneSkips],[4,1,3,3,1])
assert.deepEqual([result.anyTop,result.everyTop],[3,1])
assert.deepEqual(result.timing.shortA,{flagged:3,ahead:1,behind:1,confirmFar:2,allAgree:1,remaining:1})
assert.deepEqual(aggregates(rows).all,result)
assert.throws(()=>aggregates(rows.slice(1)))
const row={...rows[1],ply:2}
const view=compact(row)
assert.deepEqual(view.result[1].visits,[20,11,4,3])
assert.equal(view.result[0].played,null)
assert.equal(view.result[1].played,4)
assert.equal(view.frames[1].size,1)
assert.equal(view.frames[2].size,0)
assert.deepEqual(view.frames[2].removed,[0])
assert(!('moves' in view))
const values=csv([row]).trim().split('\n')[1].split(',')
assert.deepEqual(values.slice(3,6),['white','A19','A18'])
assert.equal(values[10],'4.0000')
assert.equal(values[13],'NA')
console.log('PASS: fixed visits, legal candidate list, signed estimates, explicit abstentions, real denominators and capture display')
// Blind review has no hints from the source name or any model. The same
// board and actual two moves must map to the same opaque code in either page.
const ballot=require('../studio/recheck/ballot.js')
const {position}=require('../studio/recheck/study.cjs')
const {order}=require('../studio/recheck/blind.cjs')
const isolated=position(g,2)
assert.deepEqual(Object.keys(isolated).sort(),['anchor','code','frames','highlight','ply','start'])
assert.equal(view.code,isolated.code)
assert.equal(compact({...row,id:'changed',shortB:{...row.shortA}}).code,view.code)
assert.notEqual(position(g,1).code,view.code)
const eight=kinds.map((grades,i)=>({code:'sim'+i,result:[{kind:grades[0],ask:['loss','major'].includes(grades[0])}]}))
assert.deepEqual(order([...eight].reverse()),eight)
assert.throws(()=>order([...eight.slice(1),eight[1]]))
const first=new Map([['sim0',[0,1]],['sim1',[2,2]],['sim2',[0,0]],['sim3',[1,1]],['sim4',[0,null]]])
const second=new Map([['sim1',[2,2]],['sim2',[1,0]],['sim3',[0,0]],['sim4',[1,0]]])
const encoded=ballot.encode(first)
assert.deepEqual(ballot.parse(encoded,eight),first)
assert.deepEqual(ballot.stats(eight,[first,second]),{
  out:[
    {n:4,seen:[2,1,1],when:[1,2,1,0],alert:[1,0,1],miss:[1,0,0],skipped:1},
    {n:4,seen:[1,2,1],when:[3,0,1,0],alert:[0,0,1],miss:[0,2,0],skipped:1}
  ],joint:{n:3,value:0,time:2,doubt:1,undecided:0}
})
for(const invalid of [[],[['sim1',1,2],['sim1',0,3]],[['missing',0,1]],[['sim2',null,null]],[['sim0',true,2]],
  [['sim0',3,2]],[['sim0',0,4]],[['sim0','0',3]],[['sim0',0,-1]],[['sim0',0,1,'text']]]){
  const bad={...JSON.parse(encoded),answers:invalid}
  assert.throws(()=>ballot.parse(JSON.stringify(bad),eight))
}
assert.throws(()=>ballot.parse(JSON.stringify({...JSON.parse(encoded),name:'unexpected'}),eight))
console.log('PASS: review anonymity, deterministic IDs, two readers, explicit unknown, partial answers, invalid files')

const unsure=new Map([['sim2',[2,3]]])
assert.deepEqual(ballot.stats(eight,[unsure,unsure]).joint,{n:1,value:0,time:0,doubt:1,undecided:1})
assert(ballot.contains(first,new Map([['sim2',[0,null]]])))
assert(!ballot.contains(first,second))
const sixteen=[...eight,...eight.map(x=>({code:x.code+'more'}))]
assert.equal(ballot.resume(sixteen,new Map([['sim1more',[0,2]],['sim2more',[null,1]]])),10)
assert.equal(ballot.resume(sixteen,new Map([['sim0more',[0,2]]])),9)
