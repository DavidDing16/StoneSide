// Reproduce a failed media URL without relying on a specific host's codecs.
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const source=fs.readFileSync(path.join(__dirname,'../web/stage.js'),'utf8')
const script=source.slice(source.indexOf('const recordings='),source.indexOf('let tuneTarget='))
const media='assets/voice/zhou/right1.test.mp3'
const calls=[],blobs=new Set()
const ctx=vm.createContext({
  AbortController,
  URL:{
    createObjectURL(bytes){blobs.add(bytes);return bytes},
    revokeObjectURL(url){blobs.delete(url)}
  },
  async fetch(url,{signal}){
    calls.push({url,signal})
    return {ok:true,blob:async()=> 'blob:'+url}
  }
})
vm.runInContext(script,ctx)

async function run(){
  let finished=0
  const done=()=>finished++
  const player={
    fail:'NotSupportedError',
    async play(){
      if(this.fail&&!this.src.startsWith('blob:'))throw {name:this.fail}
      this.playing=this.src
    },
    pause(){this.playing=null}
  }
  for(const failure of ['AbortError','NotAllowedError']){
    player.fail=failure
    await ctx.playRecording(player,media,done)
  }
  player.fail='NotSupportedError'
  await ctx.playRecording(player,'data:audio/mpeg;base64,AA==',done)
  assert.equal(finished,3)
  assert.equal(calls.length,0)
  await ctx.playRecording(player,media,done)
  assert.equal(player.playing,'blob:'+media)
  assert.equal(blobs.size,1)
  player.onended()
  assert.equal(blobs.size,0)
  assert.equal(finished,4)

  // Pausing a decoded track keeps the URL and current position until it is replaced.
  const track='assets/sound/qin.test.mp3'
  ctx.loadRecording(player,track)
  await ctx.playRecording(player)
  assert.equal(player.playing,'blob:'+track)
  player.currentTime=52
  ctx.pauseRecording(player)
  assert.equal(player.playing,null)
  await ctx.playRecording(player)
  assert.equal(player.playing,'blob:'+track)
  assert.equal(player.currentTime,52)
  assert.equal(calls.length,2)
  ctx.stopRecording(player)
  assert.equal(blobs.size,0)

  // The Linux media pipeline may stall on the URL without settling play().
  // For its "maybe" MP3 support, no direct HTTP media load should be started.
  ctx.navigator={platform:'Linux x86_64'}
  ctx.FileReader=class{
    readAsDataURL(){this.result='data:audio/mpeg;base64,AA==';this.onload()}
  }
  player.fail=null
  player.canPlayType=()=>'maybe'
  player.removeAttribute=()=>{player.src=''}
  player.load=()=>{}
  await ctx.playRecording(player,media)
  assert.equal(player.playing,'blob:'+media)
  await ctx.playRecording(player,track)
  assert.equal(blobs.size,0)
  assert.match(player.playing,/^data:audio\/mpeg/)
  ctx.stopRecording(player)
  delete player.canPlayType
  player.fail='NotSupportedError'

  // A slow answer arrives after the teacher changes. It cannot start the
  // old line, stop the new line, or reset the music volume.
  let release,signal
  ctx.fetch=(_,opt)=>new Promise(resolve=>{signal=opt.signal;release=resolve})
  const slow=ctx.playRecording(player,media,done)
  await new Promise(setImmediate)
  ctx.stopRecording(player)
  assert.ok(signal.aborted)
  player.fail=null
  const other='assets/voice/ye/hello.test.mp3'
  await ctx.playRecording(player,other,done)
  release({ok:true,blob:async()=>'blob:late'})
  await slow
  assert.equal(player.playing,other)
  assert.equal(blobs.size,0)
  assert.equal(finished,4)
  player.onerror()
  assert.equal(finished,5)
  assert.equal(player.playing,null)
  console.log('PASS clip fallback, autoplay denial, interrupted requests, cleanup and normal playback')
}
run().catch(e=>{console.error(e);process.exitCode=1})
