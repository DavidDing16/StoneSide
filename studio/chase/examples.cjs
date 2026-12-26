// Targeted case finding outside the measurement sample. Do NOT use for rates.
const F=require('../../rules/fullgo.js'),Chase=require('../../web/chase.js')
const {games}=require('./fox.cjs')
const stats={}
let count=0,moves=0
for(const g of games('stairs')){
  count++;moves+=g.moves.length
  const endpoints=new Set()
  for(let p=1;p<g.moves.length-5;p++){
    // Three successive extensions around a corner. Include cases that
    // continue straight at first by checking the other atari candidates too.
    const a=g.moves[p],b=g.moves[p+2],c=g.moves[p+4]
    if(![1,19].includes(Math.abs(a-b))||![1,19].includes(Math.abs(b-c)))continue
    if(g.loss[p-1].length||g.loss[p].length||g.loss[p+1].length||g.loss[p+2].length||g.loss[p+3].length)continue
    if(Math.abs(a%19-g.moves[p+1]%19)+Math.abs((a/19|0)-(g.moves[p+1]/19|0))!==1)continue
    if(F.group(g.h[p+2],a).libs.length!==1||F.group(g.h[p+4],a).libs.length!==1)continue
    for(const e of Chase.at(F,g,p)){
      if(e.line.length<6)continue
      const full=e.line.every((x,j)=>g.moves[p+j]===x)
      let matching=0
      for(const x of e.line)if(x===g.moves[p+matching])matching++;else break
      const row={id:g.id,ply:p,move:F.coord(19,g.moves[p-1]),target:F.coord(19,e.target),length:e.line.length,matching}
      const z=stats[e.kind]??={full:0,distinctEnds:0}
      if(full){
        if(!z.full||z.longest.length<row.length)console.log('example',e.kind,row)
        if(!z.full||z.longest.length<row.length)z.longest=row
        z.full++
        const key=e.kind+'-'+(p+e.line.length)
        if(!endpoints.has(key))z.distinctEnds++
        endpoints.add(key)
      }
      if(!z.prefix||z.prefix.matching<matching)z.prefix=row
    }
  }
}
console.log('Examined games',count,'plies',moves,JSON.stringify(stats))
