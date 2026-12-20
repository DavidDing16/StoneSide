// Model coordinates refer to the 1254px layered textures. The origin of each
// head is the chin. Handle the torso, rear locks and props in stage space,
// then articulate small joints in the local space of their parent.
const trimAtlas=new Image()
function trimSheet(){
  if(!trimAtlas.src)trimAtlas.src=atlas('fringe')
  return trimAtlas
}
const portraitRig={
  claude:{
    chin:[324,541],home:[488,515],scale:.902,roll:-.075,body:[938,26,1.38],
    hair:[322,628,1.51,83],eyes:[[229,350,43,16,.10],[392,344,43,17,-.13]],
    lips:[322,462,-.035,'#f4dfda'],liner:'#472023',skin:['#d69479','#f9d9cd','#fce7e2']
  },
  gem:{
    chin:[331,517],home:[508,507],scale:.94,roll:-.04,body:[940,31,1.69],
    hair:[319,647,1.44,136],eyes:[[252,388,37,23,.15],[397,378,37,24,-.14]],
    lips:[330,461,-.045,'#fbe5e1'],liner:'#472433',skin:['#ebafac','#fee0dc','#fdeae2']
  },
  deep:{
    chin:[341,480],home:[455,496],scale:.96,roll:.092,body:[951,24,1.39],
    hair:[323,636,1.39,141],eyes:[[253,353,37,20,-.06],[397,330,38,21,-.16]],
    lips:[337,422,-.13,'#fae6df'],liner:'#3c1f2b',skin:['#e5a19a','#ffded9','#ffede6']
  }
}
function stillPortrait(el,k,exp){
  const picture=actorSheet(k),canvas=document.createElement('canvas')
  const thumb=!!el.closest('.faceTile')
  canvas.width=canvas.height=thumb?400:900
  el.replaceChildren(canvas);el.dataset.frame='key'+k+'-'+exp
  const draw=()=>{
    if(canvas.parentElement!==el||!picture.naturalWidth||!trimAtlas.naturalWidth)return
    const focus=+(exp==='think'),smile=+(exp==='grin'),wink=+(exp==='wink'),wow=+(exp==='wow')
    drawCompanion(canvas.getContext('2d'),k,picture,{
      t:0,breath:0,wind:0,tilt:-.04-.098*focus+.17*wink+.06*smile,nod:-10*wow,
      down:focus,lean:0,hair:0,arm:-.1*focus,turn:0,blink:0,wink,smile:smile+.32*wink,
      pout:+(exp==='pout')+.47*focus,wow,mouth:0,wide:.45,gazeX:0,gazeY:0,
      ear:.18*wink,trail:0,focus,surprise:wow
    })
  }
  const trim=trimSheet()
  if(!trim.naturalWidth)trim.addEventListener('load',draw,{once:true})
  if(picture.naturalWidth&&trim.naturalWidth)draw()
  else picture.addEventListener('load',draw,{once:true})
}
function drawCompanion(c,k,img,s){
  const rig=portraitRig[k],{t,wind,breath,lean,down,nod,focus,smile,surprise}=s
  const unit=c.canvas.width/1000
  c.setTransform(unit,0,0,unit,0,0);c.clearRect(0,0,1000,1000)
  c.imageSmoothingQuality='high'
  const hx=rig.home[0]+lean+s.turn*1.1,hy=rig.home[1]-6*breath+nod+down*14
  const angle=rig.roll+s.tilt*(k==='gem'?1:.71)
  const pivot=(x,y,a,z,u,v)=>{
    c.save();c.translate(x,y);c.rotate(a);c.scale(z,z);c.translate(-u,-v)
  }
  const cut=(x,y,w,h)=>c.drawImage(img,x,y,w,h,x,y,w,h)
  const [rx,ry,rsize,top]=rig.hair
  pivot(hx-16+lean*.32,top-6*breath+nod*.5+down*12,s.hair*.53+.032,rsize,rx,ry)
  cut(0,k==='claude'?619:628,624,k==='claude'?635:626)
  c.restore()
  if(k==='deep'){
    // Peduncle behind the shoulder, flukes higher when she is delighted.
    pivot(839+wind*4,614+17*Math.sin(t*1.37)-40*smile-22*surprise,
      .075+.123*Math.sin(t*1.35)+s.trail*.36+.044*smile-.11*surprise,.582,1033,858)
    cut(668,638,577,612)
    c.restore()
  }
  if(k==='gem'&&trimAtlas.naturalWidth){
    pivot(795,722,.06+.081*Math.sin(t*1.53)+.05*surprise,.643,337,354)
    c.scale(1,1.05)
    c.drawImage(trimAtlas,27,0,573,614,27,0,573,614)
    c.restore()
  }
  const [bx,by,scale]=rig.body
  pivot(rig.home[0]+lean*.64,rig.home[1]-46-breath*6,lean*.0009,scale,bx,by)
  // Anchor the collar under the jaw. Shoulders follow breath, sleeve cuffs
  // are carried by the independent forearms below.
  c.scale(1+.002*breath,1+.003*breath)
  cut(625,0,629,k==='deep'?627:619)
  c.restore()
  pivot(hx,hy,angle,rig.scale,...rig.chin)
  // Short neck behind the face, with a collar contact shadow.
  const [cx,cy]=rig.chin
  c.save();c.translate(cx,cy);c.rotate(-angle)
  const neck=c.createLinearGradient(0,-69,0,7)
  neck.addColorStop(0,'#c28883');neck.addColorStop(.72,'#dfaaa1');neck.addColorStop(1,'#ffe4d5')
  c.fillStyle=neck;c.beginPath();c.moveTo(-63,-94);c.lineTo(66,-94)
  c.lineTo(47,-22);c.quadraticCurveTo(9,8,-55,-18);c.fill();c.restore()
  // Front locks swing from the temples. Their roots are hidden behind the
  // painted fringe but the ends lie on top of the shoulder and collar.
  if(trimAtlas.naturalWidth){
    const lock=(xx,yy,rot,sx,sy,x,y,w,h)=>{
      c.save();c.translate(xx,yy);c.rotate(rot);c.scale(sx,sy)
      c.drawImage(trimAtlas,x,y,w,h,-w/2,0,w,h);c.restore()
    }
    const swing=s.trail-.75*angle+.012*Math.sin(t*1.42)
    if(k==='claude'){
      lock(451,376,swing-.24,.68,1.04,828,625,248,629)
      lock(165,387,swing+.02,-.32,.66,828,625,248,629)
    }else if(k==='gem'){
      lock(457,395,swing-.12,.81,.89,851,0,200,594)
      lock(201,391,swing-.015,-.63,.80,851,0,200,594)
    }else{
      lock(470,328,swing-.04,.61,.63,196,626,244,628)
      lock(160,354,swing+.02,-.6,.72,196,626,244,628)
    }
  }
  drawHead(c,k,img,s)
  for(let i=0;i<2;i++)portraitEye(c,rig,i,img,s)
  portraitLips(c,rig,s)
  c.restore()
  if(k==='claude'){
    // She raises her closed book to think and briefly lowers it in surprise.
    pivot(321+lean*.6+17*focus,645-breath*5-77*focus+39*surprise-14*smile,
      -.064+s.arm*.65+.014*wind,.92,913,647)
    cut(624,628,630,626)
    sparkle(c,849,717,t+.6,7);sparkle(c,995,823,t+3,4)
    c.restore()
  }
  if(k==='gem'){
    const x=hx-102*Math.cos(angle)+71*Math.sin(angle)
    const y=hy-71*Math.cos(angle)-102*Math.sin(angle)
    // The tip follows her cheek with delayed elbow movement.
    pivot(x+22+7*focus-29*surprise,y+2-6*focus+71*surprise+4*wind,
      -.074+s.arm*.45+.05*smile,.99,1117,648)
    cut(684,637,459,616);sparkle(c,896,869,t,7)
    c.restore()
    for(const [x,y,r,phase] of [[163,270,23,0],[852,138,29,2],[774,81,9,3]]){
      sparkle(c,x+wind*6,y+8*Math.cos(t+phase),t+phase,r*(1+.45*surprise),true)
    }
  }
}
function sparkle(c,x,y,t,size,crystal=false){
  const z=Math.pow(.5+.5*Math.cos(t*1.83),6)
  if(!crystal&&z<.03)return
  const r=size*(crystal?.61+.45*z:z)
  c.save();c.translate(x,y);c.rotate(.08*Math.sin(t));c.scale(r,r*1.18)
  c.fillStyle='#fff8db';c.shadowColor='#ffedbc';c.shadowBlur=crystal?8:4
  c.fill(new Path2D('M0 -1 Q.14 -.11 .81 0 Q.12 .1 0 1 Q-.14 .12 -.81 0 Q-.12 -.12 0 -1'))
  if(crystal){
    c.shadowBlur=0
    for(const [sx,sy,color] of [[1,-1,'#f8c9ff'],[1,1,'#bfc3ff'],[-1,1,'#a9edff'],[-1,-1,'#fffadc']]){
      c.save();c.scale(sx,sy);c.fillStyle=color;c.fill(new Path2D('M0 0 V.94 Q.12 .09 .76 0Z'));c.restore()
    }
  }
  c.restore()
}
// Hinged silhouettes have their own local pivots. Their hidden roots stay
// attached to the head even when the tips move in opposing directions.
const jointParts={
  claude:[
    [474,347,'M463 343L484 343 489 436 508 510 503 618 452 618 454 499 462 468Z'],
    [541,350,'M528 346L559 346 568 610 513 610 514 489Z']
  ],
  gem:[
    [167,168,'M75 54L237 54 222 114 202 138 174 169 150 213 100 217Z'],
    [449,158,'M366 67L558 41 551 155 522 219 478 181 429 146 389 123Z']
  ],
  deep:[
    [134,358,'M18 411L98 339 146 287 134 349 151 367 147 404 97 442 6 442Z'],
    [508,316,'M504 281L565 256 632 343 632 394 548 395 500 369 489 333Z']
  ]
}
for(const parts of Object.values(jointParts))for(const p of parts)p[2]=new Path2D(p[2])
function drawHead(c,k,img,s){
  const parts=jointParts[k]
  const head=()=>c.drawImage(img,0,0,k==='deep'?630:622,k==='deep'?625:618,0,0,k==='deep'?630:622,k==='deep'?625:618)
  const bodyMask=new Path2D()
  bodyMask.rect(-1,-1,633,630)
  for(const p of parts)bodyMask.addPath(p[2])
  c.save();c.clip(bodyMask,'evenodd');head();c.restore()
  for(const [i,[x,y,clip]] of parts.entries()){
    const d=i?1:-1
    let a=k==='claude'?(s.trail*.65-.34*s.tilt+.016*Math.sin(1.68*s.t+i)) :
      k==='deep'?d*(.08*s.focus-.08*s.smile-.05*s.wow+s.ear*.42):
        d*(s.ear*(i?-.84:1)+.065*s.pout-.035*s.wow)
    c.save();c.translate(x,y);c.rotate(a);c.translate(-x,-y)
    // A little root overlap hides subpixel seams.
    c.save();c.clip(clip);head();c.restore()
    if(k==='claude')sparkle(c,i?545:474,i?496:486,s.t+i*1.6,6)
    c.restore()
  }
  if(k==='claude')sparkle(c,496,162,s.t+.3,9)
  if(k==='gem')sparkle(c,486,255,s.t+.8,17)
}
function portraitEye(c,rig,index,img,s){
  const [x,y,w,h,angle]=rig.eyes[index]
  c.save();c.translate(x,y);c.rotate(angle)
  const close=Math.min(1,Math.max(s.blink,index===0?s.wink:0,s.lids??s.smile))
  // Use the full painted iris and its reflections, bounded by the eyelids.
  const dx=s.turn+s.gazeX,dy=s.down*3.6+s.gazeY-s.wow*1.8
  c.save()
  c.beginPath();c.moveTo(-w*.91,-h*.24)
  c.bezierCurveTo(-w*.43,-h*1.14,w*.54,-h*1.07,w*.91,-h*.22)
  c.quadraticCurveTo(w*.65,h*.99,0,h*.83)
  c.quadraticCurveTo(-w*.71,h*.83,-w*.91,-h*.24);c.clip()
  c.translate(dx,dy);c.rotate(-angle)
  c.drawImage(img,x-60,y-42,120,84,-60,-42,120,84)
  c.restore()
  if(index)c.scale(-1,1)
  if(close>.03){
    const skin=c.createLinearGradient(-w*1.35,-7,w,9)
    skin.addColorStop(0,rig.skin[1]);skin.addColorStop(.38,rig.skin[1]);skin.addColorStop(1,rig.skin[2])
    const mid=-h*1.35+close*(h*1.83-25*s.smile)
    const corner=-h*.35+close*(h*.94)
    c.globalAlpha=Math.min(1,close*3)
    c.fillStyle=skin
    c.beginPath();c.moveTo(-w*1.30,-h*.65)
    c.bezierCurveTo(-w*.71,-h*1.94,w*.52,-h*1.76,w*1.09,-h*.11)
    c.lineTo(w*1.06,Math.max(h*.14,corner+2))
    c.bezierCurveTo(w*.61,mid+5,-w*.54,mid+5,-w*1.41,corner+2);c.closePath();c.fill()
    if(close>.5){
      c.globalAlpha=Math.min(1,(close-.5)*2.55)
      c.beginPath();c.moveTo(-w*1.24,-5);c.quadraticCurveTo(0,-h*1.7,w*1.11,-h*.15)
      c.bezierCurveTo(w*.93,1.62*h,-w*.88,1.9*h,-w*1.24,-5);c.fill()
    }
    c.globalAlpha=Math.min(1,close*4)
    c.fillStyle=rig.liner
    c.beginPath();c.moveTo(-w*1.24,corner-5)
    c.bezierCurveTo(-w*.5,mid-11,w*.51,mid-7,w*1.02,corner*.87)
    c.bezierCurveTo(w*.38,mid,-w*.64,mid+2,-w*1.24,corner-5);c.fill()
    c.strokeStyle=rig.liner;c.lineWidth=1.55
    for(let j=0;j<3;j++){
      const a=-w*(.68+j*.11),b=corner*.56+mid*.44-2
      c.beginPath();c.moveTo(a,b);c.quadraticCurveTo(a-6,b-2,a-9,b-7);c.stroke()
    }
  }
  c.restore()
}
function portraitLips(c,rig,s){
  const [x,y,angle,tone]=rig.lips
  const o=Math.min(1,s.mouth*.96+.44*s.wow+.27*s.smile)
  if(o<.035&&s.pout<.035&&s.smile<.035&&s.wink<.05)return
  c.save();c.translate(x,y);c.rotate(angle)
  c.save();c.scale(1,.59);const mask=c.createRadialGradient(0,0,22,0,0,51)
  mask.addColorStop(0,tone);mask.addColorStop(.35,tone);mask.addColorStop(1,tone+'00')
  c.fillStyle=mask;c.fillRect(-52,-52,104,104);c.restore()
  const w=19+6*s.wide+7*s.smile-9*s.wow-5*s.pout
  const lip=29*o,tip=6*s.pout-3-4*s.smile
  c.beginPath();c.moveTo(-w,tip)
  c.bezierCurveTo(-.6*w,-lip*.27,.5*w,-lip*.33,w,tip-2*s.wink)
  c.bezierCurveTo(.6*w,lip+.6,-.45*w,lip+1,-w,tip)
  const fill=c.createLinearGradient(0,-5,0,Math.max(6,lip))
  fill.addColorStop(0,'#732934');fill.addColorStop(.35,'#b14f59');fill.addColorStop(.7,'#f98d91')
  c.fillStyle=fill;c.fill();c.strokeStyle='#89403f';c.lineWidth=1.65;c.stroke()
  c.save();c.clip()
  if(o>.24){c.fillStyle='#fff6ec';c.beginPath();c.ellipse(0,-lip*.19,w*.81,lip*.13,0,0,Math.PI*2);c.fill()}
  c.restore()
  c.fillStyle='#fff9f3';c.beginPath();c.ellipse(-3,lip*.78+5,3.8,1.4,-.1,0,Math.PI*2);c.fill()
  c.restore()
}
