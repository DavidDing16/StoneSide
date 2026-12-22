// Run against local, anonymised positional evaluations. No SGFs shipped.
const fs=require('node:fs'),path=require('node:path')
const policy=require('../../web/baixi-core.js')(require('../../rules/fullgo.js'),require('../../web/events.js').observe)
const dir=process.argv[2]
const read=name=>fs.readFileSync(path.join(dir,name),'utf8')
const games=JSON.parse(read('games.json'))
const point=m=>/^[A-HJ-T]\d+$/.test(m)?'ABCDEFGHJKLMNOPQRST'.indexOf(m[0])+19*(19-Number(m.slice(1))):-1
const scores=new Map(read('scores.jsonl').trim().split(/\r?\n/).map(line=>{
  const [id,blackLead,blackWin,visits,cs]=JSON.parse(line)
  return [id,{backend:'katago',blackLead,blackWin,visits,choices:cs.map(([p,v])=>({move:point(p),visits:v}))}]
}))
const output=['野狐同段互先,前100手棋局数,可比较手数,原版单方明显失误,新版单方总识别,其中大失误,仅考虑6手间隔的单方提醒上限,新版双方合计,101手后样本手数,101手后识别数,其中不足2目但胜率下降达标']
for(const [i,group] of games.entries()){
  const rank=i+1
  let old=0,loss=0,major=0,spoken=0,total=0,late=0,tail=0,small=0
  for(const [k,ms] of group.entries()){
    const at=t=>scores.get([rank,k,t].join(':'))
    for(const color of [1,2]){
      const shore={seen:Array.from(ms,(_,x)=>x+1),spoken:[],probes:[],invasions:[]}
      for(let j=8+color;j<ms.length;j+=2){
        const a=at(j-1),b=at(j),c=at(j+1),sign=color===1?1:-1
        if(!a||!b||!c)continue
        const g={mode:'go',n:19,color,level:'human'+rank,shore,moves:ms.slice(0,j+1)}
        if(j<=100)total++
        else tail++
        if(!policy.assess(g,j,a,b,c,at(j-2)))continue
        const p=shore.probes.at(-1)
        const now=sign*(a.blackLead-b.blackLead),after=sign*(a.blackLead-c.blackLead)
        if(j>100){
          if(p.loss){
            late++
            if(after<2&&sign*(a.blackWin-c.blackWin)*100>=(12-.5*i)*.8)small++
          }
          continue
        }
        const strict=j<=30||a.choices[0].visits>.9*a.visits
        if(!p.top&&now>=(strict?10:7)&&after>=(strict?7:5))old++
        if(p.loss)loss++
        if(p.major)major++
        const s=policy.surprise(g,false)
        if(s){spoken++;shore.spoken.push([s.ply,s.key,s.tag])}
      }
    }
  }
  const n=group.length
  if(total!==92*n)throw Error('Missing positions at rank '+rank+': '+total)
  output.push([rank+'D',n,total,old/(2*n),loss/(2*n),major/(2*n),spoken/(2*n),loss/n,tail,late,small].join(','))
}
console.log(output.join('\n'))
fs.writeFileSync(path.join(dir,'分段实测.csv'),'\ufeff'+output.join('\r\n')+'\r\n','utf8')
