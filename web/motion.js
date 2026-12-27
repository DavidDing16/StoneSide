// Shared portrait stage. All measurements are in the atlas local coordinate system.
// The image is decoded once. Neither microphone access nor an audio output
// graph is necessary; playback time indexes a local envelope of the MP3.
const snowAtlas=new Image(),speechShapes=new Map(),sheets=new Map([['snow',snowAtlas]])
function actorSheet(role){
  if(!sheets.has(role))sheets.set(role,new Image())
  const img=sheets.get(role)
  if(!img.src)img.src=atlas(role==='snow'?'liveSnow':'live'+role)
  return img
}
let liveStage=null
function motionEnabled(){return opt.motion??opt.liveSnow??!matchMedia('(prefers-reduced-motion: reduce)').matches}
function stopMotion(){
  if(!liveStage)return
  cancelAnimationFrame(liveStage.frame)
  liveStage.canvas.remove()
  liveStage=null
}
async function prepareSpeech(role,cue){
  const key=role+'/'+cue
  if(speechShapes.has(key)||!window.OfflineAudioContext)return
  speechShapes.set(key,[])
  try{
    const url=voices[role][cue][2]
    const buffer=online?await (await fetch(url,{cache:'force-cache'})).arrayBuffer():Uint8Array.from(atob(url.split(',')[1]),s=>s.charCodeAt(0)).buffer
    const ctx=new OfflineAudioContext(1,1,24000)
    const a=(await ctx.decodeAudioData(buffer)).getChannelData(0)
    const frames=[]
    for(let i=0;i<a.length;i+=480){
      let sum=0,high=0
      for(let j=i;j<Math.min(a.length,i+720);j++){
        sum+=a[j]*a[j]
        if(j)high+=(a[j]-a[j-1])**2
      }
      frames.push([Math.min(1,Math.max(0,Math.sqrt(sum/720)*5.4-.035)),Math.min(1,Math.sqrt(high/(sum+.001))*2)])
    }
    speechShapes.set(key,frames)
  }catch{speechShapes.delete(key)}
}
voice.addEventListener('play',()=>{if(liveStage)prepareSpeech(liveStage.role,spoken)})
function perform(role,exp){
  if(liveStage&&role!==liveStage.role)stopMotion()
  if(role!=='snow'){sleeveSheet(role);lidSheet(role)}
  if(!liveStage){
    const canvas=document.createElement('canvas')
    canvas.className='portraitFrame keyArt liveStage'
    canvas.width=canvas.height=900
    canvas.setAttribute('aria-hidden','true')
    portrait.replaceChildren(canvas)
    const ctx=canvas.getContext('2d')
    liveStage={role,atlas:actorSheet(role),canvas,ctx,frame:0,last:0,start:performance.now(),blink:2.6,joints:{},exp}
    if(activeVoice)prepareSpeech(liveStage.role,spoken)
    liveStage.frame=requestAnimationFrame(animatePortrait)
  }
  liveStage.exp=exp
  liveStage.beat=performance.now()
  // The evaluation arrives after the partner has replied. Look at the
  // player's stone even if they play again before the line has finished.
  liveStage.praisePoint=screen==='game'?game.moves.at(-2):-1
}
function admiration(s,pose,age,power){
  const gem=s.role==='gem',deep=s.role==='deep',streak=s.exp==='streak'
  const t=age/(gem ? .87 : deep ? 1.18 : 1)
  const beat=(at,width)=>Math.exp(-(((t-at)/width)**2))
  const study=beat(.18,.19),lift=power*beat(.59,.26)
  const smile=beat(1.25,.63)
  const nod=beat(1.18,.17)+(streak ? .85*beat(1.63,.17) : 0)
  const point=s.praisePoint,n=game?.n
  pose.down+=.85*study
  pose.turn+=study*(point>=0&&n?5*(point%n)/(n-1)-4:-2)
  pose.nod+=9*study-24*lift+12*nod
  pose.lean+=(gem?16:9)*lift
  pose.tilt+=(deep?-.12:.085)*lift+.065*smile
  pose.wow=.48*lift
  pose.smile+=.53*smile
  pose.light=power*(beat(.62,.23)+.38*beat(1.04,.28))
  // Keep the iris visible through the highlight, then soften the gaze.
  pose.blink*=1-Math.min(1,2*beat(.68,.42))
  pose.lids=.24*smile
  if(gem){
    pose.flick[0]-=.18*lift
    pose.flick[1]-=.15*power*beat(.72,.16)
    pose.surprise+=.58*lift
  }else if(deep){
    pose.lift+=power*beat(.82,.32)
    pose.blink=Math.max(pose.blink,.42*study)
  }else pose.arm+=.105*lift
}
// Small reflected lights inside the painted iris, clipped to its aperture.
function eyeLight(c,x,y,r,light){
  if(!light||light<.015)return
  c.save()
  c.translate(x,y)
  c.globalAlpha=Math.min(1,light)
  const halo=c.createRadialGradient(0,0,0,0,0,r*1.65)
  halo.addColorStop(0,'#fffddb')
  halo.addColorStop(.45,'#ffdf8680')
  halo.addColorStop(1,'#ffe59200')
  c.fillStyle=halo
  c.fillRect(-2*r,-2*r,4*r,4*r)
  const size=r*(.38+.62*light)
  c.scale(size,size)
  c.fillStyle='#fffef3'
  c.fill(new Path2D('M0 -1.25 Q.12 -.13 1 0 Q.12 .13 0 1.25 Q-.12 .13 -1 0 Q-.12 -.13 0 -1.25'))
  c.beginPath();c.arc(.84,.63,.19,0,Math.PI*2);c.fill()
  c.restore()
}
function animatePortrait(ms){
  const s=liveStage
  if(!s)return
  s.frame=requestAnimationFrame(animatePortrait)
  if(!s.atlas.naturalWidth||document.hidden||ms-s.last<31)return
  // A full-screen lesson hides this portrait. Draw a new actor once behind
  // a sheet, then spare mobile devices the cost of painting a blurred layer.
  if((typeof School!=='undefined'&&School.active)||(s.last&&typeof sheet!=='undefined'&&sheet.open))return
  const dt=Math.min(.06,(ms-s.last)/1000),t=(ms-s.start)/1000,a=(ms-s.beat)/1000
  s.last=ms
  const pulse=(when,span)=>Math.exp(-(((a-when)/span)**2))
  // A damped second-order joint. Substeps keep a slow tab from overshooting.
  function joint(key,aim,freq){
    const j=s.joints[key]??={v:0,x:0}
    const steps=Math.ceil(dt*120),step=dt/steps
    for(let i=0;i<steps;i++){
      j.v+=((aim-j.x)*freq*freq-1.56*j.v*freq)*step
      j.x+=j.v*step
    }
    return j.x
  }
  const inGame=screen==='game',think=+(s.exp==='think'),smile=+(s.exp==='grin'),
    pout=+(s.exp==='pout'),wink=+(s.exp==='wink'),wow=+(s.exp==='wow')
  // Bai Xi's journal smile, double take and glance from board to player.
  const warm=+(s.exp==='soft'),surprised=+(s.exp==='startled'),read=+(s.exp==='ponder')
  // Each partner studies the board, sometimes closing her eyes to read ahead.
  const trace=+(s.exp==='trace'),reflect=+(s.exp==='reflect')
  const poised=+(s.exp==='poise')
  const sweep=trace*(pulse(.52,.37)-pulse(1.34,.45)+.5*pulse(2.36,.47))
  const closeEyes=reflect*Math.min(1,1.4*pulse(1.02,.60))
  const glance=read*(.84*pulse(.68,.62)+.52*pulse(1.64,.44))+.85*trace+.65*reflect
  const turnBack=surprised*(pulse(.31,.25)-.43*pulse(.81,.37))
  const moving=activeVoice&&!voice.paused&&!voice.ended
  const [open,spread]=moving?(speechShapes.get(s.role+'/'+spoken)?.[Math.floor(voice.currentTime*50)]||[0,.5]):[0,.4]
  const breath=Math.sin(1.55*t)+.22*Math.sin(3.1*t-.6),wind=Math.sin(.91*t+.4)
  if(t>s.blink+.21)s.blink=t+2.55+Math.random()*3.5
  const blink=Math.max(0,Math.min(1,1.4-Math.abs(t-s.blink-.092)*14))
  const down=joint('down',glance+warm*.26+think+.46*pout+(inGame&&!moving&&Math.sin(t*.95)>.36?.48:0),6)
  const tilt=joint('tilt',-.064+.081*warm-.09*glance+.11*reflect+.068*sweep+.064*poised+.135*turnBack+.026*wind-.106*think+.139*wink+.087*smile-.046*pout+.072*wow,6.3)
  const nod=joint('nod',warm*7*pulse(.62,.36)+closeEyes*10-10*poised*pulse(.26,.26)-13*turnBack+9*pulse(.17,.2)*(smile+wink+pout)-14*pulse(.09,.26)*wow+3*open,13)
  const lean=joint('lean',-14*think+14*trace-11*reflect+12*smile+6*wind-5*pout,4.9)
  const hair=joint('hair',tilt*.55+wind*.049+.02*Math.sin(t*1.47),3.1)
  const arm=joint('arm',-.128*think-.085*reflect+.11*poised+.043*smile+.07*wink+.022*wind+.12*wow*pulse(.3,.4),5.8)
  const turn=joint('turn',-3*glance+5*sweep+2*poised+4*turnBack+(inGame&&!moving?-2.8:0)-2*think+Math.sin(t*1.16)*1.1,10)
  const mouth=joint('mouth',open,36),wide=joint('wide',spread,23)
  const n=inGame?game?.n:0,move=inGame?game?.moves?.at(-1):-1
  const looking=n&&move>=0&&!moving
  const pose={t,breath,wind,tilt,nod,down,lean,hair,arm,turn,blink:Math.max(blink,closeEyes),
    gazeX:joint('lookX',looking?4*(move%n)/(n-1)-2:0,12),
    gazeY:joint('lookY',looking?3*Math.floor(move/n)/(n-1):0,12),
    ear:joint('ear',.018*wind+.21*(pulse(.16,.10)-pulse(.34,.09))*(wow+wink+.4*smile)+.10*Math.pow(Math.max(0,Math.sin(2.2*t)),24),16),
    lids:smile*Math.min(1,1.25*pulse(.51,.41)),
    trail:joint('trail',-.6*tilt+wind*.064-.06*think,4.1),
    surprise:joint('surprise',wow*pulse(.28,.31)+.4*wink*pulse(.51,.38),10),
    focus:joint('focus',think+.25*pout,5),
    wink:wink*Math.min(1,pulse(.43,.19)*1.5),smile:joint('smile',smile+.36*wink+
      poised*.42+warm*(.4+.48*pulse(.76,.34))+surprised*.52*pulse(1.48,.56),9),
    pout:joint('pout',pout+.65*think+.33*glance,9),wow:joint('wow',wow+surprised*pulse(.32,.39),11),mouth,wide}
  if(s.role==='gem'){
    // The ears follow each other; the fingertip follows the cheek independently.
    const alert=trace+read+wink+wow+poised
    pose.flick=[joint('left',-.16*alert*pulse(.24,.12),23),
      joint('right',-.15*alert*pulse(.51,.13),22)]
    pose.tapping=joint('tap',(trace+think+read+wink)*(pulse(.42,.16)+.88*pulse(1.1,.15)),15)
    pose.turn+=2.6*sweep
    pose.nod-=joint('bounce',12*(smile+poised+wink)*pulse(.27,.21),13)
  }else if(s.role==='deep'){
    // The eyelids sink before the head, the flukes catch up on the rebound.
    const doze=reflect*pulse(.98,.72)+.42*(read+think)*pulse(1.21,.69)
    pose.doze=joint('doze',doze,6)
    pose.lift=joint('lift',(poised+wow+wink)*pulse(.39,.29)+reflect*pulse(1.95,.34),7)
    pose.blink=Math.max(pose.blink,Math.min(1,doze*1.4),.23*(1-wow-smile-wink-poised))
    pose.tilt+=.115*pose.doze+.038*Math.sin(.75*t)
    pose.nod+=18*pose.doze-11*pose.lift
    pose.lean-=14*pose.doze
  }
  const power=s.exp==='brilliant' ? 1 : s.exp==='streak' ? .85 : s.exp==='admire' ? .69 : 0
  if(power&&a<4)admiration(s,pose,a,power)
  // Five independent wrist rhythms. A quick fist bump contrasts with a
  // long, quiet lift of the pencil when reading out a variation.
  const cue=wink+smile+poised+power
  if(s.role==='yan'){
    pose.gesture=joint('fan',(wink+smile*.47+power*.35)*pulse(.91,.63)+.28*think,6.6)
    pose.tilt+=.062*pose.gesture
    pose.nod+=joint('bow',16*(poised+warm+power)*pulse(.78,.33),8)
  }else if(s.role==='ye'){
    pose.gesture=joint('bump',cue*(pulse(.44,.27)+.36*pulse(.94,.12)),13)
    pose.nod-=joint('jump',18*cue*pulse(.32,.24),13)
    pose.lean+=12*pose.gesture
  }else if(s.role==='zhou'){
    pose.gesture=joint('pencil',.77*(think+read+trace)+.86*(reflect+wink)*pulse(1,.91)+.38*power*pulse(.6,.48),5)
    pose.nod+=joint('listen',11*(.63*smile+poised+wink)*pulse(.59,.46),8)
    pose.tilt-=.045*pose.gesture
  }else if(s.role==='deep'){
    pose.gesture=joint('tea',.46*pose.doze+.68*pose.lift+.16*think,4.9)
  }else if(s.role==='gem'){
    pose.gesture=joint('pendant',.42*pose.tapping+.32*think+.51*cue*pulse(.4,.37),9)
  }
  if(s.role==='snow')drawSnow(s.ctx,pose)
  else drawCompanion(s.ctx,s.role,s.atlas,pose)
}
function drawSnow(c,s){
  const {t,breath,wind,tilt,nod,down,lean,hair,arm}=s
  c.setTransform(.9,0,0,.9,0,0)
  c.clearRect(0,0,1000,1000)
  c.imageSmoothingQuality='high'
  function bone(x,y,angle,sx,sy,u,v){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(sx,sy);c.translate(-u,-v)
  }
  function part(x,y,w,h){c.drawImage(snowAtlas,x,y,w,h,x,y,w,h)}
  // Back locks pivot behind the crown. The robe is pinned at the waist.
  bone(500+lean*.86,159+7*down-5*breath,hair,1.55,1.56,322,630)
  part(0,618,624,636);c.restore()
  bone(500,1060,lean*.00094,1.32,1.32+.011*breath,942,435)
  part(625,0,629,616);c.restore()
  // Jaw and arm have independent pivots so the stone never intersects the lips.
  bone(502+lean,534-6*breath+nod+down*15,tilt,1.012,1.012,334,497)
  part(0,0,623,616)
  snowEyes(c,s)
  snowMouth(c,s)
  for(const [x,y,d] of [[522,498,0],[475,263,2],[221,453,4],[461,468,6]]){
    const z=Math.max(0,Math.sin(t*1.47+d))**14
    if(z<.01)continue
    c.save();c.translate(x,y);c.scale(z,z);c.rotate(.25*wind)
    c.fillStyle='#fffce5';c.fill(new Path2D('M0 -11 Q1 0 9 0 Q1 1 0 11 Q-1 1 -9 0 Q-1 -1 0 -11'));c.restore()
  }
  c.restore()
  bone(284+lean*.32,986,arm,1.075,1.075,963,1069+breath*6-down*10)
  part(644,619,557,635)
  if(screen==='game'&&game&&!game.two&&game.color===1){
    // The index finger overlaps the lower left of the stone.
    const white=c.createRadialGradient(1102,643,1,1095,651,19)
    white.addColorStop(0,'#fff');white.addColorStop(.55,'#f6f2ef')
    white.addColorStop(.87,'#d4ccd1');white.addColorStop(1,'#988a94')
    c.fillStyle=white
    c.fill(new Path2D('M1077 657 C1073 638 1092 628 1104 636 C1123 646 1110 677 1085 669 Q1098 662 1098 652 Z'))
  }
  c.restore()
}
function snowEyes(c,s){
  for(const right of [false,true]){
    const x=right?402:251,y=right?334:338
    // Move just the colored iris inside the fixed aperture.
    c.save();c.translate(x,y)
    c.scale(right?-1:1,1)
    c.save()
    c.clip(new Path2D('M-25 1 Q-12 -9 5 -6 Q23 -5 33 8 Q15 14 -5 13 Q-19 12 -25 1'))
    c.scale(right?-1:1,1)
    c.drawImage(snowAtlas,x-42,y-14,84,34,-42+s.turn,-14+3.5*s.down,84,34)
    eyeLight(c,s.turn-3,2+3.5*s.down,8,s.light)
    c.restore()
    // The lid follows a curved lash line. Its underside carries a warm shadow.
    const close=Math.max(s.blink,right?0:s.wink,s.smile>.56?s.smile:0)
    if(close>.01){
      c.save()
      c.globalAlpha=Math.min(1,close*2.3)
      const skin=c.createLinearGradient(-43,-2,49,0)
      skin.addColorStop(0,'#d79a93');skin.addColorStop(.24,'#e9aea5')
      skin.addColorStop(.75,'#f7c7bf');skin.addColorStop(1,'#f8d0ca')
      c.fillStyle=skin
      c.beginPath();c.moveTo(-53,-9)
      c.quadraticCurveTo(-10,-45,33,-14);c.lineTo(49,14)
      c.quadraticCurveTo(3,32,-31,14);c.closePath();c.fill()
      const curve=close*23-8-14*s.smile
      c.beginPath();c.moveTo(-47,-4+close*9)
      c.quadraticCurveTo(-13,curve+10,44,11)
      c.quadraticCurveTo(-10,curve-2,-47,-4+close*9)
      c.fillStyle='#431f2b';c.fill()
      c.strokeStyle='#572a35';c.lineWidth=1.5
      for(let k=0;k<4;k++){
        c.beginPath();c.moveTo(-19-k*4,curve*.54+4-k)
        c.quadraticCurveTo(-27-k*4,curve*.4+6-k,-34-k*4,curve*.35-k*2);c.stroke()
      }
      c.restore()
    }
    c.restore()
  }
}
function snowMouth(c,s){
  const o=Math.min(1,s.mouth*.86+.11*s.smile+.44*s.wow)
  const w=24+7*s.wide-10*s.wow-4*s.pout+3*s.smile
  if(o<.045&&s.pout<.05)return
  c.save();c.translate(335,443);c.rotate(-.028)
  const tone=c.createRadialGradient(0,3,8,0,3,46)
  tone.addColorStop(0,'#f8d3d0');tone.addColorStop(.8,'#f7d2cf');tone.addColorStop(1,'#f7d2cf00')
  c.fillStyle=tone;c.fillRect(-47,-29,94,63)
  const lip=19*o,corner=-2-5*s.smile+7*s.pout
  c.beginPath();c.moveTo(-w,corner)
  c.bezierCurveTo(-w*.63,0,-w*.35,-.24*lip,0,-.19*lip)
  c.quadraticCurveTo(w*.56,-.34*lip,w,corner)
  c.bezierCurveTo(w*.52,lip+2,-w*.4,lip+2,-w,corner)
  const fill=c.createLinearGradient(0,-3,0,17)
  fill.addColorStop(0,'#782b37');fill.addColorStop(.47,'#9f3c45');fill.addColorStop(.72,'#df737d')
  c.fillStyle=fill;c.fill();c.strokeStyle='#8e3b43';c.lineWidth=1.7;c.stroke()
  c.save();c.clip()
  c.fillStyle='#ffeae4';c.beginPath();c.ellipse(0,-3,Math.max(1,w*.83),3.5+.7*o,0,0,2*Math.PI);c.fill()
  c.restore()
  c.beginPath();c.moveTo(-w*.56,lip*.66+4);c.quadraticCurveTo(0,lip*.95+11,w*.56,lip*.66+4)
  c.lineWidth=4;c.strokeStyle='#e68e91';c.stroke()
  c.fillStyle='#fff0eb';c.fillRect(-6,lip*.8+7,6,1.4)
  c.restore()
}
