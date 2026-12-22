// Classify isolated opening patterns only. A legal placement is not evidence of intent.
// Each entry is [enclosure, approach]. Coordinates count lines inwards from the corner.
const starPatterns={
  '6,3':['小飞守角','小飞挂'],
  '7,3':['大飞守角',null],
  '6,4':['一间跳守角','一间高挂'],
  '7,4':['二间跳守角',null],
  '4,3':['立下（立柱）',null]
}
// Normalize C4 and D3 separately. A C4 stone faces E3, not C6.
const komokuPatterns={
  '5,3':['小飞守角','小飞挂'],
  '6,3':['大飞守角','大飞挂'],
  '5,4':['一间跳守角','一间高挂'],
  '6,4':['二间跳守角','二间高挂']
}
function readCorner(board,move,player,tactic={},mode='go'){
  const n=Math.sqrt(board.length)
  if(mode!=='go'||![13,19].includes(n)||![1,2].includes(player)||
    !Number.isInteger(move)||move<0||move>=board.length||board[move]||
    tactic.ko||tactic.captured||tactic.atari||tactic.saved||tactic.selfAtari)return null
  for(const right of [false,true])for(const top of [false,true]){
    const index=(u,v)=>(right?n-u:u-1)+n*(top?v-1:n-v)
    const x=right?n-move%n:move%n+1,y=top?Math.floor(move/n)+1:n-Math.floor(move/n)
    const a=Math.min(x,y),b=Math.max(x,y)
    // On 13x13 the seventh line lies on the midline and may relate to either corner.
    if(a<3||a>4||b>Math.min(7,Math.floor(n/2)))continue
    const corner=(right?'右':'左')+(top?'上':'下')
    const hit=(key,label,anchor=null,shape='')=>({key,label,corner,anchor,shape})
    let stones=0
    // Include neighbors just outside the 7x7 when the new stone is on line seven.
    for(let u=1;u<=Math.max(7,x+1);u++)for(let v=1;v<=Math.max(7,y+1);v++){
      if(board[index(u,v)]&&++stones>1)return null
    }
    if(!stones){
      if(a===4&&b===4)return hit('star','占星位')
      if(a===3&&b===4)return hit('komoku','占小目')
      if(a===3&&b===3)return hit('open33','空角占三三')
      return null
    }
    const star=board[index(4,4)],c4=board[index(3,4)],d3=board[index(4,3)]
    if(!star&&!c4&&!d3)return null
    if(a===3&&b===3){
      return star===3-player?hit('invade33','星位点三三',index(4,4)):null
    }
    const mine=(star||c4||d3)===player
    const pattern=star?starPatterns[b+','+a]:komokuPatterns[c4?x+','+y:y+','+x]
    const shape=pattern?.[mine?0:1]
    if(!shape)return null
    const label=(star?'星位':'小目')+shape
    const anchor=star?index(4,4):c4?index(3,4):index(4,3)
    if(mine)return hit(star&&b===4?'stand':'enclose',label,anchor,shape)
    return hit('approach',label,anchor,shape)
  }
  return null
}
if(typeof module!=='undefined')module.exports={readCorner}
