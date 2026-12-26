// CWI 2016–2025 title matches. Public move sequences stay in ignored .proof/.
// Download once with node studio/positions.cjs --fetch, then replay offline.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {execFileSync}=require('node:child_process')
const F=require('../rules/fullgo.js')
const folder=path.join(__dirname,'..','.proof','tactics')
const corpus=[
  ['Hon','Honinbo',[5,4,5,6,5,7,4,7,3,5]],
  ['Kis','Kisei',[4,6,4,7,6,5,7,6,7,7]],
  ['Mei','Meijin',[7,5,7,5,5,7,7,6,6,6]]
]
function* sources(){
  for(const [prefix,event,counts] of corpus)for(const [offset,count] of counts.entries())
    for(let i=1;i<=count;i++){
      const id=prefix+'-'+(2016+offset)+'-'+i
      const source='https://homepages.cwi.nl/~aeb/go/games/games/'+event+'/Title/'+id+'.sgf'
      yield {id,source,file:path.join(folder,id+'.sgf')}
    }
}
// Strict single-line SGFs only. No setup stones, annotations or player metadata.
function parse(raw,id='local',source=''){
  const text=raw.trim(),boundary=text.indexOf(';',2)
  const head=text.slice(0,boundary),body=text.slice(boundary)
  if(!head.startsWith('(;')||/\b(?:AB|AW|AE|PL)\[|\bHA\[(?!0\])|\bSZ\[(?!19\])/.test(head)||
    !/^(?:\s*;[BW]\[(?:[a-s]{2}|tt)?\])+\s*\)$/.test(body))throw Error('Unsupported SGF '+id)
  const moves=[],h=[F.empty(19)],loss=[],hash=crypto.createHash('sha256')
  for(const [token,side,point] of body.matchAll(/;([BW])\[([a-t]*)\]/g)){
    const c=1+moves.length%2,m=!point||point==='tt'?-1:point.charCodeAt(0)-97+19*(point.charCodeAt(1)-97)
    const r=F.play(h.at(-1),m,c,h)
    if(!r.ok||side!==' BW'[c])throw Error('Illegal move '+id+' '+(moves.length+1))
    hash.update(token.slice(1))
    moves.push(m);h.push(r.board);loss.push(r.captured)
  }
  return {id,sig:hash.digest('hex'),n:19,moves,h,loss,source}
}
function* games(){
  const seen=new Set()
  for(const {id,file,source} of sources()){
    if(!fs.existsSync(file))throw Error('Missing '+id+' — run node studio/positions.cjs --fetch')
    const g=parse(fs.readFileSync(file,'utf8'),id,source)
    if(seen.has(g.sig))throw Error('Duplicate '+id)
    seen.add(g.sig)
    yield g
  }
}
if(require.main===module){
  if(process.argv.includes('--fetch')){
    fs.mkdirSync(folder,{recursive:true})
    for(const {id,file,source} of sources())if(!fs.existsSync(file)){
      const bytes=execFileSync('curl',['-q','-fsS','--max-time','30','--retry','2',source])
      parse(bytes.toString(),id)
      fs.writeFileSync(file,bytes)
    }
  }
  let count=0,plies=0
  const hash=crypto.createHash('sha256')
  for(const g of games()){count++;plies+=g.moves.length;hash.update(g.sig)}
  console.log(count,'games,',plies,'plies, corpus SHA-256',hash.digest('hex'))
}
module.exports={games,parse,sources}
