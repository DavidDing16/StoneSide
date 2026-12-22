const fs=require('node:fs'),path=require('node:path')
const {describe,locationText,said,rationale,color}=require('./facts.js')
const get=(f,format='utf8')=>fs.readFileSync(path.resolve(__dirname,f),format)
const out=path.resolve(process.argv[2]||'out/replay03')
fs.mkdirSync(out,{recursive:true})
const data=JSON.parse(get('../../.proof/replay03/results.json'))
const save=(name,text)=>fs.writeFileSync(path.join(out,name),text)
let page=get('viewer.html').replace('/*CORE*/',()=>get('facts.js')).replace('/*SAMPLE*/[]',()=>JSON.stringify(data).replaceAll('<','\\u003c')).replace('AVATAR',()=>get('../../assets/art/keysnow.webp','base64'))
page=page.replace('<!--CONTEXT-->',()=>require('./examples.cjs').map(({title,why,line})=>
  '<section><b>'+title+'</b><small>'+why+'</small><p>'+(line?'「'+line+'」':'〔 不评价棋力 〕')+'</p></section>').join(''))
new(require('node:vm').Script)(page.split('<script>')[1].split('</script>')[0])
save('白汐-36盘实战试读.html',page)
const rows=[['棋局','日期','黑方','白方','白汐执色','手数','落点','局面识别','依据','线上0.2.3模拟','上版角部原型','本轮试稿','未播候选','试稿原因','来源','分卷及序号','手顺SHA256']]
for(const g of data)for(const [s,t] of g.tracks.entries())for(const [i,e] of g.events.entries()){
  const d=describe(e)
  rows.push([g.title,g.date,g.black,g.white,color(s+1),i+1,locationText(e),d.map(r=>r[0]).join(' / '),d.map(r=>r[1]).join(' '),
    ...['legacy','trial','draft'].map(mode=>said(t,mode,i)),t.draft[i].skip?t.draft[i].line||'':'',rationale(e,t,'draft',i),g.source,g.ref||'',g.sig])
}
save('白汐-36盘逐手对照.csv','\ufeff'+rows.map(r=>r.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n'))
console.log(rows.length-1,'rows')
