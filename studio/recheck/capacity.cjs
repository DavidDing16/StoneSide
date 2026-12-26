// Optional stress test for the portable-file limit. Unlike archive.py,
// this reuses one legal sequence to generate a high volume of sample data.
// The synthetic observations are for serialization only, never game annotations.
const assert=require('node:assert/strict')
const B=require('../../rules/baygo.js'),F=require('../../rules/fullgo.js')
const Travel=require('../../web/transfer.js')
const g=[...require('../positions.cjs').games()].find(g=>g.moves.length>=180&&!g.moves.slice(0,180).includes(-1))
const base={n:19,id:'demo',level:'human5',mode:'go',color:1,who:'snow',dead:[],two:false,
  day:'2025-01-03',date:'2025/01/03 17:40',finished:true,status:'done',moves:g.moves.slice(0,180),result:'测试',
  shore:{seen:Array.from({length:180},(_,i)=>i+1),
    probes:Array.from({length:86},(_,i)=>({ply:9+2*i,visits:48,top:false,loss:i%9===0,
      major:false,caught:false,source:'browser',level:'human5'})),spoken:[],kos:[],invasions:[],steady:false,round:0}}
const n=7000
const backup={format:Travel.format,games:Array.from({length:n},(_,i)=>({...base,id:'stress-'+i})),
  active:null,books:{snow:{rounds:n},gem:{},deep:{}}}
async function test(){
  const b=Travel.file(backup)
  const raw=new Blob([JSON.stringify(backup)]).size
  console.log('raw',raw,'bytes → compact',b.size,'bytes, limit',Travel.maxBytes)
  assert(raw>Travel.maxBytes&&b.size<Travel.maxBytes)
  const saved=JSON.parse(await b.text())
  assert.equal(saved.format,'StoneSide/album-2')
  const unpacked=await Travel.validate(F,B,saved)
  assert.equal(unpacked.games.length,n)
  for(const [i,r] of unpacked.games.entries()){
    if(!require('node:util').isDeepStrictEqual(r,backup.games[i]))throw Error('Mismatch at game '+i)
  }
  assert.deepEqual(unpacked.books,backup.books)
  console.log('PASS: 7000 normalized games, 1260000 plies and 602000 observations survived lossless compaction')
}
test().catch(e=>{console.error(e.message);process.exitCode=1})
