// A portable snapshot of the player's own games and companion journals. Input is
// data, never a localStorage dump. Rebuild each allowed field and play the moves.
const Travel=(()=>{
  const earlyRoles=['snow','gem','deep'],roles=[...earlyRoles,'yan','ye','zhou']
  // Older readers would silently discard the three new journals. Use a new
  // format number for six and explicitly upgrade the two three-role formats.
  const early=['StoneSide/album-1','StoneSide/album-2']
  const format='StoneSide/album-3',packed='StoneSide/album-4',maxBytes=64*1024*1024
  // Very long games can contain hundreds of repeated observation keys.
  // Only use the tuple form if a normal JSON file would exceed the read limit.
  const columns=['ply','top','loss','level','source','visits','major','caught','book','clear','easy','best','grade']
  function file(data,limit=maxBytes){
    const blob=(o,fn)=>new Blob([JSON.stringify(o,fn)],{type:'application/json'})
    const fits=b=>b.size<=Math.min(maxBytes,limit)
    let b=blob(data)
    if(fits(b))return b
    b=blob({...data,format:packed},(k,v)=>k==='probes'&&Array.isArray(v)?v.map(p=>columns.map(name=>p[name])):v)
    check(fits(b),'整理后仍超过单份棋册 64 MiB 的恢复上限。请勿清除本站数据。')
    return b
  }
  function check(value,why='这份棋册有损坏或缺失的记录。'){
    if(!value)throw Error(why)
    return value
  }
  function obj(o){check(o&&typeof o==='object'&&!Array.isArray(o));return o}
  function text(s,n){check(typeof s==='string'&&s.length<=n);return s}
  function int(i,a=0,b=Number.MAX_SAFE_INTEGER){check(Number.isSafeInteger(i)&&i>=a&&i<=b);return i}
  const flag=v=>{check(typeof v==='boolean');return v}
  const list=(a,n)=>{check(Array.isArray(a)&&a.length<=n);return a}
  const key=s=>{
    check(/^[a-z0-9._-]+$/i.test(text(s,100))&&!Object.hasOwn(Object.prototype,s))
    return s
  }
  const term=s=>{
    check(/^[a-zA-Z0-9 :._-]+$/.test(text(s,160))&&!Object.hasOwn(Object.prototype,s))
    return s
  }
  const day=d=>{check(/^\d{4}-\d\d-\d\d$/.test(text(d,10))&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d);return d}
  function fields(src,dst,arr,fn){
    for(const k of arr)if(Object.hasOwn(src,k)&&src[k]!=null)dst[k]=fn(src[k])
    return dst
  }
  function contributions(rows){
    return list(rows,1200).map(t=>{
      const r={ply:int(t.ply,1,5000),group:term(t.group)}
      return fields(t,r,['id','key'],term)
    })
  }
  function shore(s,r){
    const cap=r.moves.length,ply=i=>int(i,1,cap)
    const seen=list(s.seen,cap).map(ply)
    check(seen.every((i,j)=>!j||seen[j-1]<i))
    const probes=list(s.probes,cap).map(a=>{
      if(Array.isArray(a)){
        check(a.length===columns.length)
        a=Object.fromEntries(columns.map((k,i)=>[k,a[i]]))
      }
      check(a.ply%2===r.color%2&&seen.includes(a.ply)&&seen.includes(a.ply+1))
      const p={ply:ply(a.ply),top:flag(a.top),loss:flag(a.loss),level:term(String(a.level)),
        source:a.source==='browser'?'browser':'local',visits:int(a.visits??0)}
      fields(a,p,['major','caught','book','clear','easy'],flag)
      if(a.best!=null)p.best=int(a.best,-1,r.n*r.n-1)
      if(['good','fine'].includes(a.grade))p.grade=a.grade
      return p
    })
    check(probes.every((a,j)=>!j||probes[j-1].ply<a.ply))
    const spoken=list(s.spoken||[],cap*3).map(a=>{
      const [i,k,t,c]=list(a,4)
      return [ply(i),key(k),term(t),c==null?null:int(c,0,3)]
    })
    const invasions=list(s.invasions||[],cap).map(a=>({ply:ply(a.ply),point:int(a.point,0,r.n*r.n-1),
      side:int(a.side,1,2),corner:{key:'invade33',corner:text(a.corner.corner,2)}}))
    const kos=list(s.kos||[],cap).map(a=>({ply:ply(a.ply),point:int(a.point,0,r.n*r.n-1),removed:int(a.removed,0,r.n*r.n-1)}))
    return {seen,probes,spoken,invasions,kos,steady:!!s.steady,round:int(s.round||0)}
  }
  function record(F,B,o,inspect){
    obj(o)
    const n=o.n,mode=o.mode
    check([9,13,19].includes(n)&&(mode==='go'||mode==='quick'&&n===9)&&!o.pid)
    const moves=list(o.moves,5000).map(i=>int(i,mode==='go'?-1:0,n*n-1))
    const r={id:key(o.id),n,mode,moves,date:text(o.date||'',64),who:key(o.who||'legacy'),
      color:int(o.color,1,2),level:term(String(o.level??1)),two:flag(o.two??false),finished:flag(o.finished)}
    r.status=r.finished?'done':o.status==='count'&&mode==='go'?'count':'play'
    fields(o,r,['archived'],int)
    fields(o,r,['day'],day)
    fields(o,r,['era'],key)
    fields(o,r,['memoryFrom','branch'],v=>int(v,0,5001))
    fields(o,r,['countFrom'],v=>int(v,0,moves.length))
    fields(o,r,['result','desc'],v=>text(v,240))
    fields(o,r,['imported','scoreDone'],flag)
    fields(o,r,['winner'],v=>int(v,0,2))
    if(o.josekiRows)r.josekiRows=contributions(o.josekiRows)
    check(!r.imported||r.finished)
    const h=[F.empty(n)],loss=[]
    for(const [j,i] of moves.entries()){
      const p=mode==='go'?F.play(h.at(-1),i,j%2+1,h):B.play(h.at(-1),i,j%2+1)
      check(p.ok,'发现不符合棋规的落子，已取消导入。')
      h.push(p.board)
      if(inspect)loss.push(p.captured)
    }
    const board=h.at(-1)
    const groups=a=>{
      const points=list(a,n*n).map(i=>int(i,0,n*n-1))
      check(points.every(i=>board[i])&&new Set(points).size===points.length)
      const dead=F.score(board,points).dead
      check(points.length===dead.length)
      return dead
    }
    r.dead=groups(o.dead||[])
    if(r.scoreDone)check(r.finished&&!r.imported&&mode==='go'&&F.score(board,r.dead).winner===r.winner)
    if(r.status==='count'&&o.proposal){
      r.proposal=groups(o.proposal)
      if(o.reviewGroups){
        const ids=list(o.reviewGroups,n*n).map(i=>int(i,0,n*n-1))
        check(new Set(ids).size===ids.length&&ids.every(i=>board[i]&&!r.proposal.includes(i)&&Math.min(...F.group(board,i).stones)===i))
        r.reviewGroups=ids
      }
    }
    if(o.shore)r.shore=shore(o.shore,r)
    // A validated board history can be used once for the compact index.
    // Never accept a summary from the file or retain a game's board history.
    if(inspect&&mode==='go'&&r.finished)inspect(r,h,loss)
    return r
  }
  function journal(F,B,b,who){
    obj(b)
    const out={}
    fields(b,out,['last','rounds'],int)
    fields(b,out,['era','lastId'],key)
    fields(b,out,['name'],s=>text(s,12))
    fields(b,out,['wind','waves'],flag)
    fields(b,out,['firstEnd','since'],day)
    if(b.recent)out.recent=list(b.recent,30).map(s=>({setting:term(s.setting),day:day(s.day),n:int(s.n),lost:int(s.lost,0,s.n)}))
    if(b.joseki){
      const totals=Object.create(null)
      for(const [k,n] of Object.entries(obj(b.joseki.totals)))totals[term(k)]=int(n)
      out.joseki={totals,recent:list(b.joseki.recent,65).map(s=>({game:key(s.game),rows:contributions(s.rows)}))}
    }
    for(const id of ['legacy','page'])if(b[id]){
      const p=record(F,B,b[id])
      check(p.mode==='go'&&p.who===who&&!p.two&&!p.finished&&p.moves.at(-1)>=0&&p.moves.length%2===p.color%2)
      out[id]=p
    }
    if(b.kept){
      const ids=new Set()
      out.kept=list(b.kept,50000).map(m=>{
        const row={id:key(m.id),n:int(m.n),ply:int(m.ply,1,5000),point:int(m.point,0,m.n*m.n-1),date:text(m.date||'',64)}
        const k=row.id+'#'+row.ply
        check([9,13,19].includes(row.n)&&!ids.has(k));ids.add(k)
        if(m.note)row.note=text(m.note,120)
        return row
      })
      const first=out.kept[0]
      check(!first&&!out.page||first&&out.page?.id===first.id&&out.page.moves.length===first.ply)
    }
    return out
  }
  function matches(r,m,role){
    return r&&r.who===role&&r.mode==='go'&&!r.imported&&!r.two&&r.n===m.n&&
      m.ply%2===r.color%2&&r.moves[m.ply-1]===m.point
  }
  function prefix(r,page){
    return !!r&&r.id===page.id&&r.mode===page.mode&&r.n===page.n&&r.who===page.who&&
      r.color===page.color&&!!r.two===!!page.two&&!!r.imported===!!page.imported&&
      page.moves.every((p,i)=>r.moves[i]===p)
  }
  async function validate(F,B,data,tick,inspect){
    check([format,packed,...early].includes(obj(data).format),'请选择「留一手」导出的棋册备份文件。')
    const games=[],ids=new Map()
    const all=list(data.games,100000)
    let plies=0
    for(const item of all){
      plies+=list(item.moves,5000).length
      check(plies<=6000000,'棋谱合计超过六百万手的单次恢复上限，请保留原资料。')
      const r=record(F,B,item,inspect)
      check(!ids.has(r.id));ids.set(r.id,r);games.push(r)
      if(tick&&games.length%16===0)await tick(games.length,all.length)
    }
    const active=data.active?record(F,B,data.active):null
    if(active)check(!active.finished&&!ids.has(active.id))
    const books={},source=obj(data.books)
    const legacy=early.includes(data.format)
    for(const role of roles){
      if(legacy&&!earlyRoles.includes(role)&&!Object.hasOwn(source,role)){books[role]={};continue}
      const b=books[role]=journal(F,B,source[role],role)
      for(const p of [b.page,b.legacy])if(p&&ids.has(p.id)){
        const full=ids.get(p.id)
        check(full.finished&&prefix(full,p),'收藏片段和同编号棋谱的手顺不同，已取消操作。')
      }
      for(const m of b.kept||[]){
        const r=ids.get(m.id)||[b.page,b.legacy].find(p=>p?.id===m.id&&p.moves.length===m.ply)
        check(matches(r,m,role)&&(!ids.has(m.id)||r.finished),'有收藏无法对应到棋谱，已取消导入。')
      }
    }
    return {format,games,active,books}
  }
  return {format,roles,validate,matches,prefix,maxBytes,file}
})()
if(typeof module!=='undefined')module.exports=Travel
