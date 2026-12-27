// Readable even after the game is gone. Package only this companion's visible
// games and chosen pages. No engine, browser storage, metrics or remote URLs.
const Souvenir=(()=>{
  const tr=text=>typeof I18n==='undefined'?text:I18n.t(text)
  function reader(data){
    'use strict'
    const el=id=>document.getElementById(id)
    const {pages,games,labels}=data
    el('names').textContent=data.names
    el('years').textContent=data.years
    el('note').textContent=data.note
    el('total').textContent=labels.total
    let g,index,ply
    function load(i,k){
      index=i;g=games[index];ply=k??g.moves.length
      el('games').value=i
      draw()
    }
    for(const [i,r] of games.entries()){
      const option=document.createElement('option')
      option.textContent=(i+1)+' · '+r.date.split(' ')[0]+'　'+labels[r.n]+'　'+r.result
      option.value=i;el('games').append(option)
    }
    for(const p of pages){
      const button=document.createElement('button'),date=document.createElement('small')
      const r=games[p.i]
      date.textContent=[r.date.split(' ')[0],labels[r.n],r.result].filter(Boolean).join('　')
      button.append(date,p.title)
      button.onclick=()=>{load(p.i,p.ply);el('play').scrollIntoView({block:'nearest'})}
      el('pages').append(button)
    }
    el('games').onchange=e=>load(+e.target.value)
    el('seek').oninput=e=>{ply=+e.target.value;draw()}
    el('prev').onclick=()=>{if(ply){ply--;draw()}}
    el('next').onclick=()=>{if(ply<g.moves.length){ply++;draw()}}
    function draw(){
      const n=g.n,m=g.moves,b=Array(n*n).fill(0)
      for(let i=0;i<ply;i++){
        if(m[i]>=0)b[m[i]]=1+i%2
        for(const q of g.captures[i]||[])b[q]=0
      }
      const canvas=el('board'),ctx=canvas.getContext('2d')
      const a0=n===9?84:n===13?72:60,u=(1000-2*a0)/(n-1),px=x=>a0+x*u
      ctx.fillStyle='#e7b676';ctx.fillRect(0,0,1000,1000)
      ctx.fillStyle=ctx.strokeStyle='#53361f'
      ctx.font='29px serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=1.8
      const abc='ABCDEFGHJKLMNOPQRST'
      ctx.beginPath()
      for(let i=0;i<n;i++){
        const p=px(i)
        ctx.moveTo(a0,p);ctx.lineTo(1000-a0,p);ctx.moveTo(p,a0);ctx.lineTo(p,1000-a0)
        ctx.fillText(abc[i],p,21);ctx.fillText(n-i,20,p)
      }
      ctx.stroke()
      const dot=(x,y,r,color)=>{
        ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
      }
      const a=n===9?2:3,s=[a,(n-1)/2,n-1-a]
      for(const x of s)for(const y of s)if(n>9||x===y||x+y===n-1)dot(px(x),px(y),u*.085,'#53361f')
      const last=m[ply-1]
      for(const [i,c] of b.entries())if(c){
        const x=px(i%n),y=px(Math.floor(i/n))
        dot(x,y+2,u*.475,'#65482d')
        dot(x,y,u*.46,c===1?'#15242a':'#fffbef')
        if(last===i)dot(x,y,u*.16,c===1?'#ffcd79':'#aa3f25')
      }
      el('seek').max=m.length;el('seek').value=ply
      el('prev').disabled=!ply;el('next').disabled=ply===m.length
      const at=last<0?labels.pass:abc[last%n]+(n-Math.floor(last/n))
      el('where').textContent=ply+' / '+m.length+'　'+(ply?(ply%2?labels.black:labels.white)+' '+at:labels.start)
      el('comment').textContent=pages.filter(p=>p.i===index&&p.ply===ply).map(p=>p.title).join('　')
      for(const [i,b] of Array.from(el('pages').children).entries())
        b.setAttribute('aria-pressed',String(pages[i].i===index&&pages[i].ply===ply))
    }
    load(pages[0]?.i||0,pages[0]?.ply)
  }
  function make(data){
    // No player string is interpolated as HTML, even inside a script tag.
    const lang=typeof I18n==='undefined'?'zh-CN':I18n.lang
    const ui=source=>esc(tr(source))
    // Keep the exported reader self-contained. Notes and signatures stay verbatim.
    const labels={black:tr('黑'),white:tr('白'),start:tr('开局'),pass:tr('停一手'),
      total:tr(data.games.length+' 份手顺')+'　·　'+tr(data.pages.length+' 处留念')}
    for(const size of [9,13,19])labels[size]=tr(size+' 路')
    const json=JSON.stringify({...data,labels}).replace(/</g,'\\u003c')
    return '<!doctype html><html lang="'+lang+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'">'+
      '<title>'+ui('留一手 · 同行录')+'</title><style>'+
      '*{box-sizing:border-box}body{margin:auto;background:#f8f3e6;color:#153d42;font:17px/1.8 "Songti SC",serif;max-width:1010px;padding:3vw}main{display:grid;grid-template-columns:4fr 6fr;gap:5%}section{min-width:0}h1{font-size:36px;letter-spacing:.03em;margin:4px 0}h1 b{display:inline-block;background:#a64e37;color:#fff8de;letter-spacing:0;font-size:15px;writing-mode:vertical-rl;padding:5px;vertical-align:middle}'+
      'h2{margin:0;font-size:20px}p{margin:9px 0}small,footer{font:14px/1.7 system-ui;color:#5b665d}#years{display:block;font-size:16px}#note{padding:12px;border-left:2px solid #ad5437;margin:18px 0;background:#f0e6d0}#pages{max-height:44vh;overflow:auto;margin:10px 0}button,select{font:inherit;color:inherit;background:transparent;border:1px solid #aab6a9;border-radius:5px;min-height:44px;cursor:pointer;padding:7px}button:hover,button[aria-pressed=true]{background:#155057;color:white}button:disabled{opacity:.45}'+
      '#pages button{display:block;width:100%;text-align:left;margin-bottom:7px;border-width:0 0 1px;border-radius:0}#names,button,p{overflow-wrap:anywhere;white-space:pre-wrap}#play{margin-top:8px}select,canvas,input{display:block;width:100%;min-width:0;accent-color:#a54324}select{margin-bottom:12px;font:15px system-ui}canvas{border-radius:6px;box-shadow:0 4px 16px #65522f38;max-width:66vh;margin:auto}input{height:36px;margin:0}nav{display:flex;justify-content:space-between;align-items:center;gap:6px;font-size:16px}nav button{padding:5px 12px}@media(max-width:450px){nav{flex-wrap:wrap}#where{order:-1;width:100%;text-align:center}}#comment{color:#873f28}footer{border-top:1px solid #b5c2b5;padding-top:12px;margin-top:20px}'+
      '#pages small{display:block}#pages button:hover small,#pages button[aria-pressed=true] small{color:#e3ce9e}'+
      '@media(max-width:730px){main{display:block}#pages{max-height:168px}body{padding:16px}h1{font-size:28px}#note{margin:12px 0}}@media print{#pages{max-height:none}nav,input{display:none}}'+
      '</style><main><section><h1>'+ui('同行录')+' <b>'+ui('留一手')+'</b></h1><h2 id="names"></h2><small id="years"></small><p id="note"></p><small id="total"></small><div id="pages"></div></section>'+
      '<section id="play"><select id="games" aria-label="'+ui('选择棋谱')+'"></select><canvas width="1000" height="1000" id="board" aria-label="'+ui('围棋盘')+'"></canvas>'+
      '<input id="seek" type="range" min="0" aria-label="'+ui('复盘进度')+'"><nav><button id="prev">'+ui('上一手')+'</button><span id="where"></span><button id="next">'+ui('下一手')+'</button></nav><p id="comment"></p></section></main>'+
      '<noscript>'+ui('请在支持 JavaScript 的浏览器中打开文件，查看留言与棋谱。')+'</noscript>'+
      '<footer>'+ui('留一手 · 私人纪念册　这份文件可以离线翻阅，含本人的棋谱与留言。恢复游戏进度请使用另存的棋册备份。')+'</footer>'+
      '<script>('+reader.toString()+')('+json+')</scr'+'ipt></html>'
  }
  async function save(role){
    const b=Baixi.book(role),name=people[role][0]
    const records=await Shelf.all(true),cards=await Shelf.all()
    if(comp()!==role||!sheet.open||Baixi.book(role)!==b)return
    const story=Keepsake.story(cards,role,b)
    const refs=new Map(records.map(r=>[r.id,r])),seen=new Map(),pages=[],games=[]
    const add=r=>{
      if(!r||r.who!==role||r.mode!=='go'||r.two||r.imported)return
      if(!seen.has(r.id)){
        const captures={},g=inflate(r)
        g.loss.forEach((row,i)=>{if(row.length)captures[i]=row})
        seen.set(r.id,games.push({date:r.date,n:r.n,result:tr(r.result||'旧版收藏片段'),moves:r.moves,captures})-1)
      }
      return seen.get(r.id)
    }
    const btn=sheet.querySelector('[data-act="album:souvenir"]')
    if(!btn||btn.disabled)return
    const label=btn.innerHTML
    btn.disabled=true
    try{
      for(const [j,card] of story.list.entries()){
        if(j%16===0){
          btn.textContent='整理棋谱　'+j+' / '+story.list.length
          await new Promise(ok=>setTimeout(ok,0))
          if(!sheet.open||!btn.isConnected||Baixi.book(role)!==b)return
        }
        add(refs.get(card.id))
      }
      for(const m of Baixi.marks(b)){
        const r=refs.get(m.id)||[b.page,b.legacy].find(p=>p?.id===m.id)
        const i=add(r)
        if(i!=null&&r.moves[m.ply-1]===m.point)pages.push({i,ply:m.ply,title:tr('第 '+m.ply+' 手 · '+F.coord(m.n,m.point))+(m.note?'　'+m.note:'')})
      }
      if(!games.length)return toast('下完一盘，或者留下一手，再把它带走吧。')
      const note=Keepsake.letter(F,role,story,b),years=(story.since?story.since+' 相识　·　第 '+story.days+' 天　':'')+'一起下完 '+story.rounds+' 盘'
      const doc=make({names:(b.name||tr('执棋人'))+' '+tr('与')+' '+tr(name),years:tr(years),note:tr(note),pages,games})
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([doc],{type:'text/html;charset=utf-8'}))
      a.download='与'+name+'的同行录-'+Keepsake.dateKey()+'.html'
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    }catch{toast('纪念册未生成。请保留原存档，检查棋谱或设备空间。')}
    finally{btn.disabled=false;btn.innerHTML=label}
  }
  return {save,make}
})()
