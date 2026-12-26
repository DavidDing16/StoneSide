// Node 20+. Exercise the packaged Worker, including its real WASM and weights.
// A controlled transport makes overlap, retries and the absence of a second download observable.
const path=require('node:path'),vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const site=path.resolve(process.argv[2]||'out/web-0.2/site')
const page=fs.readFileSync(path.join(site,'index.html'),'utf8')
const rankURL=page.match(/rankURL="(human\/play\..*?\.js)"/)[1]
const script=fs.readFileSync(path.join(site,rankURL),'utf8')
const base=page.match(/workerModel="(.*?)"/)[1]
const cache=new Map()
const game={mode:'go',level:'human5',n:19,status:'play',moves:[180]}
const main=fs.readFileSync(path.resolve(__dirname,'../web/human.js'),'utf8')
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function check(mode){
  if(mode!=='cache')cache.clear()
  const requests=[],events=[]
  let resolveBoot,staged,workers=0,dialogs=0,compiles=0
  const booted=new Promise(r=>resolveBoot=r)
  const prefetched=new Promise(r=>staged=r)
  const note={},els={}
  const dialog={setAttribute(){},querySelector:k=>els[k]??=( {removeAttribute(){}} ),showModal(){dialogs++},close(){dialogs--},remove(){}}
  class Worker{
    constructor(url){
      workers++;assert.equal(url,rankURL)
      this.ctx=vm.createContext({
        performance,crypto:require('node:crypto').webcrypto,atob,TextDecoder,URL,Blob,Response,AbortController,
        Uint8Array,WebAssembly,console,setTimeout,clearTimeout,location:{href:'https://example.org/StoneSide/'+url},
        importScripts:()=>{compiles++;vm.runInContext(fs.readFileSync(path.join(site,base),'utf8'),this.ctx)},
        caches:{open:async()=>({put:async(k,r)=>cache.set(k,r),match:async k=>cache.get(k)?.clone()})},
        fetch:async(u,opts)=>{
          const file=new URL(u).pathname.split('/').at(-1)
          requests.push(file)
          await sleep(5)
          if(mode==='slow'&&file.startsWith('rank.')&&requests.find(x=>x.startsWith('rank.'))===file&&!u.includes('?')){
            await new Promise((resolve,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('cancelled'))))
          }
          return new Response(fs.readFileSync(path.join(site,'human',file)))
        },
        postMessage:d=>{
          if(d.error)throw Error(d.error)
          if(d.phase)events.push(d.phase)
          if(d.phase==='staged')staged()
          this.onmessage({data:d})
        }
      })
      this.ctx.self=this.ctx
      vm.runInContext(script,this.ctx)
    }
    postMessage(data){void this.ctx.onmessage({data})}
    terminate(){}
  }
  const env=vm.createContext({Worker,performance,console,setTimeout,clearTimeout,setInterval,clearInterval,rankURL,
    $:()=>note,body:{append(){}},screen:'cover',localEngine:false,startCfg:game,opt:{style:false},
    navigator:{connection:{saveData:mode==='save'}},window:{addEventListener(){}},
    document:{addEventListener(){},createElement:()=>dialog,readyState:'complete'},
    toast(){},nextAI:resolveBoot,game})
  const invoke=code=>vm.runInContext(code,env)
  invoke(main)
  const t=performance.now()
  invoke("scheduleWarmup()")
  await sleep(260)
  if(mode==='save')assert.equal(workers,0)
  else if(mode!=='early')await prefetched
  assert.equal(compiles,0);assert.equal(dialogs,0)
  const t1=performance.now()
  invoke("screen='game';prepareRank(game)")
  await booted
  assert.equal(dialogs,0);assert.equal(workers,1);assert.equal(compiles,1)
  const t2=performance.now()
  const reply=await invoke('humanMove(game)')
  assert(reply.move>=0&&reply.move!==180)
  const {chosen,other}=reply.confidence
  assert(chosen>=0&&other>=0&&chosen+other<=1.000001)
  assert(!reply.prob&&!reply.weights)
  if(mode==='cache'){
    for(const rank of [1,5,9]){
      env.sample={...game,level:'human'+rank,moves:[60,300,72,288,264,224,283,241,263]}
      const p=await invoke('new Promise(done=>studyHuman(sample,{total:100},10000,done,true))')
      assert.equal(p.rank,rank)
      assert(p.human>=0&&p.human<=1&&p.ai>=0&&p.ai<=1)
      console.log('selected rank',rank,p)
    }
  }
  const expected=mode==='cache'?0:mode==='slow'?16:15
  assert.equal(requests.length,expected)
  assert.equal(events.filter(x=>x==='ready').length,1)
  console.log(mode,{files:requests.length,preload:Math.round(t1-t),wait:Math.round(t2-t1),reply:reply.move})
}
// Five cold workers in sequence, including a deliberately slow response.
// This is a hang guard, not a performance target on shared cloud runners.
const deadline=setTimeout(()=>{throw Error('Timeout')},120000)
;(async()=>{
  for(const mode of ['early','staged','cache','save','slow'])await check(mode)
})().finally(()=>clearTimeout(deadline))
