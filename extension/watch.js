// A bounded observer for a single tracked document. Sends transitions, never answers.
export function observeApplication(channel){
 const visible=e=>e.getBoundingClientRect().width>0&&e.checkVisibility({visibilityProperty:true,opacityProperty:true})
 function inspect(){
   const login=[...document.querySelectorAll('input[type=password],input[autocomplete=one-time-code],iframe[src*="captcha" i],.g-recaptcha,[data-sitekey]')].some(n=>visible(n)&&n.getBoundingClientRect().height>0&&!n.closest('.grecaptcha-badge'))
   const controls=[...document.querySelectorAll('input:not([type=hidden],[type=search],[type=password],[type=submit],[type=button]),textarea,select,[role=combobox],button[data-automation-id=selectWidget]')].filter(e=>visible(e)&&!e.closest('nav,footer,[role=search],form[role=search],form[action*="newsletter" i],form[action*="subscribe" i]'))
   const frame=[...document.querySelectorAll('iframe')].some(e=>visible(e)&&e.contentDocument?.querySelector('input,select,textarea'))
   const resume=/required\s*resume[\s\ue000-\uf8ff]*none submitted/i.test(document.body.innerText)
   const apply=[...document.querySelectorAll('button,a,[role=button]')].some(e=>visible(e)&&/^apply( now| manually| for this (job|position))?$/i.test(e.innerText.trim()))
   const ready=!login&&(frame||resume||controls.length>0&&(!apply||controls.length>1||controls[0].closest('form[action*="apply"]')))
   const signature=[location.href,login,frame,resume,apply,...controls.map(n=>[n.name,n.id,n.type,n.getAttribute('aria-invalid'),n.getAttribute('aria-label'),n.labels?.[0]?.innerText?.slice(0,90),n.options?.length])]
   return {ready:!!ready,login,signature:JSON.stringify(signature)}
 }
 globalThis.__glideWatch?.()
 let old=inspect(),timer
 const emit=(kind,destination)=>chrome.runtime.sendMessage({kind,channel,destination}).catch(()=>{})
 const observe=new MutationObserver(()=>{
   clearTimeout(timer)
   timer=setTimeout(()=>{
     const current=inspect()
     if(old.signature!==current.signature){old=current;emit('changed')}
   },420)
 })
 observe.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','disabled','aria-hidden','required','aria-invalid','style','class']})
 function click(e){
   const b=e.target.closest('button,a,[role=button],input[type=submit]')
   if(e.isTrusted&&b&&/^apply( now| manually| for this (job|position))?$/i.test((b.innerText||b.value||'').trim()))emit('apply',b.href?new URL(b.href).origin:null)
 }
 document.addEventListener('click',click,true)
 const expiry=setTimeout(()=>stop(),60*60*1000)
 function stop(){observe.disconnect();clearTimeout(timer);clearTimeout(expiry);document.removeEventListener('click',click,true)}
 globalThis.__glideWatch=stop
 return {ready:old.ready,login:old.login}
}
