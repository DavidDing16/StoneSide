// Articulated portraits. Coordinates on a 1254px atlas, with the jaw as the
// neck joint. Hair and sleeves have their own (slower) springs in motion.js.
const portraitRig={
  gem:{
    chin:[337,548],home:[508,539],scale:.858,roll:.044,body:[926,55,1.47,64],
    hair:[320,585,1.24,146,-49],eyes:[[266,363,43,18,.14],[402,360,43,18,-.13]],
    lips:[339,477,-.034,38],
    ears:[[193,159,'M98 0H257L245 112 192 173 127 213Z'],[446,153,'M385 0H549L523 203 453 156 406 111Z']]
  },
  deep:{
    chin:[346,517],home:[500,505],scale:.902,roll:.117,body:[936,8,1.43,66],
    hair:[320,579,1.27,136,6],eyes:[[268,330,42,19,.035],[419,329,42,19,-.044]],
    lips:[346,439,0,39],
    ears:[[156,350,'M24 410L97 351 159 327 162 367 151 391 166 458 63 470Z'],[529,350,'M514 327L585 358 627 393 625 452 547 455 525 380Z']]
  },
  yan:{
    chin:[335,533],home:[501,510],scale:.899,roll:.059,body:[936,15,1.45,71],
    // The detached artwork includes a piece of neck. Clip at the jaw,
    // leaving the continuous painted neck on the anchored robe layer.
    jaw:new Path2D('M0 0H625V410H477L445 404C441 421 435 446 428 460C414 479 383 511 367 524C352 537 319 538 304 528C286 515 255 481 243 464C234 450 230 422 226 402L208 412 199 501 0 522Z'),
    hair:[307,578,1.30,94,-8],eyes:[[272,330,34,11,.105],[392,327,34,11,-.134]],
    lips:[335,452,-.008,47]
  },
  ye:{
    chin:[327,567],home:[499,535],scale:.87,roll:.099,body:[942,7,1.44,95],
    hair:[318,658,.85,82,-4],eyes:[[249,317,41,13,.093],[400,315,41,13,-.106]],
    lips:[329,459,-.027,65]
  },
  zhou:{
    chin:[330,560],home:[504,527],scale:.858,roll:.025,body:[942,26,1.46,101],
    hair:[321,641,.96,136,62],eyes:[[252,306,36,11,.055],[392,304,36,11,-.065]],
    lips:[329,455,-.029,64]
  }
}
// Store only a narrow strip around the closed eyes. Its coordinates are
// registered to the portrait, including hair and eyeglass rims.
const lids=new Map()
function lidSheet(k){
  if(!lids.has(k)){
    const image=new Image()
    image.src=atlas('lid'+k)
    lids.set(k,image)
  }
  return lids.get(k)
}
function eyelid(rig,index){
  if(rig.lids?.[index])return rig.lids[index]
  const image=lidSheet(rig.id)
  if(!image.naturalWidth)return
  const [x,y,w,h]=rig.eyes[index]
  const lid=document.createElement('canvas')
  lid.width=152;lid.height=96
  const c=lid.getContext('2d')
  c.drawImage(image,146-x+76,224-y+48)
  c.globalCompositeOperation='destination-in'
  c.translate(76,48)
  c.scale(w*1.71,Math.min(46,h+26))
  const mask=c.createRadialGradient(0,0,.65,0,0,1)
  mask.addColorStop(0,'#000');mask.addColorStop(1,'#0000')
  c.fillStyle=mask;c.fillRect(-1,-1,2,2)
  rig.lids??=[]
  return rig.lids[index]=lid
}
const sleeveSheets=new Map()
function sleeveSheet(k){
  if(!sleeveSheets.has(k)){
    const img=new Image()
    img.src=atlas('arm'+k)
    sleeveSheets.set(k,img)
  }
  return sleeveSheets.get(k)
}
for(const [id,rig] of Object.entries(portraitRig)){
  rig.id=id
  if(!rig.ears)continue
  rig.face=new Path2D()
  rig.face.rect(-1,-1,630,579)
  for(const ear of rig.ears){
    ear[2]=new Path2D(ear[2])
    rig.face.addPath(ear[2])
  }
}
function drawCompanion(c,k,img,s){
  const rig=portraitRig[k],{t,wind,breath,lean,down,nod,focus,smile,surprise}=s
  const unit=c.canvas.width/1000
  c.setTransform(unit,0,0,unit,0,0);c.clearRect(0,0,1000,1000)
  c.imageSmoothingQuality='high'
  const [x,y]=rig.home,hx=x+lean+s.turn*1.3,hy=y-6*breath+nod+down*14
  const angle=rig.roll+s.tilt*(k==='gem'||k==='ye'?1:.76)
  const pivot=(x,y,a,z,u,v)=>{
    c.save();c.translate(x,y);c.rotate(a);c.scale(z,z);c.translate(-u,-v)
  }
  const cut=(x,y,w,h)=>c.drawImage(img,x,y,w,h,x,y,w,h)
  const [rx,ry,rsize,top,shift]=rig.hair
  pivot(hx+shift+lean*.32,top-6*breath+nod*.5+down*12,s.hair*.58+.012,rsize,rx,ry)
  cut(0,ry-4,600,1258-ry)
  c.restore()
  if(k==='deep'){
    // Anchor the koi fin behind her shoulder, below the crop. The tip leads
    // when she perks up, then settles in a slower arc than the teacup.
    pivot(685+wind*8,888+12*Math.sin(t*1.05)-40*smile-22*surprise+36*s.doze-64*s.lift,
      .11+.10*Math.sin(t*1.04)+.10*s.doze-.18*s.lift+s.trail*.36+.044*smile-.11*surprise,.573,790,1180)
    cut(640,596,590,646);c.restore()
  }
  const [bx,by,scale,rise]=rig.body
  pivot(x+lean*.62,y-rise-breath*6,lean*.001,scale,bx,by)
  cut(625,0,629,k==='deep'?595:618)
  if(rig.jaw){
    // Diffuse contact shadow under the moving chin.
    c.save();c.translate(bx+(hx-x)/scale,by+(rise+hy-y-8)/scale)
    c.scale(1,.68)
    const shade=c.createRadialGradient(0,0,6,0,0,61)
    shade.addColorStop(0,'#63351e91');shade.addColorStop(1,'#63351e00')
    c.fillStyle=shade;c.fillRect(-64,-64,128,128);c.restore()
  }
  c.restore()
  if(k==='zhou'){
    // The violin rests against a bench at the lower right.
    pivot(787,1094,.145,.97,937,1239);cut(779,621,339,632);c.restore()
  }
  pivot(hx,hy,angle,rig.scale,...rig.chin)
  const head=()=>cut(0,0,626,573)
  if(rig.ears){
    c.save();c.clip(rig.face,'evenodd');head();c.restore()
    for(const [i,[ex,ey,mask]] of rig.ears.entries()){
      const d=i?1:-1
      const a=k==='deep'?d*(.083*focus-.08*smile-.05*s.wow+s.ear*.42+.11*s.doze-.09*s.lift):
        d*(s.ear*(i?-.84:1)+s.flick[i]+.065*s.pout-.035*s.wow)
      pivot(ex,ey,a,1.007,ex,ey)
      c.clip(mask);head();c.restore()
    }
  }else if(rig.jaw){
    c.save();c.clip(rig.jaw);head();c.restore()
  }else head()
  for(let i=0;i<2;i++)portraitEye(c,rig,i,img,s)
  portraitLips(c,rig,img,s)
  if(k==='gem')glint(c,493,229,t,12)
  if(k==='yan')glint(c,352,62,t+.31,9)
  if(k==='zhou')glint(c,437,297,t+1.6,7)
  c.restore()
  const hand=sleeveSheet(k)
  if(hand.naturalWidth)drawSleeve(c,k,hand,s)
}
function glint(c,x,y,t,size){
  const z=Math.pow(.5+.5*Math.sin(t*1.83),12)
  if(z<.05)return
  c.save();c.translate(x,y);c.rotate(.18*Math.sin(t));c.scale(size*z,size*z)
  c.fillStyle='#fffce9';c.shadowColor='#ffedbc';c.shadowBlur=6
  c.fill(new Path2D('M0 -1 Q.14 -.11 .81 0 Q.12 .1 0 1 Q-.14 .12 -.81 0 Q-.12 -.12 0 -1'))
  c.restore()
}
function drawSleeve(c,k,img,s){
  const [baseX,baseY,size,roll,lift,across]={
    gem:[268,1136,740,-.22,92,-10],deep:[303,1072,545,-.11,92,40],
    yan:[370,1226,699,.046,176,47],ye:[266,1170,558,-.19,100,1],
    zhou:[290,1180,633,.024,132,60]
  }[k]
  const up=s.gesture
  c.save()
  c.translate(baseX+s.lean*.35+across*up,baseY-6*s.breath-lift*up)
  c.rotate(roll+s.arm*.47+.022*s.wind+up*(k==='ye'?-.12:.06))
  const w=size*(1+up*(k==='ye'?.072:0))
  c.drawImage(img,-w/2,-w,w,w)
  if(k==='gem')glint(c,w*.225,-w*.957,s.t,16+17*up)
  c.restore()
}
function portraitEye(c,rig,index,img,s){
  const [x,y,w,h,angle]=rig.eyes[index]
  c.save();c.translate(x,y);c.rotate(angle)
  const blink=Math.min(1,Math.max(s.blink,index===0?s.wink:0,s.lids))
  // Shift only the painted iris. Its upper edge remains behind the lash line.
  const dx=s.turn*.74+s.gazeX,dy=s.down*2.4+s.gazeY*.76-s.wow*1.23
  c.save()
  c.beginPath();c.moveTo(-w*.87,1)
  c.bezierCurveTo(-w*.41,-h*1.04,w*.44,-h*1.04,w*.87,1)
  c.bezierCurveTo(w*.47,h*.83,-w*.52,h*.92,-w*.87,1);c.clip()
  c.translate(dx,dy);c.rotate(-angle)
  c.drawImage(img,x-60,y-42,120,84,-60,-42,120,84)
  eyeLight(c,-.15*w,-.06*h,.58*h,s.light)
  c.restore()
  c.restore()
  if(blink>.27){
    const lid=eyelid(rig,index)
    if(!lid)return
    c.save();c.translate(x,y)
    // The upper eyelid descends towards its resting position. A narrow
    // aperture holds the lower lashes in place until the blink is complete.
    const progress=Math.min(1,(blink-.27)/.52)
    const inset=rig.id==="zhou"?0:(1-progress)*h*1.14
    if(progress<1){
      c.beginPath();c.moveTo(-76,-48);c.lineTo(76,-48)
      c.lineTo(76,10-inset)
      c.quadraticCurveTo(0,19-inset,-76,10-inset);c.clip()
    }
    c.globalAlpha=Math.min(1,progress*2.8)
    c.drawImage(lid,-76,-48-inset)
    c.restore()
  }
}
// Keep the painted upper lip, dimples, beard and highlights intact. The lower
// lip descends under the upper lip like a jaw. Its aperture opens at the centre
// and narrows to a point before either corner, even on broad smiles.
function portraitLips(c,rig,img,s){
  const [x,y,angle,r]=rig.lips
  const open=Math.min(1,.89*s.mouth+.48*s.wow+.26*s.smile+.12*s.wink)
  if(open<.03&&s.pout<.05)return
  c.save();c.translate(x,y);c.rotate(angle)
  const w=r*(.76+.11*s.wide+.05*s.smile-.22*s.wow)
  const drop=open*(r>50?17:15),end=-1.2-3*s.smile+1.7*s.pout
  const aperture=new Path2D()
  aperture.moveTo(-w,end)
  aperture.bezierCurveTo(-w*.53,1-drop*.23,w*.53,1-drop*.26,w,end)
  aperture.bezierCurveTo(.61*w,drop*1.18+1,-.52*w,drop*1.2+1,-w,end)
  // Translate a narrow piece of the textured lower lip below the new opening.
  if(drop>1){
    c.save();c.beginPath()
    c.moveTo(-w,end);c.bezierCurveTo(-w*.62,drop*1.1,w*.6,drop*1.1,w,end)
    c.bezierCurveTo(.64*w,18+drop*1.2,-.55*w,18+drop*1.2,-w,end);c.clip()
    c.translate(0,drop*.83);c.rotate(-angle)
    c.drawImage(img,x-85,y-22,170,62,-85,-22,170,62)
    c.restore()
  }
  const fill=c.createLinearGradient(0,-3,0,Math.max(3,drop))
  fill.addColorStop(0,'#411516');fill.addColorStop(.56,'#8e3431');fill.addColorStop(.92,'#da7871')
  c.fillStyle=fill;c.fill(aperture);c.strokeStyle='#6b2922';c.lineWidth=1.22;c.stroke(aperture)
  if(open>.135){
    c.clip(aperture);c.fillStyle='#fff2df';c.beginPath()
    c.ellipse(0,-drop*.16,w*.9,drop*.17+1,0,0,Math.PI*2);c.fill()
  }
  c.restore()
}
