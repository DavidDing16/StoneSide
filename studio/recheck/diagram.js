const c=document.querySelector('canvas').getContext('2d')
const AB='ABCDEFGHJKLMNOPQRST',F={coord:(n,i)=>AB[i%n]+(n-Math.floor(i/n))}
const color=k=>k===1?'黑':'白',coord=i=>i<0?'停一手':F.coord(19,i)
let zoom=false
// Book pages store only the initial board and legal deltas. A red cross is
// an attempted illegal move, never applied. Rewind always starts from scratch.
function paint(g,j,f){
  const b=Array.from(g.start,Number)
  let focus=g.anchor
  for(let i=1;i<=j;i++){
    const z=g.frames[i]
    if(z.move>=0)focus=z.move
    if(z.invalid)continue
    for(const p of z.removed)b[p]=0
    if(z.move>=0)b[z.move]=(g.ply+i)%2?1:2
  }
  // In a comparison, retain both moves in the crop whenever they fit.
  const clip=(a,b)=>Math.max(0,Math.min(10,(g.chapter||Math.abs(a-b)>8?a:Math.floor((a+b)/2))-4))
  const left=zoom?clip(focus%19,g.anchor%19):0,top=zoom?clip(Math.floor(focus/19),Math.floor(g.anchor/19)):0
  const size=zoom?9:19,u=unit(size),x0=edge(size)-u*left,y0=edge(size)-u*top
  const xy=i=>[x0+u*(i%19),y0+u*Math.floor(i/19)]
  const on=i=>i>=0&&i%19>=left&&i%19<left+size&&Math.floor(i/19)>=top&&Math.floor(i/19)<top+size
  const notice=document.querySelector('#crop')
  if(notice)notice.hidden=!zoom||!f.size||on(g.anchor)
  c.drawImage(surface(19,!zoom),0,0,1000,1000)
  if(zoom){
    c.drawImage(makeWood(),0,0,1000,1000)
    c.strokeStyle=c.fillStyle='#54371a'
    c.font='600 32px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle'
    const pos=i=>edge(size)+i*u,lo=x=>pos(x?-.38:0),hi=x=>pos(x===10?8:8.38)
    for(let i=0;i<9;i++){
      const a=i+left,y=i+top
      c.lineWidth=a===0||a===18?5:2.5
      c.beginPath();c.moveTo(pos(i),lo(top));c.lineTo(pos(i),hi(top));c.stroke()
      c.lineWidth=y===0||y===18?5:2.5
      c.beginPath();c.moveTo(lo(left),pos(i));c.lineTo(hi(left),pos(i));c.stroke()
      for(const m of [25,975]){c.fillText(19-y,m,pos(i));c.fillText(AB[a],pos(i),m)}
    }
    for(const a of [3,9,15])for(const y of [3,9,15])if(on(y*19+a))circle(c,...xy(y*19+a),7,'#593b1f')
  }
  for(let i=0;i<b.length;i++)if(b[i]&&on(i))put(c,...xy(i),.473*u,b[i],1,false)
  for(const p of f.removed)if(on(p)){
    c.setLineDash([u*.23,u*.12]);circle(c,...xy(p),u*.37,'#ffdda055','#893727',u*.082);c.setLineDash([])
  }
  for(const p of f.libs)if(on(p))circle(c,...xy(p),u*.16,'#006257','#fff0c5',u*.055)
  if(f.size&&on(g.anchor))circle(c,...xy(g.anchor),u*.318,null,'#ec522b',u*.094)
  for(const p of g.highlight)if(on(p)&&(!b[p]||g.chapter!=='死活')){
    circle(c,...xy(p),u*.39,null,'#793707',u*.111)
    if(g.without)c.setLineDash([u*.18,u*.12])
    circle(c,...xy(p),u*.39,null,'#fff18d',u*.073);c.setLineDash([])
  }
  if(on(f.move)){
    const [x,y]=xy(f.move)
    c.beginPath()
    if(f.invalid){
      const r=u*.31
      c.moveTo(x-r,y-r);c.lineTo(x+r,y+r);c.moveTo(x+r,y-r);c.lineTo(x-r,y+r)
      c.lineWidth=u*.18;c.strokeStyle='#fff8e5';c.stroke()
      c.strokeStyle='#b32918';c.lineWidth=u*.11
    }else{
      const r=f.move===g.anchor?u*.19:u*.28
      c.moveTo(x,y-r);c.lineTo(x+r*.87,y+r*.56);c.lineTo(x-r*.87,y+r*.56);c.closePath()
      c.lineWidth=u*.072;c.strokeStyle=b[f.move]===1?'#fff4cf':'#153542'
    }
    c.stroke()
  }
}
