const api={empty,coord,play,group,score,legal,ai,estimate,analyze,engine,tactics}
global.FullGo=Object.freeze(api)
if(typeof module!=='undefined'&&module.exports) module.exports=api
})(globalThis)
