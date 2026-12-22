const path=require('path')
const root=path.resolve(process.argv[2])
const {init,predict}=require(path.join(root,'site','worker.js'))
const cases=require(path.join(root,process.argv[3]||'cases.json'))
const top=a=>a.indexOf(Math.max(...a))
async function check(){
 console.log(await init(process.argv[4]))
 let tsum=0,tvSum=0,same=0,worst=0
 for(const c of cases){
  const p=predict(c),a=top(p.prob),b=top(c.ref)
  const tv=p.prob.reduce((s,v,i)=>s+Math.abs(v-Math.max(c.ref[i],0)),0)/2
  if(cases.length<50)console.log(c.rank,c.moves.length,a,b,p.prob[a].toFixed(4),c.ref[b].toFixed(4),tv.toFixed(5),p.total.toFixed(1))
  tsum+=p.total;tvSum+=tv;same+=a===b;worst=Math.max(worst,tv)
 }
 console.log({mean:tsum/cases.length,same,worst,avgTV:tvSum/cases.length})
}
check().catch(e=>{console.error(e);process.exitCode=1})
