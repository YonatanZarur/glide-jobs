// Runs in the extension's isolated world. Share the same gate with scan and navigation.
export function observeApplication(channel,learnBasics=false){
 if(!document.documentElement)return {installed:false}
 const visible=e=>!e.closest('[hidden],[inert],[aria-hidden="true"]')&&e.getBoundingClientRect().width>0&&e.checkVisibility({visibilityProperty:true,opacityProperty:true})
 const auth='input[type=password],input[autocomplete=one-time-code]'
 const excluded='nav,footer,[role=search],form[action*="newsletter" i],form[action*="subscribe" i]'
 const applicant='input:not([type=hidden],[type=search],[type=password],[autocomplete=one-time-code],[type=submit],[type=button]),textarea,select,[role=combobox],button[data-automation-id=selectWidget],[role=group][aria-label] button'
 function gate(){
   const roots=[document]
   for(const root of roots){
     for(const el of root.querySelectorAll('*')){
       if(el.shadowRoot)roots.push(el.shadowRoot)
       if(el.tagName==='IFRAME'&&visible(el)&&el.contentDocument?.body)roots.push(el.contentDocument)
     }
   }
   const all=selector=>roots.flatMap(root=>[...root.querySelectorAll(selector)])
   const active=n=>visible(n)&&!n.disabled&&n.getBoundingClientRect().height>0
   const challenge=all('iframe[src*="captcha" i],.g-recaptcha,[data-sitekey]').some(n=>active(n)&&
     !n.closest('.grecaptcha-badge,[data-size="invisible"]')&&!n.matches('button,input')&&
     (n.matches('iframe,.g-recaptcha')||/verify|verification|captcha|robot|human/i.test(n.innerText)))
   const credentials=all(auth).filter(n=>active(n)&&!(n.type==='password'&&!n.required&&n.getAttribute('aria-required')!=='true'&&
     /optional/i.test([n.labels?.[0]?.innerText,n.getAttribute('aria-label')].join(' '))&&
     n.form?.querySelector('input[type=file],input[autocomplete=given-name],input[autocomplete=family-name]')))
   const scopes=credentials.map(n=>n.form||n.closest('[role=dialog],aside,section,[role=form]')||n.parentElement)
   const account=e=>scopes.some(box=>box?.contains(e))
   const controls=all(applicant).filter(e=>!e.closest(excluded)&&!e.disabled&&
     (visible(e)||e.type==='file'&&visible(e.parentElement)))
   const application=controls.filter(e=>!account(e))
   const optional=credentials.length&&application.length&&scopes.every((box,i)=>
     !credentials[i].closest('dialog[open],[aria-modal=true]')&&box?.tagName!=='BODY'&&
     !box?.querySelector('input[type=file],input[autocomplete=given-name],input[autocomplete=family-name]'))
   const login=challenge||!!credentials.length&&!optional
   return {roots,controls:optional?application:controls,login,challenge,skip:e=>!!optional&&account(e)}
 }
 globalThis.__glideGate=gate
 if(!channel)return {installed:true}
 globalThis.__glideOwner=channel
 function inspect(){
   const {roots,controls,login,challenge}=gate()
   const resume=/required\s*resume[\s\ue000-\uf8ff]*none submitted/i.test(document.body.innerText)
   const apply=[...document.querySelectorAll('button,a,[role=button],input[type=button]')].some(e=>visible(e)&&isApply(label(e)))
   const review=[...document.querySelectorAll('h1,h2,[aria-current=step]')].some(e=>visible(e)&&/^(?:review(?: (?:your )?application)?|final review)$/i.test(label(e)))
   const step=(document.querySelector('[aria-current=step]')||document.querySelector('h2')||document.querySelector('h1'))?.innerText?.slice(0,150)
   const actions=roots.flatMap(r=>[...r.querySelectorAll('button,input[type=submit],progress,[role=progressbar]')].filter(visible).map(e=>[label(e),e.disabled,e.getAttribute('aria-valuenow')]))
   const pending=roots.some(r=>[...r.querySelectorAll('[aria-busy=true],progress:not([value])')].some(visible))
   const ready=!login&&(resume||controls.length>0&&(!apply||controls.length>1||controls[0].closest('form[action*="apply"]')))
   const invalid=[...document.querySelectorAll('[role=alert],.field-error,.validation-error,.invalid-feedback')].some(e=>visible(e)&&e.innerText.trim())
   const signature=[review&&document.querySelector('dl')?.innerText,pending,actions,invalid,location.href,step,review,login,resume,apply,...controls.map(n=>[n.name,n.id,n.type,n.required,n.getAttribute('aria-invalid'),n.getAttribute('aria-label'),n.placeholder,n.labels?.[0]?.innerText?.slice(0,90),n.options?.length])]
   return {roots,controls,review,step,pending,invalid,ready:!!ready,login,challenge,signature:JSON.stringify(signature)}
 }
 const label=e=>(e.innerText||e.value||e.getAttribute('aria-label')||'').trim()
 const isApply=s=>/^(?:apply(?: now| manually| for this (?:job|position|role))?|start (?:my |your )?application|begin(?: application)?|i['’]m interested)$/i.test(s)
 globalThis.__glideWatch?.()
 let old=inspect(),timer,edits,follow
 const emit=(kind,destination,answer)=>chrome.runtime.sendMessage({kind,channel,destination,answer}).catch(()=>{})
 function rescan(){
   clearTimeout(timer)
   timer=setTimeout(()=>{
     const current=inspect()
     if(old.signature!==current.signature||current.controls.some((node,i)=>node!==old.controls[i])){
       old=current;emit('changed')
     }
   },240)
 }
 const observer=new MutationObserver(rescan)
 const roots=old.roots
 for(const root of roots){
   observer.observe(root,{childList:true,subtree:true,attributes:true,characterData:true,attributeFilter:['hidden','disabled','aria-hidden','required','aria-invalid','aria-label','style','class','aria-current','aria-busy','aria-valuenow']})
   root.addEventListener('click',click,true)
   root.addEventListener('change',edited,true)
   root.addEventListener('input',edited,true)
   root.addEventListener('load',rescan,true)
 }
 function click(e){
   const b=e.target.closest?.('button,a,[role=button],input[type=submit],input[type=button],[role=tab]')
   if(!e.isTrusted||!b||b.disabled)return
   const text=label(b)
   if(/^submit (?:my )?application$/i.test(text)){
     if(b.form&&b.form.querySelector(':invalid'))return rescan()
     return emit('submittedOnSite')
   }
   if(isApply(text))return emit('apply',b.href?new URL(b.href).origin:null)
   if(b.matches('[role=tab]')||/^(?:next|continue|proceed|save (?:and|&) continue|review|go to next|move (?:on|forward)|advance|back)\b/i.test(text)){
     emit('stepClick',b.href?new URL(b.href).origin:location.origin)
     clearTimeout(follow)
     follow=setTimeout(()=>emit('changed'),800)
   }
 }
 function edited(e){
   const n=e.target
   if(!e.isTrusted||!n.matches?.('input,select,textarea,[role=combobox]'))return
   // Only a trusted, committed change to a previously scanned basic field can be saved.
   const field=e.type==='change'&&learnBasics&&globalThis.__glideBasics?.get(n)
   if(field&&n.validity.valid&&n.value&&visible(n)&&!n.matches(auth)){
     const value=n.type==='select-one'?n.selectedOptions[0]?.text:n.value
     if(value?.trim())emit('basic',null,{...field,value:value.trim().slice(0,300)})
   }
   clearTimeout(edits)
   edits=setTimeout(()=>emit('changed'),350)
 }
 const expiry=setTimeout(()=>stop(),60*60*1000)
 function stop(){
   clearTimeout(edits);clearTimeout(follow);observer.disconnect();clearTimeout(timer);clearTimeout(expiry)
   for(const root of roots){
     root.removeEventListener('change',edited,true)
     root.removeEventListener('input',edited,true)
     root.removeEventListener('click',click,true)
     root.removeEventListener('load',rescan,true)
   }
 }
 globalThis.__glideWatch=stop
 const summary=old.review?[...document.querySelectorAll('dl dt')].filter(visible).flatMap(dt=>{
   const dd=dt.nextElementSibling
   return dd?.tagName==='DD'&&visible(dd)?[[label(dt),label(dd)]]:[]
 }):[]
 return {summary,pending:old.pending,invalid:old.invalid||old.controls.some(e=>e.getAttribute('aria-invalid')==='true'),review:old.review,step:old.step,ready:old.ready,login:old.login,challenge:old.challenge}
}
