// Character policy. Engine, clock, observation and dialogue delivery are kept separate.
function whiteTide(F,observe){
  const lines=typeof module!=='undefined'?require('../assets/voice/baixi.json'):voices.snow
  function eligible(g){return g?.mode==='go'&&!g.pid&&!g.two&&!g.imported&&[9,13,19].includes(g.n)}
  function trim(g){
    const s=g.shore
    if(!s)return
    const n=g.moves.length
    s.seen=s.seen.filter(j=>j<=n)
    s.spoken=s.spoken.filter(([j])=>j<=n)
    s.invasions=s.invasions.filter(e=>e.ply<=n)
    s.probes=s.probes.filter(r=>r.ply<n)
    if(s.kos)s.kos=s.kos.filter(a=>a.ply<=n)
    delete s.shared
  }
  // Only analyse completed player decisions with a usable pre-move search.
  function probe(g,p){
    const s=g.shore,j=p?.moveNo,root=p?.evidence?.[0],browser=p?.source==='browser'
    if(!s||!Number.isInteger(j)||j<9||j>=g.moves.length||j%2!==g.color%2||
       !s.seen.includes(j)||!s.seen.includes(j+1)||j<=(s.probes.at(-1)?.ply||0)||
       g.moves[j-1]<0||g.moves[j]<0||typeof p.top!=='boolean'||
       !Number.isFinite(root?.visits)||root.visits<(browser?32:48))return
    const cs=root.candidates||[]
    if(![p.now,p.after,p.before].every(Number.isFinite))return
    const drop=p.now-p.before,kept=p.after-p.before
    const clear=!p.top&&drop>=10&&kept>=7
    // When search strongly favours one move, overlooking it can be the very
    // mistake we're looking for. Require a larger, sustained swing in that case.
    const forced=cs[0]?.[0]>=0&&cs[0][1]>.90*root.visits
    if(forced?!(clear&&cs[0][0]!==g.moves[j-1]):cs.filter(a=>a[0]>=0&&a[1]>=3).length<2)return
    const major=clear||j>=31&&!p.top&&drop>=7&&kept>=5
    const loss=major||j>=31&&!browser&&!p.top&&drop>=5&&kept>=4
    s.probes.push({ply:j,top:p.top,loss,major,source:browser?'browser':'local',
      level:String(g.level),visits:root.visits})
    return true
  }
  // All three positions are analysed by the regular model from Black's perspective.
  function assess(g,j,before,now,after){
    if(![before,now,after].every(a=>a?.backend==='katago'&&a.visits>=32&&Number.isFinite(a.blackLead)))return
    const cs=before.choices
    if(!cs?.length||cs[0].move<0)return
    const sign=g.color===1?-1:1
    const rank=cs.findIndex(c=>c.move===g.moves[j-1])
    // Never praise an unsearched prior or a tie across the top-three boundary.
    const top=rank>=0&&rank<3&&cs[rank].visits>=3&&cs[rank].visits>(cs[3]?.visits||0)
    return probe(g,{source:'browser',moveNo:j,top,before:sign*before.blackLead,now:sign*now.blackLead,
      after:sign*after.blackLead,evidence:[{visits:before.visits,candidates:cs.map(c=>[c.move,c.visits])}]})
  }
  function surprise(g,interrupt){
    const s=g.shore,i=g.moves.length,last=s.probes.at(-1)
    if(!last?.major||last.ply!==i-1||last.level!==String(g.level))return
    const previous=s.spoken.filter(r=>r[2]==='surprise')
    if(i-(previous.at(-1)?.[0]??-100)<6)return
    // Prefer a brief interjection over a longer question when cutting in.
    const short=['bxHmm','bxSure','bxReally'],other=['bxPlan','bxHere','bxMisread']
    const keys=interrupt?short:short.concat(other)
    const recent=previous.slice(-(keys.length-1))
    const offset=((s.round||0)+previous.length)%keys.length
    const key=keys.slice(offset).concat(keys.slice(0,offset)).find(k=>!recent.some(r=>r[1]===k))
    return {key,tag:'surprise',ply:i}
  }
  function step(g,reading,options={}){
    const i=g.moves.length,s=g.shore??={seen:[],spoken:[],invasions:[],probes:[]}
    if(s.seen.at(-1)===i)return
    const next=s.seen.at(-1)===i-1
    s.round??=options.round||0
    s.seen.push(i)
    const e=observe({...g,events:s.invasions,previousEvent:next?s.shared:null},null)
    const mine=e.side!==g.color,t=e.threats,c=e.corner
    if(c?.key==='invade33')s.invasions.push({ply:i,side:e.side,point:e.point,corner:c})
    s.shared=e.sharedLib===null?null:{sharedLib:e.sharedLib,threats:t}
    if(mine&&next)probe(g,options.pulse)
    // Record both sides of the ko even when dialogue is paused. Never queue a stale reaction.
    let retake=false
    let recentKo
    if(e.ko){
      s.kos??=[]
      recentKo=s.kos.findLast(k=>k.point===e.captured[0]||k.point===e.point)
      retake=recentKo?.point===e.captured[0]&&recentKo.removed===e.point&&i-recentKo.ply<=12
      s.kos.push({point:e.point,removed:e.captured[0],ply:i})
    }
    if(options.blocked||e.point<0)return
    const gap=i-(s.spoken.at(-1)?.[0]??-100)
    function pick(tag,key,alternate){
      // A greeting is not a comment on the board. Once the clip ends, the very
      // first corner interaction is eligible, including immediately on resume.
      const corner=['approach','invade','enclose'].includes(tag)
      const urgent=['ko','large','link','risk','save','escape'].includes(tag)
      const elapsed=options.elapsed??Infinity
      const delay=corner?(options.greeting?0:4):urgent?8:12
      if(gap<(urgent||corner?2:3)||elapsed<delay)return
      const last=s.spoken.findLast(row=>row[2]===tag)
      if(last&&i-last[0]<(corner?4:tag==='ko'?8:tag==='answer'?10:14))return
      // Alternate only recordings which make the same claim about this move.
      const choices=alternate?[key,alternate]:[key]
      if(s.round%2)choices.reverse()
      const fresh=choices.find(k=>!s.spoken.some(row=>row[1]===k))
      if(fresh)return {key:fresh,tag,ply:i}
    }
    if(e.ko){
      if(recentKo&&i-recentKo.ply<=26&&!retake)return
      return pick('ko',retake?'bxReturn':mine?'bxKo':'bxFind')
    }
    if(e.selfAtari||e.sharedLib!==null)return
    if(mine&&e.join)return pick('link','bxJoin')
    if(e.captured.length>=5)return pick('large',mine?'bxTake':'bxLoss')
    if(e.saved>=3&&e.captured.length)return pick('escape',mine?'bxTrade':'bxFree')
    if(!mine&&t.length===2)return pick('risk','bxDouble')
    if(!mine&&t.length===1&&t[0].stones.length>=6&&t[0].releases.length)return pick('risk','risk3')
    if(!t.length&&e.saved>=2&&!e.captured.length)return pick('save',mine?'bxRun':'bxOut')
    if(!mine&&c&&i<=80){
      if(c.key==='approach')return pick('approach',c.shape.endsWith('高挂')?'bxHigh':'bxApproach')
      if(c.key==='invade33')return pick('invade',c.previousInvasion?'bxAgain':'bxInvade')
      if(c.key==='enclose')return pick('enclose','bxHome')
    }
    if(!mine&&options.thought>=60&&!t.length&&!e.captured.length)return pick('pace','bxWait')
    if(e.connected?.length>=2&&!t.length&&!e.captured.length&&!e.saved)
      return pick('link',mine?'bxLinkMe':'bxLinkYou')
    // Do not fill the player's fifth move with a comment on our own fourth.
    if(!mine&&i===4&&s.seen.length===4&&g.n===19&&g.moves.every(j=>j>=0&&[3,15].includes(j%19)&&[3,15].includes(Math.floor(j/19)))){
      const diagonal=g.moves[0]+g.moves[2]===360
      return pick('opening',diagonal?'bxDiagonal':'bxMirror')
    }
    if(e.captured.length>=2&&!t.length)return pick('pair',mine?'bxPocket':'bxPair')
    if(next&&e.captured.length===1&&e.captured[0]===g.moves.at(-2)&&!t.length&&!e.saved)
      return pick('immediate',mine?'bxTakeNow':'bxLostNow',mine?'got1':'catch2')
    if(e.captured.length===1&&!t.length&&!e.saved&&!e.atari)
      return pick('single',mine?'got1':'catch2')
    if(!mine||!next||t.length||e.captured.length||e.saved)return
    const last=s.probes.at(-1)
    if(s.probes.length>=5&&i-last.ply<=3&&s.probes.slice(-5).every((r,k)=>
      r.top&&r.level===String(g.level)&&r.source===last.source&&r.ply===last.ply-8+2*k))
      return pick('strength','bxTop')
    if(reading?.key==='goPoke')return pick('answer','bxPoke','goPoke')
    const near=(a,b)=>Math.max(Math.abs(a%g.n-b%g.n),Math.abs(Math.floor(a/g.n)-Math.floor(b/g.n)))
    const [prior,player,reply]=g.moves.slice(-3)
    if(player<0||reply<0||near(player,reply)>2)return
    if(i>10&&near(prior,player)<=3&&reading?.key==='goJump')return pick('answer','bxStep','goJump')
    if(i>10&&near(prior,player)<=3&&reading?.key==='goFly')return pick('answer','bxWing','goFly')
    if(i>14&&reading?.key==='goExtend')return pick('answer','goExtend')
    if(reading?.key==='goHane')return pick('answer','bxFollow','goHane')
    // Only react to a distant switch if we also replied locally after a close exchange.
    if(i>4&&prior>=0&&g.moves.at(-4)>=0&&near(g.moves.at(-4),prior)<=2&&near(prior,player)>=10)
      return pick('shift','bxTurn','bxTurn2')
  }
  return {lines,eligible,trim,step,assess,surprise}
}
if(typeof module!=='undefined')module.exports=whiteTide
