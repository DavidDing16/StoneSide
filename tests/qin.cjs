// Run with a generated web directory to check the actual hashed tracks and gain settings.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path')
const site=path.resolve(process.argv[2]||'out/web-0.2/site')
const page=fs.readFileSync(path.join(site,'index.html'),'utf8').replaceAll('\r\n','\n')
const art=JSON.parse(page.split('const art=')[1].split(';\nconst voices=')[0])
for(const key of ['qin','bay','ko','years']){
  const file=art['bgm'+key]
  assert(file&&fs.statSync(path.join(site,file)).size>100000)
}
assert.deepEqual(fs.readFileSync(path.join(site,art.bgmqin)),fs.readFileSync(path.resolve(__dirname,'../assets/sound/qin.mp3')))
const script=page.split('<script id="game">')[1].split('</script>')[0]
assert(!script.includes("tune('bay')"))
assert.equal(script.match(/tune\('qin'\)/g).length,4)
const code=script.slice(script.indexOf('let opt={'),script.indexOf('function fx('))+
  script.slice(script.indexOf('function album()'),script.indexOf('function keyboard()'))
for(const settings of [{},{bgm:0},{bgm:40},{mute:true}]){
  const ctx={AbortController,art,read:(k,d)=>k==='setting'?settings:d,$:()=>null,btn:()=>'',icon:()=>'',modal:(title,body)=>ctx.body=body,
    window:{addEventListener(){}},Audio:class{paused=true;pause(){this.paused=true}play(){this.paused=false;return Promise.resolve()}}}
  const session=vm.runInNewContext(code+"\nawakened=true;tune('qin');({music,voice,opt,tune,album,volume})",ctx)
  const {music,voice,opt,tune,album,volume}=session
  assert.equal(music.volume,settings.mute?0:(settings.bgm??30)/100)
  assert.equal(voice.volume,settings.mute?0:.96);assert.equal(opt.fx,70)
  assert.equal(music.src,art.bgmqin);assert(music.loop)
  assert.equal(music.preload,'none')
  assert.equal(music.paused,!!settings.mute||settings.bgm===0)
  assert.equal(music.muted,music.paused)
  if(music.paused){
    opt.mute=false;opt.bgm=30;volume()
    assert(!music.paused&&!music.muted)
  }
  // Changing the voice volume must not undo a deliberate pause.
  music.paused=true;volume();assert(music.paused)
  music.currentTime=52;tune('qin');assert.equal(music.currentTime,52)
  album()
  for(const key of ['qin','bay','ko','years'])assert(ctx.body.includes('song:'+key))
  tune('bay');assert.equal(music.src,art.bgmbay)
}
console.log('Packaged music, album, default and saved levels, mute and track continuity passed')
