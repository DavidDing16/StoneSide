// Character policy. Engine, clock, observation and dialogue delivery are kept separate.
function whiteTide(F,observe){
  const joseki=typeof module!=='undefined'?require('./joseki.js'):Joseki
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
  // Only the size of a mistake is scaled by the chosen playing level.
  // Align both deltas to the mover. Rates are absolute percentage points.
  function lossAt(level,j,drop,kept,winNow,winAfter){
    const rank=Number(/^(?:human)?([1-9])d?$/.exec(String(level))?.[1]||(level==='max'?9:5))
    const n=rank-1,late=j>100
    const win=Number.isFinite(winAfter)&&Number.isFinite(winNow)?Math.min(winAfter,winNow/.4):-Infinity
    const points=Math.min(kept,drop/.7)
    const w=(12-.5*n)*(late ? .8 : 1),s=2.6-.1*n+(late?1:0)
    if(win>=25-1.25*n||points>=7-.25*n)return 2
    return win>=w||points>=s||win>=w*.5&&points>=s*.60?1:0
  }
  function rates(g,p){
    const sign=g.color===1?-100:100
    const wins=p.evidence.map(e=>e.blackWin)
    const valid=x=>Number.isFinite(x)&&x>=0&&x<=1
    if(wins.length!==3||!wins.every(valid))return []
    const [before,now,after]=wins
    return [sign*(now-before),sign*(after-before),valid(p.priorBlackWin)?sign*(before-p.priorBlackWin):null]
  }
  function probe(g,p){
    const s=g.shore,j=p?.moveNo,root=p?.evidence?.[0],browser=p?.source==='browser'
    if(!s||!Number.isInteger(j)||j<5||j>=g.moves.length||j%2!==g.color%2||
       !s.seen.includes(j)||!s.seen.includes(j+1)||j<=(s.probes.at(-1)?.ply||0)||
       g.moves[j-1]<0||g.moves[j]<0||typeof p.top!=='boolean'||
       !Number.isFinite(root?.visits)||root.visits<(browser?32:48))return
    if(j<9&&!joseki.read(g,j)?.expected)return
    const cs=root.candidates||[]
    if(![p.now,p.after,p.before].every(Number.isFinite))return
    const drop=p.now-p.before,kept=p.after-p.before
    const [winNow,winAfter,previousWin]=rates(g,p)
    const severity=p.top?0:lossAt(g.level,j,drop,kept,winNow,winAfter)
    // When a reply was forced, still recognize overlooking it or seizing it.
    // A missed forced reply must agree with the score or win swing.
    const forced=cs[0]?.[0]>=0&&cs[0][1]>.90*root.visits
    const scored=Number.isFinite(p.prior)&&p.prior-p.before>=7&&p.prior-p.now>=5&&p.prior-p.after>=4
    const won=Number.isFinite(previousWin)&&-previousWin>=15&&
      -previousWin-winNow>=12&&-previousWin-winAfter>=10
    const caught=j>20&&p.top&&g.moves[j-2]>=0&&s.seen.includes(j-1)&&(scored||won)
    if(!caught&&(forced?!(severity&&cs[0][0]!==g.moves[j-1]):cs.filter(a=>a[0]>=0&&a[1]>=3).length<2))return
    const sample={ply:j,top:p.top,loss:severity>0,major:severity===2,caught,source:browser?'browser':'local',
      level:String(g.level),visits:root.visits}
    const local=joseki.read(g,j)
    if(local?.depth>=3)sample.book=true
    if(local?.expected){
      sample.best=cs[0]?.[0]
      sample.clear=drop>=3&&kept>=3||winNow>=12&&winAfter>=12
    }
    if(!browser&&p.top&&p.study&&!sample.book){
      const choices=cs.map(([move,visits,blackLead])=>({move,visits,blackLead}))
      const sign=g.color===1?-1:1
      const before={backend:'katago',visits:root.visits,choices,blackLead:sign*p.before,blackWin:root.blackWin}
      const tag=grade(g,j,p.study,before,{blackLead:sign*p.now},{blackLead:sign*p.after})
      if(tag)sample.grade=tag
      sample.easy=p.study.low>=.3
    }
    s.probes.push(sample)
    return true
  }
  // All three positions are analysed by the regular model from Black's perspective.
  function assess(g,j,before,now,after,prior){
    if(![before,now,after].every(a=>a?.backend==='katago'&&a.visits>=32&&Number.isFinite(a.blackLead)))return
    const cs=before.choices
    if(!cs?.length||cs[0].move<0)return
    const sign=g.color===1?-1:1
    const rank=cs.findIndex(c=>c.move===g.moves[j-1])
    // Never praise an unsearched prior or a tie across the top-three boundary.
    const top=rank>=0&&rank<3&&cs[rank].visits>=3&&cs[rank].visits>(cs[3]?.visits||0)
    return probe(g,{source:'browser',moveNo:j,top,before:sign*before.blackLead,now:sign*now.blackLead,
      prior:prior?.backend==='katago'&&prior.visits>=32?sign*prior.blackLead:null,
      after:sign*after.blackLead,priorBlackWin:prior?.visits>=32?prior.blackWin:null,
      evidence:[{visits:before.visits,blackWin:before.blackWin,candidates:cs.map(c=>[c.move,c.visits])},
        {blackWin:now.blackWin},{blackWin:after.blackWin}]})
  }
  function closeChoice(a,point,color){
    const cs=a?.choices||[],i=cs.findIndex(c=>c.move===point)
    return a?.backend==='katago'&&a.visits>=32&&i>=0&&i<3&&cs[i].visits>=3&&
      cs[i].visits>(cs[3]?.visits||0)&&Number.isFinite(cs[i].blackLead)&&
      (color===1?1:-1)*(cs[0].blackLead-cs[i].blackLead)<=1
  }
  // Compare the searched position both before and after the actual reply.
  // No extra searches on the player's clock. A decided game can still earn 'good'.
  function grade(g,j,profile,before,now,after){
    if(j<=20||joseki.read(g,j)?.depth>=3||!profile||!closeChoice(before,g.moves[j-1],g.color))return
    const {low,ai,high=0}=profile
    if(![low,ai,high].every(x=>Number.isFinite(x)&&x>=0&&x<=1))return
    const support=Math.max(ai,high),sign=g.color===1?1:-1
    if(low>=.10||support<Math.max(.05,low*1.4)||!Number.isFinite(now?.blackLead)||
       !Number.isFinite(after?.blackLead))return
    const loss=sign*(before.blackLead-now.blackLead)
    const kept=sign*(before.blackLead-after.blackLead)
    if(loss>1.5||kept>1.5)return
    const close=Math.abs(before.blackLead)<=12&&before.blackWin>=.04&&before.blackWin<=.96
    const choice=before.choices.find(c=>c.move===g.moves[j-1])
    if(close&&low<.05&&support>=Math.max(.065,low*2.2)&&choice.visits>=4&&
       Math.max(loss,kept)<=.9)return 'fine'
    return 'good'
  }
  const pools={
    caught:['caught1','caught2','caught3'],
    strength:['bxTop','bxRun1','bxRun2','bxRun3'],
    good:Array.from({length:6},(_,i)=>'bxGood'+(i+1)),
    fine:Array.from({length:6},(_,i)=>'bxFine'+(i+1))
  }
  function compliment(g){
    const s=g.shore,i=g.moves.length,last=s.probes.at(-1)
    if(!last?.top||last.book&&!last.caught||last.ply<=20||i!==last.ply+1||last.level!==String(g.level))return
    const series=s.probes.slice(-5)
    const streak=series.length===5&&series.every((r,k)=>r.ply>20&&r.top&&
      r.level===last.level&&r.source===last.source&&r.ply===last.ply-8+2*k)&&
      !series.some(r=>r.book)&&!series.every(r=>r.easy)
    const tag=last.caught?'caught':last.grade==='fine'?'fine':streak?'strength':last.grade
    if(!Object.hasOwn(pools,tag))return
    const past=s.spoken.filter(r=>r[2]===tag)
    if(i-(past.at(-1)?.[0]??-100)<(tag==='strength'?12:6))return
    const keys=pools[tag],key=keys[((s.round||0)+past.length)%keys.length]
    return {key,tag,ply:i}
  }
  function surprise(g,interrupt){
    const s=g.shore,i=g.moves.length,last=s.probes.at(-1)
    if(!last?.loss||last.ply<9||last.ply!==i-1||last.level!==String(g.level)||interrupt&&!last.major)return
    const previous=s.spoken.filter(r=>r[2]==='surprise')
    if(i-(previous.at(-1)?.[0]??-100)<(last.major?6:12))return
    // Prefer a brief interjection over a longer question when cutting in.
    const short=['bxHmm','bxSure','bxReally'],other=['bxPlan','bxHere','bxMisread']
    const keys=interrupt?short:last.major?short.concat(other):['bxHmm','bxHere','bxMisread']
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
    const local=options.local
    if(!mine&&local?.depth>=3){
      if(!t.length&&!e.captured.length)return joseki.pick(g,local,options.book,options.greeting?Infinity:options.elapsed)
      return
    }
    if(local?.expected||mine&&local?.depth>=3)return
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
  return {lines,eligible,trim,step,assess,surprise,grade,compliment,lossAt}
}
if(typeof module!=='undefined')module.exports=whiteTide
