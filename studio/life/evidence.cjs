// Optional external-label audit. No raw record, player or archive path is emitted.
// See evidence.md for the pinned public samples and the meaning of "not marked".
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib')
const crypto=require('node:crypto')
const F=require('../../rules/fullgo.js'),Life=require('../../web/life.js')
const sha=b=>crypto.createHash('sha256').update(b).digest('hex')
const archives={
  cwi:{file:'../../.proof/tesuji/cwi.tgz',
    digest:'4270f4993433ca82af304150caa286185715fc13c54f822d47bc9723bb12d1ef'},
  kgs1702:{url:'https://dl.u-go.net/gamerecords/KGS-2017_02-19-525-.tar.gz',
    digest:'60c2ac54ca5434943b67ee6cebe2cc2363c096ac4d4e4bf918da196517eac366'},
  kgs1602:{url:'https://dl.u-go.net/gamerecords/KGS-2016_02-19-577-.tar.gz',
    digest:'26174f0fceff156b626973e9c7e841423c0098b52d7a684127228699d58ea2d7'},
  kgs1703:{url:'https://dl.u-go.net/gamerecords/KGS-2017_03-19-717-.tar.gz',
    digest:'53cac5a701fdfbdbdbfcce2c68917c606818bb4813f31381576349f36447a8d3'}
}
async function load(spec){
  let body
  if(spec.file)body=fs.readFileSync(path.join(__dirname,spec.file))
  else{
    const response=await fetch(spec.url,{signal:AbortSignal.timeout(30000),redirect:'error'})
    assert(response.ok,'KGS download failed '+response.status)
    const received=[]
    let size=0
    for await(const chunk of response.body){
      size+=chunk.length
      assert(size<=1000000,'KGS sample exceeded 1 MB')
      received.push(chunk)
    }
    body=Buffer.concat(received)
  }
  assert.equal(sha(body),spec.digest,'Source archive changed')
  return body
}
// Walk the pinned .tar.gz snapshots in memory, without extracting names or files.
function* records(tgz){
  const tar=zlib.gunzipSync(tgz,{maxOutputLength:256*1024*1024})
  for(let at=0;at<tar.length;){
    const head=tar.subarray(at,at+512)
    if(!head[0])break
    const size=parseInt(head.toString('ascii',124,136),8)
    assert(Number.isSafeInteger(size)&&size>=0&&at+512+size<=tar.length)
    if((!head[156]||head[156]===48)&&/\.sgf$/i.test(head.toString('latin1',0,100).split('\0')[0]))
      yield tar.subarray(at+512,at+512+size)
    at+=512+Math.ceil(size/512)*512
  }
}
const ensure=(ok,why)=>{if(!ok)throw Error(why)}
// Only one linear SGF tree. Respect escaped brackets and ignore all non-game tags.
function read(raw){
  const keep=new Set('GM SZ HA PL AB AW AE B W TB TW KM RU RE'.split(' '))
  const pattern=/\s*(\(|\)|;|[A-Z]+|\[(?:[^\]\\]|\\[\s\S])*\])/y
  const s=raw.toString('latin1').trim(),nodes=[]
  let key,node,closed=false
  for(let i=0;i<s.length;){
    const m=pattern.exec(s)
    ensure(m&&!closed,'malformed')
    const token=m[1]
    if(!i)ensure(token==='(','malformed')
    else if(token===';'){nodes.push(node=Object.create(null));key=null}
    else if(token===')')closed=true
    else if(token==='(')throw Error('variation')
    else if(token[0]==='['){
      ensure(node&&key,'malformed')
      if(keep.has(key))node[key].push(token.slice(1,-1))
    }else{
      key=token
      ensure(node&&!node[key],'malformed')
      if(keep.has(key))node[key]=[]
    }
    i=pattern.lastIndex
  }
  ensure(closed&&nodes.length,'malformed')
  return nodes
}
function replay(nodes){
  const root=nodes[0],end=nodes.at(-1),n=Number(root.SZ||19)
  ensure([9,13,19].includes(n)&&Number(root.GM||1)===1,'format')
  ensure(!nodes.some(x=>x.AB||x.AW||x.AE||x.PL||Number(x.HA||0)!==0),'setup')
  ensure(end.TB&&end.TW&&nodes.slice(0,-1).every(x=>!x.TB&&!x.TW),'annotationNode')
  const moves=[],h=[F.empty(n)],prisoners=[0,0,0]
  function point(s){
    const x=s.charCodeAt(0)-97,y=s.charCodeAt(1)-97
    ensure(/^[a-s]{2}$/.test(s)&&x<n&&y<n,'coordinate')
    return x+y*n
  }
  for(const x of nodes){
    if(!x.B&&!x.W)continue
    const side=moves.length%2+1,v=side===1?x.B:x.W
    ensure(!(x.B&&x.W)&&v?.length===1,'turn')
    const p=v[0]===''||v[0]==='tt'?-1:point(v[0])
    const r=F.play(h.at(-1),p,side,h)
    ensure(r.ok,'illegal')
    prisoners[side]+=r.captured.length
    moves.push(p);h.push(r.board)
  }
  ensure(moves.length,'empty')
  const owner=F.empty(n)
  for(const c of [1,2])for(const label of c===1?end.TB:end.TW){
    const pair=label.split(':')
    const a=point(pair[0]),b=point(pair.at(-1))
    ensure(pair.length<=2&&a%n<=b%n&&a<=b,'rectangle')
    for(let y=Math.floor(a/n);y<=Math.floor(b/n);y++)
      for(let x=a%n;x<=b%n;x++){
        const i=y*n+x
        ensure(!owner[i],'overlap')
        owner[i]=c
      }
  }
  const id=sha(n+':'+moves.join(',')).slice(0,14)
  return {id,n,h,moves,prisoners,owner,komi:Number(root.KM),rules:String(root.RU||''),result:String(root.RE||'')}
}
function adj(p,n){
  const out=[]
  if(p%n)out.push(p-1)
  if(p%n<n-1)out.push(p+1)
  if(p>=n)out.push(p-n)
  if(p<n*n-n)out.push(p+n)
  return out
}
// Eligibility is fixed before running the engine or the life reader. Restrict
// the study to territory-style records. Area markup can include friendly stones.
function inspect(g){
  const {n,h,owner,prisoners,komi,result,rules}=g
  const board=h.at(-1),empty=board.slice(),labels=new Set()
  for(const [p,c] of board.entries())if(c&&owner[p]){
    ensure(c!==owner[p],'friendly')
    labels.add(p)
    empty[p]=0
  }
  for(const p of labels)
    ensure(adj(p,n).every(q=>board[p]!==board[q]||labels.has(q)),'partial')
  // Flood a clean board independently of F.score. Require exact agreement
  // for every empty point, including removed stones and neutral points.
  const seen=new Set()
  for(let p=0;p<empty.length;p++)if(!empty[p]&&!seen.has(p)){
    let border=0
    const area=[p]
    seen.add(p)
    for(const i of area)for(const j of adj(i,n)){
      if(empty[j])border|=empty[j]
      else if(!seen.has(j)){area.push(j);seen.add(j)}
    }
    if(!area.every(i=>owner[i]===(border===3?0:border)))return {labels,excluded:'region'}
  }
  // The SGF score never selects labels. Once those are frozen, check whether
  // territory or area counting with the recorded komi reproduces the margin.
  const margin=a=>a.reduce((s,c)=>s+(c===1?1:c===2?-1:0),0)
  const territory=margin(owner)+prisoners[1]-prisoners[2]-margin([...labels].map(i=>board[i]))-komi
  const area=margin(owner)+margin(empty)-komi
  const score=/^([BW])\+(\d+(?:\.\d+)?)$/.exec(result)
  const recorded=score?(score[1]==='B'?1:-1)*Number(score[2]):NaN
  const check=(rules==='Japanese'?territory===recorded:['Chinese','AGA'].includes(rules)?area===recorded:
    area===recorded||territory===recorded)
  return {labels,excluded:check?'':'margin'}
}
function add(m,k,by=1){m[k]=(m[k]||0)+by}
function first(g,color){
  const h=g.h
  return color===1+g.moves.length%2?h:[...h,F.play(h.at(-1),-1,3-color,h).board]
}
function play(h,p,side){return F.play(h.at(-1),p,side,h)}
// Test a fixed two-move plan against every legal white response (even tenuki).
// The SGF has already ended. These continuations use StoneSide's own rules.
function* replies(h){
  for(let p=-1;p<h.at(-1).length;p++){
    const r=play(h,p,2)
    if(r.ok)yield [...h,r.board]
  }
}
function counterexamples(g,labels){
  const b=g.h.at(-1),at=x=>b.findIndex((_,i)=>F.coord(g.n,i)===x)
  if(g.id==='f2494e7b5a8afa'){
    const s=at('S6'),t5=at('T5'),t6=at('T6'),stones=F.group(b,s).stones
    assert.equal(stones.length,2)
    assert(stones.every(p=>b[p]===2&&!labels.has(p)))
    const win=(r,p)=>{
      assert(r.ok&&stones.every(x=>r.captured.includes(x)))
      assert(F.group(r.board,p).libs.length>=2)
    }
    function force(h,p,q){
      const r=play(h,p,1)
      assert(r.ok)
      if(r.captured.includes(s)){win(r,p);return 0}
      let count=0
      for(const a of replies([...h,r.board])){win(play(a,q,1),q);count++}
      return count
    }
    assert.equal(force(first(g,1),t5,t6),166)
    assert.equal(force(first(g,1),t6,t5),166)
    let starts=0,immediate=0,answers=0
    for(const h of replies(first(g,2))){
      const n=h.at(-1)[t5]?force(h,t6,t5):force(h,t5,t6)
      starts++;answers+=n
      if(!n)immediate++
    }
    assert.deepEqual([starts,immediate,answers],[168,2,27390])
  }
  if(g.id==='0f6aed3fbdef37'){
    const s=at('B19'),stones=F.group(b,s).stones
    assert.equal(stones.length,3)
    assert(stones.every(p=>b[p]===2&&labels.has(p)))
    for(const [p,q,count] of [['A19','C19',2],['C19','A19',21]]){
      const h=first(g,1).slice(),r=play(h,at(p),1)
      assert(r.ok);h.push(r.board)
      const answer=play(h,at('A17'),2)
      assert(answer.ok&&answer.captured.length===count)
      assert(stones.every(i=>answer.board[i]===2))
      h.push(answer.board)
      assert.equal(play(h,at(q),1).reason,'suicide')
    }
  }
}
// Check the immediate guard. A neighbouring capture can matter even when
// filling either shared liberty loses a race on the board as it stands.
function reason(g,c,chains){
  const coord=i=>F.coord(g.n,i)
  if(c.guard==='ko'){
    const h=first(g,3-c.color),p=c.libs[0],r=play(h,p,3-c.color)
    if(!r.ok){assert.equal(r.reason,'ko');return coord(p)+' blocked'}
    assert.deepEqual(r.captured,[c.at])
    assert.equal(F.play(r.board,c.at,c.color,[...h,r.board]).reason,'ko')
    return coord(p)+' then '+coord(c.at)+' blocked'
  }
  if(c.guard==='shared'){
    const d=chains.find(x=>x.guard==='shared'&&x.color!==c.color&&x.libs.some(p=>c.libs.includes(p)))
    assert(d)
    const common=c.libs.filter(p=>d.libs.includes(p))
    for(const x of [c,d])for(const p of common){
      const h=first(g,x.color),r=play(h,p,x.color)
      assert(r.ok)
      const q=x.libs.find(a=>a!==p),answer=F.play(r.board,q,3-x.color,[...h,r.board])
      assert(answer.ok&&answer.captured.includes(x.at))
    }
    const pair='with '+coord(d.at)+' via '+common.map(coord).join(' ')
    for(const x of chains)if(x!==c&&x.color===c.color&&x.libs.length===1){
      const p=x.libs[0],r=play(first(g,d.color),p,d.color)
      if(!r.ok||!r.captured.includes(x.at)||r.captured.includes(c.at))continue
      const extra=F.group(r.board,d.at).libs.length
      if(extra>2)return pair+' / '+coord(p)+' takes '+r.captured.length+' -> '+extra+' liberties'
    }
    return pair
  }
  return ''
}
function compare(g,labels,tag,rows,stats){
  const {h,id,n,moves}=g,b=h.at(-1)
  counterexamples(g,labels)
  const estimate=new Set(F.estimate(b))
  const proposal=new Set(Life.suggest(F,g,[...estimate]))
  const held=new Set(g.reviewGroups||[])
  const chains=Life.chains(F,b,h)
  const lead=dead=>{const s=F.score(b,[...dead],7.5);return s.black-s.white}
  const base=lead(labels),proposed=lead(proposal)
  let disagreements=0
  for(const c of chains){
    const marked=labels.has(c.at),raw=estimate.has(c.at),dead=proposal.has(c.at)
    assert.equal(held.has(c.at),raw&&!dead)
    for(const set of [labels,estimate,proposal])assert(c.stones.every(i=>set.has(i)===set.has(c.at)))
    const proof=Life.solve(F,g,c.at,1400,chains)
    const open=proof.branches?.some(x=>x.why==='wall'||x.why==='size')
    const kind=open?'oneMoveOnly':c.guard||proof.state
    const code=x=>x?(marked?'tp':'fp'):(marked?'fn':'tn')
    add(stats.raw,code(raw));add(stats.final,code(dead))
    add(stats.reading,kind+(marked?'Marked':'Unmarked'))
    add(stats,'strings');add(stats,'stones',c.stones.length)
    if(marked)add(stats,'markedStones',c.stones.length)
    if(dead!==marked){disagreements++;add(stats,'stoneDisagreements',c.stones.length)}
    if(dead!==marked||raw!==marked||marked&&c.alive||!marked&&proof.state==='take'){
      const single=new Set(labels)
      if(dead!==marked)for(const p of c.stones)dead?single.add(p):single.delete(p)
      rows.push([tag,id,n,moves.length,' BW'[c.color],F.coord(n,c.at),c.stones.length,+marked,+raw,+dead,
        proof.why||kind,reason(g,c,chains),base,proposed,lead(single)-base].join(','))
    }
  }
  add(stats,'games')
  add(stats,'plies',moves.length)
  if(!disagreements)add(stats,'exact')
  if(moves.length>=2&&moves.slice(-2).every(x=>x===-1))add(stats,'passes')
  if(base!==proposed)add(stats,'scoreChange')
  if(base*proposed<0)add(stats,'leaderChange')
  add(stats,'rules_'+(g.rules||'unspecified'))
}
// A constructed 9x9 example. The actual packaged network recommends three
// stones. One must be offered separately for review because of an immediate ko.
function fixture(){
  const h=[F.empty(9)]
  for(const p of [80,71,70,67,78,59,0,51,9,52,-1,-1]){
    const r=play(h,p,h.length%2?1:2)
    assert(r.ok&&!r.captured.length)
    h.push(r.board)
  }
  const g={h},raw=F.estimate(h.at(-1))
  assert.deepEqual(raw,[70,78,80])
  assert.deepEqual(Life.suggest(F,g,raw),[70,78])
  assert.deepEqual(g.reviewGroups,[80])
  assert.equal(Life.solve(F,g,80).why,'ko')
  console.log('9x9: H2 and G1 proposed, J1 held for review')
}
const expected={
  // SGFs, territory candidates, admitted games, strings, marked strings, exact games.
  cwi:[99909,9,7,110,21,7],kgs1702:[525,107,68,2686,535,61],
  kgs1602:[577,0,0,0,0,0],kgs1703:[717,150,76,2862,546,69]
}
async function main(){
  assert.equal(F.engine(),'katago')
  const seen=new Set(),rows=[],selected=new Set()
  const flags=process.argv.slice(2)
  fixture()
  for(const [tag,spec] of Object.entries(archives)){
    if(!flags.includes('--'+tag)&&!flags.includes('--all')&&!(tag.startsWith('kgs')&&flags.includes('--kgs')))continue
    selected.add(tag)
    const counts={},stats={raw:{},final:{},reading:{}},samples=[]
    for(const raw of records(await load(spec))){
      add(counts,'files')
      if(!raw.includes('TB')&&!raw.includes('TW'))continue
      if(!/(?:TB|TW)\s*\[/.test(raw.toString('latin1')))continue
      add(counts,'candidates')
      let g,observation
      try{
        g=replay(read(raw))
        ensure(!seen.has(g.id),'duplicate')
        seen.add(g.id)
        observation=inspect(g)
      }catch(e){
        if(e.name!=='Error'||!/^([a-zA-Z]+)$/.test(e.message))throw e
        add(counts,e.message)
        continue
      }
      const {labels,excluded}=observation
      if(excluded){
        add(counts,excluded)
        if(flags.includes('--sensitivity')){
          const raw=new Set(F.estimate(g.h.at(-1)))
          const proposal=new Set(Life.suggest(F,g,[...raw]))
          const groups=Life.chains(F,g.h.at(-1),g.h)
          const marked=groups.filter(c=>labels.has(c.at))
          const missing=s=>marked.filter(c=>!s.has(c.at)).map(c=>' BW'[c.color]+F.coord(g.n,c.at))
          console.log('excluded',tag,g.id,excluded,marked.length,missing(raw),missing(proposal))
        }
        continue
      }
      samples.push([g,labels])
    }
    console.log(tag,counts)
    for(const [g,labels] of samples)compare(g,labels,tag,rows,stats)
    console.log(tag,JSON.stringify(stats))
    if(flags.includes('--check'))assert.deepEqual([counts.files,counts.candidates||0,stats.games||0,
      stats.strings||0,(stats.final.tp||0)+(stats.final.fn||0),stats.exact||0],expected[tag])
  }
  if(!selected.size)return
  console.log('source,position,size,plies,color,anchor,stones,sgf,estimate,suggest,reader,probe,reference_lead,suggested_lead,isolated_delta')
  for(const row of rows)console.log(row)
  if(flags.includes('--check')){
    const reference=fs.readFileSync(path.join(__dirname,'evidence.csv'),'utf8').trim().split(/\r?\n/).slice(1)
    assert.deepEqual(rows,reference.filter(row=>selected.has(row.split(',')[0])))
  }
}
main().catch(e=>{console.error(e);process.exitCode=1})
