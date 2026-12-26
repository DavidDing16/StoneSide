// Recheck the original pair, not a guessed reply, and never train on a
// handpicked position. The actual engine is checked separately in the browser.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const F=require('../rules/fullgo.js'),V=require('../web/variations.js')
const src=name=>fs.readFileSync(__dirname+'/../web/'+name+'.js','utf8')
const sheet={addEventListener(){},open:true},el={isConnected:true}
const ctx=vm.createContext({sheet,document:{addEventListener(){}},F,serial:1,
  btn:(_,icon,op)=>op,modal:(title,content)=>{ctx.content=content;el.textContent=''},$:()=>el,
  pal:()=> '白汐',inflate:(r,i)=>V.replay(F,r.n,r.moves.slice(0,i))})
vm.runInContext(src('review')+'\nthis.stats=(record,data)=>{scan={record};return scanStats(data)}',ctx)
const record={n:9,mode:'go',moves:[0,1,2,3,4,5],color:1,two:false,branch:4,shore:{seen:[5,6]}}
const copy=JSON.stringify(record)
const data=[0,-20,-20,-25,-25,-27,-27].map(blackLead=>({blackLead}))
const plies=r=>Array.from(ctx.stats(r,data),s=>s.i)
assert.deepEqual(plies(record),[5])
assert.deepEqual(plies({...record,shore:null}),[5])
assert.deepEqual(plies({...record,shore:{seen:[3,4,5,6]}}),[3,5])
for(const mode of ['imported','two'])assert.deepEqual(plies({...record,[mode]:true}),[1,3,5])
const sample={backend:'katago',visits:43,blackLead:-3,choices:[{move:10,visits:9},{move:20,visits:2}]}
async function run(){
  for(const color of [1,2]){
    const calls=[],j=color===1?5:4
    ctx.work=async(k,d)=>{
      assert.equal(k,'judge')
      const i=d.h.length-1
      calls.push(i)
      assert.equal(d.color,i%2+1)
      assert.equal(d.b,d.h.at(-1))
      assert.deepEqual(d.b,V.replay(F,9,record.moves.slice(0,i)).h.at(-1))
      if(calls.length===1)return {...sample,visits:31}
      return {...sample,blackLead:[3,7,-1.5][i-j+1]}
    }
    await ctx.checkMove({...record,color},j)
    assert.deepEqual(calls,[j-1,j-1,j,j+1])
    assert.match(ctx.content,/tide:before/)
    assert(ctx.content.includes(F.coord(9,10)))
    const points=Array.from(ctx.content.matchAll(/<strong>([^<]+)<\/strong>/g),m=>Number(m[1]))
    assert.deepEqual(points,color===1?[3,7,-1.5]:[-3,-7,1.5])
  }
  for(const invalid of [{visits:31},{blackLead:NaN},{backend:'simple'}]){
    ctx.work=async()=>({...sample,...invalid})
    await ctx.checkMove(record,5)
    assert.match(el.textContent,/搜索不足/)
    assert.doesNotMatch(ctx.content,/tide:before/)
  }
  for(const stop of [()=>ctx.serial++,()=>sheet.open=false,()=>el.isConnected=false]){
    let n=0
    ctx.work=async()=>{n++;stop();return sample}
    await ctx.checkMove(record,5)
    assert.equal(n,1)
    assert.doesNotMatch(ctx.content,/tide:before/)
    el.isConnected=sheet.open=true
  }
  assert.equal(JSON.stringify(record),copy)
  console.log('Selected pair, actual history, color, visit floor, cancellation and branch attribution passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})
