const F=require('../rules/fullgo.js')
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const source=fs.readFileSync(require('node:path').join(__dirname,'../web/reading.js'),'utf8')
// Opening the ownership board and jumping back to a turning point are distinct actions.
const dispatch=fs.readFileSync(require('node:path').join(__dirname,'../web/main.js'),'utf8')
const actions=Array.from(dispatch.matchAll(/case '([^']+)':/g),m=>m[1])
assert.equal(new Set(actions).size,actions.length,'Duplicate UI action in main.js')
assert.match(dispatch,/case 'inspect':return inspectPosition\(/)
assert.match(dispatch,/case 'selectLoss':return selectLoss\(/)
const read=vm.runInNewContext(source+'\nreadPlay',{F})
const n=19,id=([x,y])=>x+n*y
function replay(steps){
  const moves=steps.map(id),h=[F.empty(n)],loss=[]
  for(const m of moves){
    const r=F.play(h.at(-1),m,2-h.length%2,h)
    assert.ok(r.ok)
    h.push(r.board);loss.push(r.captured)
  }
  return {mode:'go',color:1+moves.length%2,n,h,loss,moves}
}
let count=0
function check(steps,key,p){
  assert.equal(read(replay(steps),p)?.key,key)
  count++
}
const d=[13,14],e=[15,5],f=[14,12]
for(const a of [0,1])for(const b of [0,1])for(const c of [0,1]){
  function sym([x,y]){if(c)[x,y]=[y,x];return [a?18-x:x,b?18-y:y]}
  for(const prefix of [[],[d]])for(const [k,m] of [
    ['goFly',[[5,6],e,[7,7],f]],['goJump',[[5,6],e,[5,8],f]],
    ['goHane',[[5,6],[6,6],[6,7],f]],
    ['goExtend',[[5,6],[6,6],e,[6,7],[5,7],f]],
    ['goCorner',[[3,3],[2,2],[3,2],[2,3]]],
    ['goJoseki',[[3,3],[5,2],[2,5],f]],
    ['goPoke',[e,[4,5],[13,5],[5,4],f,[6,5],[5,6],[5,5]]]
  ])check([...prefix,...m].map(sym),k)
}
check([[5,6],[5,7],[5,8],d],undefined)
check([[3,3],[5,3],[2,5],d],'goFly')
check([[5,6],e,[7,6],f,[6,6],d],undefined)
check([[3,3],[2,2],[3,2],[4,3]],undefined)
const fight=[[2,4],d,[5,5],[5,6],[6,5],[7,7],[7,5],[7,6]]
const other=[14,4],here=[6,6],cont=[8,6]
function pulse(first,second,otherChoices=[]){
  const sample=m=>({visits:48,points:Array(n*n).fill(0),candidates:[[id(m),26,3]]})
  const p={prior:1,before:0,now:4,after:3,moveNo:9,evidence:[sample(first),sample(second),sample(continuation)]}
  p.evidence[0].candidates.push(...otherChoices)
  return p
}
const continuation=[9,9]
const ten=[...fight,other,here],slow=[...fight,here,other]
check(ten,'goTenuki',pulse(here,here))
check(slow,'goLinger',pulse(other,other))
for(const overrides of [{now:1},{after:1},{top:true},{moveNo:10}])
 check(ten,undefined,{...pulse(here,here),...overrides})
check(ten,undefined,pulse(here,here,[[id(d),9,3.4]]))
check(ten,undefined,pulse(here,other))
const trap=[[0,0],[1,0],[0,1],[1,1],[0,2],[1,2],[16,16],[16,15],[0,3],[1,3]]
for(const prefix of [[],[e]]){
  const p=pulse(d,f);p.moveNo+=prefix.length
  for(const s of p.evidence.slice(1))for(let i=0;i<4;i++)s.points[i*n]=prefix.length?96:-96
  check([...prefix,...trap],'goTrapped',p)
  p.evidence[2].points[0]=0
  assert.notEqual(read(replay([...prefix,...trap]),p)?.key,'goTrapped')
}
if(process.argv[2]){
  for(const {steps,result} of JSON.parse(fs.readFileSync(process.argv[2],'utf8'))){
    const seq=[...steps,result.move].map(i=>[i%19,Math.floor(i/19)])
    const r=read(replay(seq),result.pulse);console.log(r?.label,r?.note)
    if(process.argv[3])assert.equal(r?.key,process.argv[3])
  }
}
console.log(count+' reading checks passed')
const inspect=vm.runInNewContext(source+'\nownershipReading',{F})
for(const color of [1,2]){
  const b=F.empty(9),stones=[30,31,32],mine=color===1?1:-1
  const zone=Array(81).fill(-mine),dev=Array(81).fill(.05)
  for(const i of stones)b[i]=color
  const state=()=>inspect(b,31,zone,dev).state
  assert.equal(state(),'lost')
  for(const i of stones)zone[i]=-.82*mine
  assert.equal(state(),'weak')
  assert.equal(inspect(b,7,zone).state,'empty')
  zone[31]=.63*mine
  assert.equal(state(),'unclear')
  for(const i of stones)zone[i]=.93*mine
  assert.equal(state(),'safe') // the surrounding points alone cannot prove death
  dev[31]=.67
  assert.equal(state(),'unclear')
  for(const i of stones)zone[i]=0
  dev[31]=.02
  assert.equal(state(),'unclear')
}
const repeat=replay(trap),previous=pulse(d,f)
for(const t of previous.evidence)for(let i=0;i<4;i++)t.points[n*i]=-94
const alert=read(repeat,previous)
assert.equal(alert.key,'goTrapped')
repeat.warnedGroups=[alert.group]
assert.notEqual(read(repeat,previous)?.key,'goTrapped')
console.log('16 ownership and repetition checks passed')


