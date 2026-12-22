// This route only accepts submissions. Reading feedback requires the D1 console.
const origins=new Set(['https://stoneside.pages.dev','https://davidding16.github.io','http://127.0.0.1:18767'])
const topics=new Set(['棋力与棋风','棋伴与语音','使用问题','其他建议'])
export async function onRequest({request,env}){
  const origin=request.headers.get('Origin')
  const headers={'Cache-Control':'no-store','Vary':'Origin'}
  const reply=status=>Response.json({ok:status===200},{status,headers})
  if(!origins.has(origin))return reply(403)
  Object.assign(headers,{'Access-Control-Allow-Origin':origin,
    'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'})
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers})
  if(request.method!=='POST')return reply(405)
  if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json')return reply(415)
  const size=Number(request.headers.get('Content-Length'))
  if(!size||size>8192)return reply(413)
  let data
  try{data=await request.json()}catch{return reply(400)}
  if(!data||!topics.has(data.topic)||typeof data.message!=='string'||!data.message.trim()||
     data.message.length>1000||typeof data.contact!=='string'||data.contact.length>100||
     typeof data.id!=='string'||!/^[a-f0-9-]{36}$/.test(data.id)||
     typeof data.version!=='string'||!/^\d+\.\d+\.\d+$/.test(data.version)||data.version.length>20)return reply(400)
  try{
    // Cap anonymous bursts without storing network identifiers. Retried requests are idempotent.
    const result=await env.FEEDBACK.prepare(`INSERT INTO feedback (topic,message,contact,version,request_id)
      SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM feedback
        WHERE received_at >= datetime('now','+8 hours','-1 minute')) < 30
      ON CONFLICT(request_id) DO NOTHING`)
      .bind(data.topic,data.message.trim(),data.contact.trim(),data.version,data.id).run()
    if(!result.success)return reply(503)
    if(!result.meta.changes && !await env.FEEDBACK.prepare('SELECT 1 FROM feedback WHERE request_id=?').bind(data.id).first())return reply(429)
    return reply(200)
  }catch{return reply(503)}
}
