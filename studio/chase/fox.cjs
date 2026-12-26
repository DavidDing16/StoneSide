// Optional, offline and anonymized. First 1,000 signatures for exploration,
// last 1,000 for a separate check. Never include the local corpus in builds.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const F=require('../../rules/fullgo.js')
const digests={stairs:'7f7bff768517fdc0a6469afd54fc08100d9ee10ab3c31604be2efcf8a789ff74',
  fox9k:'3cf5fa1807e4fb2af0918937706f78836fbd732f525864688739f86c9487ed40'}
function* games(split='all',ids=null){
  const key=split==='stairs'?'stairs':'fox9k'
  const bytes=fs.readFileSync(path.join(__dirname,'../../.proof/chase/'+key+'.jsonl'))
  if(crypto.createHash('sha256').update(bytes).digest('hex')!==digests[key])throw Error('Rebuild fox9k.jsonl with studio/chase/fox.py')
  for(const [index,row] of bytes.toString().trim().split('\n').entries()){
    if(split==='first'&&index>=1000||split==='last'&&index<1000)continue
    const {moves,sig}=JSON.parse(row),id='9k-'+sig.slice(0,12)
    if(ids&&!ids.includes(id))continue
    const h=[F.empty(19)],loss=[]
    for(const i of moves){
      const r=F.play(h.at(-1),i,1+loss.length%2,h)
      if(!r.ok)break
      h.push(r.board);loss.push(r.captured)
    }
    if(loss.length!==moves.length)continue
    yield {id,sig,n:19,moves,h,loss,source:'https://github.com/featurecat/go-dataset/tree/master/9k'}
  }
}
module.exports={games}
if(require.main===module){
  const total={first:0,last:0},plies={first:0,last:0}
  for(const split of ['first','last'])for(const g of games(split)){
    total[split]++
    plies[split]+=g.moves.length
  }
  console.log('Legal games',total,'plies',plies)
}
