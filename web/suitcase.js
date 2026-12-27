// Moving to another browser is explicit. No sync, upload or merge by nickname.
// Existing records, journals and the active game always have priority.
const Suitcase=(()=>{
  let incoming=null
  sheet.addEventListener('close',()=>{if(!sheet.open)incoming=null})
  sheet.addEventListener('cancel',e=>{if(sheet.hasAttribute('aria-busy'))e.preventDefault()})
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
      '<small>文件含完整棋谱、当前棋局、六位棋伴的记忆、落款和留言，未加密。请保存在自己信任的地方。无需联网。</small>'+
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
  function progress(el,label='校验棋谱'){
    return async(i,n)=>{
      el.textContent=label+'　'+i+' / '+n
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
      const rows=await Shelf.all(true)
      let active=slot
      const prior=active&&rows.find(r=>r.id===active.id)
      if(prior?.finished){
        if(Travel.prefix(prior,active))active=null
        else active={...active,id:gameId()}
      }
      const games=rows.filter(r=>r.id!==active?.id)
      const books=Object.fromEntries(Travel.roles.map(k=>[k,Baixi.book(k)]))
      const data=await Travel.validate(F,B,{format:Travel.format,games,active,books},progress(el))
      if(!el.isConnected||!sheet.open)return
      const a=document.createElement('a')
      const blob=Travel.file(data)
      a.href=URL.createObjectURL(blob)
      a.download='留一手-棋册-'+Keepsake.dateKey()+'.json'
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
      modal('备份已生成','<p>包含 '+games.length+' 盘棋谱'+(active?'、当前棋局':'')+'和六本棋册。请在下载目录确认文件保存成功。</p>'+
        (Shelf.warn()?'<p class="gold">仅含可以读取的资料。'+Shelf.warn()+'</p>':'')+back())
    }catch(e){if(el.isConnected&&sheet.open)problem('备份尚未完成','请保留本机资料。'+e.message)}
  }
  async function canAttach(k,b,source,local){
    if(!Baixi.vacant(k))return false
    const personal=r=>r.who===k&&r.mode==='go'&&!r.imported&&!r.two
    // Only fetch colliding records. Compare the entire known sequence,
    // including old bookmarks for which v0.5 kept only a partial game.
    const checked=new Map()
    async function match(p,fragment){
      if(!local.has(p.id))return true
      if(!checked.has(p.id))checked.set(p.id,slot?.id===p.id?slot:await Shelf.get(p.id))
      const r=checked.get(p.id)
      return Travel.prefix(r,p)&&(fragment?r.finished:r.finished===p.finished&&r.moves.length===p.moves.length)
    }
    for(const p of [b.page,b.legacy])if(p&&!await match(p,true))return false
    for(const m of b.kept||[]){
      const p=source.get(m.id)
      if(p&&!await match(p,false))return false
    }
    const members=new Set(),prior=new Set()
    for(const r of source.values())if(personal(r)&&(r.era||'')===(b.era||'')){
      members.add(r.id)
      if(!local.has(r.id))continue
      if(!await match(r,false))return false
      prior.add(checked.get(r.id).era||'')
    }
    // A new legacy import gets its own era. If the games committed but the
    // journal failed, recover that exact batch instead of allocating a new era.
    if(prior.size>1)return false
    let era=b.era||''
    if(prior.size){
      const [saved]=prior
      if(saved!==era&&(era||!saved.startsWith('restore-')))return false
      era=saved
    }else if(!era&&(b.since||b.firstEnd||b.rounds||b.last))era='restore-'+gameId()
    if(era||prior.size)for(const r of local.values()){
      if(personal(r)&&(r.era||'')===era&&!members.has(r.id))return false
    }
    if(!b.era&&era){
      b.era=era
      for(const id of members){
        const r=source.get(id)
        r.era=era
        const day=Keepsake.playedOn(r)
        if(day&&day<=Keepsake.dateKey()&&!r.branch&&Keepsake.personal(r)[0]===r.color&&(!b.since||day<b.since))b.since=day
      }
    }
    return true
  }
  async function prepare(file){
    const el=busy('正在读取文件…')
    incoming=null
    try{
      if(file.size>Travel.maxBytes)throw Error('请选择不超过 64 MiB 的备份文件。')
      const memories=new WeakMap()
      const inspect=(r,h,loss)=>{
        const m=Keepsake.facts(F,Chase,{...r,h,loss})
        if(m)memories.set(r,m)
      }
      const data=await Travel.validate(F,B,JSON.parse(await file.text()),progress(el,'校验棋谱与整理回忆'),inspect)
      const current=await Shelf.all()
      if(!el.isConnected||!sheet.open)return
      const before=slot
      const local=new Map(current.map(r=>[r.id,r]))
      if(before)local.set(before.id,before)
      const source=new Map(data.games.map(r=>[r.id,r]))
      if(data.active)source.set(data.active.id,data.active)
      const fresh=data.games.filter(g=>!local.has(g.id))
      const active=data.active&&!local.has(data.active.id)?data.active:null
      const added=active?[...fresh,active]:fresh
      const restore=[],omit=[]
      for(const k of Travel.roles){
        const b=data.books[k]
        if(!Object.keys(b).length)continue
        if(await canAttach(k,b,source,local))restore.push(k)
        else omit.push(people[k][0])
        if(!el.isConnected||!sheet.open)return
      }
      if(before!==slot)throw Error('其他窗口更改了对局，请重新选择备份。')
      const skipped=data.games.length-fresh.length+(data.active&&!active?1:0)
      const separate='archive-'+gameId()
      for(const r of added)if(!restore.includes(r.who)){
        r.era=separate;delete r.josekiRows
      }
      if(active&&slot)fresh.push({...active,archived:Date.now()})
      incoming={fresh,active:slot?null:active,books:data.books,restore,slot,memories}
      const names=restore.map(k=>people[k][0]).join('、')
      const label=active?(slot?'备份中的当前棋局会作为未完棋谱保存。':'同时恢复未完棋局。'):''
      modal('确认恢复','<p>新增 '+fresh.length+' 盘棋谱。'+label+(skipped?'跳过 '+skipped+' 个同编号记录。':'')+'</p>'+
        '<p>'+(names?'带回'+names+'的棋册。':'没有需要恢复的空白棋册。')+'</p>'+
        (omit.length?'<p class="gold">本机已有记忆或同编号棋谱不符，跳过'+omit.join('、')+'的棋册。</p>':'')+
        '<small>不会覆盖已有棋谱、当前棋局或已有记忆的棋册。要完整迁移，请在空白浏览器中恢复。</small>'+
        '<div class="row">'+button('取消','menu')+button('确认恢复','apply','primary')+'</div>')
    }catch(e){
      if(el.isConnected&&sheet.open)problem('无法读取备份',e instanceof SyntaxError||e instanceof TypeError?'文件格式不正确，原记录没有改变。':e.message)
    }
  }
  async function apply(){
    if(!incoming)return
    const plan=incoming;incoming=null
    const el=busy('正在整理棋谱…')
    const commit=()=>save(plan,el)
    if(!navigator.locks?.request)return commit()
    try{
      await navigator.locks.request('onemove.v1.restore',commit)
    }catch{
      if(el.isConnected&&sheet.open)problem('恢复没有完成','请保留备份，关闭其他窗口再试。')
    }
  }
  async function save(plan,el){
    let ok=true,saved=false,locked=false
    try{
      if(plan.active&&await Shelf.get(plan.active.id))throw Error()
      // Build catalog metadata after assigning the destination journal's era.
      await Shelf.insert(plan.fresh,r=>Keepsake.describe(F,Chase,r,plan.memories.get(r)),(i,n)=>{
        if(!el.isConnected||!sheet.open)throw Error()
        if(i<n){el.textContent='整理棋谱　'+i+' / '+n;return}
        const current=read('active',null)
        if(plan.slot!==slot||current&&(plan.active||plan.fresh.some(r=>r.id===current.id))||
           plan.restore.some(k=>!Baixi.vacant(k)))throw Error()
        locked=true
        el.textContent='正在写入本机，完成前请勿关闭页面…'
        sheet.setAttribute('aria-busy','true')
        sheet.querySelector('.dialogHead button').disabled=true
      })
      saved=true
      for(const k of plan.restore){
        if(!Baixi.vacant(k)||!Baixi.replace(k,plan.books[k]))ok=false
      }
      if(plan.active){
        if(slot||read('active',null)||!store('active',plan.active))ok=false
        else slot=plan.active
      }
    }catch{
      if(!el.isConnected||!sheet.open)return
      if(!saved)return problem('恢复没有完成','新增棋谱未写入。请检查本机空间或其他已打开的窗口，再试一次。')
      ok=false
    }finally{
      if(locked)sheet.removeAttribute('aria-busy')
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
