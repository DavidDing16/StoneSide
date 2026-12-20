// The last two moves are the player's stone and the actual (possibly sampled)
// reply. Only geometric observations are made without a KataGo snapshot.
function readPlay(g,p){
  const {n,moves,h,loss,color}=g
  if(g.mode!=='go'||g.two||g.pid||moves.length<3||moves.slice(-2).some(i=>i<0))return
  const last=moves.at(-2),reply=moves.at(-1),anchor=moves.at(-3)
  const x=i=>i%n,y=i=>Math.floor(i/n),at=(a,b)=>a<0||a>=n||b<0||b>=n?-1:a+b*n
  const around=i=>[at(x(i)+1,y(i)),at(x(i)-1,y(i)),at(x(i),y(i)+1),at(x(i),y(i)-1)].filter(k=>k>=0)
  const dist=(i,j)=>Math.max(Math.abs(x(i)-x(j)),Math.abs(y(i)-y(j)))
  const edge=i=>Math.min(x(i),y(i),n-1-x(i),n-1-y(i))
  const coord=i=>F.coord(n,i)
  const before=h.at(-3),now=h.at(-2),after=h.at(-1),enemy=3-color
  if(now[last]!==color||after[reply]!==enemy)return
  const heard=(key,label,note)=>({key:'go'+key,label,note})
  // No speculative judgement around a capture, pass or ko. The engine reports
  // ownership from Black's perspective, but score deltas from the companion's.
  if(p?.evidence?.length===3&&p.moveNo===moves.length-1&&p.moveNo>=8&&anchor>=0&&
      moves.slice(-6).every(i=>i>=0)&&!loss.slice(-4,-1).some(a=>a.length)&&loss.at(-1).length!==1&&
      p.evidence.every(e=>e.visits>=32&&e.points.length===n*n)){
    const [pre,cur,post]=p.evidence
    const seen=new Set()
    for(let i=0;!loss.at(-1).length&&i<after.length;i++){
      if(!before[i]||seen.has(i))continue
      const {stones,libs}=F.group(after,i)
      for(const j of stones)seen.add(j)
      if(stones.length<3||libs.length>4||!stones.some(j=>Math.min(dist(j,last),dist(j,reply))<=2))continue
      if(g.warnedGroups?.some(w=>w.color===after[i]&&w.stones.some(j=>stones.includes(j))))continue
      const sign=after[i]===1?1:-1,old=stones.filter(j=>before[j]===after[i])
      if(old.length<3)continue
      // Require agreement after both moves. A group already thought dead
      // can be mentioned when play returns to it, once per surviving string.
      const average=(e,group)=>group.reduce((v,j)=>v+sign*e.points[j],0)/group.length
      const oldValue=average(pre,old)
      const urgent=libs.length<=2&&oldValue>=30
      if(average(cur,stones)>(urgent?-80:-88)||average(post,stones)>(urgent?-85:-88)||
          [cur,post].some(e=>stones.some(j=>sign*e.points[j]>-74)))continue
      if(oldValue<-48&&!stones.some(j=>dist(j,last)<=1||dist(j,reply)<=1))continue
      const mine=after[i]===enemy,owner=mine?'棋伴':'你'
      const j=stones.reduce((a,b)=>dist(last,b)<dist(last,a)?b:a)
      return {...heard(mine?'Trouble':'Trapped','局部死活 · '+coord(j),
        owner+'在 '+coord(j)+' 一带的 '+stones.length+' 子只剩 '+libs.length+' 气。这些棋子所在的点，最近两次搜索都倾向归'+(after[i]===1?'白':'黑')+'。'),
        group:{color:after[i],stones},point:j}
    }
    const lossNow=p.now-p.before,kept=p.after-p.before
    const near=i=>dist(i,anchor)<=3,far=i=>dist(i,anchor)>=(n===13?5:6)
    const recent=moves.slice(-7,-3)
    const fought=around(anchor).some(j=>before[j]===color)||
      (recent.some(i=>before[i]===color&&near(i))&&recent.filter(near).length>=2)
    const [first,...others]=pre.candidates
    if(n>=13&&fought&&!p.top&&lossNow>=2.5&&kept>=1.8&&p.moveNo<n*n*.72&&
        first&&first[0]>=0&&first[1]>=10&&first[1]>=pre.visits*.18){
      const humanSign=color===1?1:-1
      // Veto a verdict if the other region has a competitive continuation.
      const options=[first,...others.filter(([,visits,score])=>visits>=3&&humanSign*(first[2]-score)<=1.25)]
      if(options.reduce((n,m)=>n+m[1],0)<pre.visits*.48)return
      const explain='你走了 '+coord(last)+'。落子前，KataGo 首选 '+coord(first[0])+'，实战这一手估计损失约 '+lossNow.toFixed(1)+' 目。'
      if(far(last)&&options.every(([m])=>m>=0&&near(m))&&near(reply)&&cur.candidates[0]?.[0]>=0&&near(cur.candidates[0][0]))
        return heard('Tenuki','脱先的代价 · '+coord(anchor),explain+'棋伴又回到 '+coord(reply)+' 继续走。')
      if(near(last)&&options.every(([m])=>m>=0&&far(m))&&far(reply))
        return heard('Linger','可以脱先 · '+coord(anchor),explain+'棋伴抢先转到了 '+coord(reply)+'。')
    }
  }
  if(loss.slice(-2).some(a=>a.length)||p&&p.now-p.before>3)return
  // Short, exact corner prefixes, including all eight orientations. Distant
  // moves are allowed. An extra local stone invalidates a match.
  if(n>=13&&moves.length<80){
    for(let flipX of [false,true])for(let flipY of [false,true])for(let swap of [false,true]){
      const pt=(a,b)=>at(flipX?n-1-(swap?b:a):(swap?b:a),flipY?n-1-(swap?a:b):(swap?a:b))
      const corner=moves.filter(i=>i>=0&&dist(i,pt(0,0))<7)
      const match=pattern=>[last,reply].includes(corner.at(-1))&&corner.length===pattern.length&&
        pattern.every(([u,v],j)=>corner[j]===pt(u,v)&&after[corner[j]]===(j%2?3-after[corner[0]]:after[corner[0]]))
      if(match([[3,3],[2,2],[3,2],[2,3]]))
        return heard('Corner','星位点三三',corner.map(coord).join(' → ')+'。挡、爬之后，还有几种下法。')
      if(match([[3,3],[5,2],[2,5]]))
        return heard('Joseki','星位小飞挂',corner.map(coord).join(' → ')+'。一边小飞挂角，另一边小飞应。')
    }
  }
  if(anchor<0||F.group(now,last).libs.length<2)return
  const side=around(last),own=side.filter(j=>before[j]===color)
  // Poke at a potential cut: apply pressure to the open point of a tiger's
  // mouth. Require distinct opposing strings and a direct connection in reply.
  if(side.includes(reply)&&around(reply).length===4){
    const walls=around(reply).filter(j=>before[j]===enemy)
    if(walls.length===3){
      const chain=F.group(before,walls[0]).stones
      if(walls.some(i=>!chain.includes(i)))return heard('Poke','刺',coord(last)+' 瞄着 '+coord(reply)+' 的断点，棋伴随即在那里接住。')
    }
  }
  if(own.length===1&&edge(last)>=edge(own[0])&&edge(last)>0){
    const base=own[0],dx=x(last)-x(base),dy=y(last)-y(base)
    if(around(base).some(j=>before[j]===enemy&&before[at(x(j)+dx,y(j)+dy)]===enemy))
      return heard('Extend','长',coord(base)+' 与 '+coord(last)+' 紧紧相连，贴着对方的棋向前延伸。')
  }
  if(own.length||side.filter(j=>before[j]===enemy).length>1)return
  if(side.includes(anchor)&&before[anchor]===enemy){
    const from=around(anchor).filter(j=>before[j]===color&&x(j)!==x(last)&&y(j)!==y(last))
    if(from.length===1)return heard('Hane','扳',coord(from[0])+' 和 '+coord(last)+' 从两个方向贴住 '+coord(anchor)+' 这颗子。')
  }
  if(side.some(j=>before[j]))return
  const candidates=[]
  for(let j=0;j<before.length;j++){
    if(before[j]!==color||dist(j,last)>2)continue
    const a=Math.abs(x(last)-x(j)),b=Math.abs(y(last)-y(j))
    if(Math.max(a,b)===1)return
    if(a+b===4)continue
    let blocked=false
    for(let u=Math.min(x(j),x(last));u<=Math.max(x(j),x(last));u++)
      for(let v=Math.min(y(j),y(last));v<=Math.max(y(j),y(last));v++)
        if(at(u,v)!==j&&before[at(u,v)])blocked=true
    if(!blocked)candidates.push([j,a+b])
  }
  if(candidates.length!==1)return
  const [j,sum]=candidates[0],pair=coord(j)+' 和 '+coord(last)
  if(sum===3)return heard('Fly','小飞',pair+' 一边相隔两路，另一边相隔一路，形成小飞。')
  return heard('Jump','一间跳',pair+' 在同一条线上，中间空着一路。')
}


