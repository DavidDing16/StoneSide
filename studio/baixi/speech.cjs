// Draft only. All choices depend on the observed prefix, not the final outcome.
const {chooseBaixiLine}=require('./corner.js')
function originalTrial(events,actor,seconds){
  let last=-Infinity
  const spoken=[]
  return events.map(e=>{
    if(e.side===actor||!e.corner)return ''
    const text=chooseBaixiLine(e.corner,{elapsed:(e.ply-last)*seconds,spoken})
    if(text){spoken.push(e.corner.key);last=e.ply}
    return text
  })
}
function draft(events,actor){
  const used=new Set()
  let last=-Infinity,openings=0
  return events.map(e=>{
    const mine=e.side===actor,c=e.corner,t=e.threats
    let key='',line=''
    const tryLine=(k,l)=>{key=k;line=l}
    if(e.ko)tryLine('ko',mine?'这个劫，我先提了。':'轮到我找劫材了。')
    else if(e.selfAtari)return {skip:'自紧气，局部变化未明'}
    else if(e.captured.length>=5){
      if(mine)tryLine('takeBig','这几颗，我先收下了。')
      else tryLine('loseBig','等会儿，我数数……')
    }else if(e.sharedLib!==null)return {skip:'几串棋共用一口气，等实际应手'}
    else if(e.join&&mine)tryLine('join','呼，接上了。')
    else if(t.length===2&&!mine)tryLine('double','两边都叫吃了。')
    else if(t.length>2)return {skip:'多处叫吃，不套用双打吃的词'}
    else if(!mine&&t.length===1&&t[0].stones.length>=6){
      if(!t[0].releases.length)return {key:'danger',line:'我这块，只剩一口气了。',skip:'没有一步能让这串棋恢复到两气，略过提醒'}
      tryLine('danger','我这块，只剩一口气了。')
    }
    else if(mine&&e.saved>=5&&!e.captured.length)
      tryLine('breathe','先喘口气。')
    else if(!mine&&c&&e.ply<=50){
      if(c.previousInvasion)tryLine('again','你这是要把我的角，挨个儿点一遍呀。')
      else if(c.key==='invade33')tryLine('invade','嗯……我想想，挡哪边。')
      else if(c.key==='approach'&&c.shape==='小飞挂')tryLine('approach','嗯，挂这边啊。')
      else if(c.key==='approach'&&c.shape==='一间高挂')tryLine('high','高挂啊……')
    }
    if(!line)return {skip:'没有匹配的台词，保留棋盘声'}
    const opening=['invade','approach','high','again'].includes(key)
    let skip=''
    if(used.has(key))skip='本局说过了'
    else if(opening&&openings>=2)skip='布局已经说过两句'
    else if(e.ply-last<12)skip='与上一句间隔不足 12 手'
    return {key,line,skip,...(!skip?accept():{})}
    function accept(){
      used.add(key);last=e.ply;if(opening)openings++
      return {say:line}
    }
  })
}
module.exports={originalTrial,draft}
