const {contextFacts}=require('../shared/context.cjs')
const {contextualLine}=require('../baixi/context.cjs')
const home={phase:'welcome',playedTogether:true,daysAway:23}
const top={phase:'afterReply',analysis:'search',recent:Array.from({length:5},(_,i)=>({ply:71+i*2,top:true,visits:64,realChoice:true}))}
const examples=[
  ['久别重逢','选回白汐 · 离上次一起下棋 23 天。只认这位棋伴的实际对局。',home],
  ['两个人才懂的玩笑','重逢 · 之前一起看过「两百朵浪花」那段剧情。',{...home,sharedStory:'waves'}],
  ['棋还留着','重逢 · 确有可以继续的共同存档。和重逢问候只选一句。',{...home,resumableTogether:true,sharedStory:'waves'}],
  ['长考','落子后 · 前台连续思考 96 秒。思考中先安静，切到后台、开菜单或等引擎都不算。',{phase:'afterMove',activeSeconds:96,timerContinuous:true,visible:true}],
  ['连续下得准','白汐应手后 · 中盘连续 5 次有选择的落子都在落子前搜索的前三位。排除一本道，少夸几次。',top],
  ['局面突然变了','主动复盘 · 假设玩家一手损失约 7 目，后续复核仍差 5 目。对局中不泄露评价。',{phase:'review',analysis:'search',loss:7,confirmedLoss:5,reviewPoint:101}],
  ['今天更稳','局后 · 同设置过去 5 盘 200 个可比决策里有 12 次大幅损失，今天 50 次里仅 1 次。只说今天的表现。',{phase:'end',analysis:'search',sameSettings:true,pastGames:5,pastSamples:200,todaySamples:50,pastRate:12/200,todayRate:1/50}],
  ['证据不足','只有浏览器 Human SL 的落子概率，没有搜索评价。',{...top,analysis:'humanPolicy'}]
]
module.exports=examples.map(([title,why,x])=>({title,why,line:contextualLine(contextFacts(x),x)}))
