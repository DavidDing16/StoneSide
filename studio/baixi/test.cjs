const F=require('../../rules/fullgo.js')
const {readCorner:read}=require('../../web/corner.js')
const {chooseBaixiLine:line}=require('./corner.js')
const assert=require('node:assert/strict')
let checks=0
// Readable, independent position fixtures. The column is measured from the left.
const fixtures=[
  ['','','D4','占星位'],['','','C4','占小目'],['','','C3','空角占三三'],['','','F3',null],
  ['','D4','C3','星位点三三'],['D4','','C3',null],['C4','','C3',null],['','C4','C3',null],
  ['D4','','F3','星位小飞守角'],['D4','','G3','星位大飞守角'],
  ['D4','','F4','星位一间跳守角'],['D4','','G4','星位二间跳守角'],
  ['D4','','D3','星位立下（立柱）'],['D4','','C4','星位立下（立柱）'],
  ['','D4','D3',null],['','D4','E3',null],['D4','','D4',null],
  ['','D4','F3','星位小飞挂'],['','D4','F4','星位一间高挂'],
  ['C4','','E3','小目小飞守角'],['C4','','F3','小目大飞守角'],
  ['C4','','E4','小目一间跳守角'],['C4','','F4','小目二间跳守角'],
  ['D3','','C5','小目小飞守角'],['D3','','C6','小目大飞守角'],
  ['D3','','D5','小目一间跳守角'],['D3','','D6','小目二间跳守角'],
  ['C4','','C6',null],['D3','','F3',null],['','D3','E3',null],
  ['','C4','E3','小目小飞挂'],['','C4','F3','小目大飞挂'],
  ['','D3','D5','小目一间高挂'],['','D3','D6','小目二间高挂'],
  ['E4','D4','C3',null],['D4','F3','C6',null],['C4','D5','E3',null],['D4','H3','G3',null]
]
for(const n of [13,19])for(const side of [1,2])for(const rx of [0,1])for(const ry of [0,1])for(const swap of [0,1]){
  function pt(s){
    let x='ABCDEFGH'.indexOf(s[0]),y=Number(s[1])-1
    if(swap)[x,y]=[y,x]
    return (rx?n-1-x:x)+n*(ry?y:n-1-y)
  }
  for(const [own,other,move,label] of fixtures){
    const b=F.empty(n)
    if(own)b[pt(own)]=side
    if(other)b[pt(other)]=3-side
    const i=pt(move),r=F.play(b,i,side)
    const expect=n===13&&move.startsWith('G')?null:label
    if(expect)assert(r.ok)
    const e=read(b,i,side,F.tactics(b,i,side,[b]))
    assert.equal(e?.label??null,expect,[n,side,own,other,move,rx,ry,swap].join(' '))
    if(e)assert.equal(e.corner,(rx?'右':'左')+(ry?'上':'下'))
    if(own||!expect)assert.equal(line(e),'')
    checks++
  }
}
const b=F.empty(19);b[60]=2;b[300]=1
const e=read(b,40,1)
assert.equal(e.key,'invade33')
for(const key of ['ko','selfAtari','captured','atari','saved'])assert.equal(read(b,40,1,{[key]:1}),null)
for(const state of [{busy:true},{quiet:true},{elapsed:5},{spoken:['invade33']},{spoken:['approach','other']}])assert.equal(line(e,state),'')
for(const i of [-1,180,361])assert.equal(read(b,i,1),null)
assert.equal(read(F.empty(9),20,1),null)
assert.equal(read(b,40,1,{},'quick'),null)
assert(line(e))
console.log(fixtures.length,'base positions;',checks,'checks plus tactical vetoes, pass, mode and speech gates passed')
