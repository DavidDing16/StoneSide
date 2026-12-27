// The archive belongs to the browser. The album belongs to one companion.
// The two deliberately have different visibility and erasure rules.
const Shelf=openShelf(read('games',[]),r=>Keepsake.describe(F,Chase,r),s=>{if(s)toast(s,5200)})
const Album=(()=>{
  const titles={story:'沿途',kept:'留一手',study:'再摆'}
  let cards=[],links=[],role,tab='records',page=0,filter='all',query='',ticket=0,month=''
  const button=(title,key,op,css='minor',extra='')=>btn(title,key,'album:'+op,css,extra)
  const byDate=r=>esc(r.day||r.date?.split(' ')[0]||'旧谱')
  const owner=r=>r.imported?'导入':r.two?'同屏':people[r.who]?.[0]||'旧版棋伴'
  const disabled=a=>a?'disabled':''
  const place=(c,i)=>'第 '+i+' 手 · '+F.coord(c.n,c.moves[i-1])
  function pager(length,step=8){
    const pages=Math.ceil(length/step)
    if(pages<=1)return ''
    return '<div class="pageTurn">'+button('上一页','prev','page:'+(page-1),'link',disabled(!page))+
      '<small>'+(page+1)+' / '+pages+'</small>'+button('下一页','fwd','page:'+(page+1),'link',disabled(page+1>=pages))+'</div>'
  }
  function slice(arr,size=8){
    page=Math.max(0,Math.min(page,Math.ceil(arr.length/size)-1))
    return arr.slice(page*size,(page+1)*size)
  }
  function filterCards(c){
    if(filter==='half'&&c.memory?.margin!==.5)return false
    if(filter==='open'&&c.finished||filter==='end'&&!c.finished)return false
    if(filter==='two'&&!c.two||filter==='sgf'&&!c.imported)return false
    if(Object.hasOwn(people,filter)&&(c.two||c.imported||c.who!==filter))return false
    const hay=[c.date,c.day,c.n+'路',owner(c),c.result||'未完',c.mode==='quick'?'一吃棋':'围棋',c.length+'手'].join(' ')
    const searchable=typeof I18n==='undefined'||I18n.lang==='zh-Hans'?hay:
      hay+' '+[owner(c),c.result||'未完',c.mode==='quick'?'一吃棋':'围棋',c.n+' 路',c.length+' 手'].map(I18n.t).join(' ')
    return query.trim().toLowerCase().split(/\s+/).every(s=>searchable.toLowerCase().includes(s))
  }
  function recordLink(c,i,title,subtitle,mark){
    const j=links.push({c,i,mark})-1
    return button('<span><b'+(mark?.note===title?' translate="no"':'')+'>'+esc(title)+'</b><small>'+esc(subtitle)+'</small></span>'+icon('fwd'),'','visit:'+j,'tile folioRow')
  }
  function listing(){
    links=[]
    const all=month?Keepsake.story(cards,role,Baixi.book(role)).list.filter(c=>c.day.startsWith(month)):cards
    const shown=all.filter(filterCards)
    const items=slice(shown).map(c=>recordLink(c,null,gameTitle(c)+' · '+(c.result||'未完'),
      [c.date,c.length+' 手',owner(c),c.branch?'接手':''].filter(Boolean).join('　'))).join('')
    $('#archiveList').innerHTML='<small class="countLine">找到 '+shown.length+' 盘　·　'+(month?'当月 ':'全部 ')+all.length+' 盘</small>'+
      (items||'<p>'+(cards.length?'试试其他日期或筛选条件。':'终局或另开新局后，棋谱会收到这里。')+'</p>')+pager(shown.length)
  }
  function records(){
    if(month){
      modal(people[role][0]+' · '+month,button('回到同行录','prev','story','link')+'<div id="archiveList"></div>','folio')
      listing()
      return
    }
    const opts={all:'所有棋谱',...Object.fromEntries(Object.entries(people).map(([k,r])=>[k,r[0]])),half:'半目之差',open:'未完',end:'已完',sgf:'导入',two:'同屏'}
    const tools='<div class="folioBar">'+btn('导入 SGF','book','openFile','minor')+button('备份与恢复','save','travel')+'</div>'+
      '<input hidden type="file" id="sgfInput" accept=".sgf"><small>只存本浏览器，不按盘数删除。换设备或清理数据前请先备份。</small>'
    modal('我的棋谱',tools+btn('棋形小课 · 征子与手筋','eye','reading:demo','link')+(Shelf.warn()?'<p class="gold" role="alert">'+Shelf.warn()+'</p>':'')+
      (slot?btn('<span>'+esc(resumeLabel(slot))+' · '+slot.moves.length+' 手</span>'+icon('next'),'play','continue','tile albumEntry'):'')+
      '<div class="shelfFilter"><select id="shelfScope" aria-label="筛选棋谱">'+Object.entries(opts).map(([k,v])=>'<option value="'+k+'" '+(filter===k?'selected':'')+'>'+v+'</option>').join('')+
      '</select><input type="search" id="shelfQuery" value="'+esc(query)+'" maxlength="80" aria-label="搜索棋谱" placeholder="日期、路数或结果"></div>'+
      '<div id="archiveList"></div>','folio')
    listing()
    $('#shelfScope').onchange=e=>{filter=e.target.value;page=0;listing()}
    $('#shelfQuery').oninput=e=>{query=e.target.value;page=0;listing()}
  }
  function moment(c,i,title,point=''){
    return recordLink(c,i,title,[c.day||c.date,point||'第 '+i+' 手',c.result].filter(Boolean).join('　'))
  }
  function journey(s,b){
    const name=people[role][0],first=s.first
    const dates=s.since?'从 '+s.since+' 算起':'等你亲手落下第一颗子'
    const info=s.days?'相识第 <strong>'+s.days+'</strong> 天':'相识的日子'
    const count='一起下完 <strong>'+s.rounds+'</strong> 盘'
    const artKey={snow:'park',gem:'dawn',deep:'teaStand',yan:'grove',ye:'park',zhou:'room'}[role]
    let body='<div class="folioCover" style="background-image:linear-gradient(90deg,#062536e6,#06253680),url('+art[artKey]+')">'+
      '<small>'+(b.name?'<span translate="no">'+esc(b.name)+'</span>':'执棋人')+'　与　'+name+'</small><div>'+info+'<br>'+count+'</div><small>'+dates+'</small></div>'
    const letter=Keepsake.letter(F,role,s,b)
    if(letter)body+='<blockquote class="folioLetter">'+esc(letter)+'<cite>'+name+'</cite></blockquote>'
    if(s.rounds>s.list.length)body+='<small>旧棋册还记得总盘数。目前有 '+s.list.length+' 盘可重开，早期缺失的棋谱只留下了计数。</small>'
    if(!first)return body+'<p>下一盘围棋，等到终局，再来翻这一页。和朋友同屏、导入棋谱、解题和试下都不算在这里。</p>'
    const months=new Map()
    for(const c of s.list)if(c.day){
      const k=c.day.slice(0,7)
      months.set(k,(months.get(k)||0)+1)
    }
    if(months.size>=2)body+='<div class="shelfFilter"><label for="folioMonth">回到</label><select id="folioMonth">'+
      [...months.keys()].sort().reverse().map(k=>'<option value="'+k+'" '+(k===month?'selected':'')+'>'+k+'　·　'+months.get(k)+' 盘</option>').join('')+
      '</select>'+button('翻谱','history','month','link')+'</div>'
    const m=first.memory
    const firstTitle=m.first===first.color&&!first.branch?'那时，你的第一手是 '+F.coord(first.n,m.point):'旧谱里，你下在了 '+F.coord(first.n,m.point)
    body+='<h3>还记得这盘吗</h3>'+moment(first,m.first,firstTitle,'现存最早一盘')
    const half=s.half[0]
    if(half)body+=moment(half,half.length,'那盘只差半目','终局点目')
    for(const [k,label] of [['ladder','这次征子，你一路追到了底'],['fine','这一手，复盘时被评为妙手'],['take','还留着你提子的那一刻']]){
      const c=s.list.findLast(x=>x.memory[k])
      if(c)body+=moment(c,c.memory[k],label)
    }
    if(s.list.length>=10){
      const n=s.list.length>=100?Math.floor(s.list.length/100)*100:s.list.length>=50?50:10,c=s.list.at(-n)
      body+=moment(c,c.length,'我们一起下到第 '+n+' 盘了','从现存棋谱算起')
    }
    const f=s.favorite
    body+='<h3>落子的习惯</h3>'
    if(f)body+=moment(f[0],f[0].memory.first,'最近 '+s.games.length+' 盘十九路里，'+f.length+' 盘你先下了'+f[0].memory.opening,'回到这次开局')
    else body+='<p>'+(s.games.length<5?'多下几盘十九路，再一起看看你最常把第一手落在哪里。':'最近 '+s.games.length+' 盘十九路，你的开局没有明显偏向。')+'</p>'
    if(s.fights.length>=5){
      const c=s.contacts[0],line='其中下满 30 手的 '+s.fights.length+' 盘里，有 '+s.contacts.length+' 盘你在前 30 手就贴着对方落子。'
      body+=c?moment(c,c.memory.contact,line,'回看接触战'):'<p>'+line+'</p>'
    }
    return body+'<small>只统计你的实战。开局看最近十盘能确认首手的十九路整局。接触次数不代表好坏。</small>'+
      button('和'+name+'下过的棋','history','role','link')
  }
  function studies(s){
    if(!s.checked)return '<p>等棋伴复核过你的落子，再把值得重摆的地方夹进这页。</p><small>十九路人类棋风或本机 KataGo 会抽查可比较的落子。未完成的复核不会记成失误。</small>'
    const cuts=s.cuts.length>=3?'其中 '+s.cuts.length+' 盘，棋伴紧接着下在你两串棋的共同气上。可以看看当时要不要连。':''
    const rows=s.loss.map(c=>{
      const i=c.memory.cut||c.memory.loss
      return moment(c,i,c.memory.cut?'下一手，对方落在两串棋之间':'第 '+i+' 手之后，形势有了变化','第 '+i+' 手')
    })
    return '<p>最近 '+s.samples.length+' 盘有复核的对局，共查看 '+s.checked+' 手。'+(s.losses?s.losses+' 手在对方应手后，估计的损失仍在。':'这批落子没有记录到明显损失。')+cuts+'</p>'+
      '<small>浅搜索有局限，弃子、转换也可能出现这些变化。每盘选一处回看。</small>'+rows.join('')
  }
  function favorites(b){
    const marks=Baixi.marks(b)
    if(!marks.length)return '<p>一手好棋，或是想和棋伴再下一次的地方，都值得留下。</p><small>和棋伴下完一盘围棋，点「留一手」。复盘时也能拖到自己的一手，写下当时的心情。</small>'
    const rows=slice(marks,6).map((m,j)=>{
      const k=page*6+j,title='第 '+m.ply+' 手 · '+F.coord(m.n,m.point)
      return '<div class="paperMark">'+recordLink(m,m.ply,j&&m.note?m.note:title,[m.date,j&&m.note?title:m.n+' 路'].join('　'),m)+
        button('留言','book','note:'+k,'link','aria-label="编辑第 '+m.ply+' 手的留言"')+'</div>'
    })
    return button('<canvas id="memoryBoard" aria-label="打开这手棋"></canvas><span><small>夹在这一页</small><strong id="memoryCaption"></strong></span>','','visit:0','folioSketch')+rows.join('')+pager(marks.length,6)
  }
  async function loadMark(m,b){
    const r=await Shelf.get(m.id)
    if(r&&r.n===m.n&&r.moves[m.ply-1]===m.point&&r.who===comp())return r
    return [b.page,b.legacy].find(p=>p?.id===m.id&&p.moves.length===m.ply&&p.moves.at(-1)===m.point)
  }
  async function sketch(b){
    const canvas=$('#memoryBoard'),m=Baixi.marks(b)[page*6]
    if(!canvas||!m)return
    const r=await loadMark(m,b)
    if(!canvas.isConnected)return
    if(!r){canvas.parentElement.remove();return}
    const g=inflate(r,m.ply)
    boardDraw(canvas,boardNow(g),{last:m.point,sketch:true})
    $('#memoryCaption').textContent=m.note?'「'+m.note+'」':place(r,m.ply)
  }
  function draw(){
    if(tab==='records')return records()
    const b=Baixi.book(role),s=Keepsake.story(cards,role,b)
    const tabs=Object.entries(titles).map(([k,label])=>button(label+(k==='kept'?' '+Baixi.marks(b).length:''),'',k,
      '','aria-pressed="'+(k===tab)+'"')).join('')
    links=[]
    const main=tab==='story'?journey(s,b):tab==='study'?studies(s):favorites(b)
    modal(people[role][0]+' · 同行录','<div class="folioTabs">'+tabs+'</div>'+main+
      (s.list.length||b.page?button('下载与'+people[role][0]+'的纪念册','save','souvenir','tile albumEntry')+
        '<small>离线 HTML，含这位棋伴的棋谱与留言，打开即可复盘。换设备继续下请用「备份与恢复」。</small>':'')+
      '<div class="pageTurn">'+btn('回棋册','prev','tide:diary','link')+button('备份与恢复','save','travel','link')+'</div>','folio')
    if(tab==='kept')sketch(b)
  }
  async function open(next='records',back=false){
    const seq=++ticket
    if(!back){role=comp();tab=next;page=0;filter='all';query='';month=''}
    modal('翻开棋谱','<p id="shelfLoading">正在整理这台设备上的记录…</p>')
    const rows=await Shelf.all()
    if(seq!==ticket||!sheet.open||!$('#shelfLoading'))return
    const ready=await withoutSlot(rows)
    if(seq!==ticket||!sheet.open||!$('#shelfLoading'))return
    cards=ready
    draw()
  }
  async function visit(j){
    const el=$('#sheetTitle'),entry=links[j]
    if(!entry)return
    const {c,i,mark}=entry
    const r=mark?await loadMark(mark,Baixi.book(role)):await Shelf.get(c.id)
    if(!el.isConnected||!sheet.open)return
    if(!r)return toast('这份原谱暂时无法读取，请保留已有存档。')
    try{
      goReplay(r,'album',!mark)
      if(i!=null)seek(i)
    }catch{cover(true);toast('这份棋谱里有无法重放的落子。')}
  }
  function note(j){
    const m=Baixi.marks(Baixi.book())[j]
    if(!m)return
    modal('写给以后的自己','<p>'+esc(m.date)+'　·　第 '+m.ply+' 手　'+F.coord(m.n,m.point)+'</p>'+
      '<textarea id="folioNote" maxlength="120" placeholder="那时，为什么会下在这里？" aria-label="这一手的留言">'+esc(m.note||'')+'</textarea>'+
      '<small>最多 120 字，随棋册一起备份。</small><div class="row">'+button('移出收藏','','remove:'+j)+
      button('收好','mark','write:'+j,'primary')+'</div>','folio')
    $('#folioNote').dataset.key=m.id+':'+m.ply
  }
  function afterEdit(){
    if(screen!=='cover'){closeModal();toast('棋册已更新');return}
    tab='kept';draw()
  }
  async function edit(op,j){
    const who=comp(),b=Baixi.book(),kept=Baixi.marks(b).slice(),m=kept[j]
    if(!m||$('#folioNote')?.dataset.key!==m.id+':'+m.ply)return toast('收藏已变化，请重新打开。')
    if(op==='write'){
      kept[j]={...m,note:$('#folioNote').value.trim().slice(0,120)}
      // A v0.5 bookmark may be the last surviving copy of its game.
      const legacy=b.kept?b.legacy:b.page
      if(Baixi.replace(who,{...b,kept,legacy}))afterEdit()
    }else if(op==='remove'){
      const warning='<p>只移除这一手和留言，原棋谱仍保留。若它是旧版仅存的片段，该片段也会移除。</p>'
      modal('移出这手棋？',warning+'<span hidden id="folioNote"></span><div class="row">'+button('取消','','note:'+j)+button('确认移出','','drop:'+j,'primary')+'</div>')
      $('#folioNote').dataset.key=m.id+':'+m.ply
    }else{
      kept.splice(j,1)
      let latest=b.page
      if(!j){
        latest=undefined
        if(kept.length){
          const next=kept[0],r=await loadMark(next,b)
          if(!r)return toast('原谱暂时无法读取，请稍后再试。')
          latest={id:r.id,n:r.n,who:r.who,mode:'go',color:r.color,level:r.level,two:false,
            moves:r.moves.slice(0,next.ply),date:r.date,dead:[],status:'play',finished:false}
        }
      }
      const legacy=b.legacy?.id===m.id&&b.legacy.moves.length===m.ply?undefined:b.legacy
      if(Baixi.book(who)===b&&Baixi.replace(who,{...b,kept,legacy,page:latest}))afterEdit()
    }
  }
  function action(op,v){
    if(Object.hasOwn(titles,op)){
      if(!sheet.classList.contains('folio'))return open(op)
      tab=op;page=0;draw();return
    }
    if(op==='visit')return visit(+v)
    if(op==='note')return note(+v)
    if(['remove','drop','write'].includes(op))return edit(op,+v)
    if(op==='page'){page=+v;draw();return}
    if(op==='month'||op==='role'){
      month=op==='month'?$('#folioMonth').value:''
      filter=role;query='';page=0;tab='records';draw();return
    }
    if(op==='souvenir')return Souvenir.save(role)
    if(op==='travel')return Suitcase.menu()
    if(op==='back')return open(tab,true)
  }
  // A small invitation at the table, never a popup during play. Discard a
  // slow read if the seat, preferences or dialog changed in the meantime.
  async function invite(){
    const node=$('#nextVisit'),who=comp(),b=Baixi.book(who)
    if(!node||opt.quiet||!b.rounds&&!b.page)return
    const s=Keepsake.story(await Shelf.all(),who,b)
    if(!node.isConnected||!sheet.open||comp()!==who||Baixi.book(who)!==b)return
    const c=s.list[0],f=s.favorite
    const choose=(snow,gem,deep)=>({snow,gem,deep})[who]
    if(startCfg.n===19&&f){
      const label=f[0].memory.opening
      node.textContent=menLetters[who]?.invite.replace('{move}',label)||choose('最近常见你从'+label+'开局。今天呢？','我猜第一手还是'+label+'。猜对了吗？','你常下的'+label+'，今天也给你留着。')
    }else if(c?.memory.margin===.5)node.textContent='上一盘只差半目。今天再来一盘？'
    else if(b.page)node.textContent='你留下的 '+F.coord(b.page.n,b.page.moves.at(-1))+'，还在这一页。'
    else if(s.rounds)node.textContent='下一盘，就是我们一起下完的第 '+(s.rounds+1)+' 盘。'
  }
  return {open,action,invite}
})()
