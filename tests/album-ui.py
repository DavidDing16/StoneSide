"""Private browser contexts with synthetic games only. No analytics or D1."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os
import sys
from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def handle(self):
        try:
            super().handle()
        except (BrokenPipeError, ConnectionResetError):
            # Reloading a game can cancel an in-flight asset prefetch.
            pass

    def end_headers(self):
        self.send_header('Content-Security-Policy', "connect-src 'self'")
        super().end_headers()


# A v0.5 shelf, an active game and a bookmark whose old game was already evicted.
OLD = """()=>{
  const base={mode:'go',who:'snow',n:19,color:1,level:'1',two:false,dead:[],date:'2025/6/16 13:52:30'}
  const games=Array.from({length:64},(_,i)=>({...base,id:'old'+i,
    moves:[41,288,61,40,39,42,21,60,59,317],result:'黑中盘胜',winner:1,finished:true,status:'done',
    shore:{seen:[1,2,3,4,5,6,7,8,9,10],spoken:[],invasions:[],probes:[]}}))
  const p={...base,status:'play',finished:false}
  store('games',games)
  store('active',{...p,who:'gem',id:'active',moves:[60,288]})
  store('baixi03',{rounds:236,since:'2025-01-03',firstEnd:'2025-01-03',wind:true,name:'小眠',
    page:{...p,id:'evicted',moves:[60]},joseki:{recent:[],totals:{OneLow:4}}})
  store('gem04',{name:'二号',wind:true})
  store('setting',{...opt,who:'snow',mute:true,motion:false})
}"""

ADD = """async()=>{
  const base={n:9,mode:'go',color:1,level:'1',two:false,who:'snow',date:'2026/9/12 19:32:10'}
  for(let i=0;i<175;i++){
    const g=newGame({...base,n:19,id:'game'+i,who:i%2?'gem':'deep',two:i%3===0})
    for(const m of [60,288])apply(g,m)
    remember(pack(g))
  }
  remember(pack(newGame({...base,mode:'puzzle',pid:'d1',id:'puzzle'})))
  const g=newGame({...base,id:'ladder'})
  for(const m of Variations.examples.ladder)apply(g,m)
  for(const m of Chase.at(F,g,7)[0].line)apply(g,m)
  g.shore={seen:g.moves.map((x,j)=>j+1),spoken:[],invasions:[],probes:[]}
  g.result='黑中盘胜';g.winner=1;g.finished=true;g.status='done';Baixi.finish(g)
  remember(pack(g))
  const half=newGame({...base,id:'half'})
  for(const m of [0,80,1,-1,2,-1,3,-1,4,-1,5,-1,6,-1,7,-1,-1])apply(half,m)
  half.shore={seen:half.moves.map((x,j)=>j+1),spoken:[],invasions:[],probes:[]}
  Object.assign(half,{result:'白胜 0.5 目',status:'done',scoreDone:true,winner:2,finished:true})
  Baixi.finish(half);remember(pack(half))
  for(let i=0;i<3;i++){
    const cut=newGame({...base,id:'cut'+i})
    for(const m of [39,0,41,1,78,40])apply(cut,m)
    cut.shore={seen:[1,2,3,4,5,6],spoken:[],invasions:[],probes:[{ply:5,source:'browser',level:'1',visits:40,loss:true,top:false}]}
    Object.assign(cut,{result:'白中盘胜',winner:2,finished:true,status:'done'})
    Baixi.finish(cut);remember(pack(cut))
  }
  await Shelf.ready()
}"""


def page_of(browser,url,w,h,errors,init=None):
    mobile=w<900
    p=browser.new_page(viewport=dict(width=w,height=h),is_mobile=mobile,has_touch=mobile,accept_downloads=True)
    p.set_default_timeout(13000)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('request',lambda r:errors.append(r.url) if '/api/' in r.url or not r.url.startswith((url,'blob:','data:')) else None)
    if init:
        p.add_init_script(init)
    p.goto(url)
    p.evaluate("stopWarmup();opt.mute=true;opt.motion=false;")
    return p


def click(p,action):
    p.locator(f'[data-act="{action}"]:visible').first.click()
    if action.startswith('album:visit:'):
        p.wait_for_function('!sheet.open && screen==="review"')


def reload(p):
    p.reload()
    p.evaluate('stopWarmup();opt.mute=true;opt.motion=false;')
    p.evaluate('Shelf.ready()')


def capture(p,name):
    if len(sys.argv)>2:
        p.wait_for_timeout(350)
        p.screenshot(path=Path(sys.argv[2])/(name+'.png'))


def check_shelf(p):
    assert p.evaluate('''async()=>{
      const cards=await Shelf.all()
      return cards.length===244&&cards.at(-1).id==='old63'&&cards[0].id==='cut2'&&
        (await Shelf.get('old63')).moves.length===10&&read('games',[]).length===64&&
        cards.filter(c=>c.memory).length===69&&slot.id==='active'&&!Shelf.warn()
    }''')


def download(p):
    click(p,'album:travel')
    with p.expect_download() as result:
        click(p,'luggage:export')
    data=Path(result.value.path()).read_bytes()
    assert '备份已生成' in p.locator('#sheetTitle').inner_text()
    click(p,'close')
    return data


def souvenir(browser,p,errors,note):
    with p.expect_download() as result:
        click(p,'album:souvenir')
    doc=Path(result.value.path()).read_text(encoding='utf-8')
    assert '<img src=x' not in doc and '二号' not in doc
    reader=browser.new_page(viewport=dict(width=320,height=568),is_mobile=True,has_touch=True)
    reader.set_default_timeout(5000)
    reader.context.set_offline(True)
    reader.on('pageerror',lambda e:errors.append(str(e)))
    reader.on('request',lambda r:errors.append(r.url))
    reader.set_content(doc)
    # 69 full games, plus the lone surviving fragment from v0.5.
    assert reader.locator('#games option').count()==70
    assert reader.locator('#pages button').count()==3
    assert '小眠 与 白汐' in reader.locator('#names').inner_text()
    reader.locator('#pages button').nth(1).click()
    assert note in reader.locator('#comment').text_content() and not reader.locator('img').count()
    assert reader.locator('#seek').input_value()=='7'
    capture(reader,'album-offline')
    reader.locator('#prev').click()
    assert reader.locator('#seek').input_value()=='6' and not reader.locator('#comment').text_content()
    reader.locator('#next').click()
    assert reader.locator('#seek').input_value()=='7'
    # Drag to the capture and check that the pursued white stone disappeared.
    def pixel():
        return reader.locator('#board').evaluate("c=>Array.from(c.getContext('2d').getImageData(292,292,1,1).data)")
    before=pixel()
    reader.locator('#seek').evaluate("e=>{e.value=e.max;e.dispatchEvent(new Event('input'))}")
    assert reader.locator('#seek').input_value()=='29' and pixel()!=before
    reader.select_option('#games','69')
    assert reader.locator('#seek').input_value()=='1'
    assert reader.evaluate('document.documentElement.scrollWidth<=innerWidth')
    reader.close()


def source(browser,url,errors):
    p=page_of(browser,url,390,844,errors)
    click(p,'feedback')
    assert '不发送反馈' in p.locator('#sheetBody').inner_text()
    assert not p.locator('[data-act="sendFeedback"]').count()
    click(p,'close')
    p.evaluate(OLD);reload(p)
    assert p.evaluate('Shelf.all().then(c=>c.length)')==64
    assert p.evaluate("""async()=>{
      const r=await Shelf.get('old63')
      await remember({...r,moves:r.moves.slice(0,2),finished:false,status:'play'})
      return (await Shelf.get('old63')).moves.length===10&&(await Shelf.all()).at(-1).finished
    }""")
    p.evaluate(ADD);check_shelf(p);reload(p);check_shelf(p)
    click(p,'setup')
    p.wait_for_function("document.querySelector('#nextVisit')?.textContent.includes('小目')")
    capture(p,'album-return')
    click(p,'close')
    click(p,'records')
    p.select_option('#shelfScope','half')
    assert p.locator('.folioRow').count()==1
    click(p,'album:visit:0')
    assert p.evaluate("review.record.id==='half' && review.g.scoreDone")
    click(p,'leaveReview')
    p.select_option('#shelfScope','snow')
    p.fill('#shelfQuery','2025/6/16')
    assert '找到 64 盘' in p.locator('.countLine').inner_text()
    click(p,'album:page:1')
    click(p,'album:visit:0')
    assert p.evaluate("review.record.id==='old8'"),p.evaluate('review.record.id')
    click(p,'leaveReview')
    assert '2 / 8' in p.locator('.pageTurn').inner_text()
    click(p,'close')
    click(p,'tide:diary');click(p,'album:story')
    p.wait_for_selector('.folioCover')
    # This single move is the only remaining v0.5 copy. Editing its note
    # before keeping a newer game must preserve the fragment.
    click(p,'album:kept');click(p,'album:note:0')
    p.fill('#folioNote','老棋谱的第一手');click(p,'album:write:0')
    click(p,'album:story')
    body=p.locator('#sheetBody').inner_text()
    for text in ('241 盘','半目','追到了底','10 盘你先下了小目','旧棋册'):
        assert text in body,(text,body)
    capture(p,'album-story')
    p.select_option('#folioMonth','2025-06')
    click(p,'album:month')
    assert '当月 64 盘' in p.locator('.countLine').inner_text()
    click(p,'album:visit:0')
    assert p.evaluate("review.record.id==='old0'")
    click(p,'leaveReview');p.wait_for_selector('.countLine')
    click(p,'album:story')
    assert p.locator('#folioMonth').input_value()=='2025-06'
    click(p,'album:study')
    assert '3 盘' in p.locator('#sheetBody').inner_text()
    click(p,'album:story')
    p.locator('.folioRow',has_text='追到了底').click()
    p.wait_for_function('!sheet.open && screen==="review"')
    assert p.evaluate("review.record.id==='ladder' && review.idx===7")
    click(p,'reading:inspect')
    p.wait_for_selector('[data-act="reading:open:0"]')
    assert p.locator('.folioRow').count()==1
    click(p,'reading:open:0');click(p,'reading:end')
    assert '提 12 子' in p.locator('#studyCount').inner_text()
    assert '实战手顺' in p.locator('#studyKind').inner_text()
    click(p,'reading:locate')
    assert p.evaluate('review.idx===7 && review.record.moves.length===29 && slot.id==="active"')
    click(p,'tide:save');click(p,'album:note:0')
    note='留住 </script><img src=x onerror=alert(1)> & 这一步。'
    p.fill('#folioNote',note)
    click(p,'album:write:0')
    click(p,'fwd');click(p,'fwd');click(p,'tide:save');click(p,'close')
    click(p,'tide:save');click(p,'close');click(p,'leaveReview')
    p.wait_for_selector('.folioCover')
    click(p,'album:kept')
    assert p.locator('.paperMark').count()==3
    assert note in p.locator('#sheetBody').inner_text() and not p.locator('#sheetBody img').count()
    souvenir(browser,p,errors,note)
    click(p,'album:visit:2')
    assert p.evaluate("review.record.id==='evicted' && review.idx===1")
    assert not p.locator('[data-act="resumeRecord"]').count()
    click(p,'leaveReview');p.wait_for_selector('.paperMark')
    data=download(p)
    backup=json.loads(data)
    assert len(backup['games'])==244 and backup['active']['id']=='active'
    assert backup['books']['snow']['kept'][1]['note']==note
    assert backup['books']['snow']['kept'][2]['note']=='老棋谱的第一手'
    assert backup['books']['snow']['legacy']['id']=='evicted'
    assert backup['books']['snow']['legacy']['moves']==[60]
    assert 'setting' not in backup and 'h' not in backup['games'][0]
    click(p,'tide:diary');click(p,'album:story');p.wait_for_selector('.folioCover');click(p,'album:kept')
    click(p,'album:note:0');click(p,'album:remove:0');click(p,'album:drop:0')
    p.wait_for_selector('.paperMark')
    assert p.evaluate('Baixi.book().page.moves.length===7 && Baixi.marks(Baixi.book()).length===2')
    click(p,'close');click(p,'tide:diary');click(p,'tide:forget');click(p,'tide:clear')
    reload(p);check_shelf(p)
    click(p,'tide:diary');click(p,'album:story');p.wait_for_selector('.folioCover')
    assert '半目' not in p.locator('#sheetBody').inner_text()
    assert p.evaluate("Baixi.book('gem').name==='二号' && !Baixi.book().page && !Baixi.book().name")
    p.close()
    return data


def protection(browser,url,errors):
    # Do not ask for storage permission in CI. Simulate providers, including a
    # blocked origin, while checking the real controls and backup path.
    p=page_of(browser,url,390,844,errors)
    for answer in ['yes','no','blocked','missing','existing','late']:
        p.evaluate("""answer=>{
          window.attempts=0
          Object.defineProperty(navigator,'storage',{configurable:true,value:answer==='missing'?{}:{
            persisted:async()=>answer==='existing',
            persist:async()=>{
              attempts++
              if(answer==='blocked')throw Error('Storage unavailable')
              if(answer==='late')return new Promise(done=>window.settle=done)
              return answer==='yes'
            }
          }})
        }""",answer)
        click(p,'records');click(p,'album:travel')
        check=p.locator('#localProtection')
        check.wait_for()
        assert p.evaluate('attempts===0')
        if answer in ('existing','missing'):
            assert p.locator('[data-act="luggage:persist"]').count()==0
        else:
            click(p,'luggage:persist')
            assert p.evaluate('attempts===1')
        assert p.locator('[data-act="luggage:export"]').is_enabled()
        if answer=='no':
            assert '未批准' in check.inner_text()
        elif answer not in ('blocked','missing','late'):
            assert '已允许' in check.inner_text()
        elif answer!='late':
            assert '定期下载备份' in check.inner_text()
        click(p,'close')
        if answer=='late':
            p.evaluate("settle(true)")
            assert p.evaluate("!sheet.open")
    p.close()


def restore(browser,url,errors,backup):
    p=page_of(browser,url,1366,900,errors)
    def load(data):
        click(p,'records');click(p,'album:travel')
        p.set_input_files('#albumFile',dict(name='travel.json',mimeType='application/json',buffer=data))
    broken=json.loads(backup)
    broken['games'][-1]['moves'][1]=broken['games'][-1]['moves'][0]
    load(json.dumps(broken).encode())
    p.get_by_text('无法读取备份',exact=True).wait_for()
    assert p.evaluate("Shelf.all().then(c=>!c.length && !slot && !Baixi.book().name)")
    click(p,'close');load(backup)
    p.get_by_role('heading',name='确认恢复').wait_for()
    assert p.evaluate("Shelf.all().then(c=>c.length)") == 0
    # Stop while preparing the catalogue. Nothing should have been committed,
    # and the earlier dialog may not overwrite a newly opened one.
    p.evaluate("""()=>{
      const stop=new MutationObserver(()=>{
        if(!$('#travelProgress')?.textContent.includes('128 / 244'))return
        stop.disconnect();closeModal()
      })
      stop.observe(sheet,{subtree:true,childList:true})
    }""")
    click(p,'luggage:apply')
    p.wait_for_function('!sheet.open')
    load(backup)
    p.get_by_role('heading',name='确认恢复').wait_for()
    assert p.evaluate('Shelf.all().then(c=>!c.length&&!slot&&!Baixi.book().name)')
    # Closing while the single, non-cancellable transaction is running must
    # not leave the player wondering if a second restore is needed.
    p.evaluate("""()=>{
      const committing=new MutationObserver(()=>{
        if(!sheet.hasAttribute('aria-busy'))return
        committing.disconnect()
        const cancel=new Event('cancel',{cancelable:true})
        sheet.dispatchEvent(cancel);closeModal()
        window.held=sheet.open&&cancel.defaultPrevented&&sheet.querySelector('.dialogHead button').disabled
      })
      committing.observe(sheet,{attributes:true,attributeFilter:['aria-busy']})
    }""")
    click(p,'luggage:apply');p.get_by_text('恢复完成',exact=True).wait_for()
    assert p.evaluate("window.held&&!sheet.hasAttribute('aria-busy')&&!sheet.querySelector('.dialogHead button').disabled")
    reload(p)
    assert p.evaluate('''async()=> (await Shelf.all()).length===244&&slot?.id==='active'&&
       Baixi.marks(Baixi.book()).length===3&&Baixi.book().name==='小眠'&&
       Joseki.summary(Baixi.book())[0][1]===4 && !read('games',null)''')
    click(p,'tide:diary');click(p,'album:story');p.wait_for_selector('.folioCover')
    click(p,'album:kept');click(p,'album:visit:1')
    assert p.evaluate('review.idx===7&&review.record.moves.length===29')
    click(p,'leaveReview');p.wait_for_selector('.paperMark');click(p,'close')
    p.evaluate("Baixi.book().name='新落款';Baixi.replace('snow',Baixi.book())")
    load(backup)
    p.get_by_role('heading',name='确认恢复').wait_for()
    assert '跳过白汐' in p.inner_text('#sheetBody')
    click(p,'luggage:apply');p.get_by_text('恢复完成',exact=True).wait_for()
    assert p.evaluate("Shelf.all().then(c=>c.length===244&&slot.id==='active'&&Baixi.book().name==='新落款')")
    click(p,'close');click(p,'records')
    p.select_option('#shelfScope','open')
    click(p,'album:visit:0')
    assert p.evaluate("review.record.id==='game174'")
    click(p,'resumeRecord')
    assert p.evaluate("screen==='game'&&game.id==='game174'&&slot.id===game.id&&game.moves.length===2")
    assert p.evaluate("Shelf.get('active').then(a=>a.who==='gem'&&a.moves.length===2)")
    reload(p);click(p,'records')
    p.select_option('#shelfScope','open')
    click(p,'album:visit:0');click(p,'resumeRecord')
    assert p.evaluate("game.id==='active'&&game.moves.length===2&&comp()==='gem'")
    p.close()


def merge(browser,url,errors,backup):
    p=page_of(browser,url,1366,900,errors)
    data=json.loads(backup)
    one=next(r for r in data['games'] if r['id']=='ladder')
    # A local unfinished copy is shorter than both incoming bookmarks.
    # A different companion already has an unrelated journal with no era.
    p.evaluate("""async r=>{
      await remember({...r,moves:r.moves.slice(0,2),finished:false,status:'play',shore:undefined})
      Baixi.replace('gem',{rounds:4,firstEnd:'2026-01-01',name:'本机'})
    }""",one)
    data['active']=None
    data['games']=[one,dict(one,id='other-gem',who='gem',josekiRows=[dict(ply=1,group='response')])]
    click(p,'records');click(p,'album:travel')
    p.set_input_files('#albumFile',dict(name='mix.json',mimeType='application/json',buffer=json.dumps(data).encode()))
    p.get_by_role('heading',name='确认恢复').wait_for()
    assert '跳过白汐、双星' in p.inner_text('#sheetBody')
    click(p,'luggage:apply');p.get_by_text('恢复完成',exact=True).wait_for()
    assert p.evaluate("""async()=>{
      const b=Baixi.book('gem'),s=Keepsake.story(await Shelf.all(),'gem',b)
      const r=await Shelf.get('other-gem')
      return !Baixi.marks(Baixi.book('snow')).length&&b.name==='本机'&&s.rounds===4&&
        !s.list.length&&r.era.startsWith('archive-')&&!r.josekiRows
    }""")
    p.locator('#sheet [data-act="records"]').click()
    again=json.loads(download(p))
    assert len(again['games'])==2 and again['books']['gem']['name']=='本机'
    # A legacy empty book may be an explicit reset. Do not reclaim its
    # 64 existing records when an unrelated old book has no era either.
    p.evaluate(OLD);p.evaluate("store('baixi03',{})");reload(p)
    data['format']='StoneSide/album-1'
    data['books']=dict(snow=dict(name='迁移人',firstEnd='2025-07-15',rounds=1),gem={},deep={})
    data['games']=[dict(one,id='only',date='2025/07/15 10:00')]
    click(p,'records');click(p,'album:travel')
    p.set_input_files('#albumFile',dict(name='old.json',mimeType='application/json',buffer=json.dumps(data).encode()))
    click(p,'luggage:apply');p.get_by_text('恢复完成',exact=True).wait_for()
    reload(p)
    assert p.evaluate("""async()=>{
      const b=Baixi.book(),s=Keepsake.story(await Shelf.all(),'snow',b)
      return b.era.startsWith('restore-')&&s.since==='2025-07-15'&&s.rounds===1&&
        s.list.length===1&&s.list[0].id==='only'&&read('games').length===64
    }""")
    # Undoing the entire imported opening makes the next move truly the first.
    assert p.evaluate("""async()=>{
      goReplay(readSgf('(;SZ[19];B[dd];W[pp])'),'album',true);pickUp()
      $('#branchOpponent').value='gem';$('#nextLevel').value='1';takeOver(1)
      if(game.branch!==2)return false
      undo()
      if(game.moves.length||game.branch)return false
      apply(game,60);Baixi.move(game);dispatch('resign')
      return (await Shelf.all()).find(c=>c.id===game.id).memory.opening==='星位'
    }""")
    p.close()


def interrupted(browser,url,errors):
    # v0.5 fragment, full game and note. The source journal has no era.
    record = dict(id='retry',n=9,color=1,mode='go',who='snow',level='1',two=False,finished=True,
                  date='2025/01/04',moves=[4,60,7],shore=dict(seen=[1,2,3],probes=[]))
    fragment = dict(record,finished=False)
    note = dict(id='retry',n=9,ply=3,date=record['date'],point=7,note='自己的变化')
    book = dict(firstEnd='2025-01-04',rounds=1,page=fragment,kept=[note])
    data = dict(format='StoneSide/album-1',games=[record],active=None,books=dict(snow=book,gem={},deep={}))

    def load(p,source):
        click(p,'records');click(p,'album:travel')
        p.set_input_files('#albumFile',dict(name='old.json',mimeType='application/json',buffer=json.dumps(source).encode()))
        p.get_by_role('heading',name='确认恢复').wait_for()
        return p.inner_text('#sheetBody')

    for old in [False,True]:
        p=page_of(browser,url,1366,900,errors)
        if old:
            p.evaluate(OLD);p.evaluate("store('baixi03',{});store('active',null)");reload(p)
        p.evaluate("""()=>{
          const write=Storage.prototype.setItem
          Storage.prototype.setItem=function(k,v){
            if(k==='onemove.v1.baixi03')throw new DOMException('quota','QuotaExceededError')
            return write.call(this,k,v)
          }
        }""")
        assert '新增 1 盘' in load(p,data)
        click(p,'luggage:apply')
        p.get_by_text('部分资料未恢复',exact=True).wait_for()
        era=p.evaluate("Shelf.get('retry').then(r=>r.era)")
        assert era.startswith('restore-') and p.evaluate("Baixi.vacant('snow')")
        reload(p)
        assert '带回白汐' in load(p,data)
        click(p,'luggage:apply');p.get_by_text('恢复完成',exact=True).wait_for()
        reload(p)
        assert p.evaluate("""async era=>{
          const b=Baixi.book(),s=Keepsake.story(await Shelf.all(),'snow',b)
          return b.era===era&&s.first.id==='retry'&&s.rounds===1&&s.list.length===1&&b.kept[0].note==='自己的变化'
        }""",era)
        p.close()

    # A matching final point cannot identify a game. Check the intervening
    # moves for both a v0.5 page alone and a v0.6 page with its full record.
    p=page_of(browser,url,1366,900,errors)
    p.evaluate("async r=>{remember(r);await Shelf.ready()}",dict(record,moves=[4,61,7]))
    for source in [data,dict(data,games=[],books=dict(snow=dict(page=fragment),gem={},deep={}))]:
        assert '跳过白汐' in load(p,source)
        click(p,'luggage:apply');p.get_by_text('恢复完成',exact=True).wait_for()
        assert p.evaluate("Baixi.vacant('snow') && !sheet.hasAttribute('aria-busy')")
        click(p,'close')
    # A conflicting live continuation must never disappear while browsing.
    p.evaluate("r=>{slot=r;store('active',r)}",fragment)
    click(p,'records');p.wait_for_selector('#archiveList')
    assert p.evaluate("""async()=>slot.id!=='retry'&&slot.moves.join()==='4,60,7'&&
      read('active').id===slot.id&&(await Shelf.get('retry')).moves.join()==='4,61,7'""")
    again=json.loads(download(p))
    assert again['active']['moves']==[4,60,7] and again['games'][0]['moves']==[4,61,7]
    p.close()

    # Hold an import in one page and change the journal before it gets the
    # write lock. The plan may no longer commit to a non-empty destination.
    p=page_of(browser,url,1366,900,errors)
    assert '带回白汐' in load(p,data)
    p.evaluate("""()=>new Promise(ready=>{
      navigator.locks.request('onemove.v1.restore',()=>new Promise(release=>{
        window.unlock=release;ready(true)
      }))
    })""")
    click(p,'luggage:apply')
    p.wait_for_selector('#travelProgress')
    p.evaluate("store('baixi03',{name:'另一窗口'});unlock()")
    p.get_by_text('恢复没有完成',exact=True).wait_for()
    assert p.evaluate("Shelf.all().then(c=>!c.length&&read('baixi03').name==='另一窗口')")
    p.close()


def quota(browser,url,errors):
    # The normal storage limit is reached while playing, with IndexedDB available.
    p=page_of(browser,url,1366,900,errors)
    start="""()=>{
      const g=newGame({id:'space',n:9,mode:'go',color:1,two:true,level:'1'})
      for(const m of [20,60])apply(g,m)
      enter(g,'start2')
    }"""
    p.evaluate(start)
    assert p.evaluate("""async()=>{
      let size=0
      for(let n=8*1024*1024;n>=1;n=Math.floor(n/2))try{
        localStorage.setItem('test-cap','x'.repeat(size+n));size+=n
      }catch{}
      tryPoint(21);tryPoint(61);home()
      await Shelf.ready()
      return !saved&&slot.moves.length===4&&(await Shelf.get('space')).moves.length===4
    }""")
    click(p,'records')
    assert json.loads(download(p))['active']['moves']==[20,60,21,61]
    reload(p)
    assert p.evaluate("async()=> (await Shelf.get('space')).moves.length===4 && (!slot||slot.moves.length===4)")
    p.close()
    # If both writes fail during the finish, keep the last durable position.
    p=page_of(browser,url,1366,900,errors)
    p.evaluate(start)
    assert p.evaluate("""async()=>{
      const set=Storage.prototype.setItem,tx=IDBDatabase.prototype.transaction
      Storage.prototype.setItem=function(k,v){
        if(k.includes('archive.pending.'))throw new DOMException('full','QuotaExceededError')
        return set.call(this,k,v)
      }
      IDBDatabase.prototype.transaction=function(...a){
        if(a.includes('readwrite'))throw new DOMException('full','QuotaExceededError')
        return tx.apply(this,a)
      }
      dispatch('resign');await Shelf.ready()
      return Shelf.warn().includes('暂存')&&read('active').moves.length===2
    }""")
    click(p,'home');click(p,'records')
    assert json.loads(download(p))['games'][0]['finished']
    reload(p)
    assert p.evaluate("slot?.moves.join()==='20,60'")
    p.close()


def shared(browser,url,errors):
    ctx=browser.new_context(accept_downloads=True)
    def tab():
        p=ctx.new_page()
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(url)
        p.evaluate("stopWarmup();opt.mute=true;opt.motion=false;opt.quiet=true;Shelf.ready()")
        return p
    a=tab()
    a.evaluate("""()=>{
      const g=newGame({id:'shared',n:9,mode:'go',who:'snow',color:1,level:'1',two:false})
      enter(g,'startB')
      apply(g,40);Baixi.move(g);apply(g,10);Baixi.move(g,true);saveSlot()
    }""")
    second=tab()
    second.evaluate("resume(slot)")
    waiting=tab()
    a.evaluate("dispatch('resign');Shelf.ready()")
    waiting.wait_for_function('!slot')
    click(waiting,'records')
    snap=json.loads(download(waiting))
    assert not snap['active'] and snap['games'][0]['moves']==[40,10] and snap['games'][0]['finished']
    second.wait_for_function("Baixi.book().rounds===1 && game.id!=='shared'")
    assert second.evaluate("""async()=>{
      apply(game,33);Baixi.move(game);dispatch('resign');await Shelf.ready()
      const all=await Shelf.all(),old=await Shelf.get('shared'),branch=await Shelf.get(game.id)
      return all.length===2&&old.finished&&old.moves.length===2&&branch.finished&&branch.moves.length===3&&
        branch.memoryFrom===3&&Baixi.book().rounds===2&&all.find(c=>c.id===game.id).memory.first===3
    }""")
    # Ending one game must not hide a different tab's active game from export.
    a.evaluate("""()=>{
      enter(newGame({id:'third',n:9,mode:'go',color:1,two:true,level:'1'}),'start2')
      tryPoint(40)
    }""")
    waiting.wait_for_function("slot?.id==='third'&&slot.moves.length===1")
    waiting.evaluate("startCfg={n:9,mode:'go',color:1,two:true,level:'1'};begin();tryPoint(30)")
    assert a.evaluate("""async()=>{
      dispatch('resign');await Shelf.ready();home()
      return slot?.moves.join()==='30'&&read('active').id===slot.id&&(await Shelf.get('third')).finished
    }""")
    # A late undo in the old tab must not subtract joseki from a reset journal.
    start="""choice=>{
      startCfg={mode:'go',n:19,color:1,level:'1',two:false};begin()
      for(const i of [288,309,choice,72]){
        if(!apply(game,i).ok)throw Error('illegal')
        Baixi.move(game,game.moves.length%2===0)
        saveSlot()
      }
    }"""
    a.evaluate(start,311)
    b=tab()
    b.evaluate("Baixi.action('clear');closeModal()")
    b.evaluate(start,312)
    a.wait_for_function("Baixi.book('snow').joseki?.totals?.TwoLow===1")
    assert a.evaluate("""()=>{
      dispatch('undo')
      const totals=Baixi.book().joseki.totals
      return totals.TwoLow===1&&!totals.OneLow
    }""")
    ctx.close()


def fallback(browser,url,errors):
    denied="""Object.defineProperty(window,'indexedDB',{get(){throw new DOMException('blocked','SecurityError')}})"""
    p=page_of(browser,url,390,844,errors,denied)
    p.evaluate("""async()=>{
      for(let i=0;i<70;i++)await remember(pack(newGame({id:'pending'+i,mode:'go',n:9,two:true,color:1,level:'1'})))
    }""")
    reload(p)
    assert p.evaluate('Shelf.all().then(a=>a.length===70 && !!Shelf.warn())')
    click(p,'records')
    assert '受限' in p.locator('[role="alert"]').inner_text()
    click(p,'close')
    p.evaluate("""async()=>{
      Storage.prototype.setItem=()=>{throw new DOMException('full','QuotaExceededError')}
      await remember(pack(newGame({id:'temp',mode:'go',n:9,two:true,color:1,level:'1'})))
    }""")
    click(p,'records')
    assert '暂存' in p.locator('[role="alert"]').inner_text()
    assert len(json.loads(download(p))['games'])==71
    p.close()


def recheck(browser,url,errors):
    p=page_of(browser,url,320,568,errors)
    p.evaluate(OLD)
    p.evaluate("""()=>{
      const g=read('games')[0]
      store('active',{...g,id:'evictedActive',finished:false,status:'play'})
      store('baixi03',{})
    }""")
    reload(p)
    assert p.evaluate("""async()=>{
      resume(slot);dispatch('resign');await Shelf.ready()
      const s=Keepsake.story(await Shelf.all(),'snow',Baixi.book())
      return !s.rounds&&!s.list.length&&!s.days
    }""")
    p.evaluate("""async()=>{
      goReplay(await Shelf.get('old0'),'album',true);seek(9)
      window.jobs=[]
      work=async(k,d)=>{
        jobs.push(d.h.length-1)
        return {backend:'katago',visits:55,blackLead:d.h.length-10,choices:[{move:3,visits:27}]}
      }
    }""")
    for w,h in [(320,568),(568,320),(390,844),(1024,740),(1366,900)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.wait_for_function("""()=>{
          const bounds=$('.personalReview').getBoundingClientRect()
          return ['tide:save','tide:report'].every(k=>{
            const box=$('[data-act="'+k+'"]').getBoundingClientRect()
            return box.height>=24&&box.y>=bounds.y-1&&box.bottom<=bounds.bottom+1
          })&&$('#actions').getBoundingClientRect().bottom<=innerHeight
        }""",timeout=3500)
    click(p,'tide:report');click(p,'tide:check')
    assert p.locator('.metrics strong').all_text_contents()==['-1.0','0.0','1.0']
    assert p.evaluate("jobs.join()==='8,9,10'&&!review.record.shore.probes.length&&!Baixi.book().rounds")
    click(p,'tide:before')
    assert p.evaluate('review.try&&review.idx===8&&review.g.moves.length===8')
    click(p,'original')
    assert not p.locator('[data-act="tide:report"]').count()
    p.evaluate("""()=>{
      const r=review.record
      goReplay({...r,status:'count',finished:false},'album',true)
      seek(1)
    }""")
    assert p.evaluate("review.g.status==='play'&&!review.g.dead.length")
    click(p,'end')
    assert p.evaluate("review.g.status==='count'")
    p.close()


def lessons(browser,url,errors):
    p=page_of(browser,url,320,568,errors)
    click(p,'records');click(p,'reading:demo')
    for i,title in enumerate(('征子','引征','倒扑','接不归','黄莺扑蝶','两扳长一气')):
        click(p,'reading:open:'+str(i))
        assert title==p.locator('#sheetTitle').inner_text()
        assert '示例' in p.locator('#studyKind').inner_text()
        assert p.evaluate('sheet.scrollWidth<=sheet.clientWidth')
        if i==1:
            click(p,'reading:mode:without')
            assert '改为停手' in p.locator('#studyKind').inner_text()
        if i==2:
            click(p,'reading:play')
            p.wait_for_function("document.querySelector('#studySeek').value==='2'")
            assert '提' in p.locator('#studyCount').inner_text()
            assert p.locator('[aria-label="连续播放"]').count()==1
        else:
            click(p,'reading:end')
        if i==1:
            assert '提 12 子' in p.locator('#studyCount').inner_text()
            capture(p,'album-breaker')
        click(p,'reading:first')
        assert '起始局面' in p.locator('#studyCount').inner_text()
        click(p,'reading:list')
    click(p,'reading:return');p.wait_for_selector('#archiveList')
    assert p.evaluate('Shelf.all().then(a=>!a.length&&!slot&&!Baixi.book().rounds)')
    p.close()


if __name__=='__main__':
    files=partial(Static,directory=sys.argv[1])
    with ThreadingHTTPServer(('127.0.0.1',0),files) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever,daemon=True).start()
        url=f'http://127.0.0.1:{server.server_port}/'
        errors=[]
        b=pw.chromium.launch(executable_path=os.environ.get('STONESIDE_BROWSER'))
        data=source(b,url,errors)
        protection(b,url,errors)
        restore(b,url,errors,data)
        merge(b,url,errors,data)
        interrupted(b,url,errors)
        quota(b,url,errors)
        shared(b,url,errors)
        fallback(b,url,errors)
        recheck(b,url,errors)
        lessons(b,url,errors)
        b.close();server.shutdown()
        assert not errors,errors
        print('PASS: migration 64 to 244, 3 bookmarks, offline reader, erase, replay, local backup, new browser, conflicts, quota and denial')