// Divide the board into strings, then read the points *under* the stones.
// An ownership value is a signed prediction, never a win probability.
function ownershipReading(b,i,values,deviations=[]){
  if(i<0||i>=b.length||values?.length!==b.length)return null
  const c=b[i],group=c?F.group(b,i):{stones:[i],libs:[]}
  const scores=group.stones.map(j=>values[j])
  if(!scores.every(Number.isFinite))return null
  const average=scores.reduce((sum,x)=>sum+x,0)/scores.length
  const peak=Math.max(...group.stones.map(j=>deviations?.[j]??0))
  const owner=average>.23?1:average<-.23?2:0
  let result='死活未明',state='unclear'
  if(!c){result=owner===1?'倾向黑方':owner===2?'倾向白方':'归属未定';state='empty'}
  else if(peak>.40)result='变化较多，先别判死活'
  else{
    const ownSign=c===1?1:-1
    if(scores.every(v=>v*ownSign<-.72)&&average*ownSign<=-.85){
      result='很可能已死';state='lost'
    }else if(scores.every(v=>v*ownSign<-.52)&&average*ownSign<=-.68){
      result='偏向难活';state='weak'
    }else if(scores.every(v=>v*ownSign>.72)&&average*ownSign>=.85){
      result='大概率能活';state='safe'
    }else if(scores.every(v=>v*ownSign>.52)&&average*ownSign>=.68){
      result='有望做活';state='strong'
    }
  }
  return {color:c,owner,average,peak,result,state,...group}
}
let inspectedBoard=null
async function inspectPosition(initial=-1){
  const g=screen==='review'?review.g:game
  if(!g||!localEngine||g.mode!=='go'||busy)return
  const board=boardNow(g),n=g.n
  // Never bind play handlers to this separate inspection canvas.
  modal('看死活','<p id="ownershipWait">正在计算每个交叉点的归属…</p>','ownershipDialog')
  const marker=$('#ownershipWait')
  let a=analysis??(inspectedBoard?.board===board&&inspectedBoard.server===srv?inspectedBoard.a:null)
  try{
    if(a?.ownership?.length!==n*n)a=await engine('analyze',g)
    if(a.ownership?.length!==n*n)throw Error('当前引擎没有返回区域归属。')
  }catch(e){if(marker.isConnected)marker.textContent=e.message;return}
  if(!marker.isConnected||!sheet.open||boardNow(g)!==board)return
  inspectedBoard={board,server:srv,a}
  modal('看死活','<div class="ownershipGrid">'+boardHTML('inspectBoard')+
    '<div class="ownershipCard"><div class="ownerLegend"><i class="blackPoint"></i>归黑<i></i>归白</div>'+
    '<small>方点越大，归属越明确。也看棋子下面的点。</small>'+
    '<div id="ownershipText" aria-live="polite"></div>'+
    '<small>KataGo · '+a.visits+' 次搜索。劫争、双活等局面还需验算。</small>'+
    btn('回棋盘','back','close','primary')+'</div></div>','ownershipDialog')
  const canvas=$('#inspectBoard'),label=$('#ownershipText')
  let point=-1
  function show(i){
    if(i>=0&&i<n*n)point=i
    const st=ownershipReading(board,point,a.ownership,a.ownershipStdev)
    boardDraw(canvas,board,{zone:a.ownership,selected:st?.stones,coords:true})
    if(!st){
      label.innerHTML='<h3>点一颗棋子</h3><p>同一串棋会一起标出。点空处可以看单点归属。</p>'
      canvas.setAttribute('aria-label','只读形势图，点选棋子或用方向键查看归属')
      return
    }
    const location=F.coord(n,point)+' · '+(st.color?colorName(st.color)+'棋 '+st.stones.length+' 子，'+st.libs.length+' 气':'空点')
    const name=st.owner?'偏'+colorName(st.owner):'未定'
    const points=st.stones.map(j=>a.ownership[j])
    const black=points.filter(v=>v>.23).length,white=points.filter(v=>v<-.23).length
    const count=st.color?'棋子所在点　黑 '+black+' · 白 '+white+' · 未定 '+(points.length-black-white):''
    const scale=(st.color?'平均归属':'单点归属')+' '+(st.average>0?'+':'')+st.average.toFixed(2)+'（'+name+'）'
    label.innerHTML='<b>'+location+'</b><h3>'+st.result+'</h3><p>'+count+'</p><small>'+scale+'</small>'+
      '<div class="ownScale"><i style="left:'+Math.max(0,Math.min(100,50-50*st.average))+'%"></i></div>'+
      '<div class="scaleMarks"><span>黑 +1</span><span>0</span><span>白 −1</span></div>'
    canvas.setAttribute('aria-label',location+'，'+st.result+'，方向键移动')
  }
  canvas.onclick=e=>{
    const r=canvas.getBoundingClientRect()
    show(pt(n,(e.clientX-r.left)*1000/r.width,(e.clientY-r.top)*1000/r.height))
  }
  canvas.onkeydown=e=>{
    const d={ArrowUp:-n,ArrowDown:n,ArrowLeft:-1,ArrowRight:1}[e.key]
    if(!d)return
    e.preventDefault();e.stopPropagation()
    if(point<0)return show((n*n-1)/2)
    if(d===1&&point%n===n-1||d===-1&&point%n===0)return
    show(point+d)
  }
  show(initial)
}
