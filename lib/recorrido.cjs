const valid = id => typeof id === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id)
const allowed = {click:'https://verysabrosito.chicanito.app', llegada:'https://www.chicanito.app', carrito:'https://www.chicanito.app', checkout:'https://www.chicanito.app', whatsapp:'https://www.chicanito.app'}
async function prepare(sql){
 await sql`CREATE TABLE IF NOT EXISTS fudi_social_funnel (
   journey uuid NOT NULL, step text NOT NULL, at_time timestamptz NOT NULL DEFAULT now(),
   pedido_id bigint, PRIMARY KEY (journey,step)
 )`
}
async function record(sql,id,step,order=null){
 if(!valid(id)||!(order ? ['pedido','directo'].includes(step) : Object.hasOwn(allowed,step)))return
 const insert=()=>sql`INSERT INTO fudi_social_funnel (journey,step,pedido_id) VALUES (${id},${step},${order}) ON CONFLICT DO NOTHING`
 try{await insert()}catch(err){
  if(err.code!=='42P01')throw err
  await prepare(sql)
  await insert()
 }
 if(step==='click'||step==='directo')await sql`DELETE FROM fudi_social_funnel WHERE at_time < now() - interval '35 days'`
}
async function summary(sql){
 const [exists]=await sql`SELECT to_regclass('fudi_social_funnel') AS events, to_regclass('pedidos') AS orders`
 if(!exists.events)return {empty:true}
 if(!exists.orders)throw Error('orders')
 const [counts]=await sql`WITH journeys AS (
  SELECT e.journey,
   bool_or(e.step='llegada') AS arrived, bool_or(e.step='carrito') AS cart,
   bool_or(e.step='checkout') AS checkout, bool_or(e.step='whatsapp') AS wa,
   max(e.pedido_id) AS order_id
  FROM fudi_social_funnel e
  WHERE e.at_time >= now() - interval '30 days'
  GROUP BY e.journey HAVING bool_or(e.step='click')
 )
 SELECT count(*)::int AS clicks, count(*) FILTER(WHERE arrived)::int AS arrivals,
 count(*) FILTER(WHERE cart)::int AS carts,count(*) FILTER(WHERE checkout)::int AS checkouts,
 count(p.id)::int AS orders, count(*) FILTER(WHERE wa)::int AS whatsapp,
 count(*) FILTER(WHERE p.estado='entregado')::int AS delivered,
 count(*) FILTER(WHERE p.estado='cancelado')::int AS cancelled,
 count(*) FILTER(WHERE p.estado='pendiente')::int AS pending
 FROM journeys j LEFT JOIN pedidos p ON p.id=j.order_id`
 const sales=await sql`WITH entregas AS (
  SELECT p.creado_en, p.total, CASE
    WHEN EXISTS (SELECT 1 FROM fudi_social_funnel e
      JOIN fudi_social_funnel c ON c.journey=e.journey AND c.step='click'
      WHERE e.pedido_id=p.id AND e.step='pedido'
        AND c.at_time BETWEEN p.creado_en - interval '2 hours' AND p.creado_en) THEN 'very'
    WHEN EXISTS (SELECT 1 FROM fudi_social_funnel e WHERE e.pedido_id=p.id AND e.step='directo') THEN 'direct'
    ELSE 'unknown' END AS source
  FROM pedidos p WHERE p.estado='entregado' AND p.creado_en BETWEEN now()-interval '30 days' AND now()
 )
 SELECT source, count(*)::int AS n,
  CASE WHEN count(total)=count(*) THEN round(sum(total)*100)::bigint::text END AS cents,
  count(*) FILTER (WHERE creado_en>=date_trunc('day',now(),'America/Mexico_City'))::int AS today,
  CASE WHEN NOT bool_or(total IS NULL AND creado_en>=date_trunc('day',now(),'America/Mexico_City'))
    THEN round(coalesce(sum(total) FILTER (WHERE creado_en>=date_trunc('day',now(),'America/Mexico_City')),0)*100)::bigint::text END AS daycents
 FROM entregas GROUP BY source`
 return {...counts,sales}
}
module.exports={valid,allowed,record,summary}
