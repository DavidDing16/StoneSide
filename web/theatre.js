// The line library is separate from the match, so browsing it never changes a saved position.
const themes={snow:'潮声',gem:'星语',deep:'泡泡',yan:'书页',ye:'岩点',zhou:'琴音'}
const shelves=[
 ['碰面',/^(hello|night|day|again|resume|start)/],
 ['棋局',/^(lo$|center|star$|near|far|catch|multi|got|many|risk|atari|escape$|save|ko|suicide|pass|count)/],
 ['胜负',/^(undo|show|hint|listen|even|ahead|behind|review|branch|lost|won|draw|retry|wrong|right)/],
 ['闲聊',/^(idle|tap|more|local)/],
 ['读棋',/^(slip|gift\d|caught|hard|sharp|escape1|relief|close|turn)/],
 ['棋招',/^go[A-Z]/],
 [null,/^bx(?!J[A-Z])/],
 ['定式',/^bxJ[A-Z]/]
]
let shelf=0
function theatre(sample=false){
  screenTo('theatre','留声簿')
  landscape(opt.scene);shelf=sample?-1:0;showShelf();playLine('hello')
}
function showShelf(){
  const book=voiceBook(),all=Object.keys(book),samples=voiceSamples[comp()]
  if(shelf<0&&!samples)shelf=0
  const keys=shelf<0?samples:all.filter(k=>shelves[shelf][1].test(k))
  const tab=(name,j,cls='')=>btn(name,'','shelf:'+j,cls+(j===shelf?' on':''),'aria-pressed="'+(j===shelf)+'"')
  const tabs=shelves.map(([name],j)=>tab(name||themes[comp()],j)).join('')
  const sample=samples?tab('试听五句',-1,'samples'):''
  view.innerHTML='<div class="theatre"><h2>'+pal()+'<small><span>'+people[comp()][2]+'　</span>'+all.length+' 句</small>'+sample+'</h2>'+
    '<div class="tabs">'+tabs+'</div>'+
    '<div class="reel">'+keys.map((key,j)=>'<button class="linePick" data-act="listen:'+key+'"><span>'+
      String(j+1).padStart(2,'0')+'</span>'+book[key][1]+icon('play')+'</button>').join('')+
    '</div><small>AI 合成配音 · 普通话　·　点右上角可换棋伴</small></div>'
}
function playLine(k){
  if(!voiceBook()[k])return
  say(k)
  for(const el of $$('.linePick'))el.classList.toggle('on',el.dataset.act==='listen:'+k)
}
