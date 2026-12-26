// Only categorical choices and the opaque position code leave a reader.
// No names, timestamps, board, device ID, outcome or free text in the file.
const Ballot=(()=>{
  const format='StoneSide/reading-1'
  const value=['有损失','可接受','看不准'],time=['现在说','留到盘后','不必说','拿不准']
  const valid=(n,list)=>n===null||Number.isInteger(n)&&n>=0&&n<list.length
  const complete=pair=>!!pair&&pair.every(n=>n!==null)
  const contains=(more,less)=>[...less].every(([id,pair])=>
    more.has(id)&&pair.every((v,j)=>v===null||more.get(id)[j]===v))
  function resume(items,answers){
    const order=[...answers.keys()].reverse()
    const last=order.find(k=>!complete(answers.get(k)))||order[0]
    const i=items.findIndex(g=>g.code===last)
    if(i>=0){
      if(!complete(answers.get(last)))return i
      const first=i-i%8
      for(let j=first;j<first+8;j++)if(!complete(answers.get(items[j].code)))return j
    }
    return Math.max(0,items.findIndex(g=>!complete(answers.get(g.code))))
  }
  function parse(raw,items){
    const a=JSON.parse(raw),ids=new Set(items.map(g=>g.code)),responses=new Map()
    if(a?.format!==format||Object.keys(a).length!==2||!Array.isArray(a.answers)||!a.answers.length||a.answers.length>ids.size)throw Error()
    for(const row of a.answers){
      if(!Array.isArray(row)||row.length!==3)throw Error()
      const [id,v,t]=row
      if(!ids.has(id)||responses.has(id)||!valid(v,value)||!valid(t,time)||v===null&&t===null)throw Error()
      responses.set(id,[v,t])
    }
    return responses
  }
  function encode(map){
    return JSON.stringify({format,answers:[...map].map(([id,[v,t]])=>[id,v,t])})
  }
  async function read(file,items){
    if(!file||file.size>65536)throw Error()
    return parse(await file.text(),items)
  }
  // Aggregate judgments only over complete pairs, always show abstentions.
  function stats(items,reviewers){
    const out=reviewers.map(()=>({n:0,seen:[0,0,0],when:[0,0,0,0],alert:[0,0,0],miss:[0,0,0],skipped:0}))
    const joint={n:0,value:0,time:0,doubt:0,undecided:0}
    for(const g of items){
      const opinions=reviewers.map(r=>r.get(g.code))
      for(const [i,pair] of opinions.entries()){
        if(!complete(pair))continue
        const record=out[i],a=g.result[0]
        record.n++;record.seen[pair[0]]++;record.when[pair[1]]++
        if(a.kind==='skip')record.skipped++
        else (a.ask?record.alert:record.miss)[pair[0]]++
      }
      if(opinions.length===2&&opinions.every(complete)){
        const [p,q]=opinions
        joint.n++
        if(p[0]===2||q[0]===2)joint.doubt++
        else if(p[0]===q[0])joint.value++
        if(p[1]===3||q[1]===3)joint.undecided++
        else if(p[1]===q[1])joint.time++
      }
    }
    return {out,joint}
  }
  return {value,time,complete,contains,resume,parse,encode,read,stats}
})()
if(typeof module!=='undefined')module.exports=Ballot
