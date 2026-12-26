// Offline only. Share aggregate counts and anonymous move references, not raw games.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const assert=require('node:assert/strict'),readline=require('node:readline')
const {games,parse}=require('../positions.cjs')
const F=require('../../rules/fullgo.js'),T=require('../../web/tesuji.js')

// A deliberately looser geometric screen, independent of Tesuji's local axes.
// It knows only destination squares. It cannot distinguish contact, a fight for
// liberties, a boundary play or a disconnected imitation.
function stencils(n){
  const out=Array.from({length:n*n},()=>[])
  for(const x of [1,-1,n,-n])for(const y of [1,-1,n,-n]){
    if(Math.abs(x)===Math.abs(y))continue
    const corner=(x<0?-(n-1)*x:0)+(y<0?-(n-1)*y:0)
    for(let i=1;i<n-4;i++){
      const a=corner+i*x+y
      out[a].push({b:a+3*x,s:a+x-y,t:a+2*x-y,m:a-x,z:a+4*x,u:a+x,v:a+2*x,core:a+x+y})
    }
  }
  return out
}

async function* archive(stats){
  const file=path.join(__dirname,'../../.proof/tesuji/cwi.txt')
  if(!fs.existsSync(file))throw Error('Run python -B studio/tesuji/archive.py --fetch first')
  for await(const line of readline.createInterface({input:fs.createReadStream(file)})){
    let g
    try{g=parse(line)}
    catch(e){
      if(!e.message.startsWith('Illegal move '))throw e
      stats.rejectedOnReplay++
      continue
    }
    yield g
  }
}

async function scan(which){
  const stats={sample:which,games:0,plies:0,looseDots:0,looseBlocks:0,butterfly:0,twoHanes:0}
  if(which==='cwi')stats.rejectedOnReplay=0
  const sample=which==='titles'?games():which==='cwi'?archive(stats):require('../chase/fox.cjs').games(which)
  const screen=stencils(19),hash=crypto.createHash('sha256')
  for await(const g of sample){
    const m=g.moves
    stats.games++;stats.plies+=m.length;hash.update(g.sig)
    for(let i=0;i<m.length;i++){
      let dots=false,blocks=false
      for(const p of screen[m[i]]||[]){
        if(m[i+2]!==p.b)continue
        if(m[i+1]===p.s&&m[i+3]===p.t)dots=true
        if(m[i+1]===p.m&&m[i+3]===p.z&&(m[i+4]===p.u||m[i+4]===p.v))blocks=true
      }
      if(dots)stats.looseDots++
      if(blocks)stats.looseBlocks++
      for(const k of T.at(F,g,i+1)){
        const first=k.start-1,seq=m.slice(first,i+1)
        const stencil=screen[seq[0]].find(p=>p.b===seq[2])
        const {u,v,s,t,z}=stencil
        const anchor=stencil.core
        // Confirm every accepted window directly on the stored board sequence.
        const libs=g.h.slice(first,i+2).map(b=>F.group(b,anchor).libs.length)
        assert.equal(g.h[first][anchor],1+first%2)
        assert(g.loss.slice(first,i+1).every(c=>!c.length))
        if(k.kind==='butterfly'){
          assert.deepEqual(seq,[seq[0],s,seq[2],t])
          assert(libs.every(n=>n===libs[0]))
          assert.equal(F.group(g.h[i+1],s).stones.length,2)
        }else{
          assert.deepEqual(seq,[seq[0],stencil.m,seq[2],z,seq[4]])
          assert([u,v].includes(seq[4]))
          assert.deepEqual(libs,[2,2,2,2,2,3])
          assert.equal(F.group(g.h[first],anchor).stones.length,3)
        }
        stats[k.kind]++
        console.log(g.sig.slice(0,12),k.kind,k.start+'-'+k.ply,seq.map(p=>F.coord(g.n,p)).join(' '),libs.join('→'))
      }
    }
  }
  console.log(JSON.stringify({...stats,digest:hash.digest('hex')}))
}
async function main(){
  if(process.argv.includes('--cwi'))return scan('cwi')
  if(process.argv.includes('--fox')){await scan('first');await scan('last');return}
  await scan('titles')
}
main().catch(err=>{console.error(err);process.exitCode=1})
