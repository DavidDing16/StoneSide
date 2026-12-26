// Read moves on the first SGF game tree, following the first variation only.
// Strings from the file never become HTML. No executable or remote content is loaded.
let inbound=null
function readSgf(raw){
  const bad=t=>{throw Error(t||'棋谱格式有误。请选用标准 SGF 文件。')}
  const wrong=()=>bad('暂不支持让子、摆子、非黑先或在对局中修改盘面的棋谱。')
  let pos=0,depth=0,main=true,nodes=[],node=null,variations=false
  const ws=()=>{while(/\s/.test(raw[pos]||''))pos++}
  const readValue=()=>{
    pos++;let out=''
    while(pos<raw.length){
      const c=raw[pos++]
      if(c===']')return out
      if(c==='\\'){out+=raw[pos++]||'';continue}
      out+=c
    }
    bad()
  }
  ws()
  if(raw[pos]!=='(')bad()
  while(pos<raw.length){
    ws()
    const ch=raw[pos]
    if(ch==='('){depth++;node=null;pos++;continue}
    if(ch===')'){
      depth--;main=false;node=null;pos++
      if(depth===0)break
      variations=true;continue
    }
    if(ch===';'){
      node=Object.create(null)
      if(main)nodes.push(node)
      if(nodes.length>5000)bad('这份棋谱太长。')
      pos++;continue
    }
    if(!node||!/[A-Za-z]/.test(ch))bad()
    const start=pos
    while(pos<raw.length&&/[A-Za-z]/.test(raw[pos]))pos++
    const name=raw.slice(start,pos).toUpperCase()
    ws()
    if(raw[pos]!=='[')bad()
    if(!node[name])node[name]=[]
    while(raw[pos]==='['){node[name].push(readValue());ws()}
  }
  if(depth||!nodes.length)bad()
  const root=nodes[0],n=Number(root.SZ?.[0]||19)
  if(root.GM&&root.GM[0]!=='1')bad('请打开围棋 SGF。')
  if(![9,13,19].includes(n))bad('目前支持 9、13、19 路棋盘。')
  if(Number(root.HA?.[0])>0)wrong()
  if(root.RU?.[0]==='First Capture')bad('一吃棋请从本地记录复盘。')
  let g=newGame({n,mode:'go',two:false,imported:true,level:localEngine?'4d':webLevel(n),color:1,who:comp()})
  for(const p of nodes){
    if(p.AB||p.AW||p.AE||p.PL&&p.PL[0]!==('BW'[g.moves.length%2]))wrong()
    if(!p.B&&!p.W)continue
    if(p.B&&p.W||!(p.B||p.W).length||(p.B||p.W).length!==1||Boolean(p.B)!==(whoTurn(g)===1))wrong()
    const v=(p.B||p.W)[0].trim()
    let i=-1
    if(v!==''&&v!=='tt'){
      if(!/^[a-s]{2}$/.test(v))bad('找不到第 '+(g.moves.length+1)+' 手的坐标。')
      const x=v.charCodeAt(0)-97,y=v.charCodeAt(1)-97
      if(x>=n||y>=n)bad('第 '+(g.moves.length+1)+' 手超出棋盘。')
      i=y*n+x
    }
    if(g.moves.length>=1200)bad('最多支持 1200 手。')
    if(!apply(g,i).ok)bad('第 '+(g.moves.length+1)+' 手不符合当前棋规。')
  }
  if(!g.moves.length)bad('这张棋谱里还没有落子。')
  g.finished=true;g.status='done';g.result='导入主线'
  g.desc='导入棋谱，分析采用中国规则，黑贴 7.5 目。'
  if(root.KM&&Number(root.KM[0])!==7.5)g.desc+='与原谱贴目不同。'
  if(variations)g.desc+='只读第一条变化。'
  return pack(g)
}
document.addEventListener('change',async e=>{
  if(e.target.id!=='sgfInput')return
  const file=e.target.files[0]
  if(!file)return
  try{
    if(file.size>2*1024*1024)throw Error('请选择 2 MB 以内的棋谱。')
    const raw=await file.text()
    if(!sheet.open||!e.target.isConnected)return
    inbound=readSgf(raw)
    modal('导入棋谱','<h3>'+inbound.n+' 路 · '+inbound.moves.length+' 手</h3><p>'+inbound.desc+'</p><small>只保存第一局的主线落点，不读取个人资料或评论。导出时仅保留本作重建的手顺。</small><div class="row">'+btn('取消','prev','records','minor')+btn('复盘','history','acceptFile','primary')+'</div>')
  }catch(e){modal('暂时无法导入','<p>'+esc(e.message)+'</p>'+btn('返回棋谱夹','prev','records','minor'))}
})
function acceptFile(){
  if(!inbound)return
  remember(inbound);goReplay(inbound,'archive');inbound=null
}
function pickUp(){
  const g=review.g
  if(g.mode!=='go'||g.moves.slice(-2).filter(i=>i===-1).length===2)return modal('已到终局','<p>请退回双方停手之前，再接着下。</p>'+btn('明白了','mark','close','minor'))
  const c=whoTurn(g),cfg={mode:'go',n:g.n}
  const rs=ranksFor(cfg),id=rs.some(r=>r.id===g.level)?g.level:(localEngine?srv?.default:webLevel(g.n))
  if(!rs.length){toast('请先连接本机引擎。');return}
  modal('换你来下','<p>从第 '+(g.moves.length+1)+' 手接着下，轮到'+colorName(c)+'棋。原谱保留，变化另存一局。</p>'+
    control('新局对手',opponentSelect(false,'branchOpponent'))+control('棋力','<select id="nextLevel" class="rankSelect">'+rs.map(r=>'<option value="'+esc(r.id)+'" '+(id===r.id?'selected':'')+'>'+esc(r.label)+'</option>').join('')+'</select>')+
    '<div class="row">'+btn('我执黑','','takeOver:1',c===1?'primary':'minor')+btn('我执白','','takeOver:2',c===2?'primary':'minor')+'</div>')
}
function takeOver(c){
  const src=review.g
  let g=newGame({n:src.n,mode:'go',branch:src.moves.length,level:$('#nextLevel').value,color:c,two:false,who:$('#branchOpponent').value})
  for(const i of src.moves)apply(g,i)
  if(slot?.moves.length)remember(slot)
  startCfg={n:g.n,mode:'go',level:g.level,color:c,two:false}
  enter(g,'branch')
}
