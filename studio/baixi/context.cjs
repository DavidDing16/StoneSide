// One reaction at most. Lines for discussion only.
function contextualLine(keys,x){
  if(x.quiet||x.busy||x.spokeRecently||x.alreadyUsed)return ''
  const has=k=>keys.includes(k)
  if(has('saved'))return '你来啦。上回那盘棋我还留着呢。接着下，还是开一盘新的？'
  if(has('waves'))return '你来啦。……这回我没数浪花。真的。'
  if(has('return'))return '好久不见。今天，陪我多下一盘吧？'
  if(has('swing'))return '有一手我想跟你再摆摆。就这儿，咱们换个下法试试？'
  if(has('streak'))return '连着这几手，都让你走到了。看来我得多想一层了。'
  if(has('fewerSwings'))return '今天你下得真稳。以前偶尔还能捡点便宜，今天可难了。'
  if(has('longThink'))return '嗯……原来你在想这儿。'
  return ''
}
module.exports={contextualLine}
