// Reviewed real positions. The only committed keys are corpus ID and ply.
const assert=require('node:assert/strict')
const F=require('../../rules/fullgo.js'),Chase=require('../../web/chase.js')
const {check}=require('./reference.cjs'),{games}=require('../positions.cjs')
const pt=s=>'ABCDEFGHJKLMNOPQRST'.indexOf(s[0])+19*(19-Number(s.slice(1)))
const pro=[
  ['Hon-2016-2',40,'ladder',30,16],
  ['Hon-2016-3',85,'escape',19,0],
  ['Hon-2016-3',96,'snapback',2,3],
  ['Hon-2018-3',231,'connect',2,8],
  ['Hon-2020-2',143,'breaker',9,0,'O7',128,14],
  ['Kis-2021-3',130,'ladder',18,10]
]
const fox=[
  ['9k-000698814f15',224,'snapback',2,4],
  ['9k-005b18395301',200,'connect',2,5]
]
const selected=[
  ['9k-b052f3a865e6',114,'ladder',34,18],
  ['9k-ceb5af2b420b',73,'breaker',47,0,'C4',4,56],
  ['9k-2000d5f38594',33,'escape',41,0]
]
function examples(records,rows,followed){
  let n=0
  for(const g of records)for(const [id,p,kind,length,captured,point,move,alt] of rows)if(id===g.id){
    const e=Chase.at(F,g,p).find(e=>e.kind===kind)
    assert(e,id+' '+p)
    check(g,e)
    assert.equal(e.line.length,length)
    assert.equal(e.line.every((x,i)=>x===g.moves[p+i]),followed)
    if(point){
      assert.equal(e.breaker,pt(point));assert.equal(e.breakerPly,move);assert.equal(e.without.length,alt)
    }
    const h=g.h.slice(0,p+1)
    let end
    for(const [i,x] of e.line.entries()){
      end=F.play(h.at(-1),x,1+(p+i)%2,h)
      h.push(end.board)
    }
    assert.equal(end.captured.length,captured)
    if(id==='Kis-2021-3'){
      // A friendly stone on the apparent diagonal is too late to help.
      assert.equal(g.h[p][pt('J8')],g.h[p][e.target])
      assert.equal(e.target,pt('O14'));assert.equal(e.line.at(-1),pt('J11'))
    }
    n++
  }
  assert.equal(n,rows.length)
}

function negatives(){
  let n=0
  for(const g of games()){
    function trial(p,...points){
      assert.deepEqual(Chase.at(F,g,p),[])
      const h=g.h.slice(0,p+1)
      return points.map((s,i)=>{
        const r=F.play(h.at(-1),s===-1?-1:pt(s),1+(p+i)%2,h)
        h.push(r.board)
        return r
      })
    }
    if(g.id==='Hon-2016-1'){
      const [join]=trial(28,'R13')
      assert.deepEqual(F.group(join.board,pt('R12')).libs.length,3)
      assert.equal(trial(132,'H7')[0].reason,'ko')
      const [one,back]=trial(133,'Q15','Q14')
      assert.equal(one.captured.length,1);assert.equal(back.reason,'suicide')
      n+=3
    }
    if(g.id==='Hon-2016-3'){
      // Same final board, different outcomes. D7 was offered on move 96;
      // merely surviving until 207 does not make 207 a fresh snapback.
      assert(g.h.slice(96,208).every(b=>b[pt('D7')]===2))
      const [,take,back]=trial(207,-1,'D6','D7')
      const [single,ko]=trial(207,'Q9','Q10')
      assert.deepEqual(take.captured,[pt('D7')])
      assert.deepEqual(new Set(back.captured),new Set(['E7','E6','D6'].map(pt)))
      assert.deepEqual(single.captured,[pt('Q10')])
      assert.equal(ko.reason,'ko')
      n++
    }
    if(g.id==='Hon-2023-4'){
      const [,take]=trial(247,'A5','A4')
      const [save]=trial(247,'A4')
      assert(take.captured.includes(pt('B5')))
      assert.equal(save.captured.length,1)
      assert.equal(F.group(save.board,pt('B5')).libs.length,2)
      n++
    }
    if(g.id==='Kis-2016-3'){
      const [one,four,again]=trial(67,'J14','H14','J14')
      assert.deepEqual([one,four,again].map(x=>x.captured.length),[1,4,1])
      n++
    }
  }
  assert.equal(n,6)
}

examples(games(),pro,false)
negatives()
console.log('PASS six CWI variations and six traps')
if(process.argv.includes('--fox')){
  const source=require('./fox.cjs')
  for(const [rows,split] of [[fox,'first'],[selected,'stairs']])examples(source.games(split,rows.map(r=>r[0])),rows,true)
  console.log('PASS five Fox sequences played in full')
}
