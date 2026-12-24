const {neon}=require('@neondatabase/serverless')
const {timingSafeEqual}=require('node:crypto')
const {valid,allowed,record,summary}=require('../lib/recorrido.cjs')
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','private, no-store')
 const key=process.env.FUDI_FUNNEL_READ
 if(!key||!process.env.DATABASE_URL)return res.status(503).end()
 try{
  if(req.method==='GET'){
   const auth=Buffer.from(req.headers.authorization||'')
   const expected=Buffer.from('Bearer '+key)
   if(auth.length!==expected.length||!timingSafeEqual(auth,expected))return res.status(401).end()
   const sql=neon(process.env.DATABASE_URL)
   if(req.query?.poster==='1'){
    const orders=await sql`SELECT p.id,p.folio_web AS folio,p.estado AS state,
  floor(extract(epoch from p.creado_en)*1000)::float8 AS at,
  to_char(p.creado_en at time zone 'America/Mexico_City','YYYY-MM-DD') AS day,
  round(p.total*100)::int AS cents,
  coalesce(lower(p.notas) ~ 'agregar 500g de pur[ée] de papa',false) AS "extraPure",
  (SELECT jsonb_agg(jsonb_build_array(left(i->>'refId',60),i->'cantidad',i->'precioUnitario'))
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p.items)='array' THEN p.items ELSE '[]'::jsonb END) i) AS items
 FROM public.pedidos p
 WHERE p.creado_en BETWEEN now()-interval '30 days' AND now()
  AND p.estado IN ('pendiente','entregado') ORDER BY p.id DESC`
    const cuts=await sql`SELECT to_char(dia,'YYYY-MM-DD') AS day, consultado AS checked, tickets
      FROM public.fudi_poster_cortes WHERE dia >= (now() AT TIME ZONE 'America/Mexico_City')::date - 30`
    return res.status(200).json({orders,cuts})
   }
   return res.status(200).json(await summary(sql))
  }
  if(req.method!=='POST')return res.status(405).end()
  if(typeof req.body!=='string'||req.body.length>55)return res.status(400).end()
  const [id,step,...extra]=req.body.split(':')
  if(extra.length||!valid(id)||!Object.hasOwn(allowed,step)||req.headers.origin!==allowed[step])return res.status(403).end()
  await record(neon(process.env.DATABASE_URL),id,step)
  return res.status(204).end()
 }catch{return res.status(503).end()}
}
