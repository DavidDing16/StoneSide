// Buildable with the two public corpora alone, including before any search.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {position}=require('./study.cjs')
const {dir,cases}=require('./run.cjs')
function order(samples){
  const ordered=[]
  assert(samples.length%8===0)
  for(let i=0;i<samples.length;i+=8){
    const group=samples.slice(i,i+8)
    ordered.push(...group.sort((a,b)=>a.code<b.code?-1:a.code>b.code?1:0))
  }
  assert.equal(new Set(ordered.map(r=>r.code)).size,samples.length)
  return ordered
}
function build(limit=48){
  assert(limit>=4&&limit<=48&&limit%4===0)
  const samples=order(Array.from(cases(limit),({g,j})=>position(g,j)))
  const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8')
  const base=read('../../web/board.js').split('const opposite=')[0]
  const css=read('../../web/stage.css').split('\n').find(line=>line.startsWith(':root'))
  const page=read('blind.html').replace('/* CSS */',()=>[css,'../tesuji/handout.css','book.css','blind.css']
    .map((s,i)=>i?read(s):s).join('\n')).replace('/* CODE */',()=>[base,'const samples='+JSON.stringify(samples),
       read('diagram.js'),read('ballot.js'),read('blind.js')].join('\n'))
  fs.mkdirSync(dir,{recursive:true})
  const target=limit===48?'blind.html':'blind-'+samples.length+'.html'
  fs.writeFileSync(path.join(dir,target),page)
  console.log(target,samples.length,Buffer.byteLength(page))
}
module.exports={order}
if(require.main===module)build(Number(process.argv[2]||48))
