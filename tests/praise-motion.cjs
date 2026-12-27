// Run the actual canvas motion clock with a fixed frame step. Capture poses before drawing.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const js=k=>fs.readFileSync(__dirname+'/../web/'+k+'.js','utf8')
let pose
const ctx=vm.createContext({
  Image:class{},sleeveSheet(){},lidSheet(){},voice:{addEventListener(){}},document:{hidden:false},
  screen:'game',game:{n:19,moves:[60,288]},activeVoice:0,requestAnimationFrame(){},
  drawCompanion(c,k,img,p){pose=p},performance:{now:()=>0}
})
vm.runInContext(js('cast')+'\n'+js('motion')+`
  drawSnow=(c,p)=>drawCompanion(c,'snow',null,p)
  this.start=(role,key)=>{
    liveStage={role,atlas:{naturalWidth:1254},joints:{},last:0,start:0,blink:6}
    perform(role,praiseExpression(key)||'think')
    return liveStage
  }`,ctx)
for(const [role,tempo] of [['snow',1],['gem',.87],['deep',1.18],['yan',1],['ye',1],['zhou',1]]){
  for(const [key,kind] of [['bxGood1','admire'],['bxFine2','brilliant'],['bxTop','streak'],['bxRun2','streak']]){
    const state=ctx.start(role,key)
    assert.equal(state.praisePoint,60)
    assert.equal(state.exp,kind)
    const at=time=>{ctx.animatePortrait(time*tempo*1000);return pose}
    const down=at(.18),bright=at(.62),smile=at(1.25),again=at(1.63),end=at(3.8)
    assert(down.down>bright.down && down.nod>bright.nod)
    assert(bright.light>.65 && bright.blink<.1 && smile.smile>bright.smile)
    assert.equal(bright.light>1,kind==='brilliant')
    assert.equal(again.nod>6,kind==='streak')
    assert((end.light??0)<.01)
    if(role==='gem')assert(bright.flick[0]<-.06)
    if(role==='deep')assert(bright.lift>.3)
    if(['yan','ye','zhou'].includes(role))assert(bright.gesture>0)
    if(role==='snow')assert(bright.arm>.05)
  }
  for(const key of ['bxHmm','caught1','bxRun','bxTake','hello','bxPlan']){
    ctx.start(role,key);ctx.animatePortrait(620)
    assert.equal(pose.light,undefined)
  }
}
console.log('Six roles, gaze, eye glint, head, ears, tail, hand, two nods and neutral cues passed.')
