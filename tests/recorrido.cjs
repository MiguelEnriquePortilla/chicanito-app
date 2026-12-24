const assert=require('node:assert/strict')
const {record,summary}=require('../lib/recorrido.cjs')
const {PGlite}=require(process.argv[2]||'@electric-sql/pglite')
;(async()=>{
 const db=new PGlite()
 const sql=async(parts,...args)=>(await db.query(parts.reduce((s,t,i)=>s+(i?'$'+i:'')+t,''),args)).rows
 await sql`create table pedidos(id serial primary key,estado text)`
 assert.deepEqual(await summary(sql),{empty:true})
 const id=require('node:crypto').randomUUID()
 for(const step of ['click','llegada','carrito','carrito','checkout','whatsapp'])await record(sql,id,step)
 await sql`insert into pedidos(estado) values('pendiente'),('entregado')`
 await record(sql,id,'pedido',1)
 await record(sql,id,'pedido',2)
 await record(sql,id,'entregado')
 assert.deepEqual(await summary(sql),{clicks:1,arrivals:1,carts:1,checkouts:1,orders:1,whatsapp:1,pending:1,cancelled:0,delivered:0})
 await sql`update pedidos set estado='entregado' where id=1`
 assert.equal((await summary(sql)).delivered,1)
 await sql`update pedidos set estado='cancelado' where id=1`
 assert.equal((await summary(sql)).delivered,0)
 assert.equal((await summary(sql)).cancelled,1)
 await db.close()
 console.log('OK PostgreSQL: attribution, duplicate, pending, delivered, cancelled')
})().catch(e=>{console.error(e.message);process.exitCode=1})
