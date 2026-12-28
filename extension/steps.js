// The caller grants access to one application. Watch only real user navigation
// on that document; never click Next, consent, sign in, or navigate a form.
export function followSteps(url,owner,channel){
 if(location.href!==url)return {error:'Page changed.'}
 globalThis.__glideSteps?.abort()
 const controller=new AbortController()
 globalThis.__glideSteps=controller
 const fields=()=>[...document.querySelectorAll('input:not([type=hidden]),textarea,select,[role=combobox],[role=radiogroup],button[data-automation-id=selectWidget]')].filter(e=>e.getBoundingClientRect().width>1)
 document.addEventListener('click',event=>{
   if(!event.isTrusted)return
   const button=event.target.closest('button,[role=button],input[type=button],input[type=submit]')
   const label=(button?.innerText||button?.getAttribute('aria-label')||button?.value||'').trim()
   if(!/^(?:next(?: step)?|continue|save (?:and|&) continue)$/i.test(label))return
   const previous=fields()
   let attempts=0
   const interval=setInterval(()=>{
     if(location.href!==url||controller.signal.aborted||++attempts>20){clearInterval(interval);return}
     const current=fields()
     if(!current.length||!current.some(e=>!previous.includes(e))||previous.length&&!previous.some(e=>!current.includes(e)))return
     clearInterval(interval)
     setTimeout(()=>{
       if(location.href===url&&!controller.signal.aborted)chrome.runtime.sendMessage({kind:'step',owner,channel}).catch(()=>{})
     },350)
   },250)
 },{capture:true,signal:controller.signal})
 setTimeout(()=>controller.abort(),30*60*1000)
 return {watching:true}
}
