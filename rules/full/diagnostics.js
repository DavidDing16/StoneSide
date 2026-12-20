const fs=require('node:fs')
const vm=require('node:vm')
const code=fs.readFileSync(process.env.FULLGO_FILE||'../fullgo.js','utf8').replace('const api={','const api={groups,staticFeatures,features,netWorker:()=>net,distribution,evaluate,score,deadFrom,')
const sandbox={Math,performance,atob}
vm.createContext(sandbox)
vm.runInContext(code,sandbox)
const G=module.exports=sandbox.FullGo
if (require.main===module){
  const [filename='matches-novice-final.json',game='0',start='30',end='35']=process.argv.slice(2)
  const d=JSON.parse(fs.readFileSync(filename,'utf8'))[Number(game)]
  const {n,b,w}=d.report,h=[G.empty(n)]
  G.engine()
  for(let k=0;k<Number(end);k++){
    const board=h.at(-1)
    const row=d.rows[k]
    if(k>=Number(start)){
      const cache=new Map(),c=1+k%2
      const {win,lead,moves,ownership}=G.evaluate(board,c,h,cache,0)
      const d=G.deadFrom(board,ownership), st=G.staticFeatures(board,cache),s=G.score(board,d)
      const name=i=>i<0?'P':G.coord(n,i)
      G.distribution(moves,1)
      console.log('move',k+1,'played',name(row.m),'winB',win.toFixed(3),'∆',lead.toFixed(2),'marked ∆',s.black-s.white,'dead',d.map(name).join(' '),'dame',s.owner.filter(x=>!x).length,'prior',moves.slice(0,4).map(m=>name(m.move)+' '+m.prior.toFixed(4)).join(' / '),'pass',moves.at(moves.findIndex(m=>m.move===-1)).prior.toFixed(6))
      if(k===Number(start))for(let y=0;y<n;y++)console.log([board,st.owner,s.owner,ownership].map((a,i)=>a.slice(n*y,n*y+n).map(x=>i===3?x.toFixed(1).padStart(5):'.XO'[x]).join('')).join('   '))
    }
    if(!row)break
    h.push(G.play(board,row.m,row.c,h).board)
  }
}
