// Public positions with distinct evidence. The article calls one sequence by
// name. Other labels are predictions checked against actual stones/liberties.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const {parse}=require('../positions.cjs'),F=require('../../rules/fullgo.js'),T=require('../../web/tesuji.js')
const dir=path.join(__dirname,'../../.proof/tesuji')
const kifu='https://kifudepot.net/kifucontents.php?id=uys60EhWyi4LrQ3cLD8F6g%3D%3D'
const cwi='https://homepages.cwi.nl/~aeb/go/games/games/'
const cases=[
  // id, source, prefix of SHA-256 of the complete moves, first ply, actual
  // local sequence, focal stone, initial size, liberties before/after, prediction
  ['go2006',kifu,'1e8f37074d9ac2d8',120,'H2 G1 E2 F1','G3',6,4,4,'butterfly'],
  ['jud45','Judan/45/P01','49e052a4bca55fa6',156,'S9 T10 S12 T11','R10',3,2,2,'butterfly'],
  ['cj83','CJGoExchange/1983/1983-06-16','29ba5497f8062f5a',110,'S11 T12 S14 T13','R12',3,2,2,'butterfly'],
  ['hon77','Honinbo/77/S03','19084e298d41a71a',107,'R18 S18 O18 N18 Q18','Q17',3,2,3,'twoHanes'],
  ['ot70','Oteai/1970/245','e2c58f57dc951162',75,'S6 S7 S3 S2 S4','R5',3,2,3,'twoHanes'],
  ['oza71','Oza/71/Q16','db380cb461d8d5de',136,'B9 A10 B12 A11','C10',3,2,2,null],
  ['fm33','FMeijin/33/05','cce86b5af1ff97ed',87,'R2 S2 O2 N2 P2','Q3',3,6,6,null],
  ['kis49','Kisei/49/S14','3b6218f2028652ce',63,'R18 S18 O18 N18 Q18','Q17',2,2,3,null],
  ['jud11','Judan/11/Q51','2ebd0c8a679bbd0a',165,'B8 A9','C9',5,2,2,null]
]
function game(id,fetch=false){
  const [,origin,prefix,start,coords,focus,size,before,after,kind]=cases.find(v=>v[0]===id)
  const file=path.join(dir,id+'.sgf')
  const source=origin===kifu?kifu:cwi+origin+'.sgf'
  let text
  if(fs.existsSync(file))text=fs.readFileSync(file,'utf8')
  else if(fetch){
    text=execFileSync('curl',['-q','-fSs','--max-time','35','--retry','1',source],{encoding:'utf8'})
    if(origin===kifu)text=text.match(/<textarea[^>]*\bid\s*=\s*["']sgf["'][^>]*>([\s\S]+?)<\/textarea>/i)?.[1]||''
  }else throw Error('Missing '+id+' — run node studio/tesuji/cases.cjs --fetch')
  const g=parse(text,id,source)
  assert(g.sig.startsWith(prefix),'Changed source '+id)
  if(!fs.existsSync(file)){
    fs.mkdirSync(dir,{recursive:true})
    fs.writeFileSync(file,text)
  }
  const end=start+coords.split(' ').length-1
  const anchor=F.empty(19).findIndex((_,i)=>F.coord(19,i)===focus)
  const core=F.group(g.h[start-1],anchor)
  assert.equal(g.moves.slice(start-1,end).map(m=>F.coord(19,m)).join(' '),coords)
  assert.deepEqual([core.stones.length,core.libs.length,F.group(g.h[end],anchor).libs.length],[size,before,after])
  const hits=g.moves.flatMap((_,i)=>T.at(F,g,i+1)).map(e=>[e.start,e.ply,e.kind])
  assert.deepEqual(hits,kind?[[start,end,kind]]:[])
  if(id==='go2006'){
    assert.equal(g.moves.length,140)
    assert.deepEqual(g.loss[129].map(m=>F.coord(19,m)).sort(),['F1','G1'])
  }
  return {g,start,end,anchor,kind}
}
if(require.main===module){
  for(const [id] of cases){
    const {g,start,end,kind}=game(id,process.argv.includes('--fetch'))
    console.log(id,g.sig.slice(0,12),start+'–'+end,kind||'decline')
  }
}
module.exports={game}
