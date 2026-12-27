// Local display only. Store game state, SGF, API payloads and audio ids in their
// original form. Text and attribute bindings never parse translated HTML.
;(() => {
  'use strict'
  const table = /*locale-table*/{}
  const names = {'zh-Hans':'简体中文','zh-Hant':'繁體中文',ja:'日本語',ko:'한국어',en:'English'}
  const locales = Object.keys(names)
  const storageKey = 'onemove.v1.language'
  const label = ['文字语言','文字語言','表示言語','표시 언어','Text language']
  const notice = ['配音为普通话','配音為普通話','音声は中国語です','음성은 중국어입니다','Audio stays in Mandarin']
  let locale = 'zh-Hans'
  try {
    const saved = localStorage.getItem(storageKey)
    if (Object.hasOwn(names, saved)) locale = saved
  } catch {}
  let index = locales.indexOf(locale)
  const fragment = {
    n: '[0-9]+(?:[.][0-9]+)?', p: '[-+−]?[0-9]+(?:[.][0-9]+)?%?',
    num: '十[一二三四五]?|[零一两二三四五六七八九]|[0-9]+',
    side: '黑棋|白棋|黑|白', move: '星位|星|小目|三三|目外|高目|天元|三·三',
    coord: '[A-HJ-T][1-9][0-9]?|停一手|停着|pass',
    day: '[0-9]{1,3}', month: '[0-9]{4}-[0-9]{2}', date:'[0-9]{4}-[0-9]{2}-[0-9]{2}',
    version: 'v[0-9]+[.][0-9]+[.][0-9]+(?:-[a-zA-Z0-9.-]+)?', rank: '[1-9][0-9]?[dDkK段级]',
    level: '[1-9][0-9]?[dDkK段级]|初学|棋友|认真|轻量|全力',
    who: '白汐|双星|大肥鱼|沈砚|陆野|闻舟', sgf: '[A-Z][A-Za-z0-9+.-]*',
    file: '[^\n]{1,255}', s: '[^\n]{1,180}?'
  }
  const numbers=['零','一','两','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五']
  const slot = /\{([a-z]+\d*)\}/g
  const han = /[\u3400-\u9fff]/
  const escapeRE = raw => raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const plain = key => Object.hasOwn(table,key) ? table[key][index-1] : undefined
  let expressions
  // Patterns are restricted to checked-in keys, anchored at both ends.
  function prepare(){
    expressions = new Map()
    // Specific language such as “one stone” wins over a generic count.
    const specificity=key=>key.replace(slot,'').length
    for(const key of Object.keys(table).filter(k=>k.includes('{')).sort((a,b)=>specificity(b)-specificity(a))){
      let cursor = 0, pattern = ''
      const keys = []
      for(const match of key.matchAll(slot)){
        keys.push(match[1])
        pattern += escapeRE(key.slice(cursor,match.index)) + '('+fragment[match[1].replace(/\d+$/,'')]+')'
        cursor = match.index+match[0].length
      }
      pattern += escapeRE(key.slice(cursor))
      const part = key[0] === '{' ? '' : key[0]
      if(!expressions.has(part))expressions.set(part,[])
      expressions.get(part).push([new RegExp('^'+pattern+'$'),key,keys])
    }
  }
  function matchPattern(value,depth){
    if (!expressions)prepare()
    for(const first of [value[0],'']){
      for(const [re,key,keys] of expressions.get(first)||[]){
        const m = re.exec(value)
        if(!m)continue
        const text=locale==='en'?plain(key).replace(/\{(n\d*)\} (games|game records|moves|lines|visits|times|memories|threads|liberties|stones|points)\b/g,
          (all,name,unit)=>Number(m[keys.indexOf(name)+1])===1?
            '{'+name+'} '+unit.replace(/ies$|s$/,end=>end==='ies'?'y':''):all):plain(key)
        return text.replace(slot,(_,name)=>{
          const part=m[keys.indexOf(name)+1]
          if(name.startsWith('file'))return part
          if(name.startsWith('num')){
            if(locale==='zh-Hant')return part.replace('两','兩')
            const n=numbers.indexOf(part)
            return n<0?part.replace('二','2'):String(n)
          }
          return render(part,depth+1)
        })
      }
    }
    return null
  }
  function render(value,depth=0){
    if(!index||!value||typeof value!=='string'||depth>9)return value
    const exact=plain(value)
    if(exact!==undefined)return exact
    if(!han.test(value)||value.length>2500)return value
    const core=value.trim()
    if(core!==value)return value.slice(0,value.indexOf(core))+render(core,depth+1)+value.slice(value.indexOf(core)+core.length)
    const quote=value.indexOf('「')
    if(quote>0&&value[quote-1]==='。'&&value.endsWith('」')){
      return render(value.slice(0,quote),depth+1)+(['en','ko'].includes(locale)?' ':'')+render(value.slice(quote),depth+1)
    }
    if(value.startsWith('「') && value.endsWith('」')){
      const inner=render(value.slice(1,-1),depth+1)
      return ['en','ko'].includes(locale)?'“'+inner+'”':'「'+inner+'」'
    }
    const translated=matchPattern(value,depth)
    if(translated!=null)return translated
    // Preserve combinations of translated sentences (notes, hints and game results).
    // Prefer the longest known prefix to handle punctuation within a quotation.
    const west=locale==='en'||locale==='ko'
    const ends=Array.from(value.matchAll(/[。！？](?=.)/g),m=>m.index+1)
    for(const end of ends.slice(0,12).reverse()){
      const prefix=value.slice(0,end)
      const first=plain(prefix)??matchPattern(prefix,depth)
      if(first!=null)return first+(west?' ':'')+render(value.slice(end),depth+1)
    }
    // Preserve spacing and delimiters of columns, coordinate lists and status labels.
    for(const re of [/([\n\r]+)/,/(　+·　+|　+)/,/( +· +)/,/(  +\/  +)/,/(、)/]){
      const parts=value.split(re)
      if(parts.length>1)return parts.map(p=>p==='、'&&west?', ':render(p,depth+1)).join('')
    }
    if(ends.length){
      const end=ends[0]
      const part=value.slice(0,end)
      const first=west&&!han.test(part)?part.replace(/。$/,'.'):part
      return first+(west?' ':'')+render(value.slice(end),depth+1)
    }
    return value
  }
  const records=new WeakMap()
  const attrs=['title','aria-label','aria-valuetext','placeholder','alt']
  const unbound='script,style,noscript,template,[translate=no],.seal,[contenteditable=true]'
  function project(node,attr,raw,format){
    if(!raw)return
    const map=records.get(node)
    const item=map?.get(attr)
    const original=item&&item.shown===raw?item.original:raw
    const shown=index?format(original):original
    if(shown===raw)return
    if(!map)records.set(node,new Map())
    records.get(node).set(attr,{original,shown})
    if(attr)node.setAttribute(attr,shown)
    else node.data=shown
  }
  function localText(node,raw){
    const parent=node.parentElement
    if(parent.classList.contains('who') || parent.matches('.who b'))return render(raw.replace(/ /g,''))
    if(parent.classList.contains('tideKeep')&&raw==='留一手')return render('收藏一手')
    if(parent.closest('.filePick')&&/[\\/]/.test(raw))return raw
    if(parent.id==='memoryCaption' && raw.startsWith('「'))return raw
    return render(raw)
  }
  function walk(node){
    if(!node)return
    if(node.nodeType===3){
      if(!node.parentElement||node.parentElement.tagName==='TEXTAREA')return
      project(node,'',node.data,text=>localText(node,text))
      return
    }
    if(node.nodeType!==1||node.matches(unbound))return
    for(const attr of attrs)project(node,attr,node.getAttribute(attr),render)
    if(node.tagName==='TEXTAREA')return
    for(const child of node.childNodes)walk(child)
  }
  const observer=new MutationObserver(changes=>{
    for(const change of changes){
      const target=change.target.nodeType===3?change.target.parentElement:change.target
      if(!target?.isConnected||target.closest(unbound))continue
      if(change.type==='childList'){
        for(const child of change.addedNodes)if(child.isConnected)walk(child)
      }else if(change.type==='attributes'){
        const attr=change.attributeName
        project(target,attr,target.getAttribute(attr),render)
      }else walk(change.target)
    }
  })
  function refresh(){
    observer.disconnect()
    document.documentElement.lang=locale
    for(const el of document.querySelectorAll('select[data-locale]')){
      el.value=locale
      el.title=label[index]
      el.setAttribute('aria-label',label[index])
      const caption=el.parentElement.querySelector('[data-locale-name]')
      if(caption){
        caption.textContent=label[index]
        el.parentElement.querySelector('small').textContent=notice[index]
      }
    }
    walk(document.querySelector('title'))
    walk(document.body)
    if(index)observer.observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:attrs})
  }
  function select(code){
    if(!Object.hasOwn(names,code)||locale===code)return
    locale=code
    index=locales.indexOf(locale)
    try{localStorage.setItem(storageKey,locale)}catch{}
    refresh()
    window.dispatchEvent(new CustomEvent('stoneside-language',{detail:locale}))
  }
  function picker(quick=false){
    const globe='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3C6.8 7 6.8 17 12 21C17.2 17 17.2 7 12 3Z"/></svg>'
    const caption=quick?globe:'<span><span data-locale-name>'+label[index]+'</span><small>'+notice[index]+'</small></span>'
    return '<label class="'+(quick?'langQuick tool':'langSetting')+'" translate="no">'+caption+
      '<select data-locale aria-label="'+label[index]+'" title="'+label[index]+'">'+
      locales.map(l=>'<option lang="'+l+'" value="'+l+'"'+(l===locale?' selected':'')+'>'+names[l]+'</option>').join('')+'</select></label>'
  }
  document.addEventListener('change',event=>{
    if(event.target.matches('select[data-locale]'))select(event.target.value)
  })
  window.I18n=Object.freeze({get lang(){return locale},picker,t:value=>render(value),select})
  document.documentElement.lang=locale
  if(index)refresh()
})()
