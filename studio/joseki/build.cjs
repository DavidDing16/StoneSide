const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {read,indices,lines,cues}=require('./match.cjs')
const F=require('../../rules/fullgo.js')
const studio='../制作室',dest=path.join(studio,'定式研究'),proof='.proof/joseki'
const json=p=>JSON.parse(fs.readFileSync(p,'utf8'))
// Local membership check only. Never export the tree, its annotations or its source games.
function book(){
  const sgf=fs.readFileSync(proof+'/kjd.sgf','latin1')
  const keys=new Set(),stack=[]
  let seq=[],last
  for(const [,op,key,value] of sgf.matchAll(/([();])|([A-Z]+)\s*((?:\[(?:\\[\s\S]|[^\]\\])*\]\s*)+)/g)){
    if(op==='(')stack.push([seq,last])
    else if(op===')')[seq,last]=stack.pop()
    else if(key==='B'||key==='W'){
      const x=value.charCodeAt(1)-97,y=value.charCodeAt(2)-97
      if(!seq||last===key||seq.length>=8||!(x>=0&&x<19&&y>=0&&y<19)){seq=null;continue}
      seq=[...seq,19*y+x]
      last=key
      keys.add(seq.join())
    }else if(['AB','AW','AE'].includes(key))seq=null
  }
  assert.equal(stack.length,0)
  return seq=>Array.from({length:8},(_,i)=>indices(seq,i)).some(a=>keys.has(a.join()))
}
const check=book()
const sets=[
  [...json('.proof/replay03/sample.json'),...json(studio+'/0.3/白汐/失误校准/games.json').flatMap((arr,r)=>arr.map((moves,i)=>({moves,id:'校准'+(r+1)+'D-'+(i+1),group:'野狐 '+(r+1)+'D'})))],
  json(proof+'/fox.json')
]
const rows=[...lines,...cues].map((x,i)=>({...x,kind:i<lines.length?'变化':'招法',book:check(x.seq),hits:[0,0],cases:[],points:indices(x.seq,0)}))
const seen=new Set(),stats=[]
for(const [batch,games] of sets.entries()){
  const results=[]
  for(const g of games){
    const key=g.moves.slice(0,60).join()
    assert(!seen.has(key));seen.add(key)
    const events=read(g.moves)
    results.push({group:g.group,events})
    for(const e of events){
      const row=rows[e.id+(e.kind==='cue'?lines.length:0)]
      row.hits[batch]++
      if(!row.cases.some(c=>c.batch===batch)){
        const moves=g.moves.slice(0,e.n)
        let b=F.empty(19)
        moves.forEach((j,i)=>{b=F.play(b,j,1+i%2).board})
        row.cases.push({batch,id:g.id,group:g.group,turns:e.turns,board:b,local:e.turns.map(n=>moves[n-1])})
      }
    }
  }
  for(const label of ['全部',...new Set(results.map(g=>g.group))]){
    const a=results.filter(g=>label==='全部'||g.group===label)
    const totals={batch,label,n:a.length}
    for(const kind of ['line','cue','any']){
      const lists=a.map(g=>g.events.filter(e=>kind==='any'||e.kind===kind))
      totals[kind]=[lists.filter(l=>l.length).length,lists.reduce((n,l)=>n+new Set(l.map(x=>x.k)).size,0)]
    }
    stats.push(totals)
    if(label==='全部')console.log(totals)
  }
}
console.log('Book',lines.filter(x=>check(x.seq)).length,cues.filter(x=>check(x.seq)).length)
console.log('Holdout coverage',rows.filter(r=>r.hits[1]>0).length,'both',rows.filter(r=>r.hits.every(Boolean)).length)
fs.mkdirSync(dest,{recursive:true})
const write=(name,s)=>fs.writeFileSync(path.join(dest,name),s)
write('定式试读.html',fs.readFileSync(path.join(__dirname,'review.html'),'utf8').replace('/*DATA*/',()=>JSON.stringify({rows,stats}).replaceAll('<','\\u003c')))
const csv=arr=>'\ufeff'+arr.map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')
write('定式与台词.csv',csv([['类型','局部变化','相对坐标','Kogo同手顺','选样72盘出现次数','另测900盘出现次数','白汐','双星','大肥鱼'],...rows.map(r=>[r.kind,r.name,r.seq,r.book?'有':'未查到',...r.hits,...r.voices])]))
write('覆盖统计.csv',csv([['组别','样本','局数','变化命中局数','变化命中角数','招法命中局数','招法命中角数','任一命中局数','任一命中角数'],...stats.map(r=>[r.batch?'另测':'选样',r.label,r.n,...r.line,...r.cue,...r.any])]))
const letter=n=>String.fromCharCode(97+n)
const sgfs=rows.slice(0,lines.length).map(r=>'(;GM[1]FF[4]SZ[19]CA[UTF-8]GN['+r.name+']'+r.points.map((p,i)=>';'+'BW'[i%2]+'['+letter(p%19)+letter(Math.floor(p/19))+']').join('')+')')
write('40条局部变化.sgf',sgfs.join('\n'))
