// Only local, ordered, alternating sequences from an empty corner. No evaluation here.
const Joseki=(()=>{
  const roots=Array.from({length:4},()=>({}))
  const col=' ABCDEFGHJKLMNOPQRST'
  const labels={OneLow:'一间低夹',TwoLow:'二间低夹',OneHigh:'一间高夹',TwoHigh:'二间高夹',
    Knight:'小飞守角',Jump:'一间跳应',Gun:'双枪定式',Fly:'小飞进角',Guard:'小尖守',
    Avalanche:'雪崩起手',Attach:'托退',Corner:'点三三',Pincer:'夹击变化',Lean:'跳靠'}
  const direct=['OneLow','TwoLow','OneHigh','TwoHigh','Gun']
  function add(seq,key,group){
    const path=seq.split(' ')
    for(let t=0;t<8;t++){
      let node=roots[t&3]
      for(const p of path){
        let x=col.indexOf(p[0]),y=+p.slice(1)
        if(t&4)[x,y]=[y,x]
        const index=(t&2?y-1:19-y)*19+(t&1?19-x:x-1)
        node=node[index]??={}
      }
      node.event={key,group,id:direct.includes(key)?key:seq}
    }
  }
  for(const [prefix,x] of [['D4 F3',6],['C4 E3',5],['C4 E4',5]]){
    direct.slice(0,4).forEach((key,i)=>add(prefix+' '+col[x+2+i%2]+(i<2?3:4),key,'response'))
  }
  add('D4 F3 C6','Knight','response')
  add('D4 F3 D6','Jump','response')
  add('D4 F3 C6 D2','Fly','entry')
  add('D4 F3 C6 D2 C3','Guard','guard')
  add('C4 E4 E3 F3 D3','Attach','reply')
  // Silent intermediate nodes also prevent a known continuation becoming a deviation.
  add('D4 F3 E3 F4',null,'stand')
  add('C4 E3 D5',null,'response')
  add('D4 C3 D3 C4',null,'extend')
  const lines={
    Gun:['D4 F3 C6 D2 C3 J3'],
    Choose:['D4 F3 C6 D2 C3 J4','D4 F3 C6 D3 C3 C2 E3 D2','D4 F3 C6 D2 G3 G4',
      'D4 F3 C6 D2 G3 G2','D4 F3 D6 D2 C3 J3','D4 F3 D6 D2 H3 C3','D4 F3 D6 C3 D3 D2 C4 B2',
      'D4 F3 E3 F4 C6 C8','D4 F3 E3 F4 D6 C8','D4 F3 E2 F2 E3 F4','D4 F4 F3 G3 E3 H4',
      'C4 E4 E3 F3 D3 F4','C4 E4 E3 F3 D3 G4','C4 E4 E5 F5 D5 C3','C4 E4 E5 C3 D4 D3',
      'C4 E4 D6 C3 B3 D3','D5 D3 C3 C2 C4 E2','D5 D3 F4 F3 G3 G4'],
    Pincer:['D4 F3 H3 C3 D3 C4 D5 D2','D4 F3 H3 C3 C4 D3','D4 F3 H3 F5 D6 J4',
      'D4 F3 H3 F5 H5 D6','D4 F3 J3 C3 D3 C4 D5 D2','C4 E3 G3 D5 C5 D6','C4 E3 G3 D5 D4 E4',
      'C4 E3 H4 D5 D4 E4 E5 C5','C4 E4 G3 C3 D3 D4','C4 E4 H4 D7 E5 F5','C4 E4 H4 D6 E5 D5'],
    Lean:['D4 F3 F4 G4 F5 D3','D4 F3 F4 G4 F5 E3','D4 F3 F4 E4 E5 E3','D4 F3 F4 G4 E3 F5'],
    Corner:['D4 C3 D3 C4 C6 C5 D5 B6','D4 C3 D3 C4 C6 B6','D4 C3 D3 C4 C5 B5 B6 C6',
      'D4 C3 D3 C4 C5 B5 C6 B6','D4 C3 D3 C4 D5 B6'],
    Avalanche:['C4 E4 E3 D4 D3 C5']
  }
  for(const [key,seqs] of Object.entries(lines))for(const seq of seqs)add(seq,key,'line:'+seq.slice(0,5))
  function corner(p){
    const x=p%19,y=Math.floor(p/19)
    return p<0||x===9||y===9?-1:Number(x>9)+2*Number(y<9)
  }
  const near=(a,b)=>Math.max(Math.abs(a%19-b%19),Math.abs(Math.floor(a/19)-Math.floor(b/19)))<=2
  // Re-read just this corner from the move log. Undo and resume need no mutable trie cursor.
  function read(g,n=g.moves.length){
    if(g.n!==19||n>100||n<3||g.two||g.imported||g.pid||g.mode!=='go')return
    const k=corner(g.moves[n-1])
    if(k<0)return
    let node=roots[k],last=0,depth=0,response=false
    for(let j=1;j<=n;j++){
      if(g.loss?.[j-1]?.some(p=>corner(p)===k))return
      const p=g.moves[j-1]
      if(corner(p)!==k)continue
      if((last&&(j-last)%2===0)||(depth>=2&&j-last>13))return
      if(depth===2)response=nodeHasResponse(node)
      const child=node[p]
      if(!child){
        if(j!==n)return
        if(depth===2&&response)return {k,group:'response'}
        if(depth<4||j-last>3||!near(p,g.moves[last-1]))return
        const expected=Object.keys(node).filter(x=>x!=='event').map(Number)
        if(expected.length)return {k,expected}
        return
      }
      node=child;last=j;depth++
    }
    if(node.event)return {k,depth,...node.event}
    if(depth===3&&response)return {k,depth,group:'response'}
    if(depth>=3)return {k,depth}
  }
  const nodeHasResponse=node=>node&&Object.values(node).some(a=>a.event?.group==='response')
  // recent is a bounded cache for v0.5 saves. Each resumable game now also
  // carries its own contribution so undo still works after cache eviction.
  const keys=rows=>new Set(rows.flatMap(row=>[row.group,row.id,row.key]).filter(Boolean))
  function change(m,rows,delta){
    for(const k of keys(rows))m.totals[k]=(m.totals[k]||0)+delta
  }
  function record(book,g,e){
    if(!g.id||!e?.group)return
    const m=book.joseki??={totals:{},recent:[]}
    const index=m.recent.findIndex(a=>a.game===g.id)
    const game=index<0?{game:g.id,rows:g.josekiRows||[]}:m.recent.splice(index,1)[0]
    g.josekiRows=game.rows
    m.recent.unshift(game)
    if(m.recent.length>65)m.recent.pop()
    const ply=g.moves.length
    if(game.rows.some(x=>x.ply===ply))return
    change(m,game.rows,-1)
    game.rows.push({ply,group:e.group,id:e.id,key:e.key})
    change(m,game.rows,1)
    return true
  }
  function trim(book,g){
    const m=book.joseki
    if(!m)return
    const game=m.recent.find(a=>a.game===g.id)||(g.josekiRows&&{rows:g.josekiRows})
    if(!game)return
    const keep=game.rows.filter(x=>x.ply<=g.moves.length)
    if(keep.length===game.rows.length)return
    change(m,game.rows,-1)
    g.josekiRows=game.rows=keep
    change(m,keep,1)
    return true
  }
  function summary(book){
    const tally=book.joseki?.totals||{}
    return Object.entries(labels).map(([k,name])=>[name,tally[k]||0])
      .filter(([,n])=>n).sort((a,b)=>b[1]-a[1])
  }
  function pick(g,e,book,seconds){
    if(!e?.key)return
    const s=g.shore,n=g.moves.length,past=s.spoken.filter(x=>x[2]==='joseki')
    if(past.some(x=>x[3]===e.k)||n-(past.at(-1)?.[0]??-100)<10||
       n-(s.spoken.at(-1)?.[0]??-100)<2||seconds<5)return
    const m=book.joseki,here=keys(m?.recent.find(a=>a.game===g.id)?.rows||g.josekiRows||[])
    const prior=k=>(m?.totals[k]||0)-Number(here.has(k))
    const count=prior(e.id),total=prior(e.group)
    const often=count>=3&&count*2>=total,fresh=total>=4&&!count,rare=total>=7&&count>0&&count*5<=total
    const seed=(s.round||0)+e.k+total
    let key=e.key
    if(often||fresh){
      if(direct.includes(key))key+=often?'Often':'New'
      else key=(often?['Familiar','Remember']:['New','Switch'])[seed%2]
    }else if(rare)key='Rare'
    else if(['Knight','Jump','Fly','Guard'].includes(key)){
      // Leave room for the completed shape, especially the sixth move of the double gun.
      if(seed%4!==({Knight:1,Jump:1,Fly:2,Guard:3})[key])return
    }
    if(past.some(x=>x[1]==='bxJ'+key))return
    return {key:'bxJ'+key,tag:'joseki',ply:n,k:e.k}
  }
  function doubt(g,j,profile,probe){
    const e=read(g,j)
    const level=Number(/^(?:human)?([1-9])d?$/.exec(g.level)?.[1])
    if(!/^(human[1-9]|[1-9]d)$/.test(g.level)||j<5||j%2!==g.color%2||!e?.expected||!profile||!level||profile.rank!==level||probe?.ply!==j||!probe.loss||
       probe.top||probe.level!==String(g.level)||!probe.clear||
       ![profile.human,profile.ai].every(p=>Number.isFinite(p)&&p>=0&&p<.01))return
    if(!e.expected.includes(probe.best))return
    const s=g.shore
    if(s.spoken.some(x=>x[2]==='joseki'&&(x[3]===e.k||j+1-x[0]<10||x[1].startsWith('bxJDoubt')))||
       j+1-(s.spoken.at(-1)?.[0]??-100)<3)return
    return {key:'bxJDoubt'+(1+(s.round||0)%3),tag:'joseki',k:e.k,ply:j+1}
  }
  return {read,record,trim,summary,pick,corner,doubt}
})()
if(typeof module!=='undefined')module.exports=Joseki
