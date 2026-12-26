const lines = require('./lines.cjs')
const F = require('../../rules/fullgo.js')
const cols = ' ABCDEFGHJKLMNOPQRST'
const point = (x,y,t) => {
  if(t&4) [x,y]=[y,x]
  return ((t&2) ? y-1 : 19-y)*19 + ((t&1) ? 19-x : x-1)
}
const indices = (seq,t) => seq.split(' ').map(s=>point(cols.indexOf(s[0]),Number(s.slice(1)),t))
const cues = []
function cue(seq,name,...voices){cues.push({seq,name,voices})}
cue('D4 F3 C6','星位小飞应','你选了小飞守角。','小飞守角，那我呢？','唔，先把角守住。')
cue('D4 F3 C6 D2','小飞进角','这回你小飞进角了。','小飞进角！我看看怎么应。','唔，轻轻一飞就进来了。')
cue('D4 F3 C6 D2 C3','小尖守','我飞进来，你就小尖守住了。','小尖一守，角里挤多啦。','嗯……小尖守住了。')
cue('D4 F3 D6','星位一间跳应','这次你一间跳应。','跳起来啦，我往哪边走呢？','嗯，一间跳呀。')
cue('D4 F3 E3 F4','尖顶后立','我尖顶，你就立了。','尖顶，立！这一段我熟。','唔，立起来了。')
cue('C4 E3 D5','小目低挂后尖','你用小尖应了我的挂角。','小尖！这手我见过好多回。','嗯，尖一个。')
cue('C4 E4 E3 F3 D3','小目高挂托退','高挂以后，你选了托退。','托一下，再退回来！','唔，托退呀。')
cue('D4 C3 D3 C4','点三三后长','这边一挡，你就沿着角长了。','点完三三，往这边长呀！','嗯……顺着边长。')
for(const [base,x,label] of [['D4 F3',6,'星位小飞挂'],['C4 E3',5,'小目低挂'],['C4 E4',5,'小目高挂']]){
  for(const gap of [1,2])for(const y of [3,4]){
    const s=(gap===1?'一间':'二间')+(y===3?'低':'高')+'夹'
    cue(base+' '+cols[x+gap+1]+y,label+'后'+s,'今天你想下'+s+'呀。',s+'！那我先跑，还是先进角呢？','才挂个角就被夹了……'+s+'呀。')
  }
}
// Maintain both orientations until a local move breaks diagonal symmetry.
const tries=Array.from({length:4},()=>({}))
for(const [kind,rows] of [['line',lines],['cue',cues]])rows.forEach(({seq},id)=>{
  for(let t=0;t<8;t++){
    let node=tries[t&3]
    for(const j of indices(seq,t)) node=node[j]??={}
    if(node.event) throw Error('duplicate or reflected sequence '+seq)
    node.event={kind,id,t}
  }
})
function corner(j){
  const x=j%19,y=Math.floor(j/19)
  return j<0||x===9||y===9 ? -1 : Number(x>9)+2*Number(y<9)
}
// Moves are the chronological 0-based board indices of an even game.
function read(moves){
  const state=tries.map(node=>({node,turns:[],last:0}))
  let board=F.empty(19)
  const history=[board],events=[]
  for(const [i,j] of moves.slice(0,100).entries()){
    const n=i+1,color=1+i%2
    const result=F.play(board,j,color,history)
    if(!result.ok)throw Error('Illegal move '+n+' '+result.reason)
    board=result.board
    history.push(board)
    for(const p of result.captured) if(corner(p)>=0)state[corner(p)].node=null
    const k=corner(j)
    if(k<0)continue
    const s=state[k]
    if(!s.node)continue
    const last=s.turns.at(-1)
    if(color===s.last|| (s.turns.length>=2 && n-last>13)){s.node=null;continue}
    s.turns.push(n)
    s.last=color
    s.node=s.node[j]
    if(s.node?.event)events.push({...s.node.event,n,color,k,turns:s.turns.slice()})
  }
  return events
}
module.exports={read,indices,lines,cues}
