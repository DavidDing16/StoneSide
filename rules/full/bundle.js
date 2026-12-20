// Run after building fast.wasm, simd.wasm and weights.bin.
const fs=require('node:fs')
const text=name=>fs.readFileSync(name,'utf8')
const data=name=>fs.readFileSync(name).toString('base64')
const source=['rules','fallback','network','search','tactics','end'].map(id=>text(id+'.js')).join('\n')
const js=source.replace('@@FAST@@',data('fast.wasm')).replace('@@SIMD@@',data('simd.wasm')).replace('@@WEIGHTS@@',data('weights.bin'))
if(js.includes('</script'))throw Error('cannot inline')
const out=process.argv[2]||'../fullgo.js'
fs.writeFileSync(out,js)
console.log(out,Buffer.byteLength(js))
