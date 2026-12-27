import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {DatabaseSync} from 'node:sqlite'
import {createHash} from 'node:crypto'
import {onRequest as report} from '../cloudflare/functions/api/usage.js'
import {onRequest as count} from '../cloudflare/functions/api/feedback-count.js'
const db=new DatabaseSync(':memory:')
db.exec(fs.readFileSync('cloudflare/schema.sql','utf8'))
const env={FEEDBACK:{prepare(sql){
  const s=db.prepare(sql)
  return {bind:(...args)=>({run:()=>({success:true,meta:s.run(...args)}),first:()=>s.get(...args)})}
}}}
const origin='https://stoneside.pages.dev',backup='https://davidding16.github.io'
let now=0,requests=[],shared,clipboard
const status={},game={status:'play',moves:[]}
const context=vm.createContext({read:(_,d)=>d,screen:'cover',game,sheet:{open:false},location:{origin},
  document:{hidden:false,addEventListener(){}},performance:{now:()=>now},window:{addEventListener(){}},
  setInterval(){},$:s=>s==='#inviteStatus'?status:s==='#inviteText'?{}:null,
  navigator:{share:data=>shared=data,clipboard:{writeText:v=>clipboard=v}},
  fetch:async(url,opt)=>{assert.equal(opt.credentials,'omit');requests.push(JSON.parse(opt.body))}})
for(const f of ['community','usage'])vm.runInContext(fs.readFileSync('web/'+f+'.js','utf8'),context)
await context.shareInvite('copy');await context.shareInvite('system')
assert.equal(shared.text+'\n'+shared.url,clipboard)
assert.match(clipboard,/白汐.*双星.*大肥鱼.*沈砚.*陆野.*闻舟.*三课九练.*Human SL/)
await context.shareInvite('link');assert.equal(clipboard,origin+'/')
// A preview may be shared, but must never send real usage or feedback.
const preview='https://dev-cloud-migration.stoneside.pages.dev'
let content='',traffic=0
const lab=vm.createContext({...context,location:{origin:preview},esc:x=>x,btn:()=>'',
  modal:(title,body)=>{content=title+body},fetch:async()=>{traffic++}})
for(const f of ['community','usage'])vm.runInContext(fs.readFileSync('web/'+f+'.js','utf8'),lab)
lab.feedbackPanel()
assert.match(content,/不发送反馈/)
vm.runInContext("feedbackDraft={message:'test'}",lab)
await lab.submitFeedback()
lab.sampleUsage();lab.watchOpening(game);lab.recordOpening(game);lab.flushUsage()
assert.equal(traffic,0)
lab.sharePanel()
assert(content.includes(preview+'/')&&!content.includes('data:image'))
await lab.shareInvite('link');assert.equal(clipboard,preview+'/')
context.watchOpening(game);context.screen='game';game.moves.push(1)
context.recordOpening(game);context.recordOpening(game)
function tick(n){while(n--){now+=3000;context.sampleUsage()}}
tick(6);context.document.hidden=true;context.sampleUsage();tick(80)
context.document.hidden=false;context.sheet.open=true;context.sampleUsage();tick(2);context.flushUsage()
assert.equal(requests.length,4)
async function post(d,site=origin){
  const body=JSON.stringify(d)
  return report({request:new Request(origin+'/api/usage',{method:'POST',headers:{Origin:site,'Content-Length':String(body.length)},body}),env})
}
for(const d of requests)assert.equal((await post(d)).status,204)
assert.equal((await post(requests[0],backup)).status,204)
assert.equal((await post(requests[0],'https://unknown.invalid')).status,403)
for(const invalid of [{id:1},{visible:-1},{playing:42},{games:2},{day:'2020-07-20'}])
  assert.equal((await post({...requests[0],...invalid})).status,400)
const row=db.prepare('SELECT * FROM daily_summary').get()
assert.deepEqual(Object.values(row).slice(1),[2,1,0.4,0.3,0.2])
const key='b'.repeat(64)
db.prepare('INSERT INTO notifier VALUES (?)').run(createHash('sha256').update(key).digest('hex'))
for(const time of ['07:59:59','08:00:00','19:59:59','20:00:00'])
  db.prepare("INSERT INTO feedback(received_at,topic,message,version,request_id) VALUES(?, 'test', 'private', 'test', ?)").run('2026-12-21 '+time,time)
function lookup(secret){
  return count({env,request:new Request(origin+'/api/feedback-count?from=2026-12-21+08:00:00&until=2026-12-21+20:00:00',
    {method:'POST',headers:{Authorization:'Bearer '+secret}})})
}
assert.equal((await lookup('')).status,403)
assert.equal((await lookup('a'.repeat(64))).status,403)
assert.deepEqual(await (await lookup(key)).json(),{count:2})
db.close()
console.log('Sharing, privacy, daily totals, opening deduplication, timer exclusions, authorization and interval boundaries passed.')
