// Solo llega un identificador aleatorio del enlace aceptado en Very Sabrosito.
(() => {
 const key='very.order.v1'
 try{
  const match=location.hash.match(/^#vs=([a-f0-9-]{36})$/)
  if(match)history.replaceState(null,'',location.pathname+location.search)
  const directKey='order.direct.until'
  const entry=location.pathname==='/'||location.pathname==='/index.html'
  const external=document.referrer && new URL(document.referrer).origin!==location.origin
  if(match||external||navigator.globalPrivacyControl||navigator.doNotTrack==='1'){
   sessionStorage.removeItem(directKey)
   sessionStorage.removeItem(key)
  }else if(entry&&!document.referrer&&(performance.getEntriesByType('navigation')[0]?.type==='navigate'||(!sessionStorage.getItem(key)&&!sessionStorage.getItem(directKey)))){
   sessionStorage.removeItem(key)
   sessionStorage.removeItem(directKey)
   if(!location.search&&!location.hash)sessionStorage.setItem(directKey,String(Date.now()+7200000))
  }
  if(navigator.globalPrivacyControl||navigator.doNotTrack==='1')return
  const directUntil=Number(sessionStorage.getItem(directKey))
  window.directEntry=()=>directUntil>Date.now()
  if(match)sessionStorage.setItem(key,JSON.stringify({id:match[1],until:Date.now()+7200000}))
  const flow=JSON.parse(sessionStorage.getItem(key)||'null')
  if(!flow||flow.until<=Date.now())return
  window.veryJourney={
   get id(){return flow.until>Date.now()?flow.id:null},
   event(step){
    try{
     if(!this.id)return
     fetch('/api/recorrido',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',body:this.id+':'+step,keepalive:true}).catch(()=>{})
     if(step==='whatsapp'){sessionStorage.removeItem(key);flow.until=0}
    }catch{}
   }
  }
  if(match)window.veryJourney.event('llegada')
 }catch{}
})()
