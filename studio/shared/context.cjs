// Offline fixtures supply this metadata. Missing or incompatible evidence stays silent.
function contextFacts(x){
  const keys=[]
  if(x.phase==='welcome'&&x.daysAway>=14&&x.playedTogether){
    keys.push('return')
    if(x.sharedStory==='waves')keys.push('waves')
    if(x.resumableTogether)keys.push('saved')
  }
  if(x.phase==='afterMove'&&x.activeSeconds>=90&&x.timerContinuous&&x.visible)
    keys.push('longThink')
  if(x.analysis==='search'){
    if(x.phase==='review'&&x.loss>=5&&x.confirmedLoss>=4&&x.reviewPoint)keys.push('swing')
    if(x.phase==='afterReply'&&x.recent?.length>=5&&x.recent.slice(-5).every(
      r=>r.top===true&&r.realChoice&&r.visits>=48&&r.ply>30))keys.push('streak')
    if(x.phase==='end'&&x.sameSettings&&x.pastGames>=5&&x.todaySamples>=30&&x.pastSamples>=150&&
      x.pastRate>0&&x.todayRate>=0&&x.todayRate<=x.pastRate*.5)keys.push('fewerSwings')
  }
  return keys
}
module.exports={contextFacts}
