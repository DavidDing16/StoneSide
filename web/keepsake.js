// The archive stores observations, not a personality profile. Every observation
// keeps the move number of its evidence. A replay or a study is never a result.
const Keepsake=(()=>{
  const dateKey=(date=new Date())=>date.toLocaleDateString('sv-SE')
  const validDay=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s
  function playedOn(r){
    if(validDay(r.day))return r.day
    const a=/^(\d{4})[年/.\-](\d\d?)[月/.\-](\d\d?)/.exec(r.date)
    const s=a&&a[1]+'-'+a[2].padStart(2,'0')+'-'+a[3].padStart(2,'0')
    return validDay(s)?s:''
  }
  function opening(n,i){
    if(n!==19||i<0)return ''
    const x=i%n+1,y=Math.floor(i/n)+1
    const k=[Math.min(x,n+1-x),Math.min(y,n+1-y)].sort().join('')
    return ({'33':'三三','34':'小目','44':'星位','35':'目外','45':'高目'})[k]||''
  }
  function near(n,i){
    return [i-n,i-1,i+1,i+n].filter(j=>j>=0&&j<n*n&&Math.abs(i%n-j%n)<=1)
  }
  // Two different strings could both use this liberty before the reply.
  // A cut is a shape. Even with a probe we do not infer that it was overlooked.
  function split(F,g,i){
    const b=g.h[i],after=g.h[i+1],p=g.moves[i],c=g.color
    if(p<0||g.loss[i].length||F.group(after,p).libs.length<2)return false
    const sides=near(g.n,p).filter(j=>b[j]===c)
    for(const j of sides){
      const a=F.group(b,j)
      for(const k of sides)if(k>j&&!a.stones.includes(k)){
        const d=F.group(b,k)
        if(!d.libs.some(x=>x!==p&&a.libs.includes(x)))return true
      }
    }
    return false
  }
  function personal(g){
    if(g.pid||g.mode!=='go'||g.imported||g.two||!g.finished||![1,2].includes(g.color))return []
    return (g.shore?.seen||[]).filter(j=>j>=(g.memoryFrom||1)&&j%2===g.color%2&&g.moves[j-1]>=0)
  }
  function facts(F,chase,g){
    const mine=personal(g)
    if(!mine.length)return
    const played=new Set(mine),seen=new Set(g.shore.seen)
    const first=mine[0],m={first,point:g.moves[first-1],sampled:0,losses:0,cuts:0}
    if(g.n===19&&first===g.color&&!g.branch)m.opening=opening(g.n,m.point)
    if(g.scoreDone&&g.status==='done'){
      const score=F.score(g.h.at(-1),g.dead)
      if(score.winner===g.winner)m.margin=score.margin
    }
    for(const i of mine){
      if(g.loss[i-1].length&&!m.take)m.take=i
      if(i<=30&&!g.branch&&!m.contact&&near(g.n,g.moves[i-1]).some(j=>g.h[i-1][j]===3-g.color))m.contact=i
      // A virtual ladder is not a memory. Require the actual pursuit, including
      // every intervening reply and a final capture of the very same string.
      if(!m.ladder&&i+6<=g.moves.length&&seen.has(i+1)&&g.moves[i]>=0&&g.moves[i+2]>=0&&
         near(g.n,g.moves[i]).includes(g.moves[i+2])&&
         near(g.n,g.moves[i-1]).some(j=>g.h[i][j]===3-g.color&&F.group(g.h[i],j).libs.length===1)){
        for(const e of chase.at(F,g,i)){
          const end=i+e.line.length
          if(e.kind==='ladder'&&g.loss[end-1]?.includes(e.target)&&
             e.line.every((p,k)=>p>=0&&p===g.moves[i+k]&&seen.has(i+k+1)&&(k%2===0||played.has(i+k+1)))){
            m.ladder=i;break
          }
        }
      }
    }
    for(const p of g.shore.probes||[]){
      if(!played.has(p.ply)||!seen.has(p.ply+1)||p.ply>=g.moves.length)continue
      m.sampled++
      if(p.grade==='fine'&&!m.fine)m.fine=p.ply
      if(p.loss){
        m.losses++;m.loss??=p.ply
        if(split(F,g,p.ply)){m.cuts++;m.cut??=p.ply}
      }
    }
    return m
  }
  // Metadata only. Do not load all archived boards when opening the diary.
  function describe(F,chase,r,observed){
    const {id,n,mode,level,who,color,two,imported,finished,winner,result,date,archived,era,branch}=r
    const card={id,n,mode,level,who,color,two,imported,finished,winner,result,date,archived,era,branch,
      day:playedOn(r),length:r.moves.length}
    if(observed){card.memory=observed;return card}
    if(!personal(r).length)return card
    const h=[F.empty(n)],loss=[]
    for(const i of r.moves){
      const p=F.play(h.at(-1),i,1+loss.length%2,h)
      if(!p.ok)return card
      h.push(p.board);loss.push(p.captured)
    }
    card.memory=facts(F,chase,{...r,h,loss})
    return card
  }
  function story(cards,who,book,today=dateKey()){
    // An empty v0.5 journal can be the result of an explicit erasure.
    const remembered=book.rounds||book.firstEnd||book.since||book.last||book.era
    const list=remembered?cards.filter(c=>c.who===who&&c.memory&&(c.era||'')===(book.era||'')):[]
    // Completion order can differ from the day of the first move after a
    // long pause. On the same day, prefer the first game finished.
    const first=list.reduceRight((a,c)=>!a||c.day&&(!a.day||c.day<a.day)?c:a,null)
    // A resumed board may predate a fresh journal. Only legacy books need
    // to infer an earlier meeting from the creation date of the board.
    const dates=[book.since,book.firstEnd,...(book.era?[]:list.filter(c=>!c.branch&&c.memory.first===c.color).map(c=>c.day))]
      .filter(d=>validDay(d)&&d<=today).sort()
    const since=dates[0],days=since?Math.round((Date.parse(today)-Date.parse(since))/86400000)+1:0
    const rounds=Math.max(list.length,Number(book.rounds)||0)
    const games=list.filter(c=>c.memory.opening!==undefined).slice(0,10)
    const common=new Map()
    for(const c of games)if(c.memory.opening){
      const a=common.get(c.memory.opening)||[]
      a.push(c);common.set(c.memory.opening,a)
    }
    const best=[...common.values()].sort((a,b)=>b.length-a.length)[0]
    const favorite=games.length>=5&&best?.length/games.length>=.6?best:null
    const fights=games.filter(c=>c.length>=30),contacts=fights.filter(c=>c.memory.contact)
    const samples=list.filter(c=>c.memory.sampled).slice(0,10)
    const loss=samples.filter(c=>c.memory.loss),cuts=samples.filter(c=>c.memory.cut)
    const count=key=>samples.reduce((sum,c)=>sum+c.memory[key],0)
    return {list,first,since,days,rounds,games,favorite,fights,contacts,loss,cuts,samples,
      checked:count('sampled'),losses:count('losses'),half:list.filter(c=>c.memory.margin===.5)}
  }
  // Written notes are separate from spoken lines. Refer only to
  // an actual move or a self-selected keepsake. Never infer the player's mood.
  function letter(F,role,s,b){
    const first=s.first,last=s.list[0],p=b.page
    const letters=typeof menLetters==='undefined'?null:menLetters[role]
    if(letters){
      if(p)return letters[b.kept?.[0]?.note?'marked':'keep'].replace('{n}',p.moves.length)
        .replace('{coord}',F.coord(p.n,p.moves.at(-1)))
      if(!first)return ''
      if(s.half.length)return letters.half
      if(last.memory.ladder)return letters.ladder
      return letters.first.replace('{coord}',F.coord(first.n,first.memory.point))
    }
    const choose=(snow,gem,deep)=>({snow,gem,deep})[role]
    if(p){
      const move='第 '+p.moves.length+' 手，'+F.coord(p.n,p.moves.at(-1))
      if(b.kept?.[0]?.note)return choose(move+'。你的字还在旁边。那天为什么这样下，你比我记得清楚。',
        move+'。棋子一样圆，你写下的那句话，让我一眼就认出了这颗。',move+'。你写的字，我替你夹好了。茶凉了可以再泡，棋也可以再摆。')
      return choose(move+'。我在你选的这手棋旁留了点空白，等你回来写。',
        move+'。这颗星归你。下次你指给我看，为什么偏偏是这一颗？',
        move+'。我把它夹在茶单里了，哪天想重摆，来敲两下门。')
    }
    if(!first)return ''
    if(s.half.length)return choose('差半目的那盘，我把黑白两边又数了一遍。你想从哪一手重来？',
      '那半目要是能挂在天上，大概就是一弯月牙吧。','那盘只差半目。先把茶续上，我们从头慢慢摆。')
    if(last.memory.ladder)return choose('你一路追下去，真的把那串棋提了回来。把这段手顺留下吧。',
      '还记得那道斜着跑的阶梯吗？这次你追到了底。','追了这么远，终于把那串子收进罐子里了。')
    const pt=F.coord(first.n,first.memory.point)
    return choose('最早的这一页，你落在 '+pt+'。那颗棋子还在，翻过去就能看见。',
      '这一页的 '+pt+' 是你下的。我想拿它做星图的起点。','这颗 '+pt+' 要不要再摆一回？老位置还给你留着。')
  }
  return {dateKey,validDay,playedOn,opening,personal,facts,describe,story,letter}
})()
if(typeof module!=='undefined')module.exports=Keepsake
