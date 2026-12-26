// Run with Node 24+ against the packaged site. The DB here is in memory.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {DatabaseSync} from 'node:sqlite'
import {onRequest} from '../cloudflare/functions/api/feedback.js'
const site=process.argv[2]||'out/web-0.2/site'
const html=fs.readFileSync(site+'/index.html','utf8')
const scripts=[...html.matchAll(/<script id="(.*?)">([\s\S]*?)<\/script>/g)]
assert(scripts.some(([_,id])=>id==='game'))
for(const [_,id,source] of scripts)new vm.Script(source,{filename:id})
assert(html.includes('反馈建议')&&html.includes('对手棋力'))

const db=new DatabaseSync(':memory:')
db.exec(fs.readFileSync('cloudflare/schema.sql','utf8'))
const env={FEEDBACK:{prepare(sql){
  const st=db.prepare(sql)
  return {bind:(...args)=>({run:()=>({success:true,meta:st.run(...args)}),first:()=>st.get(...args)})}
}}}
const main='https://stoneside.pages.dev',backup='https://davidding16.github.io'
const sample={topic:'其他建议',message:"棋友's 反馈",version:'0.2.1',id:crypto.randomUUID(),contact:''}
async function send(payload=sample,origin=main,method='POST'){
  const body=method==='POST'?JSON.stringify(payload):undefined
  const headers={Origin:origin,'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(body||''))}
  return onRequest({request:new Request(main+'/api/feedback',{method,body,headers}),env})
}
assert.equal((await send(sample,backup,'OPTIONS')).headers.get('Access-Control-Allow-Origin'),backup)
assert.equal((await send(sample,main,'GET')).status,405)
assert.equal((await send(sample,'https://random.pages.dev')).status,403)
for(const message of [' ','x'.repeat(1001),2])assert.equal((await send({...sample,message})).status,400)
assert.equal((await send()).status,200)
assert.equal((await send(sample,backup)).status,200)
assert.equal(db.prepare('select count(*) n from feedback').get().n,1)
assert.equal(db.prepare('select message from feedback').get().message,sample.message)
for(let i=1;i<30;i++)assert.equal((await send({...sample,id:crypto.randomUUID()})).status,200)
assert.equal((await send({...sample,id:crypto.randomUUID()})).status,429)
db.close()

let now=0,invite=null
const saved={},host={append(el){invite=el},insertBefore(el){invite=el}}
const releaseVersion=html.match(/const releaseVersion='([^']+)'/)[1]
const ctx=vm.createContext({releaseVersion,location:{origin:main},reportUsage:true,
  document:{hidden:false,addEventListener(){},createElement(){return {querySelector:()=>({addEventListener(){}}),remove(){invite=null}}}},
  window:{addEventListener(){}},setInterval(){},performance:{now:()=>now},innerWidth:1366,
  read:(k,d)=>saved[k]??d,store:(k,v)=>saved[k]=v,$:s=>s==='#starInvite'?invite:s==='.rankLoad[open]'?null:host,
  icon:()=>'',tool:()=>'',sheet:{open:false},screen:'cover',game:{moves:[180],status:'play'}
})
vm.runInContext(fs.readFileSync('web/community.js','utf8'),ctx)
function tick(seconds){for(let i=0;i<seconds;i+=3){now+=3000;ctx.countPlayTime()}}
tick(1230);ctx.showStarInvite();assert(!invite)
ctx.screen='game';ctx.countPlayTime();tick(600)
ctx.document.hidden=true;ctx.countPlayTime();tick(1200)
ctx.document.hidden=false;ctx.sheet.open=true;tick(600)
ctx.sheet.open=false;ctx.countPlayTime();tick(597)
ctx.screen='cover';ctx.countPlayTime();ctx.showStarInvite();assert(!invite)
ctx.screen='game';ctx.countPlayTime();tick(6);ctx.showStarInvite();assert(!invite)
ctx.game.finished=true;ctx.showStarInvite();assert(invite.innerHTML.includes('github.com/DavidDing16/StoneSide'))
ctx.dismissStar();ctx.screen='cover';ctx.showStarInvite();assert(!invite&&saved.starOff)
console.log('Bundle, feedback submission, duplicate, rate limit, visibility, 20-minute threshold and dismissal passed.')


const fields={'#feedbackBox':{},'#feedbackBoxStatus':{},'#message':{},'#contact':{}}
let result='',attempts=[]
Object.assign(ctx,{$:key=>fields[key],$$:()=>[],crypto,AbortController,setTimeout,clearTimeout,
  modal:title=>{result=title},btn:()=>'',fetch:async(_,options)=>{
    attempts.push(options.body)
    if(attempts.length===1)throw new Error('connection dropped')
    return Response.json({ok:true})
  }})
ctx.sheet.open=true
ctx.feedbackPanel()
fields['#feedbackBox'].oninput({target:{id:'message',value:'测试反馈'}})
await ctx.submitFeedback()
assert.match(fields['#feedbackBoxStatus'].textContent,/已保留/)
ctx.feedbackPanel()
assert.equal(fields['#message'].value,'测试反馈')
await ctx.submitFeedback()
assert.equal(attempts[0],attempts[1])
assert.equal(JSON.parse(attempts[0]).version,'0.6.0')
assert.equal(result,'反馈已送达')
console.log('Network failure, draft recovery and retry passed.')
