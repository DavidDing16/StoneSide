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
  part('const Joseki=', 'if(typeof module')+part('function whiteTide(', 'if(typeof module')+part('const menStories=', 'const Baixi=')+part('const Baixi=', 'const chapters=')+
  part('function dispatch(act)',"sheet.addEventListener('click'")
const names={snow:'白汐',gem:'双星',deep:'大肥鱼',yan:'沈砚',ye:'陆野',zhou:'闻舟'}
for(const who of Object.keys(names))for(const saved of [null,...Object.keys(names),'claude']){
  const slot=saved&&{n:19,who:saved,mode:'go',moves:[60,288],finished:false}
  const old=JSON.stringify(slot),nodes={},view={}
  const ctx=vm.createContext({slot,view,opt:{who},art:{},F:{},voices:JSON.parse(html.match(/const voices=(.+);/)[1]),screen:'cover',
    document:{addEventListener(){}},rankURL:null,online:false,read:(k,d)=>d,store:()=>true,
    makeObserver(){},readCorner(){},setInterval(){},invalidate(){},stopCoda(){},screenTo(){},landscape(){},
    say(){ctx.refreshName()},tune(){},icon:()=>'',modal:(title,body)=>{ctx.title=title;ctx.content=body},
    $:q=>nodes[q]??={setAttribute(){}},resume:g=>ctx.game=g})
  vm.runInContext(code,ctx)
  ctx.cover()
  const name=names[who]
  assert.equal(nodes['#homeDiary'].innerHTML,name+'的棋册')
  assert(view.innerHTML.includes('id="homeDiary"')&&view.innerHTML.includes('data-act="school"'))
  assert(view.innerHTML.includes('data-act="releaseNotes"')&&view.innerHTML.includes('v0.7.0')&&view.innerHTML.includes('第一颗棋')&&!view.innerHTML.includes('开发试玩')&&!view.innerHTML.includes('试玩 04'))
  assert.equal(view.innerHTML.includes('data-act="continue"'),!!saved)
  ctx.dispatch('releaseNotes')
  assert.equal(ctx.title,'更新说明')
  ctx.dispatch('openDiary')
  assert.equal(ctx.title,name+'的棋册');assert.equal(ctx.opt.who,who)
  assert.match(ctx.content,/tide:wind/);assert.match(ctx.content,/次日开启/)
  ctx.dispatch('tide:wind');assert(ctx.content.includes(ctx.voices[who].bxWind[1]))
  ctx.dispatch('tide:listen')
  assert.equal(ctx.content.includes('data-act="continue"'),saved===who)
  if(saved){ctx.dispatch('continue');assert.equal(ctx.game,slot)}
  assert.equal(JSON.stringify(slot),old)
  ctx.setCompanion('gem');assert.equal(nodes['#homeDiary'].innerHTML,'双星的棋册')
  ctx.setCompanion('snow');assert.equal(nodes['#homeDiary'].innerHTML,'白汐的棋册')
}
console.log('Cover, build notes, journal, switch and resume passed for all 48 save/companion combinations')

// A long absence must not be greeted as yesterday's meeting.
for(const elapsed of [1,20]){
  const date=new Date()
  date.setDate(date.getDate()-elapsed)
  const ctx=vm.createContext({screen:'cover',opt:{who:'gem'},slot:null,F:{},voices:{snow:{}},
    document:{addEventListener(){}},makeObserver(){},readCorner(){},setInterval(){},
    read:id=>id==='gem04'?{wind:true,last:+date,firstEnd:date.toLocaleDateString('sv-SE')}:{}})
  vm.runInContext(code+'\nthis.tide=Baixi',ctx)
  assert.equal(ctx.tide.greeting(),elapsed===1?'bxWaves':'bxBack')
  ctx.opt.who='deep'
  assert.equal(ctx.tide.greeting(),'hello')
}
