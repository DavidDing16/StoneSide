const coordinate=i=>i===-1?'停一手':'ABCDEFGHJKLMNOPQRST'[i%19]+(19-Math.floor(i/19))
const color=c=>c===1?'黑':'白'
const locationText=e=>color(e.side)+' '+coordinate(e.point)
function describe(e){
  const list=[],add=(name,why)=>list.push([name,why])
  const c=e.corner
  if(c)add(c.corner+' · '+c.label,c.anchor==null?'落子前该角 7×7 为空。':
    '原有'+color(['approach','invade33'].includes(c.key)?3-e.side:e.side)+' '+coordinate(c.anchor)+'，本手'+locationText(e)+'。')
  if(c?.previousInvasion)add('本局再次点三三','同一方第 '+c.previousInvasion.ply+' 手已在 '+coordinate(c.previousInvasion.point)+' 点过另一处三三。')
  if(e.ko)add('提劫','只提一子，提子后新子独立且仅一气。')
  if(e.captured.length)add('提 '+e.captured.length+' 子','被提的位置为 '+e.captured.map(coordinate).join('、')+'。')
  if(e.threats.length){
    const label=e.sharedLib!==null?'同时打吃 · 共用一气':e.threats.length===2?'两串被打吃':e.threats.length>2?'多串被打吃':'打吃 '+e.atari+' 子'
    add(label,e.threats.map(t=>color(3-e.side)+' '+coordinate(t.stones[0])+' 这串共 '+t.stones.length+' 子，只剩 '+coordinate(t.lib)+' 一口气。').join(''))
  }
  for(const t of e.threats)if(t.releases){
    const why=t.blocked==='suicide'?'直接填 '+coordinate(t.lib)+' 是自杀禁着。':t.blocked==='ko'?'此时不能在 '+coordinate(t.lib)+' 回提。':''
    add('试算一手',why+(t.releases.length?'走 '+t.releases.map(coordinate).join('、')+' 可使这串棋恢复到至少两气。':'没有一步能使这串棋恢复到至少两气。')+'未判断死活。')
  }
  if(e.join)add('共气处接住','承接前一手，受打吃的几串棋现在连成一串。')
  if(e.saved)add('解打吃','原来只有一气的 '+e.saved+' 颗同色棋子增至至少两气。')
  if(e.selfAtari)add('自紧气','落子后这串只剩一气，未判断是否弃子。')
  if(e.confirmed){
    const a=e.confirmed,sequence=['goCorner','goJoseki'].includes(a.key)
    add((sequence?'角部手顺':('上手 '+a.from+' '+color(3-e.side)+' '+coordinate(a.previous)))+' · '+a.label,a.note)
  }
  return list
}
function said(t,mode,i){
  if(mode==='legacy')return t.legacy[i]?.line||''
  if(mode==='trial')return t.trial[i]
  return t.draft[i].say||''
}
function rationale(e,t,mode,i){
  if(mode==='legacy')return t.legacy[i]?'0.2.3 触发键 '+t.legacy[i].key+'。':'0.2.3 当手未触发对白。'
  if(mode==='trial')return t.trial[i]?'上一版角部原型命中。':'仅玩家小飞挂、点入单星三三有词，同类只说一次。'
  const d=t.draft[i]
  return d.say?'触发了试稿。':d.line?'候选「'+d.line+'」未播。'+d.skip+'。':d.skip+'。'
}
if(typeof module!=='undefined')module.exports={coordinate,describe,locationText,said,rationale,color}
