// Score the same recorded next moves, fixing board orientation for both players.
const fs=require('node:fs'), path=require('node:path')
const dir=path.resolve(process.argv[2])
const read=name=>JSON.parse(fs.readFileSync(path.join(dir,name+'.json'),'utf8'))
const cases=read('cases'), {rows}=read('chrome')
const src=fs.readFileSync(path.resolve(__dirname,'../fullgo.js'),'utf8')
  .replace('Math.floor(Math.random()*8),last)','0,last)')
  .replace('return sample(opts,1.42)','return distribution(opts,1.42)')
if(!src.includes('return distribution(opts,1.42)')||src.includes('Math.floor(Math.random()*8),last)'))throw Error('Check baseline source')
Function('module',src)({})
const G=globalThis.FullGo
if(G.engine()!=='katago')throw Error('WASM unavailable')
const stats=[]
for(const [k,c] of cases.entries()){
  if(c.index<0)continue
  const {rank,moves,target,ref,normal}=c,r=rows[k]
  if(rank!==r.rank||moves.length!==r.ply||r.native!==ref.indexOf(Math.max(...ref)))throw Error('Case mismatch')
  const h=[G.empty(19)]
  for(const [i,x] of moves.entries()){
    const v=G.play(h.at(-1),x,1+i%2,h)
    if(!v.ok)throw Error(v.reason)
    h.push(v.board)
  }
  const opts=G.ai(h.at(-1),1+moves.length%2,h,1,900,moves.at(-1))
  if(!Array.isArray(opts)&&opts!==-1)throw Error('Baseline changed')
  const friend=opts===-1?0:(opts.find(o=>o.move===target)?.prior||0)
  const w=ref.slice(0,361).map((p,i)=>Math.max(0,p)*Math.max(1e-6,normal[i])**(-.08))
  const native=w[target]/w.reduce((s,x)=>s+x,0)
  stats.push({rank,friend,native,browser:r.agreement,top:r.top===target})
}
const scores={}
for(const rank of [4,5,6,0]){
  const a=stats.filter(r=>!rank||r.rank===rank)
  const mean=f=>a.reduce((s,x)=>s+f(x),0)/a.length
  const summary={n:a.length,top:a.filter(r=>r.top).length}
  for(const k of ['friend','native','browser']){
    summary[k]={prob:mean(r=>r[k]),nll:mean(r=>-Math.log(Math.max(1e-8,r[k])))}
  }
  scores[rank]=summary
}
console.log(scores)
fs.writeFileSync(path.join(dir,'comparison.json'),JSON.stringify(scores,null,2))
