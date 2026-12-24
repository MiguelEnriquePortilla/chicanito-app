// Solo llega un identificador aleatorio del enlace aceptado en Very Sabrosito.
(() => {
 const key='very.order.v1'
 try{
  const match=location.hash.match(/^#vs=([a-f0-9-]{36})$/)
  if(match)history.replaceState(null,'',location.pathname+location.search)
  if(navigator.globalPrivacyControl||navigator.doNotTrack==='1')return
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
