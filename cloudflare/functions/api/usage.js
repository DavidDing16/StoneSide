const sites=new Map([['https://stoneside.pages.dev','Cloudflare'],['https://davidding16.github.io','GitHub']])
export async function onRequest({request,env}){
  const origin=request.headers.get('Origin'),site=sites.get(origin)
  const reply=status=>new Response(null,{status,headers:{'Cache-Control':'no-store','Vary':'Origin',
    ...(site?{'Access-Control-Allow-Origin':origin}:{})}})
  if(!site)return reply(403)
  if(request.method!=='POST')return reply(405)
  if(!request.headers.get('Content-Type')?.startsWith('text/plain'))return reply(415)
  const size=Number(request.headers.get('Content-Length'))
  if(!size||size>256)return reply(413)
  let d
  try{d=await request.json()}catch{return reply(400)}
  const day=t=>new Date(t+28800000).toISOString().slice(0,10)
  const now=Date.now()
  if(!d||Object.keys(d).length!==5||![day(now),day(now-86400000)].includes(d.day)||
    ![0,1].includes(d.opens)||![0,1].includes(d.games)||
    ![d.visible,d.playing].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=126000)||
    d.playing>d.visible||!(d.opens||d.games||d.visible))return reply(400)
  try{
    const res=await env.FEEDBACK.prepare(`INSERT INTO daily_usage(day,site,opens,games,visible_ms,playing_ms)
      VALUES(?,?,?,?,?,?) ON CONFLICT(day,site) DO UPDATE SET
        opens=opens+excluded.opens,games=games+excluded.games,
        visible_ms=visible_ms+excluded.visible_ms,playing_ms=playing_ms+excluded.playing_ms`)
      .bind(d.day,site,d.opens,d.games,d.visible,d.playing).run()
    return reply(res.success?204:503)
  }catch{return reply(503)}
}
