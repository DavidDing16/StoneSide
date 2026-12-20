/* 留一手 · 手谈 | Offline Go, no dependencies.
 * Weights from KataGo g170 b10c128, David J. Wu (CC0).
 * https://katagotraining.org/network_license/
 * Custom inference, search, scoring & game implementation.
 */
;(function(global){
'use strict'
const neigh = new Map()
function edges(length) {
  if (neigh.has(length)) return neigh.get(length)
  const n = Math.sqrt(length)
  if (!Number.isInteger(n) || n<1) throw new RangeError('棋盘应为正方形')
  const edges = Array.from({length}, (_,i) => {
    const a=[]
    if (i>=n) a.push(i-n)
    if (i%n>0) a.push(i-1)
    if (i%n<n-1) a.push(i+1)
    if (i<length-n) a.push(i+n)
    return a
  })
  neigh.set(length,edges)
  return edges
}
function empty(n=9) {return Array(n*n).fill(0)}
function coord(n,i) {return i===-1?'停一手':'ABCDEFGHJKLMNOPQRSTUVWXYZ'[i%n]+(n-Math.floor(i/n))}
function collect(b,i,adj) {
  const stones=[i], libs=[], c=b[i], seen=new Uint8Array(b.length)
  seen[i]=1
  for(let j=0;j<stones.length;j++){
    for(const t of adj[stones[j]]) if (!seen[t]) {
      seen[t]=1
      if (b[t]===c) stones.push(t)
      else if(!b[t]) libs.push(t)
    }
  }
  return {stones,libs}
}
function group(board,i){
  return Number.isInteger(i)&&board[i] ? collect(board,i,edges(board.length)) : {stones:[],libs:[]}
}
function groups(b) {
  const seen=new Uint8Array(b.length), data=[], adj=edges(b.length)
  for(let i=0;i<b.length;i++) if(b[i]&&!seen[i]) {
    const g=collect(b,i,adj)
    g.color=b[i]
    for(const t of g.stones) seen[t]=1
    data.push(g)
  }
  return data
}
function same(a,b) {
  if (a===b) return true
  if (!a||!b||a.length!==b.length) return false
  for(let i=0;i<a.length;i++) if (a[i]!==b[i]) return false
  return true
}
function play(board,i,color,history=[]) {
  const fail=reason=>({ok:false,board,captured:[],reason})
  if(color!==1&&color!==2) return fail('color')
  if(i===-1) return {ok:true,board:board.slice(),captured:[],reason:''}
  if(!Number.isInteger(i)||i<0||i>=board.length) return fail('outside')
  if(board[i]) return fail('occupied')
  const b=board.slice(), adj=edges(b.length), captured=[]
  b[i]=color
  let hasLib=false
  for(const t of adj[i]) {
    if (!b[t]) hasLib=true
    else if (b[t]!==color) {
      const g=collect(b,t,adj)
      if(!g.libs.length){
        for(const j of g.stones){b[j]=0;captured.push(j)}
        hasLib=true
      }
    }
  }
  if (!hasLib&&!collect(b,i,adj).libs.length) return fail('suicide')
  // Compare complete positions. Passes are exempt, all captures and non-captures are checked.
  for(let j=history.length-1;j>=0;j--) {
    if(history[j][i]===color && same(history[j],b)) return fail('ko')
  }
  return {ok:true,board:b,captured,reason:''}
}
function score(board,dead=[],komi=7.5) {
  const b=board.slice(), adj=edges(board.length), removed=[]
  for(const i of dead) if(Number.isInteger(i)&&b[i]){
    for(const j of collect(b,i,adj).stones) {
      removed.push(j);b[j]=0
    }
  }
  const owner=b.slice(), seen=new Uint8Array(b.length)
  for(let i=0;i<b.length;i++) if(!b[i]&&!seen[i]){
    let surround=0
    seen[i]=1
    const q=[i]
    for(let k=0;k<q.length;k++) {
      for(const j of adj[q[k]]) if(b[j]) surround|=b[j]
      else if(!seen[j]) {seen[j]=1;q.push(j)}
    }
    if(surround===1||surround===2) for(const j of q) owner[j]=surround
  }
  let black=0, white=Number(komi)
  for(const c of owner) {if(c===1) black++; else if(c===2) white++}
  const winner=black>white?1:black<white?2:0
  return {black,white,komi,winner,margin:Math.abs(black-white),owner,board:b,dead:removed}
}
function previous(history) {
  const current=history[history.length-1], before=history[history.length-2]
  if(!before) return undefined
  for(let i=0;i<before.length;i++) if(!before[i]&&current[i]) return i
  return same(before,current)?-1:undefined
}
function withCurrent(history,board) {
  return same(history[history.length-1],board)?history:[...history,board]
}
function legal(board,color,history=[]) {
  const out=[]
  for(let i=0;i<board.length;i++) if(!board[i]&&play(board,i,color,history).ok) out.push(i)
  return out
}
