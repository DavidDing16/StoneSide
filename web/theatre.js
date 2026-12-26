// The line library is separate from the match, so browsing it never changes a saved position.
const shelves=[
 ['碰面',/^(hello|night|day|again|resume|start)/],
 ['棋局',/^(lo$|center|star$|near|far|catch|multi|got|many|risk|atari|escape$|save|ko|suicide|pass|count)/],
 ['胜负',/^(undo|show|hint|listen|even|ahead|behind|review|branch|lost|won|draw|retry|wrong|right)/],
 ['闲聊',/^(idle|tap|more|local)/],['读棋',/^(slip|gift\d|caught|hard|sharp|escape1|relief|close|turn)/],['枕边',/^(t\d|a\d|gift$|coda)/],['棋招',/^go[A-Z]/],['潮声',/^bx(?!J[A-Z])/],['定式',/^bxJ[A-Z]/]
]
let shelf=0
function theatre(){
  screenTo('theatre','留声簿')
  landscape(opt.scene);shelf=0;showShelf();playLine('hello')
}
function showShelf(){
  const book=voiceBook()
  const hidden=i=>i===5
  if(hidden(shelf))shelf=0
  const keys=Object.keys(book).filter(k=>shelves[shelf][1].test(k))
  view.innerHTML='<div class="theatre"><h2>'+pal()+'<small>'+people[comp()][2]+'　'+Object.keys(book).length+' 句</small></h2><div class="tabs">'+shelves.map(([name],j)=>hidden(j)?'':btn(j===7?({snow:'潮声',gem:'星语',deep:'泡泡'})[comp()]:name,'','shelf:'+j,j===shelf?'on':'')).join('')+'</div><div class="reel">'+keys.map((key,j)=>'<button class="linePick" data-act="listen:'+key+'"><span>'+String(j+1).padStart(2,'0')+'</span>'+book[key][1]+icon('play')+'</button>').join('')+'</div><small>AI 合成配音 · 离线播放　·　点右上角可换棋伴</small></div>'
}
function playLine(k){
  if(!voiceBook()[k])return
  say(k)
  for(const el of $$('.linePick'))el.classList.toggle('on',el.dataset.act==='listen:'+k)
}
