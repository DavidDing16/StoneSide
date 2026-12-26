// Moving to another browser is explicit. No sync, upload or merge by nickname.
// Existing records, journals and the active game always have priority.
const Suitcase=(()=>{
  let incoming=null
  const button=(title,k,css='minor')=>btn(title,'','luggage:'+k,css)
  const back=()=>button('返回','menu')
  // The browser may evict best-effort storage. A player can request
  // persistence for this origin. Never request it just by opening the page.
  async function protection(el,request=false){
    if(!el||!el.isConnected)return
    const fallback='清理网站数据会清除棋册。请定期下载备份。'
    try{
      const storage=navigator.storage
      if(!storage?.persisted||!storage.persist){el.textContent=fallback;return}
      if(request)el.textContent='正在询问浏览器…'
      const kept=await (request?storage.persist():storage.persisted())
      if(!el.isConnected)return
      if(kept)el.textContent='浏览器已允许本站持久保存。'+fallback
      else if(request)el.textContent='浏览器未批准，仍可正常留谱和备份。'+fallback
      else el.innerHTML='空间不足时，浏览器可能自动清理本站。'+button('申请持久保存','persist','link')
    }catch{el.textContent=fallback}
  }
  function menu(){
    incoming=null
    modal('把棋册带走','<p>主站、备用站和试玩站各自保存。下载一份备份，在另一台设备打开「我的棋谱 → 备份与恢复」，就能带着这些棋继续下。</p>'+
      '<small>文件含完整棋谱、当前棋局、三位棋伴的记忆、落款和留言，未加密。请保存在自己信任的地方。无需联网。</small>'+
      (Shelf.warn()?'<p role="alert" class="gold">'+Shelf.warn()+'</p>':'')+
      '<div class="row">'+button('下载备份','export','primary')+button('选择备份','file')+'</div>'+
      '<small id="localProtection" role="status"></small>'+
      '<input hidden id="albumFile" type="file" accept=".json,application/json">'+btn('返回','prev','album:back','link'))
    protection($('#localProtection'))
    $('#albumFile').onchange=e=>{if(e.target.files.length)prepare(e.target.files[0])}
  }
  function busy(text){
    modal('整理棋册','<p id="travelProgress" role="status">'+text+'</p>')
    return $('#travelProgress')
  }
  function progress(el){
    return async(i,n)=>{
      el.textContent='校验棋谱　'+i+' / '+n
      await new Promise(resolve=>setTimeout(resolve,0))
      if(!el.isConnected||!sheet.open)throw Error()
    }
  }
  function problem(title,detail){
    modal(title,'<p>'+esc(detail)+'</p>'+back())
  }
  async function download(){
    const el=busy('正在核对每一盘棋…')
    try{
      const games=withoutSlot(await Shelf.all(true))
      const books=Object.fromEntries(Travel.roles.map(k=>[k,Baixi.book(k)]))
      const data=await Travel.validate(F,B,{format:Travel.format,games,active:slot,books},progress(el))
      if(!el.isConnected||!sheet.open)return
      const a=document.createElement('a')
      const blob=new Blob([JSON.stringify(data)],{type:'application/json'})
      a.href=URL.createObjectURL(blob)
      a.download='留一手-棋册-'+Keepsake.dateKey()+'.json'
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
      modal('备份已生成','<p>包含 '+games.length+' 盘棋谱'+(slot?'、当前棋局':'')+'和三本棋册。请在下载目录确认文件保存成功。</p>'+
        (Shelf.warn()?'<p class="gold">仅含可以读取的资料。'+Shelf.warn()+'</p>':'')+back())
    }catch(e){if(el.isConnected&&sheet.open)problem('备份尚未完成','请保留本机资料。'+e.message)}
  }
  async function prepare(file){
    const el=busy('正在读取文件…')
    incoming=null
    try{
      if(file.size>64*1024*1024)throw Error('请选择不超过 64 MB 的备份文件。')
      const data=await Travel.validate(F,B,JSON.parse(await file.text()),progress(el))
      const current=withoutSlot(await Shelf.all())
      if(!el.isConnected||!sheet.open)return
      const ids=new Set(current.map(r=>r.id))
      if(slot)ids.add(slot.id)
      const fresh=data.games.filter(g=>!ids.has(g.id))
      const active=data.active&&!ids.has(data.active.id)?data.active:null
      const added=active?[...fresh,active]:fresh
      const local=slot?[...current,slot]:current
      const restore=[],omit=[]
      for(const k of Travel.roles){
        const b=data.books[k]
        if(!Object.keys(b).length)continue
        let skip=Object.keys(Baixi.book(k)).length
        if(!skip)for(const m of b.kept||[]){
          if(!ids.has(m.id))continue
          const r=m.id===slot?.id?null:await Shelf.get(m.id)
          if(!r?.finished||!Travel.matches(r,m,k)){skip=true;break}
        }
        if(skip){omit.push(people[k][0]);continue}
        restore.push(k)
        // A cleared v0.5 journal and an unrelated old backup both lack an era.
        if(!b.era&&local.some(r=>r.who===k&&!r.era&&!r.two&&!r.imported)){
          b.era='restore-'+gameId()
          for(const r of added)if(r.who===k&&!r.era){
            r.era=b.era
            const day=Keepsake.playedOn(r)
            if(day&&day<=Keepsake.dateKey()&&!r.branch&&Keepsake.personal(r)[0]===r.color&&(!b.since||day<b.since))b.since=day
          }
        }
      }
      if(!el.isConnected||!sheet.open)return
      const skipped=data.games.length-fresh.length+(data.active&&!active?1:0)
      const separate='archive-'+gameId()
      for(const r of added)if(!restore.includes(r.who)){
        r.era=separate;delete r.josekiRows
      }
      if(active&&slot)fresh.push({...active,archived:Date.now()})
      incoming={fresh,active:slot?null:active,books:data.books,restore,slot}
      const names=restore.map(k=>people[k][0]).join('、')
      const label=active?(slot?'备份中的当前棋局会作为未完棋谱保存。':'同时恢复未完棋局。'):''
      modal('确认恢复','<p>新增 '+fresh.length+' 盘棋谱。'+label+(skipped?'跳过 '+skipped+' 个同编号记录。':'')+'</p>'+
        '<p>'+(names?'带回'+names+'的棋册。':'没有需要恢复的空白棋册。')+'</p>'+
        (omit.length?'<p class="gold">已有记忆或收藏与本机棋谱冲突，跳过'+omit.join('、')+'的棋册。</p>':'')+
        '<small>不会覆盖已有棋谱、当前棋局或已有记忆的棋册。要完整迁移，请在空白浏览器中恢复。</small>'+
        '<div class="row">'+button('取消','menu')+button('确认恢复','apply','primary')+'</div>')
    }catch(e){
      if(el.isConnected&&sheet.open)problem('无法读取备份',e instanceof SyntaxError||e instanceof TypeError?'文件格式不正确，原记录没有改变。':e.message)
    }
  }
  async function apply(){
    if(!incoming)return
    const plan=incoming;incoming=null
    const el=busy('正在写入本机，完成前请勿关闭…')
    let ok=true
    try{
      if(plan.slot!==slot||plan.restore.some(k=>Object.keys(Baixi.book(k)).length))throw Error()
      await Shelf.insert(plan.fresh)
      for(const k of plan.restore){
        if(Object.keys(Baixi.book(k)).length||!Baixi.replace(k,plan.books[k]))ok=false
      }
      if(plan.active){
        if(slot||read('active',null)||!store('active',plan.active))ok=false
        else slot=plan.active
      }
    }catch{
      return problem('恢复没有完成','新增棋谱未写入。请检查本机空间或其他已打开的窗口，再试一次。')
    }
    if(screen==='cover')cover(true)
    modal(ok?'恢复完成':'部分资料未恢复','<p>新增 '+plan.fresh.length+' 盘棋谱。'+
      (ok?'棋谱和棋册已在这台设备上可用。':'有棋册或当前棋局未能写入。请保留备份，检查其他窗口和存储空间。')+'</p>'+
      btn('查看棋谱','history','records','primary'))
  }
  function action(k){
    if(k==='menu')return menu()
    if(k==='persist')return protection($('#localProtection'),true)
    if(k==='file')return $('#albumFile').click()
    if(k==='export')return download()
    if(k==='apply')return apply()
  }
  return {menu,action}
})()
