const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const here=f=>path.join(__dirname,f),read=f=>fs.readFileSync(here(f),'utf8')
const voices=JSON.parse(read('../../assets/voice/snow.json'))
const reviews={}
for(const row of read('lines.txt').trim().split(/\r?\n/)){
  if(!row||row.startsWith('#'))continue
  const [keys,action,line,condition]=row.split('|')
  assert(condition,row)
  for(const key of keys.split(' ')){
    assert(voices[key]&&!reviews[key],key)
    reviews[key]={key,original:voices[key][1],action,line,condition}
  }
}
for(const k of Object.keys(voices))assert(reviews[k],k)
const list=Object.values(reviews)
const counts=Object.fromEntries([...new Set(list.map(r=>r.action))].map(a=>[a,list.filter(r=>r.action===a).length]))
console.log(list.length,counts)
const page=read('demo.html').replace('/*CORNER*/',()=>read('../../web/corner.js')+read('corner.js')).replace('/*LINES*/[]',()=>JSON.stringify(list))
new (require('node:vm').Script)(page.split('<script>')[1].split('</script>')[0])
const dir=path.resolve(process.argv[2]||here('../../out/baixi'))
fs.mkdirSync(dir,{recursive:true})
fs.writeFileSync(path.join(dir,'白汐-棋形与台词试读.html'),page)
