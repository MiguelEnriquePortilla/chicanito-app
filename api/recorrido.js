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
   return res.status(200).json(await summary(neon(process.env.DATABASE_URL)))
  }
  if(req.method!=='POST')return res.status(405).end()
  if(typeof req.body!=='string'||req.body.length>55)return res.status(400).end()
  const [id,step,...extra]=req.body.split(':')
  if(extra.length||!valid(id)||!Object.hasOwn(allowed,step)||req.headers.origin!==allowed[step])return res.status(403).end()
  await record(neon(process.env.DATABASE_URL),id,step)
  return res.status(204).end()
 }catch{return res.status(503).end()}
}
