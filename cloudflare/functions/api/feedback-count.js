// Narrow read permission for the owner's notifier. Never return submissions or contacts.
export async function onRequest({request,env}){
  const reply=(status,value={})=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}})
  if(request.method!=='POST')return reply(405)
  const key=request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
  if(!key)return reply(403)
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))
  const digest=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
  const params=new URL(request.url).searchParams
  const from=params.get('from'),until=params.get('until')
  if(![from,until].every(v=>/^20\d\d-\d\d-\d\d (08|20):00:00$/.test(v))||from>=until)return reply(400)
  try{
    const ok=await env.FEEDBACK.prepare('SELECT 1 FROM notifier WHERE digest=?').bind(digest).first()
    if(!ok)return reply(403)
    const row=await env.FEEDBACK.prepare('SELECT count(*) AS n FROM feedback WHERE received_at>=? AND received_at<?')
      .bind(from,until).first()
    return reply(200,{count:row.n})
  }catch{return reply(503)}
}
