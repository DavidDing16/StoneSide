const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const F=require('../../rules/fullgo.js')
const {observe}=require('../../web/events.js')
const tide=require('../../web/baixi-core.js')(F,observe)
const games=require('../../.proof/replay03/results.json'),book=require('../../assets/voice/snow.json')
const rows=[],freq={},counts=[],seconds=Number(process.argv[3]||10)
for(const record of games)for(const color of [1,2]){
  const g={color,n:19,mode:'go',moves:[],h:[F.empty(19)],loss:[]}
  for(const [i,m] of record.moves.entries()){
    const r=F.play(g.h.at(-1),m,i%2+1,g.h)
    assert(r.ok);g.moves.push(m);g.h.push(r.board);g.loss.push(r.captured)
    const a=tide.step(g,record.events[i].confirmed,{elapsed:(i+1-(g.shore?.spoken.at(-1)?.[0]||0))*seconds})
    if(!a)continue
    const {key,ply,tag}=a
    g.shore.spoken.push([ply,key,tag])
    const line=(tide.lines[key]||book[key])[1]
    rows.push([record.title,3-color===1?'黑':'白',i+1,F.coord(19,m),key,line])
    freq[key]=(freq[key]||0)+1
  }
  counts.push(g.shore.spoken.length)
}
const range=[Math.min(...counts),Math.max(...counts)]
console.log({counts:counts.join(' '),n:counts.length,spoken:rows.length,average:rows.length/counts.length,range,freq,seconds})
if(process.argv[2])fs.writeFileSync(path.resolve(process.argv[2]),'\ufeff'+[['对局','白汐执色','手数','落点','触发键','对白'],...rows].map(row=>row.join(',')).join('\r\n'))
