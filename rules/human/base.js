// Main model policy for rank calibration. No tree search. Use existing end checks.
function baseline(board,c,h,s,last){
  if(engine()!=='katago')throw Error('浏览器不支持基础模型')
  const ev=evaluate(board,c,h,new Map(),s,last)
  const prob=new Float64Array(362)
  for(const p of distribution(ev.moves,1))prob[p.move<0?361:p.move]=p.prior
  const pass=(ev.moves[0].move===-1||requestedEnd(board,h,last,ev))&&readyToScore(board,h,last,ev)
  return {prob,pass}
}
