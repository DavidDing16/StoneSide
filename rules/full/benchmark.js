const fs=require('node:fs')
for (const filename of ['fast','simd']){
  const bytes=fs.readFileSync(filename+'.wasm')
  if (!WebAssembly.validate(bytes)){console.log(filename,'unavailable');continue}
  const w=fs.readFileSync('weights.bin')
  const start=performance.now()
  const engine=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports
  const f=(where,size)=>new Float32Array(engine.memory.buffer,engine[where](),size)
  new Uint8Array(engine.memory.buffer,engine.model(),w.byteLength).set(w)
  if (engine.setup()*2!==w.byteLength)throw Error('incorrect model size')
  const input=f('input',361*22), globals=f('globals',19)
  const val=f('value',7), logits=f('logits',362), own=f('area',361)
  console.log(filename,'setup ms',performance.now()-start,'memory',engine.memory.buffer.byteLength)
  for(const n of [9,13,19]){
    input.fill(0)
    for(let i=0;i<n*n;i++) input[i*22]=1
    globals[5]=-7.5/20; globals[6]=1; globals[7]=.5; globals[18]=-.5
    const t0=performance.now()
    if(engine.run(n)!==120679) throw Error('dense weights')
    const dt=performance.now()-t0
    let p=Array.from(logits.slice(0,n*n+1)).map(x=>Math.exp(x)),sum=p.reduce((a,b)=>a+b,0)
    console.log(n,'first ms',dt.toFixed(3),'v',Array.from(val,v=>v.toFixed(3)).join(' '),'p',Math.max(...p)/sum)
    for(let y=0;y<n;y++) console.log(p.slice(y*n,y*n+n).map(x=>(100*x/sum).toFixed(1).padStart(4)).join(' '))
    let seeds=1797
    for(let i=0;i<n*n;i++) {
      seeds=(Math.imul(1664525,seeds)+1013904223)>>>0
      if(seeds%4<2){
        const c=1+seeds%2
        input[i*22+c]=1;input[i*22+3+(seeds>>6&3)]=1;input[i*22+17+c]=1
      }
    }
    const times=[]
    for(let i=0;i<10;i++){
      const t=performance.now()
      engine.run(n)
      times.push(+(performance.now()-t).toFixed(1))
    }
    console.log('ms',times.join(' '))
    if(process.argv.includes('--write'))fs.writeFileSync('check-'+filename+n+'.bin',Buffer.concat([input,globals,val,logits,own].map(arr=>Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength))))
  }
}
