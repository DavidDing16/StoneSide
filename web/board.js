// Geometry is always in logical pixels on a 1000 by 1000 board.
const edge=n=>n===5?146:n===7?109:n===9?91:n===13?71:56
const unit=n=>(1000-2*edge(n))/(n-1)
function at(n,i){const u=unit(n),p=edge(n);return [p+i%n*u,p+Math.floor(i/n)*u]}
function pt(n,x,y){
  let p=edge(n),u=unit(n),a=Math.round((x-p)/u),b=Math.round((y-p)/u)
  return a<0||b<0||a>=n||b>=n?-1:b*n+a
}
function circle(c,x,y,r,fill,stroke,w=1){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2)
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function grad(g,stops){
  for(const [a,b] of stops)g.addColorStop(a,b)
  return g
}
function woodPixels(c,l){
  const map=c.createImageData(l,l),d=map.data
  let s=71817
  const rand=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
  const strand=Array.from({length:l+70},()=>rand()*8)
  for(let y=0,k=0;y<l;y++){
    let fy=Math.sin(y*.0051)*1.7+Math.sin(y*.013)*.31,sy=Math.cos(y*.002)
    for(let x=0;x<l;x++){
      let u=x+30+fy+sy*6*Math.sin(x*.009+y*.001)+3*Math.cos(x*.025+y*.0006)
      let a=Math.cos(u*.111+1.5*Math.sin(u*.039)),v=1-Math.hypot(x/l-.34,(y/l-.22)*.76)
      let b=rand()*6+strand[Math.floor(u)]+(a-.66*Math.cos(u*.39)+.38*Math.sin(u*.094))*2.7+v*28
      d[k++]=210+b;d[k++]=139+b*1.38;d[k++]=66+b*1.6;d[k++]=255
    }
  }
  return map
}
let wood,touchWood
function makeWood(){
  if(wood)return wood
  wood=document.createElement('canvas')
  wood.width=wood.height=1600
  const c=wood.getContext('2d')
  c.putImageData(woodPixels(c,1600),0,0)
  return wood
}
const slabs=new Map
function surface(n,coords){
  const key=n+'-'+coords
  if(slabs.has(key))return slabs.get(key)
  const image=document.createElement('canvas')
  image.width=image.height=1600
  const c=image.getContext('2d')
  c.scale(1.6,1.6);c.drawImage(makeWood(),0,0,1000,1000)
  paintGrid(c,n,coords)
  if(slabs.size>3)slabs.delete(slabs.keys().next().value)
  slabs.set(key,image);return image
}
function paintGrid(c,n,coords,hairline=0){
  const p=edge(n),u=unit(n),ink='#462710'
  c.strokeStyle=ink;c.fillStyle=ink
  c.textAlign='center';c.textBaseline='middle'
  c.font='600 '+Math.min(p*.406,27)+'px Arial,sans-serif'
  for(let a=0;a<n;a++){
    const v=p+a*u
    c.lineWidth=Math.max(hairline,a===0||a===n-1?3.3:n<10?2.4:1.75)
    c.beginPath();c.moveTo(v,p);c.lineTo(v,1000-p);c.moveTo(p,v);c.lineTo(1000-p,v);c.stroke()
    if(coords){
      c.fillStyle='#734421'
      for(let margin of [p*.317,1000-p*.317]){
        c.fillText(F.coord(n,a)[0],v,margin+1);c.fillText(n-a,margin,v+1)
      }
    }
  }
  const q=n>=13?3:2,z=n-1-q,m=(n-1)/2
  const stars=n<7?[[m,m]]:[[q,q],[q,z],[z,q],[z,z],[m,m]]
  if(n>=13)stars.push([q,m],[m,q],[z,m],[m,z])
  for(let [a,b] of stars)circle(c,p+a*u,p+b*u,Math.min(8,u*.105),ink)
  c.lineWidth=2;c.strokeStyle='#814c2599';c.strokeRect(4,4,992,992)
  c.strokeStyle='#fff0afaa';c.strokeRect(6,6,988,988)
}
const pieces={}
function pearl(k){
  if(pieces[k])return pieces[k]
  const img=document.createElement('canvas');img.width=img.height=300
  const c=img.getContext('2d');c.translate(150,150)
  paintPearl(c,k,false)
  return pieces[k]=img
}
function paintPearl(c,k,direct){
  const white=k===2
  if(direct){
    if(c.globalAlpha===1)circle(c,6,12,101,'#421d084a')
  }else{
    c.shadowColor='#421d08a9';c.shadowBlur=16;c.shadowOffsetX=6;c.shadowOffsetY=12
    circle(c,0,1,99,white?'#b1a598':'#050504')
    c.shadowColor='transparent'
  }
  const body=grad(c.createRadialGradient(-29,-37,6,-4,-6,105),white?[[0,'#fffffc'],[.44,'#fffdf4'],[.77,'#f2e9d9'],[.925,'#d5c9b6'],[1,'#908379']]:[[0,'#535968'],[.28,'#30333b'],[.68,'#13151b'],[.91,'#05080c'],[1,'#1f242c']])
  circle(c,0,-1,99,body,white?'#9d8362':'#0f0b09',1.4)
  c.save();c.scale(1,.94);c.rotate(-.53)
  for(let [i,a] of [[58,.11],[41,.17],[24,.22]]){
    const hl=grad(c.createRadialGradient(0,-57,1,0,-57,i),[[0,'rgba(255,255,255,'+a+')'],[1,'#ffffff00']])
    c.save();c.translate(0,-21);c.scale(1,.62);circle(c,0,-57,i,hl);c.restore()
  }
  c.beginPath();c.arc(0,0,90,.68,2.39);c.strokeStyle=white?'#ffffff55':'#c5e0ff1f';c.lineWidth=4;c.stroke()
  c.restore()
}
function put(c,x,y,r,k,alpha,direct){
  if(direct){
    c.save();c.globalAlpha=alpha;c.translate(x,y);c.scale(r/100,r/100)
    paintPearl(c,k,true);c.restore()
    return
  }
  c.globalAlpha=alpha;c.drawImage(pearl(k),x-r*1.5,y-r*1.5,3*r,3*r);c.globalAlpha=1
}
const opposite=k=>k===1?'#fff8d9':'#182433'
// Keep the latest position even if it changed while the context was lost.
const boardFrames=new WeakMap()
function restoreBoard(canvas){
  const frame=boardFrames.get(canvas)
  if(frame&&canvas.isConnected)boardDraw(canvas,frame.b,frame.d)
}
function restoreVisibleBoards(){
  if(!document.hidden)document.querySelectorAll('.slab canvas,#memoryBoard').forEach(restoreBoard)
}
document.addEventListener('visibilitychange',restoreVisibleBoards)
window.addEventListener('pageshow',restoreVisibleBoards)
function boardDraw(canvas,b,d={}){
  if(!canvas)return
  if(!boardFrames.has(canvas))canvas.addEventListener('contextrestored',()=>restoreBoard(canvas))
  boardFrames.set(canvas,{b,d})
  const n=Math.sqrt(b.length),r=unit(n)*.474,coords=d.coords??opt.coords
  const direct=d.sketch||compactBoard.matches||navigator.maxTouchPoints>0
  const c=canvas.getContext('2d',direct?{willReadFrequently:true}:undefined)
  if(!c||c.isContextLost?.())return
  const w=d.sketch?Math.max(90,Math.round(canvas.clientWidth*devicePixelRatio)):
    direct?1000:Math.max(500,Math.min(2000,Math.ceil(canvas.clientWidth*Math.max(devicePixelRatio,1.6))))
  if(canvas.width!==w||canvas.height!==w)canvas.width=canvas.height=w
  c.setTransform(w/1000,0,0,w/1000,0,0)
  if(d.sketch){
    // Render the small bookmark at its displayed resolution. Reducing a
    // 1000 px board to 100 px can make entire rows of the grid disappear.
    c.putImageData(woodPixels(c,w),0,0)
    paintGrid(c,n,false,Math.max(850,610*devicePixelRatio)/w)
  }else if(direct){
    // Mobile WebViews can discard the pixels of offscreen canvases without
    // changing their dimensions. Rebuild every frame from opaque CPU pixels.
    touchWood??=woodPixels(c,w)
    c.putImageData(touchWood,0,0)
    paintGrid(c,n,coords)
  }else c.drawImage(surface(n,coords),0,0,1000,1000)
  c.textAlign='center';c.textBaseline='middle'
  for(let i=0;i<b.length;i++){
    let [x,y]=at(n,i),k=b[i],dead=d.dead?.includes(i)
    if(k){
      put(c,x,y,r,k,dead?.42:1,direct)
      if(d.nums?.[i]){
        let num=d.nums[i]
        c.fillStyle=opposite(k)
        c.font='bold '+r*(num>99?.78:1.05)+'px Arial';c.fillText(num,x,y+1)
      }else if(i===d.last&&d.sketch)circle(c,x,y,r*.57,k===1?'#ffcf68':'#b23013')
      else if(i===d.last)circle(c,x,y,r*.41,null,k===1?'#ffcd72':'#d34422',Math.max(3,r*.103))
      if(dead){
        c.beginPath();c.moveTo(x-r*.5,y-r*.5);c.lineTo(x+r*.5,y+r*.5);c.moveTo(x-r*.5,y+r*.5);c.lineTo(x+r*.5,y-r*.5);c.strokeStyle='#af2818';c.lineWidth=r*.15;c.stroke()
      }
    }
    if(d.owner?.[i]&&(!k||dead)){
      let a=r*.73;c.fillStyle=d.owner[i]===1?'#1f2830':'#fff';c.fillRect(x-a/2,y-a/2,a,a)
    }
    if(d.zone?.length===b.length&&Math.abs(d.zone[i])>.23){
      const v=d.zone[i],a=r*.96*Math.abs(v)
      c.fillStyle=v>0?'#092840ce':'#ffffffde';c.strokeStyle=v>0?'#66c8cf':'#bc6b28';c.lineWidth=1.5
      c.fillRect(x-a/2,y-a/2,a,a);c.strokeRect(x-a/2,y-a/2,a,a)
    }
    const rank=d.candidates?.findIndex(a=>a.move===i)
    if(!k&&rank>=0&&i!==d.hint){
      circle(c,x,y,r*.68,'#723c29e6','#fff2c9',r*.075)
      c.font='bold '+r*.85+'px Arial';c.fillStyle='#fff';c.fillText('ABC'[rank],x,y+1)
    }
    if(!k&&(i===d.ghost||i===d.pending))put(c,x,y,r,d.color||1,i===d.pending?.68:.37,direct)
    if(i===d.hint||i===d.pending){
      circle(c,x,y,r*.76,i===d.pending?'#ffd3494d':'#065865da','#fff8d7',r*.1)
      if(i===d.hint){c.font='bold '+r+'px Georgia';c.fillStyle='#fff';c.fillText('✦',x,y+r*.035)}
    }
    if(!k&&d.taken?.includes(i)){
      c.save()
      c.setLineDash([r*.4,r*.23])
      circle(c,x,y,r*.78,'#ffe6b866','#943d20',r*.12)
      c.restore()
    }
    if(i===d.focus)circle(c,x,y,r*.95,null,'#b91e09',3.8)
    if(d.selected?.includes(i))circle(c,x,y,r*.88,null,'#ef7143',r*.145)
  }
}
function boardHTML(id='board'){
  return '<div class="slab"><canvas width="900" height="900" id="'+id+'" tabindex="0" aria-label="围棋棋盘，使用方向键选择交叉点，回车落子"></canvas></div>'
}
function animatePiece(i,losses,n){
  if(reduce.matches)return
  const slab=$('.slab')
  if(!slab)return
  for(let j of [i,...losses]){
    if(j<0)continue
    const s=document.createElement('i'),[x,y]=at(n,j),fresh=j===i
    s.className='spark'+(fresh?'':' out')
    s.style.cssText='left:'+x/10+'%;top:'+y/10+'%;width:'+unit(n)/10+'%'
    slab.append(s);setTimeout(()=>s.remove(),580)
  }
}
let ghost=-1,kb=-1,pending=-1
function bindBoard(n,redraw,play){
  let canvas=$('#board'),down=false
  ghost=pending=kb=-1
  function point(e){let a=canvas.getBoundingClientRect();return pt(n,(e.clientX-a.left)/a.width*1000,(e.clientY-a.top)/a.height*1000)}
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    down=true;canvas.setPointerCapture(e.pointerId);kb=-1;ghost=point(e);redraw()
  }
  canvas.onpointermove=e=>{
    if(!down&&e.pointerType!=='mouse')return
    let i=point(e);if(ghost!==i){ghost=i;kb=-1;redraw()}
  }
  canvas.onpointercancel=()=>{down=false;ghost=-1;redraw()}
  canvas.onpointerleave=()=>{if(ghost!==-1){ghost=-1;redraw()}}
  canvas.onpointerup=e=>{
    if(!down||!e.isPrimary||e.button!==0)return
    down=false;ghost=-1
    let i=point(e);redraw()
    if(i>=0)play(i,e.pointerType==='touch'&&n>=13)
  }
  canvas.onkeydown=e=>{
    if(screen==='review'&&!review.try)return
    if(['Enter',' '].includes(e.key)){e.preventDefault();play(kb<0?(n*n-1)/2:kb,false,true);return}
    const add={ArrowUp:-n,ArrowDown:n,ArrowRight:1,ArrowLeft:-1}[e.key]
    if(add){
      e.preventDefault();e.stopPropagation()
      if(kb<0)kb=(n*n-1)/2
      if(add===1&&kb%n===n-1||add===-1&&kb%n===0||kb+add<0||kb+add>=n*n)return
      kb+=add
      canvas.setAttribute('aria-label',F.coord(n,kb)+'，回车落子')
      ghost=-1;redraw()
    }
  }
}
