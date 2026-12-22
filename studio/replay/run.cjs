const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict')
const F=require('../../rules/fullgo.js')
const {observe}=require('../../web/events.js')
const {originalTrial,draft}=require('../baixi/speech.cjs')
const base=path.resolve(__dirname,'../..'),dir=path.join(base,'.proof/replay03')
const get=name=>fs.readFileSync(path.join(base,name),'utf8')
const games=JSON.parse(get('.proof/replay03/sample.json'))
const voices=JSON.parse(get('assets/voice/snow.json'))
const seconds=10
const section=(s,a,b)=>{assert(s.indexOf(a)>=0&&s.indexOf(b)>s.indexOf(a));return s.slice(s.indexOf(a),s.indexOf(b))}
const reading=get('web/reading.js')
const read=vm.runInNewContext(reading+'\nreadPlay',{F})
const script=new vm.Script([reading,get('web/companion.js'),
  section(get('web/play.js'),'function reaction(','function checkFinish('),
  section(get('web/stage.js'),'function pick(','function stoneFx(')].join('\n'))
// Use the actual live branch's dialogue code with no search pulse, fixed 10s steps, and no overlapping voice.
// Only regular in-game reactions are measured. No menus, manual actions, greeting or result speech.
function legacy(actor){
  const output=[]
  let time=0
  const ctx=vm.createContext({F,Date:{now:()=>time},lastSpeak:0,activeVoice:0,
    opt:{quiet:false},comp:()=>'snow',utterances:{},voiceBook:()=>voices,
    showFace(){},say(k,mode){assert(voices[k],k);ctx.lastSpeak=time;output[output.length-1]={key:k,line:voices[k][1],mode:mode||'event'}}})
  script.runInContext(ctx)
  const state={color:3-actor,level:'human5'}
  return {output,step(g,side,i,res){
    Object.assign(state,g)
    output.push(null);time=g.moves.length*seconds*1000
    if(side!==actor)ctx.reaction(state,side,i,res,true)
    else if(!ctx.reactToPosition(state,null))ctx.reaction(state,side,i,res,false)
  }}
}
const rows=[]
for(const game of games){
  const g={n:19,mode:'go',moves:[],h:[F.empty(19)],loss:[]}
  const sims=[legacy(1),legacy(2)],events=[]
  g.events=events
  for(const i of game.moves){
    const side=g.moves.length%2+1
    const r=F.play(g.h.at(-1),i,side,g.h)
    assert(r.ok,game.id+' #'+(g.moves.length+1)+' '+r.reason)
    g.moves.push(i);g.h.push(r.board);g.loss.push(r.captured)
    const e=observe(g,read({...g,color:3-side}))
    assert.equal(e.threats.reduce((n,t)=>n+t.stones.length,0),e.atari)
    g.previousEvent=e
    events.push(e)
    for(const sim of sims)sim.step(g,side,i,r)
  }
  const tracks=sims.map((s,j)=>({legacy:s.output,trial:originalTrial(events,j+1,seconds),draft:draft(events,j+1)}))
  rows.push({...game,events,tracks})
  console.log(game.id,events.length,tracks.map(t=>[t.legacy.filter(Boolean).length,t.trial.filter(Boolean).length,t.draft.filter(x=>x.say).length].join('/')).join(' '))
}
fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(rows))
