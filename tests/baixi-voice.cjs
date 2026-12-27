// Use the real observer and delivery code, with playback and time under test control.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict')
const F=require('../rules/fullgo.js')
const voices={gem:require('../assets/voice/gem.json'),deep:require('../assets/voice/deep.json'),snow:{...require('../assets/voice/snow.json'),...require('../assets/voice/baixi.json')}}
for(const key of ['yan','ye','zhou'])voices[key]=require('../assets/voice/'+key+'.json')
const script=['men','cast','events','corner','reading','companion','joseki','baixi-core','baixi'].map(k=>
  fs.readFileSync(path.resolve(__dirname,'../web',k+'.js'),'utf8')).join('\n')
const pos=p=>'ABCDEFGHJKLMNOPQRST'.indexOf(p[0])+19*(19-Number(p.slice(1)))
function setup(color=1,who='snow'){
  const game={color,n:19,h:[F.empty(19)],moves:[],loss:[],status:'play',mode:'go',who}
  const words=[]
  let now=100000,ended
  const ctx=vm.createContext({game,voices,F,screen:'game',rankURL:null,serial:0,sheet:{open:false},
    document:{addEventListener(){},hidden:false},opt:{who:'snow'},Date:class extends Date{constructor(){super(now)} static now(){return now}},
    read:()=>({}),store:()=>true,saveSlot(){},setInterval(){},slot:null,
    lastSpeak:0,activeVoice:0,voice:{addEventListener(event,fn,o){assert.equal(event,'ended');assert(o.once);ended=fn}},
    say(key){assert(voices[who][key],key);words.push(key);ctx.lastSpeak=ctx.activeVoice=now}})
  vm.runInContext(script+'\nthis.b=Baixi',ctx)
  const finish=()=>{ctx.activeVoice=0;const cb=ended;ended=null;cb?.()}
  function play(p,seconds=1){
    now+=1000*seconds
    const c=game.moves.length%2+1,m=pos(p),r=F.play(game.h.at(-1),m,c,game.h)
    assert(r.ok);game.moves.push(m);game.loss.push(r.captured);game.h.push(r.board)
    ctx.b.move(game,c!==color)
  }
  ctx.b.enter(game,color===1?'startB':'startW')
  return {play,finish,ctx,words,game}
}
for(const who of Object.keys(voices))for(const [anchor,p,key] of [['D4','F3','bxApproach'],['D4','D6','bxHigh'],['D4','C3','bxInvade'],
  ['C4','E3','bxApproach'],['C4','F3','bxApproach'],['C4','E4','bxHigh'],['C4','F4','bxHigh']]){
  const {play,finish,words}=setup(1,who)
  play('Q16');play(anchor);finish();play(p,2)
  assert.deepEqual(words,['startB',key],anchor+' '+p)
}
for(const p of ['F3','C3']){
  const {play,finish,words}=setup()
  for(const point of ['Q16','D4','Q4','D16']){play(point,6);finish()}
  play(p,1)
  assert.deepEqual(words,['startB',p==='F3'?'bxApproach':'bxInvade'])
}
for(const reason of ['normal','undo','hidden','quiet','sheet','otherReply']){
  const {play,finish,words,ctx}=setup(2)
  play('D4');play('F3')
  assert.deepEqual(words,['startW'])
  if(reason==='undo')ctx.serial++
  if(reason==='hidden')ctx.document.hidden=true
  if(reason==='quiet')ctx.opt.quiet=true
  if(reason==='sheet')ctx.sheet.open=true
  if(reason==='otherReply')ctx.lastSpeak++
  finish()
  assert.equal(words.length,reason==='normal'?2:1)
  if(reason==='normal')assert.equal(words[1],'bxApproach')
}
{
  const {play,finish,words,ctx,game}=setup()
  play('Q16');play('D4');finish();ctx.b.enter(game,'resume');finish();play('F3',3.5)
  assert.equal(words.at(-1),'bxApproach')
}
{
  const {play,finish,words}=setup(2)
  play('D4');play('C3');play('C4');finish()
  assert.deepEqual(words,['startW'])
}
for(const quiet of [false,true]){
  const {play,finish,words,ctx}=setup()
  ctx.opt.quiet=quiet
  for(const point of ['D4','Q16','C3']){play(point,10);finish()}
  assert.deepEqual(words,['startB'])
  play('Q4');play('O17',10)
  assert.equal(words.length,quiet?1:2)
}
console.log('Baixi opening, early fifth move, resume, audio overlap, delayed reply cancellation and quiet mode passed')
