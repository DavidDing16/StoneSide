const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const code=fs.readFileSync(require('node:path').join(__dirname,'../web/companion.js'),'utf8')
const cue=vm.runInNewContext(code+'\ncue')
for(const [want,prior,before,now,after,top=false] of [
  ['caught',5,-2,-1.8,-2,true],['turn1',5,-2,-1.8,-2],['slip',0,0,5,4],['gift',0,1,12,11],
  ['hard',-4,-4,-6,-7],['escape1',7,-1,6,5],['',0,0,9,-1],['sharp',0,0,-1,-1,true],
  ['turn1',2,0,-2,-2],['relief1',-5,-5,-1,0]
])assert.equal(cue({prior,before,now,after,top,moveNo:27}),want)
assert.equal(cue(null),'')
assert.equal(cue({prior:0,before:0,now:12,after:12,moveNo:3}),'')
console.log('12 reaction tests passed')
const {returnLine,resultLine,estimateLine}=vm.runInNewContext(
  code+'\n;({returnLine,resultLine,estimateLine})',{pick:(key,n)=>key+n})
const g={mode:'go',color:1,moves:[72,288]}
for(const [changes,line] of [
  [{},'resume'],[{moves:[]},'startB'],[{moves:[],color:2},'startW'],
  [{moves:[],mode:'quick'},'startF'],[{two:true},'start2'],[{status:'count'},'count'],
  [{finished:true},'more'],[{pid:'s4',finished:true},'a4'],[{pid:'d8',status:'miss'},'retry']
])assert.equal(returnLine({...g,...changes}),line)
assert.equal(resultLine(g,1,8),'lost3')
assert.equal(resultLine(g,2,1.5),'won2')
assert.equal(resultLine(g,2,9.5),'won3')
assert.equal(resultLine(g,2,null),'won3')
assert.equal(resultLine(g,0),'draw')
assert.equal(resultLine({...g,color:2},1,2.5),'won2')
assert.equal(resultLine({...g,mode:'quick'},2),'won3')
for(const [lead,color,expected] of [[3,1,'ahead'],[3,2,'behind'],[-4,1,'behind'],[-4,2,'ahead'],[-.5,1,'even']])
  assert.equal(estimateLine(lead,color),expected)
console.log('21 dialogue context tests passed')
