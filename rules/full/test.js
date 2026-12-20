const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const file=process.argv[2]||'../fullgo.js'
const source=fs.readFileSync(file,'utf8')
const G=require('./'+file)
let seed=0x435149
function random(){ seed=(Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296}
Math.random=random
function read(s){return Array.from(s.replace(/\s/g,''),v=>'.XO'.indexOf(v))}
function eq(a,b){assert.deepEqual(a,b)}
let checks=0
function expect(b,i,c,h,reason,captured){
 const before=JSON.stringify(b),past=JSON.stringify(h)
 const r=G.play(b,i,c,h)
 eq(r.ok,!reason);eq(r.reason,reason)
 if(captured)eq(r.captured.slice().sort((a,b)=>a-b),captured)
 eq(JSON.stringify(b),before);eq(JSON.stringify(h),past)
 checks++
 return r.board
}
const t=Date.now()
eq(G.coord(9,0),'A9');eq(G.coord(9,80),'J1');eq(G.coord(19,360),'T1');eq(G.coord(9,-1),'停一手')
eq(G.empty(9),Array(81).fill(0))
eq(G.group([1,0,0,0],3),{stones:[],libs:[]})
eq(G.group([1,0,1,0],0).libs.sort(),[1,3])
const k=read(`
.XO..
XO.O.
.XO..
.....
.....
`)
const after=expect(k,7,1,[k],'',[6])
expect(after,6,2,[k,after],'ko')
expect(after,6,2,[k,G.empty(5),after],'ko')
eq(expect(after,6,2,[after],'',[7]),k)
eq(expect(after,-1,2,[after],'',[]),after)
expect(k,1,2,[],'occupied')
expect(k,-1,5,[],'color')
for(const bad of [25,-2,.5,NaN,undefined,'7',Infinity])expect(k,bad,1,[],'outside')
const four=read(`
..X..
.XOX.
XO.OX
.XOX.
..X..
`)
expect(four,12,1,[],'',[7,11,13,17])
expect(four,12,2,[],'suicide')
const x=read('XOX O.O XOX')
expect(x,4,2,[],'suicide')
expect(x,4,1,[],'',[1,3,5,7])
eq(G.score(G.empty(9)).white,7.5)
eq(G.score(G.empty(9),[],0).winner,0)
const partition=read(`
.X.O.
.X.O.
.X.O.
.X.O.
.X.O.
`)
const counted=G.score(partition)
eq([counted.winner,counted.margin,counted.black,counted.white],[2,7.5,10,17.5])
eq(counted.owner,read(`
XX.OO
XX.OO
XX.OO
XX.OO
XX.OO
`))
const removed=G.score(partition,new Set([3,8]),.5)
eq([removed.black,removed.white,removed.winner,removed.margin],[25,.5,1,24.5])
eq(removed.dead.slice().sort((a,b)=>a-b),[3,8,13,18,23])
eq(partition[3],2)
const sealed=read(`
XX.XXOO.O
XXXXXOOOO
X.XXXO.OO
XXXXXOOOO
XO.XXOOOO
X..XXOO.O
XXXXXOOOO
X.XXXO.OO
XXXXXOOOO
`)
const dual=read('..X.. .XO.. ..... .XO.. ..X..')
const ladder=G.empty(9)
for(const i of [11,12,19])ladder[i]=1
ladder[20]=2
const support=ladder.slice();support[50]=2
eq(G.tactics(ladder,29,1).ladder,true)
eq(G.tactics(support,29,1).ladder,false)
eq(G.tactics(ladder,21,1).ladder,false)
eq(G.tactics(dual,12,1).atariGroups,2)
eq(G.tactics(dual,12,1).atari,2)
eq(G.tactics(dual,12,1).cut,true)
eq(G.tactics(k,7,1).ko,true)
eq(G.tactics(four,12,1).captured,4)
const rescue=read('..... ..O.. .OXO. ..... .....')
eq(G.tactics(rescue,17,1).saved,1)
rescue[12]=0
eq(G.tactics(rescue,12,1).selfAtari,true)
const connect=read('..... ..... .X.X. ..... .....')
eq(G.tactics(connect,12,1).connected,true)
const invading=G.empty(19)
invading[60]=2
eq(G.tactics(invading,40,1).invade33,true)
// Independent string flood-fill oracle. Exercise all empty points and all
// history positions on many random lines, including repeated captures.
function oracle(b,i,c,h){
 if(i===-1)return {reason:'',b:b.slice(),captured:[]}
 if(b[i])return {reason:'occupied'}
 const n=Math.sqrt(b.length),v=b.slice(),captured=[]
 v[i]=c
 function set(j){
   let todo=new Set([j]),air=false
   for(const k of todo){
     const x=k%n,y=(k/n)|0
     for(const [a,d] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]){
       if(a<0||a>=n||d<0||d>=n)continue
       if(v[d*n+a]===0)air=true
       if(v[d*n+a]===v[j])todo.add(d*n+a)
     }
   }
   return air?null:todo
 }
 for(let j=0;j<v.length;j++)if(v[j]===3-c){
   const g=set(j);if(g)for(const t of g){captured.push(t);v[t]=0}
 }
 if(set(i))return {reason:'suicide'}
 if(h.some(z=>z.join('')===v.join('')))return {reason:'ko'}
 return {b:v,reason:'',captured}
}
let cases=0,passes=0,captures=0,ko=0,suicide=0
for(const n of [3,5,7,9,13,19]){
 for(let trial=0;trial<4;trial++){
  let h=[G.empty(n)]
  for(let j=0;j<Math.min(2*n*n,450);j++){
   const b=h.at(-1),c=j%2+1,legal=G.legal(b,c,h)
   // Check representative moves and every superko opportunity.
   let next
   for(let k=0;k<4;k++){
    const i=k===0?(random()<.04||!legal.length?-1:legal[Math.floor(random()*legal.length)]):Math.floor(random()*n*n)
    const expected=oracle(b,i,c,h),actual=G.play(b,i,c,h)
    eq(actual.reason,expected.reason)
    if(i!==-1)eq(legal.includes(i),actual.ok)
    if(actual.ok){
      eq(actual.board,expected.b)
      eq(actual.captured.sort((a,b)=>a-b),expected.captured.sort((a,b)=>a-b))
      if(k===0){
        next=actual.board
        if(i===-1)passes++
        captures+=actual.captured.length
      }
    }
    if(actual.reason==='ko')ko++
    if(actual.reason==='suicide')suicide++
    cases++
   }
   h.push(next)
  }
 }
}
// No WASM: scoring and all three opponent buttons still function.
const sandbox={WebAssembly:undefined,performance}
vm.runInNewContext(source,sandbox)
const weak=sandbox.FullGo
eq(weak.engine(),'rules')
for(let level=0;level<3;level++){
 const b=weak.empty()
 const i=weak.ai(b,1,[b],level,20)
 assert(i>=0&&weak.play(b,i,1,[b]).ok)
 eq(weak.analyze(b,1).backend,'rules')
}
eq(G.engine(),'katago')
eq(G.estimate(sealed),[37])
for(const c of [1,2])for(let level=0;level<3;level++)
 eq(G.ai(sealed,c,[sealed,sealed],level,100,-1),-1)
for(let n of [9,13,19]){
 const b=G.empty(n),h=[b,b]
 const i=G.ai(b,2,h,0,100,-1)
 assert(i>=0)
 const z=G.play(b,i,2,h).board
 eq(G.ai(z,2,[...h,z,z],0,100,-1),-1)
}
const report=[]
for(const n of [9,13,19]){
 const board=G.empty(n)
 const a=G.analyze(board,1,[board],300)
 eq(a.backend,'katago')
 assert(a.blackWin>=0&&a.blackWin<=1&&Math.abs(a.blackLead)<10)
 assert(a.ownership.every(x=>x>=-1&&x<=1))
 assert(a.choices.every(p=>G.play(board,p.move,1).ok))
 assert(a.move>=0&&G.play(board,a.move,1).ok)
 report.push({n,first:G.coord(n,a.move),visits:a.visits,blackWin:+a.blackWin.toFixed(3),lead:+a.blackLead.toFixed(3)})
}
const summary={elapsed:(Date.now()-t)/1000,checks,cases,passes,captures,ko,suicide,report}
console.log(JSON.stringify(summary,null,2))
fs.writeFileSync('testing.json',JSON.stringify(summary,null,2))
