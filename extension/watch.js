// Runs in the extension's isolated world. Share the same gate with scan and navigation.
export function observeApplication(channel,learnBasics=false,adapters=[]){
 if(!document.documentElement)return {installed:false}
 const visible=e=>!e.closest('[hidden],[inert],[aria-hidden="true"]')&&e.getBoundingClientRect().width>0&&e.checkVisibility({visibilityProperty:true,opacityProperty:true})
 const auth='input[type=password],input[autocomplete=one-time-code]'
 const excluded='nav,footer,[role=search],form[action*="newsletter" i],form[action*="subscribe" i]'
 const applicant='input:not([type=hidden],[type=search],[type=password],[autocomplete=one-time-code],[type=submit],[type=button]),textarea,select,[role=combobox],button[aria-haspopup=listbox],button[data-automation-id=selectWidget],[role=group][aria-label] button'
 // A chat launcher can expose a combobox even on a job description.
 const assistant=n=>n.matches?.('[role=combobox],input,textarea')&&
   (!!n.closest('[data-automation-id=chatbot],.oda-chat-wrapper,[aria-label="Chat assistant" i]')||
   /^(?:ask me something|ask a question about this job)[.!?]*$/i.test((n.getAttribute('aria-label')||n.placeholder||n.innerText||'').trim()))
 const overlays='dialog[open],[aria-modal=true],[role=alertdialog],[role=dialog],.modal.show,[popover]:popover-open'
 function current(roots){
   const layers=roots.flatMap(root=>[...root.querySelectorAll(overlays)].filter(visible))
   return layers.findLast(el=>el.matches(':modal'))||layers.at(-1)
 }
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
   const controls=all(applicant).filter(e=>!assistant(e)&&!e.closest(excluded)&&!e.disabled&&
     (visible(e)||e.matches('[role=combobox]')&&!!e.closest('.select__control,[class*="-control"]')?.querySelector('.select__single-value,[class*="-singleValue"]')?.checkVisibility()||e.type==='file'&&visible(e.parentElement)))
   const application=controls.filter(e=>!account(e))
   const optional=credentials.length&&application.length&&scopes.every((box,i)=>
     !credentials[i].closest('dialog[open],[aria-modal=true]')&&box?.tagName!=='BODY'&&
     !box?.querySelector('input[type=file],input[autocomplete=given-name],input[autocomplete=family-name]'))
   const login=challenge||!!credentials.length&&!optional
   const dialog=current(roots)
   const consequential=dialog&&(dialog.matches('[role=alertdialog]')||
     /agree|certif|consent|privacy|cookies?|authorization|confirm submission|signature|acknowledge|terms (of|and)|delete|discard/i.test(dialog.innerText))
   const applicationDialog=dialog&&!consequential&&[...dialog.querySelectorAll('button')].some(b=>visible(b)&&/^(?:next|save and continue|submit application)$/i.test(b.innerText.trim()))
   const blocked=!!dialog&&!applicationDialog
   return {roots,dialog,blocked,consequential,current:()=>current(roots),controls:optional?application:controls,login,challenge,
     skip:e=>assistant(e)||!!optional&&account(e)||!!dialog&&(!dialog.contains(e)||consequential)}
 }
 // Inspect only structural signals. A URL fragment or third-party script alone
 // cannot activate a vendor adapter on an employer's custom domain.
 const initial=gate()
 const sources=initial.roots.flatMap(root=>[...root.querySelectorAll('script[src],iframe[src],link[rel=stylesheet]')].map(n=>n.src||n.href))
 const rank=adapters.map(a=>{
   const host=h=>a.hosts.some(d=>h===d||h.endsWith('.'+d))
   const embedded=sources.some(src=>{try{return host(new URL(src).hostname)}catch{return false}})
   const structure=initial.roots.some(r=>r.querySelector(a.marker))
   const confidence=Math.min(1,(host(location.hostname) ? .93 : 0)+(structure ? .82 : 0)+
     (embedded ? .38 : 0)+(a.path&&location.pathname.includes(a.path) ? .13 : 0))
   return {a,confidence}
 }).sort((a,b)=>b.confidence-a.confidence)
 const best=rank[0]
 // Keep strong evidence within the same document when the SPA unmounts
 // the only vendor marker. A different URL or competing evidence invalidates it.
 const previous=globalThis.__glideDetection
 const reuse=previous?.url===location.href&&(best?.confidence||0)<.8&&previous.platform.id!=='universal'
 const adapter=reuse?previous.adapter:best?.confidence>=.8&&best.confidence-(rank[1]?.confidence||0)>.06?best.a:{id:'universal'}
 const platform=reuse?previous.platform:{id:adapter.id,confidence:adapter===best?.a?best.confidence:0}
 globalThis.__glideDetection={url:location.href,platform,adapter}
 globalThis.__glideAdapter=adapter
 globalThis.__glideGate=gate
 if(!channel)return {installed:true,platform}
 globalThis.__glideSteps?.abort()
 globalThis.__glideOwner=channel
 function inspect(first){
   const {roots,controls,login,challenge,dialog,blocked}=first||gate()
   const resume=/required\s*resume[\s\ue000-\uf8ff]*none submitted/i.test(document.body.innerText)
   const apply=[...document.querySelectorAll('button,a,[role=button],input[type=button]')].some(e=>visible(e)&&isApply(label(e)))
   const all=selector=>roots.flatMap(r=>[...r.querySelectorAll(selector)].filter(visible))
   const section=all(adapter.step||'[aria-current=step]')[0]||all('[aria-current=step]')[0]||all('h2')[0]||all('h1')[0]
   const review=[section,...all('h1,h2,[aria-current=step]')].filter(Boolean).some(e=>visible(e)&&/^(?:review(?: (?:your )?application)?|final review)$/i.test(label(e)))
   const step=section&&label(section).slice(0,150)
   const actions=roots.flatMap(r=>[...r.querySelectorAll('button,input[type=submit],progress,[role=progressbar]')].filter(visible).map(e=>[label(e),e.disabled,e.getAttribute('aria-valuenow')]))
   const pending=!!all(['[aria-busy=true],progress:not([value])',adapter.busy].filter(Boolean).join(',')).length
   const ready=!login&&(blocked||resume||controls.length>0&&(!apply||controls.length>1||controls[0].closest('form[action*="apply"]')))
   const invalid=all(['[role=alert],.field-error,.validation-error,.invalid-feedback',adapter.error].filter(Boolean).join(',')).some(e=>e.innerText.trim())
   const signature=[!!dialog,blocked,dialog?.getAttribute('role'),review&&document.querySelector('dl')?.innerText,pending,actions,invalid,location.href,step,review,login,resume,apply,...controls.map(n=>[n.name,n.id,n.type,n.required,n.getAttribute('aria-invalid'),n.getAttribute('aria-label'),n.placeholder,n.labels?.[0]?.innerText?.slice(0,90),n.options?.length])]
   return {roots,controls,actions,review,step,pending,invalid,ready:!!ready,login,challenge,signature:JSON.stringify(signature)}
 }
 const label=e=>(e.innerText||e.value||e.getAttribute('aria-label')||'').trim()
 const isApply=s=>/^(?:apply(?: now| manually| for this (?:job|position|role))?|start (?:my |your )?application|begin(?: application)?|i['’]m interested)$/i.test(s)
 globalThis.__glideWatch?.()
 let old=inspect(initial),timer,edits,follow
 const emit=(kind,destination,answer)=>chrome.runtime.sendMessage({kind,channel,destination,answer}).catch(()=>{})
 function rescan(){
   // A clock, animation or chat widget must not postpone validation indefinitely.
   if(timer)return
   timer=setTimeout(()=>{
     timer=null
     const current=inspect()
     if(old.signature!==current.signature||current.controls.some((node,i)=>node!==old.controls[i])){
       old=current;emit('changed')
     }
   },240)
 }
 // Hidden form values may be cleared long after a virtual selector displayed
 // a chip. Watch only registered backing inputs, never unrelated hidden tokens.
 const observer=new MutationObserver(records=>{
   const models=globalThis.__glideSelections?.models
   if(models&&records.some(r=>r.attributeName==='value'&&models.has(r.target)&&models.get(r.target)!==r.target.value)){
     emit('changed')
     return
   }
   if(records.some(r=>r.attributeName!=='value'))rescan()
 })
 const roots=old.roots
 for(const root of roots){
   observer.observe(root,{childList:true,subtree:true,attributes:true,characterData:true,attributeFilter:['hidden','disabled','aria-hidden','required','aria-invalid','aria-label','style','class','aria-current','aria-busy','aria-valuenow','open','aria-modal','role','value']})
   root.addEventListener('click',click,true)
   root.addEventListener('change',edited,true)
   root.addEventListener('input',edited,true)
   root.addEventListener('load',rescan,true)
 }
 function click(e){
   const b=e.target.closest?.('button,a,[role=button],input[type=submit],input[type=button],[role=tab]')
   if(!e.isTrusted||!b||b.disabled)return
   const text=label(b)
   if(/^submit (?:my )?application$/i.test(text)||adapter.id==='workday'&&old.review&&b.matches(adapter.next)&&/^submit$/i.test(text)){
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
   delete globalThis.__glidePage
   clearTimeout(edits);clearTimeout(follow);observer.disconnect();clearTimeout(timer);clearTimeout(expiry)
   for(const root of roots){
     root.removeEventListener('change',edited,true)
     root.removeEventListener('input',edited,true)
     root.removeEventListener('click',click,true)
     root.removeEventListener('load',rescan,true)
   }
 }
 globalThis.__glideWatch=stop
 const summary=old.review?old.roots.flatMap(root=>[...root.querySelectorAll('dl dt')]).filter(visible).flatMap(dt=>{
   const dd=dt.nextElementSibling
   return dd?.tagName==='DD'&&visible(dd)?[[label(dt),label(dd)]]:[]
 }):[]
 // The snapshot stays in the isolated world. Never send existing field values
 // or unrelated page text to the matcher or persist them in strategy memory.
 globalThis.__glidePage={platform,section:old.step,fields:old.controls.map(e=>({
   type:e.getAttribute('role')||e.type,label:e.labels?.[0]?.innerText||e.getAttribute('aria-label'),
   required:e.required||e.getAttribute('aria-required')==='true',hasValue:e.type==='file'?!!e.files?.length:e.type==='radio'||e.type==='checkbox'?e.checked:!!e.value,
   options:e.options?[...e.options].map(o=>o.text):[],group:e.closest('fieldset,section,[role=group]')?.getAttribute('aria-label'),
   menu:e.getAttribute('aria-controls'),invalid:e.getAttribute('aria-invalid')==='true'||e.validity?.valid===false
 })),actions:old.actions,pending:old.pending,invalid:old.invalid,review:old.review}
 return {platform,summary,pending:old.pending,invalid:old.invalid||old.controls.some(e=>e.getAttribute('aria-invalid')==='true'),review:old.review,step:old.step,ready:old.ready,login:old.login,challenge:old.challenge}
}
