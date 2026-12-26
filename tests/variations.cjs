// Exercise the same controller as the lesson buttons. No browser, files of
// players, network or engine needed. Record what gets drawn and labelled.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const F=require('../rules/fullgo.js'),V=require('../web/variations.js')
const Chase=require('../web/chase.js'),Tesuji=require('../web/tesuji.js')
const source=fs.readFileSync(require.resolve('../web/variations.js'),'utf8')

async function open(moves,ply){
  const record={moves,n:9,mode:'go'},review={record,idx:ply},nodes={},view={}
  const ui={
    F,Chase,Tesuji,review,screen:'review',busy:false,setTimeout,clearTimeout,
    inflate:r=>V.replay(F,r.n,r.moves),$:id=>nodes[id]??={isConnected:true},
    sheet:{open:true,querySelector:()=>({})},colorName:c=>c===1?'黑':'白',
    btn:(text,key,action)=>'<button data-act="'+action+'">'+text+'</button>',icon:()=>'',esc:s=>s,
    modal:(title,html)=>{view.html=html},boardDraw:(el,b,d)=>{view.board=b;view.draw=d},
    closeModal:()=>{},seek:i=>{view.located=i}
  }
  const act=vm.runInNewContext(source+'\nVariations.action',ui)
  await act('inspect')
  assert(review.readings.some(a=>a.e.ply===ply))
  act('open',0) // sorted by distance from the review cursor
  return Object.assign(view,{act,nodes})
}

async function test(){
  const base=V.examples.ladder,g=V.replay(F,9,base),[event]=Chase.at(F,g,7)
  const line=event.line
  // A shorter matching record is incomplete evidence, never a different reply.
  for(const n of [0,1,line.length-1,line.length]){
    const v=await open([...base,...line.slice(0,n)],7)
    if(n===0)assert.match(v.html,/假想手顺.*原谱到此结束/)
    else if(n===line.length)assert.match(v.html,/实战手顺/)
    else{
      assert(v.html.includes('前 '+n+' 手与原谱相同'))
      v.act('end')
      v.act('mode','actual')
      assert(v.html.includes('原谱只记到第 '+(7+n)+' 手'))
      assert(!v.html.includes('不同'))
      assert.equal(+v.nodes['#studySeek'].value,n)
      assert.deepEqual(v.board,V.replay(F,9,[...base,...line.slice(0,n)]).h.at(-1))
    }
    if(!n||n===line.length)assert(!v.html.includes('reading:mode:actual'))
    v.act('locate')
    assert.equal(v.located,7)
  }
  const split=await open([...base,line[0],72],7)
  split.act('mode','actual')
  assert.match(split.html,/第 9 手首次出现不同走法/)
  // C7 is taken on move 9, then occupied by a different white stone on move 16.
  const moves=[...base,72,21,18,73,28,74,10,75,20]
  const v=await open(moves,7)
  v.act('mode','actual')
  assert.equal(v.draw.focus,20)
  v.act('next');v.act('next')
  assert(v.draw.taken.includes(20))
  assert.equal(v.draw.focus,-1)
  v.act('end')
  assert.equal(v.board[20],2)
  assert.equal(v.draw.nums[20],9)
  assert.equal(v.draw.focus,-1)
  v.act('first')
  assert.equal(v.draw.focus,20)
  v.act('mode','line');v.act('end')
  assert(v.draw.taken.includes(20))
  v.act('mode','actual')
  assert.equal(v.draw.focus,-1)
  assert.equal(moves.length,16)
  const pair=await open(V.examples.butterfly,20)
  assert.match(pair.html,/实战手顺/)
  assert.deepEqual(pair.board,V.replay(F,9,V.examples.butterfly.slice(0,16)).h.at(-1))
  pair.act('end');pair.act('locate')
  assert.equal(pair.located,20)
  pair.act('demo')
  for(const [i,k] of Object.keys(V.examples).entries()){
    pair.act('open',i)
    assert.match(pair.html,/示例/)
    assert(!pair.html.includes('reading:locate')&&!pair.html.includes('reading:mode:actual'))
    if(k==='breaker'){
      pair.act('mode','without')
      assert.match(pair.html,/对照推演/)
      pair.act('end')
      assert(pair.draw.taken.includes(20))
    }
  }
  console.log('Variation labels, truncated records, original stone identity, rewind and lessons passed')
}
test().catch(error=>{console.error(error);process.exitCode=1})
