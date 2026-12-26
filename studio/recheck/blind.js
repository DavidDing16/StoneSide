const $=q=>document.querySelector(q),batch=$('#batch')
const slots=[...document.querySelectorAll('[data-stage]')],fields=[$('#value'),$('#time')]
let answers=new Map(),where=0,stage=2
const done=g=>Ballot.complete(answers.get(g.code))
const status=text=>{$('#notice').textContent=text}
const temporary='只在此页暂存。休息前请保存记录。'
const groups=samples.length/8
for(let i=0;i<groups;i++)batch.add(new Option('',i))
function update(){
  const pair=answers.get(samples[where].code)
  for(const [k,el] of fields.entries())for(const [j,b] of Array.from(el.children).entries()){
    b.setAttribute('aria-pressed',String(pair?.[k]===j))
  }
  const count=samples.filter(done).length
  $('#progress').textContent='已评 '+count+' / '+samples.length
  for(let i=0;i<groups;i++){
    const n=samples.slice(i*8,i*8+8).filter(done).length
    batch.options[i].textContent='第 '+(i+1)+' 组　'+n+' / 8'
  }
  batch.value=Math.floor(where/8)
  $('#clear').disabled=!pair
  $('#save').disabled=!answers.size
  $('#prev').disabled=where===0
  $('#next').disabled=where===samples.length-1
  $('#empty').disabled=count===samples.length
}
function draw(){
  const g=samples[where],i=g.ply+1
  const subject=color((i-1)%2+1)+' '+i+' '+coord(g.anchor)
  slots[1].textContent=subject
  slots[2].textContent=color(i%2+1)+' '+(i+1)+' '+coord(g.frames[2].move)
  for(const [j,b] of slots.entries())b.setAttribute('aria-pressed',String(j===stage))
  $('#zoom').setAttribute('aria-pressed',String(zoom))
  $('#zoom').textContent=zoom?'全盘':'放大'
  $('#subject').textContent='第 '+(where%8+1)+' 题 · '+subject
  $('canvas').setAttribute('aria-label',[subject,slots[2].textContent,['落子前','本手后','实战应手后'][stage]].join('，'))
  paint(g,stage,g.frames[stage])
}
function chooseQuestion(i){
  if(i<0||i>=samples.length)return
  where=i;stage=2;zoom=false
  draw();update();status(temporary)
}
for(const [k,options] of [Ballot.value,Ballot.time].entries())for(const [j,label] of options.entries()){
  const b=document.createElement('button')
  b.textContent=label
  b.onclick=()=>{
    const id=samples[where].code,pair=answers.get(id)||[null,null]
    pair[k]=j;answers.set(id,pair);update()
    status(samples.every(done)?'已评完全部题目。请保存记录。':temporary)
  }
  fields[k].append(b)
}
const nextEmpty=()=>{
  for(let j=1;j<=samples.length;j++){
    const i=(where+j)%samples.length
    if(!done(samples[i])){chooseQuestion(i);return}
  }
}
$('#prev').onclick=()=>chooseQuestion(where-1)
$('#next').onclick=()=>chooseQuestion(where+1)
$('#empty').onclick=nextEmpty
$('#clear').onclick=()=>{answers.delete(samples[where].code);update();status(temporary)}
batch.onchange=()=>chooseQuestion(+batch.value*8)
for(const [j,b] of slots.entries())b.onclick=()=>{stage=j;draw()}
$('#zoom').onclick=()=>{zoom=!zoom;draw()}
$('canvas').addEventListener('contextrestored',draw)
$('#save').onclick=()=>{
  const file=new Blob([Ballot.encode(answers)],{type:'application/json'})
  const a=document.createElement('a')
  a.download='留一手-盲看记录.json';a.href=URL.createObjectURL(file)
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  status('请确认下载成功。下次用「读入记录」接着看。')
}
const input=$('#file')
$('#load').onclick=()=>input.click()
input.onchange=async()=>{
  const f=input.files[0]
  if(!f)return
  input.value=''
  try{
    const add=await Ballot.read(f,samples)
    if(!Ballot.contains(add,answers))return status('已有不同进度，未作更改。请在空白页读入自己的记录。')
    answers=add
    chooseQuestion(Ballot.resume(samples,answers))
    status('已读入记录。'+temporary)
  }catch{status('无法读取，请选择这份盲看题导出的记录。原选择未变。')}
}
$('#reader').hidden=false
chooseQuestion(0)
