// Exercise the generated home menu and real action dispatch with and without an active save.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const html=fs.readFileSync(process.argv[2]+'/index.html','utf8')
const src=html.split('<script id="game">')[1].split('</script>')[0]
function part(start,end){
  const i=src.indexOf(start),j=src.indexOf(end,i)
  assert(i>=0&&j>i,start)
  return src.slice(i,j)
}
const code=part('const btn=','const read=')+part('function pair()', 'const drift=')+
  part('const people=', 'function edition(')+part('function setCompanion(', 'function switchTo(')+
  part('function whiteTide(', 'if(typeof module')+part('const Baixi=', 'const chapters=')+
  part('function dispatch(act)',"sheet.addEventListener('click'")
for(const who of ['snow','gem'])for(const saved of [null,'snow','gem']){
  const slot=saved&&{n:19,who:saved,mode:'go',moves:[60,288],finished:false}
  const old=JSON.stringify(slot),nodes={},view={}
  const ctx=vm.createContext({slot,view,opt:{who},art:{},F:{},voices:{snow:{}},screen:'cover',
    document:{addEventListener(){}},rankURL:null,online:false,read:(k,d)=>d,store:()=>true,
    makeObserver(){},readCorner(){},setInterval(){},invalidate(){},stopCoda(){},screenTo(){},landscape(){},
    say(){ctx.refreshName()},tune(){},icon:()=>'',modal:(title,body)=>{ctx.title=title;ctx.content=body},
    $:q=>nodes[q]??={setAttribute(){}},resume:g=>ctx.game=g})
  vm.runInContext(code,ctx)
  ctx.cover()
  assert.equal(nodes['#homeDiary'].hidden,who!=='snow')
  assert.equal(view.innerHTML.includes('id="homeDiary" hidden'),who!=='snow')
  assert(view.innerHTML.includes('data-act="releaseNotes"')&&view.innerHTML.includes('v0.3.2')&&!view.innerHTML.includes('试玩 04'))
  assert.equal(view.innerHTML.includes('data-act="continue"'),!!saved)
  ctx.dispatch('releaseNotes')
  assert.equal(ctx.title,'更新说明')
  ctx.dispatch('openDiary')
  assert.equal(ctx.title,'白汐的棋册');assert.equal(ctx.opt.who,'snow')
  assert.match(ctx.content,/tide:wind/);assert.match(ctx.content,/次日开启/)
  ctx.dispatch('tide:wind');assert.match(ctx.content,/凑近听听/)
  ctx.dispatch('tide:listen')
  assert.equal(ctx.content.includes('data-act="continue"'),saved==='snow')
  if(saved){ctx.dispatch('continue');assert.equal(ctx.game,slot)}
  assert.equal(JSON.stringify(slot),old)
  ctx.setCompanion('gem');assert(nodes['#homeDiary'].hidden)
  ctx.setCompanion('snow');assert(!nodes['#homeDiary'].hidden)
}
console.log('Cover, build notes, journal, switch and resume passed for all 6 save/companion combinations')
