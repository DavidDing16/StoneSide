// Inspect the shipped manifests, not just the role picker. The web bundle
// must contain only the current cast and resolvable, content-addressed assets.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const hash = require('node:crypto').createHash
const site = process.argv[2]
const page = fs.readFileSync(path.join(site,'index.html'),'utf8')
const art = JSON.parse(page.match(/const art=(.+);/)[1])
const voices = JSON.parse(page.match(/const voices=(.+);/)[1])
const samples = JSON.parse(page.match(/const voiceSamples=(.+);/)[1])
const cast = ['snow','gem','deep','yan','ye','zhou']
assert.deepEqual(Object.keys(voices),cast)
assert.deepEqual(samples,require('../assets/voice/pilots.json'))
assert.deepEqual(fs.readdirSync(path.join(site,'assets/voice')).sort(),[...cast,'baixi'].sort())
assert.deepEqual(fs.readdirSync(path.join(site,'assets/art')).sort(),
  Object.values(art).filter(p=>p.startsWith('assets/art/')).map(p=>path.basename(p)).sort())
assert(!page.includes('小眠'))
const drawings = new Set()
function check(file) {
  const contents = fs.readFileSync(path.join(site,file))
  assert(contents.length>200,file)
  assert.equal(hash('sha256').update(contents).digest('hex').slice(0,12),file.split('.').at(-2),file)
}
let recordings = 0
for (const role of cast) {
  const required = ['key','new','mini','good','retry'].map(prefix=>prefix+role)
  if (role==='snow')required.push('liveSnow','baixiStory')
  else required.push('live'+role,'arm'+role,'lid'+role,role+'Story')
  for (const key of required) {
    assert(art[key]?.startsWith('assets/art/'+key+'.'),key)
    check(art[key])
    const id = art[key].split('.')[1]
    assert(!drawings.has(id),key+' reuses an existing drawing')
    drawings.add(id)
  }
  const book=voices[role]
  assert.equal(Object.keys(book).length,205)
  for (const [cue,line] of Object.entries(book)) {
    assert.equal(line.length,3,role+'/'+cue)
    const group = role==='snow' && cue.startsWith('bx') ? 'baixi' : role
    assert(line[2].startsWith('assets/voice/'+group+'/'+cue+'.'),role+'/'+cue)
    check(line[2])
    recordings++
  }
}
assert.equal(recordings,1230)
const linked = Array.from(page.matchAll(/(?:href|src)="(assets\/(?:ui|i18n)\/[a-z]+\.[a-f0-9]{12}\.(?:css|js))"/g),m=>m[1])
assert.equal(new Set(linked).size,4)
linked.forEach(check)
const lesson=linked.find(p=>p.startsWith('assets/ui/lessons.'))
assert(fs.readFileSync(path.join(site,lesson),'utf8').includes('global.FullGo='))
assert(page.includes('<script id="short">') && page.includes('attachBayGo'))
assert(Buffer.byteLength(page)<500000)
console.log('PASS',drawings.size,'distinct role images, 1,230 lines,',recordings,'recordings and four UI resources')
