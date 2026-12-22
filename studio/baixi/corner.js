// Voice policy of the original 0.3 corner trial. The recognizer has no knowledge of characters.
function chooseBaixiLine(event,{busy=false,quiet=false,spoken=[],elapsed=Infinity}={}){
  if(!event||busy||quiet||spoken.includes(event.key)||elapsed<25||spoken.length>=2)return ''
  if(event.key==='invade33')return '嗯……我想想，挡哪边。'
  if(event.key==='approach'&&event.shape==='小飞挂')return '嗯，挂这边啊。'
  return ''
}
if(typeof module!=='undefined')module.exports={chooseBaixiLine}
