// Individual mode follows a trusted navigation click on the same application.
// No button activation, redirects, account actions or submissions here.
export function followSteps(url,owner,channel){
 if(location.href!==url)return {error:'Page changed.'}
 globalThis.__glideSteps?.abort()
 const controller=globalThis.__glideSteps=new AbortController()
 let timer,deadline,observer
 const stop=()=>{clearTimeout(timer);clearTimeout(deadline);observer?.disconnect()}
 controller.signal.addEventListener('abort',stop,{once:true})
 const fields=()=>new Map([...document.querySelectorAll('input:not([type=hidden],[type=password],[type=submit],[type=button]),textarea,select,[role=combobox],[role=radiogroup],button[data-automation-id=selectWidget],button[aria-haspopup=listbox]')]
   .filter(e=>!e.disabled&&!e.closest('nav,footer,[hidden],[inert],[aria-hidden=true]')&&e.getBoundingClientRect().width>1)
   .map(e=>[e,[e.name,e.id,e.labels?.[0]?.innerText,e.getAttribute('aria-label'),e.placeholder].join('|')]))
 document.addEventListener('click',event=>{
   if(!event.isTrusted)return
   const button=event.target.closest('button,[role=button],input[type=button],input[type=submit]')
   if(!button||button.disabled)return
   const label=(button.innerText||button.getAttribute('aria-label')||button.value||'').trim()
   const action=[label,button.getAttribute('aria-label'),button.getAttribute('data-action')].join(' ')
   if(/submit|certif|agree|consent|finish|send.?application/i.test(action)){stop();return}
   if(!/^(?:next(?: step| page| section)?|continue(?: to (?:next step|review|application))?|save (?:and|&) (?:continue|next)|review(?: application)?|proceed(?: to review)?)$/i.test(label))return
   stop()
   const previous=fields()
   const inspect=()=>{
     if(location.href!==url||controller.signal.aborted||globalThis.__glideOwner)return stop()
     if(document.querySelector('form [aria-busy=true]'))return
     if(![...fields()].some(([node,key])=>previous.get(node)!==key))return
     stop()
     chrome.runtime.sendMessage({kind:'step',owner,channel}).catch(()=>{})
   }
   observer=new MutationObserver(()=>{
     if(timer)return
     timer=setTimeout(()=>{timer=null;inspect()},330)
   })
   timer=null
   observer.observe(document,{subtree:true,childList:true,attributes:true,characterData:true,attributeFilter:['hidden','disabled','aria-hidden','aria-busy','aria-label','class','style','name','placeholder']})
   deadline=setTimeout(stop,30000)
 },{capture:true,signal:controller.signal})
 setTimeout(()=>controller.abort(),30*60*1000)
 return {watching:true}
}
