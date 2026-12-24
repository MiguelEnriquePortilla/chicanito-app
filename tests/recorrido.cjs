const assert=require('node:assert/strict')
const {record,summary}=require('../lib/recorrido.cjs')
const {PGlite}=require(process.argv[2]||'@electric-sql/pglite')
;(async()=>{
 const db=new PGlite()
 const sql=async(parts,...args)=>(await db.query(parts.reduce((s,t,i)=>s+(i?'$'+i:'')+t,''),args)).rows
 await sql`create table pedidos(id serial primary key,estado text,total numeric default 249.50,creado_en timestamptz default now())`
 assert.deepEqual(await summary(sql),{empty:true})
 const id=require('node:crypto').randomUUID()
 for(const step of ['click','llegada','carrito','carrito','checkout','whatsapp'])await record(sql,id,step)
 await sql`insert into pedidos(estado) values('pendiente'),('entregado')`
 await record(sql,id,'pedido',1)
 await record(sql,id,'pedido',2)
 await record(sql,id,'entregado')
 const {sales,...metrics}=await summary(sql)
 assert.equal(sales[0].source,'unknown')
 assert.deepEqual(metrics,{clicks:1,arrivals:1,carts:1,checkouts:1,orders:1,whatsapp:1,pending:1,cancelled:0,delivered:0})
 await sql`update pedidos set estado='entregado' where id=1`
 assert.equal((await summary(sql)).delivered,1)
 await sql`update pedidos set estado='cancelado' where id=1`
 assert.equal((await summary(sql)).delivered,0)
 assert.equal((await summary(sql)).cancelled,1)
 await record(sql,require('node:crypto').randomUUID(),'directo',2)
 await sql`insert into pedidos(estado,total,creado_en) values('entregado',109.25,now()-interval '2 days'),('entregado',200,now()-interval '31 days')`
 await sql`update pedidos set estado='entregado' where id=1`
 const data=(await summary(sql)).sales
 assert.equal(data.length,3)
 for(const row of data){
  assert.equal(row.n,1)
  assert.equal(row.cents,row.source==='unknown'?'10925':'24950')
  assert.equal(row.today,row.source==='unknown'?0:1)
 }
 await sql`update pedidos set estado='cancelado' where id=2`
 assert.equal((await summary(sql)).sales.some(x=>x.source==='direct'),false)
 await db.close()
 console.log('OK PostgreSQL: attribution, duplicate, pending, delivered, cancelled')
})().catch(e=>{console.error(e.message);process.exitCode=1})
