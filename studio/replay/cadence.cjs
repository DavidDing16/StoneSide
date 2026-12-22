// Playback simulation, one timeline per seat. Not live usage or timing from the SGFs.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.resolve(__dirname,'../..'),F=require('../../rules/fullgo.js')
const {observe}=require('../../web/events.js')
const records=require('../../.proof/replay03/results.json')
const {execFileSync}=require('node:child_process')
const lengths=new Map()
function duration(key){
  if(!lengths.has(key)){
    const file=path.join(root,'assets/voice',key.startsWith('bx')?'baixi':'snow',key+'.mp3')
    const t=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',file],{encoding:'utf8'}))
    assert(t>0,key);lengths.set(key,t)
  }
  return lengths.get(key)
}
const policy=require('../../web/baixi-core.js')(F,observe)
function replay(seconds,round=0){
  const totals=[],rows=[],stats={seconds,round,games:0,lines:0,early:0,silent30:0,approach:[0,0],firstApproach:[0,0],invade33:[0,0],enclose:[0,0]}
  for(const r of records)for(const color of [1,2]){
    const g={n:19,color,mode:'go',moves:[],h:[F.empty(19)],loss:[]}
    let t=0,start=0,end=duration(color===1?'startB':'startW'),first=true
    for(const [idx,m] of r.moves.entries()){
      const side=idx%2+1,ply=idx+1,ev=r.events[idx]
      const result=F.play(g.h.at(-1),m,side,g.h)
      assert(result.ok);g.moves.push(m);g.h.push(result.board);g.loss.push(result.captured)
      t+=side===color?seconds:1
      const a=policy.step(g,ev.confirmed,{round,blocked:t<end,greeting:start===0,elapsed:t-start})
      if(side===color&&ev.corner&&ply<=50){
        const k=ev.corner.key
        if(['approach','enclose','invade33'].includes(k)){
          const hit=+(k==='approach'?['bxApproach','bxHigh'].includes(a?.key):
            k==='enclose'?a?.key==='bxHome':['bxInvade','bxAgain'].includes(a?.key))
          stats[k][0]+=hit;stats[k][1]++
          if(k==='approach'&&first){stats.firstApproach[0]+=hit;stats.firstApproach[1]++;first=false}
        }
      }
      if(!a)continue
      g.shore.spoken.push([ply,a.key,a.tag])
      rows.push([r.id,color,ply,a.key,t,t-start])
      start=t;end=t+duration(a.key)
      stats.lines++;if(ply<=30)stats.early++
    }
    stats.games++;const count=g.shore.spoken.length;totals.push(count)
    if(!g.shore.spoken.some(([j])=>j<=30))stats.silent30++
  }
  console.log({...stats,range:[Math.min(...totals),Math.max(...totals)],mean:(stats.lines/stats.games).toFixed(1)})
  return rows
}
for(const s of [3,10]){
  const rows=replay(s)
  if(process.argv[2])fs.writeFileSync(path.resolve(process.argv[2]+'-'+s+'.json'),JSON.stringify(rows))
}
