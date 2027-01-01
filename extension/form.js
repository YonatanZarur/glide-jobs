
// Passed as a self-contained function to Chrome's isolated world.
function inspectForm(expectedURL, instructions=null, resume=null, mode={}){
 if(location.href!==expectedURL||location.protocol!=='https:')return {error:'Page changed. Reopen Glide.'}
 const cancelled=()=>gate?.current?.()!==gate?.dialog||location.href!==expectedURL||mode.channel&&globalThis.__glideOwner!==mode.channel
 const gate=globalThis.__glideGate?.()
 if(cancelled())return {error:'Page changed or paused'}
 const entries=[]
 const details={}
 const track=(f,action,data={})=>{
   if(!mode.trace)return
   const item=details[f.index]??={started:Date.now(),actions:[]}
   item.actions.push({action,ms:Date.now()-item.started})
   Object.assign(item,data)
 }
 const output=(done,used)=>({done,...(used&&Object.keys(used).length?{used}:{}),...(mode.trace?{details}:{})})
 const issues=[]
 const blocks=new Map()
 const adapter=globalThis.__glideAdapter||{}
 const combine=(...sels)=>sels.filter(Boolean).join(',')
 if(gate?.login)return {error:'Finish sign-in or verification on the employer site before filling.'}
 if(document.documentElement&&!mode.verify){
   for(const el of document.querySelectorAll(combine('[role=alert],.field-error,.validation-error,.invalid-feedback,[data-automation-id=inputError]',adapter.error))){
     if(!gate?.skip(el)&&el.checkVisibility({visibilityProperty:true})&&el.innerText.trim()&&!/^(success|saved|uploaded)/i.test(el.innerText.trim()))issues.push('Check validation on the site.')
   }
   if([...document.querySelectorAll('form [aria-busy=true],form select:disabled[required],form progress:not([value]),form [role=progressbar]:not([aria-valuenow="100"])')].some(el=>el.checkVisibility()))issues.push('Waiting for upload or pending fields.')
 }
 if(gate?.blocked)issues.push(gate.consequential?'Decision required in the active dialog.':'Complete the active dialog on site.')
 const adp=adapter.id==='adp'||location.hostname==='recruiting.adp.com'
 const txt=node=>node?.innerText?.trim()||node?.textContent?.trim()||''
 const calendar=e=>e.readOnly&&e.tagName==='INPUT'&&e.matches('[aria-haspopup=dialog][aria-controls],[aria-haspopup=grid][aria-controls]')
 const visible=e=>!e.disabled&&(!e.readOnly||calendar(e))&&!e.closest('[inert],[hidden],[aria-hidden=true]')&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&e.getBoundingClientRect().width>2
 const territory=e=>e.tagName==='BUTTON'&&e.type!=='submit'&&e.closest('[role=group][aria-label],[role=group][aria-labelledby]')&&(/^select (?:one|an option)[. …]*$/i.test(txt(e))||mode.verify&&instructions?.some(f=>f.type==='dropdown'&&txt(e)===f.value))
 const controls='input:not([type=hidden]),select,textarea,[role=combobox],[role=listbox],button[aria-haspopup=listbox],button[data-automation-id=selectWidget],[role=group][aria-label] button,[role=group][aria-labelledby] button'
 const custom=e=>e.tagName!=='SELECT'&&(territory(e)||e.matches?.('[role=combobox],[role=listbox],button[aria-haspopup=listbox],button[data-automation-id=selectWidget]'))
 const tidy=s=>s.replace(/[\u200b-\u200f\ufeff]/g,'').replace(/\s+/g,' ').trim()
 const placeholder=s=>/^(?:[\p{Pd}− ]*)(?:please )?(?:select|specify|choose)(?: (?:one|an option|a value|an item|an answer|an option below|(?:(?:your|a|an) )?(?:state(?:\s*(?:\/|or)\s*province)?|region|country|province|city|school|degree|major|university|institution)))?[. …\p{Pd}−]*$/iu.test(tidy(s))
 const star=/[*＊✱✳\uf069]|\(required\)/i
 const marked=n=>{
   if(!n)return false
   if(n.matches?.('.required,.is-required,[data-required=true],[aria-required=true]')||
     n.querySelector?.('.fa-asterisk,.required-indicator,[aria-label="required" i],[data-automation-id=requiredIndicator]'))return true
   if(!n.nodeType)return false
   return [n,...n.querySelectorAll('span,i,sup')].some(x=>['::before','::after'].some(side=>star.test(getComputedStyle(x,side).content)))
 }
 const nearbyCache=new WeakMap()
 const nearby=e=>{
   if(nearbyCache.has(e))return nearbyCache.get(e)
   let child=e,required=false,caption=''
   for(let depth=0;depth<5&&child.parentElement;depth++,child=child.parentElement){
     const box=child.parentElement
     if(box.matches('form,body,html'))break
     const others=[...box.querySelectorAll(controls)].filter(n=>n!==e&&!n.contains(e)&&!e.contains(n)&&visible(n))
     if(others.length)break
     const label=box.querySelector('label:not([for]),.label,.field-label,[data-automation-id="formLabel"],legend,[class*="fieldLabel"]')
     const prev=child.previousElementSibling
     const candidate=label&&!label.contains(e)?label:prev
     if(candidate&&!candidate.matches('input,select,textarea,button,script,style,[role=option]')&&!candidate.querySelector(controls)&&(!candidate.htmlFor||candidate.htmlFor===e.id)){
       const text=tidy(txt(candidate))
       if(text.length<300&&!candidate.matches('[role=alert],.error,.help-block')&&text&&!caption)caption=text
       required ||= star.test(text)||marked(candidate)
     }
     required ||= marked(box)||[...box.childNodes].some(n=>n.nodeType===3&&star.test(n.textContent))
     if(caption&&required)break
   }
   nearbyCache.set(e,{caption,required})
   return {caption,required}
 }
 const hints={'given-name':'First name','family-name':'Last name',email:'Email',tel:'Phone number','address-line1':'Address 1','address-line2':'Address 2','address-level2':'City','address-level1':'State of residence','postal-code':'ZIP Code','country-name':'Country of residence'}
 const names={address1:'Address 1',addressline1:'Address 1',address2:'Address 2',city:'City',state:'State',stateprovince:'State',zipcode:'ZIP Code',postalcode:'Postal code',phonetype:'Phone Type',country:'Country',firstname:'First name',lastname:'Last name',email:'Email',phonenumber:'Phone number'}
 const caption=n=>{
   if(!n?.cloneNode||!n.querySelector(controls))return txt(n)
   const copy=n.cloneNode(true)
   for(const input of copy.querySelectorAll(controls+',button'))input.remove()
   return copy.textContent.trim()
 }
 const byId=(e,id)=>(e.getRootNode?.().getElementById?.(id)||e.ownerDocument?.getElementById(id)||document.getElementById(id))
 const groupLabel=n=>n?.getAttribute('aria-label')||n?.getAttribute('aria-labelledby')?.split(/\s+/).map(id=>txt(byId(n,id))).join(' ')||''
 const basicLabel=e=>caption(e.labels?.[0])||e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')?.split(' ').map(id=>txt(byId(e,id))).join(' ')||''
 // ADP displays an empty document card before revealing a generic desktop uploader.
 const page=adp?tidy(document.body.innerText):''
 const missingResume=/required\s*resume\s*[\ue000-\uf8ff\s]*none submitted/i.test(page)
 const desktopPicker=e=>{
   if(e.disabled||e.readOnly||e.value||e.files?.length||e.closest('[inert],[hidden],[aria-hidden=true]'))return false
   for(let box=e.parentElement;box&&box!==document.body;box=box.parentElement){
     const text=tidy(txt(box))
     if(text.length>350)break
     if(!/your desktop/i.test(text)||/cover letter|other document/i.test(text))continue
     if(box.querySelectorAll('input[type=file]').length!==1)continue
     if(box===document.activeElement&&!/none submitted/i.test(text))return true
     if(!visible(box)||/none submitted/i.test(text))continue
     const rect=box.getBoundingClientRect()
     if(rect.right>0&&rect.left<innerWidth&&rect.bottom>0&&rect.top<innerHeight&&
        box.contains(document.elementFromPoint((rect.left+rect.right)/2,(rect.top+rect.bottom)/2)))return true
   }
   return false
 }
 // A hidden upload input is usable only when tied to an unambiguous visible résumé prompt.
 const resumePrompt=e=>{
   if(!document.documentElement||adp&&missingResume||e.disabled||e.closest('[inert],[aria-hidden=true]'))return ''
   const attr=[e.id,e.name,e.getAttribute('data-automation-id')].join(' ').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_-]/g,' ')
   const direct=tidy(basicLabel(e)+' '+attr)
   const other=/cover[ _-]?letter|transcript|portfolio|writing sample|photo|other document|additional (?:file|document)|passport|reference|certificate|supporting document/i
   const cv=/\b(?:resume|cv|curriculum vitae)\b/i
   const matches=s=>cv.test(s.normalize('NFD').replace(/[\u0300-\u036f]/g,''))
   if(other.test(direct))return ''
   const parseOnly=/auto[ -]?fill (?:from|with|my|your|key)|to auto[ -]?fill|parse (?:your )?(?:cv|resume)|extract (?:your )?(?:profile|information)/i
   if(parseOnly.test(direct))return 'parser'
   const strong=matches(direct)
   let required=star.test(direct)
   let found=false
   if(strong&&(visible(e)||e.labels?.[0]&&visible(e.labels[0])))found=true
   for(let box=e.parentElement,depth=0;box&&depth<7;box=box.parentElement,depth++){
     if(box.matches('html,body')||box.querySelectorAll('input[type=file]').length!==1)break
     const text=tidy(txt(box))
     if(text.length>520)break
     if(parseOnly.test(text))return 'parser'
     if(other.test(text))break
     if(!visible(box))continue
     const title=groupLabel(box)||txt(box.querySelector('legend,h2,h3,h4,label,.label,.file-upload__label,[data-automation-id=formLabel]'))
     if((strong||matches(title)||matches(text)&&/upload|attach|choose|drag|drop|browse/i.test(text))&&
       (visible(e)||text&&/upload|attach|choose|drag|drop|browse|select file/i.test(text)))
       found=true
     if(matches(title)&&star.test(title)||/(?:resume|résumé|cv|curriculum vitae)\s*(?:\*|\(required\))/i.test(text))required=true
   }
   return found?(required?'Resume*':'Resume'):''
 }
 const fileWrapper=e=>{
   const box=e.closest(combine(adapter.field,'[data-automation-id=file-upload-drop-zone],.file-upload,.file-upload-wrapper,.upload-or-paste,fieldset,[role=group]'))
   return box&&box.querySelectorAll('input[type=file]').length===1&&visible(box)?box:null
 }
 const getLabel=e=>{
   if(e===resumeInput)return 'Resume'
   if(e.type==='file'){const cv=resumePrompt(e);if(cv)return cv}
   let raw=tidy(basicLabel(e))
   if(!raw||/^(?:search|select one|search for items|attach|upload|type to search)$/i.test(raw)){
     const wrapper=adapter.field&&e.closest(adapter.field)
     const isolated=wrapper&&wrapper.querySelectorAll('input:not([type=hidden]),textarea,select').length<=1
     const key=wrapper?.getAttribute('data-automation-id')?.replace(/^formField-/,'')||e.name
     const known=adapter.names&&Object.hasOwn(adapter.names,key)&&adapter.names[key]
     const captionNode=isolated&&adapter.label&&wrapper.querySelector(adapter.label)
     raw=(captionNode&&caption(captionNode))||known||raw
   }
   if(e.tagName==='BUTTON'&&custom(e)&&(!raw||placeholder(raw))){
     raw=groupLabel(e.closest('[role=group]'))||raw
   }
   if(e.tagName==='INPUT'&&/^(month|day|year)$/i.test(raw||e.placeholder||'')){
     const part=(raw||e.placeholder).toLowerCase()
     let n=e.parentElement
     for(let i=0;n&&i<7;i++,n=n.parentElement){
       if(n.matches('body,form'))break
       const parts=[...n.querySelectorAll('input:not([type=hidden])')]
       if(parts.length!==3||new Set(parts.map(x=>tidy(basicLabel(x)||x.placeholder||'').toLowerCase())).size!==3)continue
       const question=groupLabel(n)||txt(n.querySelector('legend,label:not([for]),.question-text'))
       if(!question||/^(date input|date)$/i.test(question))continue
       if(!parts.every(x=>/^(month|day|year)$/i.test(tidy(basicLabel(x)||x.placeholder||''))))continue
       const required=star.test(txt(n))||n.getAttribute('aria-required')==='true'
       dateParts.set(e,{part,required})
       return tidy(question)
     }
   }
   if(!raw||placeholder(raw)||!raw.replace(star,'').trim())raw=nearby(e).caption
   if(e.tagName==='INPUT'&&lookup(e)&&(!raw||/^(?:search|type to search|select one|select an option|search for items)$/i.test(raw))){
     const group=e.closest(combine(adapter.field,'[data-automation-id^="formField-"],.form-group,.field'))
     const heading=group?.querySelector('label,[data-automation-id=formLabel],legend')
     if(heading&&group.querySelectorAll('input:not([type=hidden])').length===1)raw=caption(heading)
   }
   if(!raw&&e.type!=='file'){
     const row=e.closest?.('[role=group][aria-labelledby],[role=group][aria-label],fieldset')
     if(row?.querySelectorAll?.('input:not([type=hidden]),textarea,select').length===1)raw=groupLabel(row)||txt(row.querySelector('legend'))
   }
   if(!raw&&e.type!=='file'){
     const hint=hints[e.autocomplete?.split(' ').pop()]
     const key=(e.name||e.getAttribute('data-automation-id')||e.id||'').toLowerCase().replace(/[-_ ]/g,'')
     raw=hint||(Object.hasOwn(names,key)?names[key]:'')||e.placeholder||''
   }
   raw=raw.replace(/\s+is required[.!]?(?=\s*[*＊✱✳]?\s*$)/i,'')
   raw=tidy(raw.replace(/[\uf069✱✳]/g,'*'))
   if(adapter.id==='lever'||location.hostname==='jobs.lever.co'){
     raw=raw.replace(/^(resume\s*\/\s*cv|current location)\s*\*.*/i,'$1*')
   }
   if((adapter.id==='greenhouse'||/^(?:job-)?boards\.greenhouse\.io$/.test(location.hostname))&&/^country\s*\*?$/i.test(raw)&&e.closest('.phone-input,.phone-input__country,.phone-input__country-select,[class*=phone-input]'))raw='Phone country'+(star.test(raw)?'*':'')
   if(/^state[ *:]*$/i.test(raw)&&adp&&/contact information/i.test(document.body.innerText))raw='State of residence'
   if(e.type!=='file'||!/^((attach|upload)( file)?)?$/i.test(raw))return raw
   const group=fileWrapper(e)
   if(!group||group.querySelectorAll('input[type=file]').length!==1)return raw
   return txt(group.querySelector('legend,.label,.file-upload__label'))||group.getAttribute('aria-label')||raw
 }
 const posting=()=>{
   let info={}
   for(const script of document.querySelectorAll('script[type="application/ld+json"]')){
     if(!script.textContent||script.textContent.length>500000)continue
     try{
       const data=JSON.parse(script.textContent)
       const posts=[data].flat().flatMap(x=>x?.['@graph']||x).filter(x=>x?.['@type']==='JobPosting')
       if(posts.length===1){info=posts[0];break}
     }catch{}
   }
   const text=selector=>txt(document.querySelector(selector))
   const title=typeof info.title==='string'?info.title:text('[data-automation-id="jobPostingHeader"],.posting-headline h2,.app-title,.job__title h1,[itemprop="title"]')
   const head=text('h1')
   const generic=/^(?:job application|application|apply(?: now)?|contact information|documents|my information|my experience|review|self.identification|voluntary disclosures|personal information|careers?)\b/i
   const pageTitle=String(document.title||'').replace(/^job application for /i,'')
   const company=info.hiringOrganization?.name||text('[itemprop="hiringOrganization"],.company-name,[data-automation-id="companyName"]')||pageTitle.split(/ at | @ /).at(1)
   return {title:tidy(title||(!generic.test(head)&&head)||pageTitle||'Job application').slice(0,250),
     company:typeof company==='string'&&company.trim()?tidy(company).slice(0,150):location.hostname}
 }
 const dateParts=new Map()
 const roots=gate?.roots||[document]
 if(!gate&&document.documentElement){
   for(const root of roots)for(const n of root.querySelectorAll('*'))if(n.shadowRoot)roots.push(n.shadowRoot)
 }
 const nodes=roots.flatMap(root=>[...root.querySelectorAll(controls)])
 if(document.documentElement){
   for(const frame of document.querySelectorAll('iframe')){
     if(!visible(frame)||/captcha|analytics|advert/i.test(frame.title))continue
     try{
       const doc=frame.contentDocument
       if(roots.includes(doc))continue
       if(doc&&(doc.location.origin===location.origin||doc.URL==='about:srcdoc'))nodes.push(...doc.querySelectorAll(controls))
       else if(/application|jobs?|apply|careers/i.test(frame.title+' '+frame.src))issues.push('Open the embedded form directly.')
     }catch{issues.push('Embedded form needs separate access.')}
   }
 }
 if(!gate&&(nodes.some(n=>(n.type==='password'||n.autocomplete==='one-time-code')&&visible(n))||document.documentElement&&[...document.querySelectorAll('iframe[src*="captcha" i],.g-recaptcha,[data-sitekey]')].some(n=>visible(n)&&n.getBoundingClientRect().height>0&&!n.closest('.grecaptcha-badge'))))return {error:'Finish sign-in or verification on the employer site before filling.'}
 const uploads=missingResume?nodes.filter(n=>n.type==='file'):[]
 const resumeInput=uploads.length===1&&/upload your resume\/cv/i.test(page)&&
   !/cover letter|additional documents/i.test(page)&&desktopPicker(uploads[0])?uploads[0]:null
 const valueText=e=>tidy(e.tagName==='INPUT'?e.value:txt(e.querySelector?.('.k-input,.k-input-value-text,[data-automation-id=selectedItem]')||e))
 const menu=e=>{
   const ids=[e.getAttribute('aria-controls'),e.getAttribute('aria-owns')].filter(Boolean).join(' ').split(/\s+/)
   const list=ids.filter(Boolean).map(id=>byId(e,id)).find(n=>n&&n!==e)
   if(list)return list
   if(territory(e)){
     const lists=e.closest('[role=group]').querySelectorAll('[role=listbox]')
     if(lists.length===1)return lists[0]
   }
   return e.closest?.('[data-automation-id^="formField-"],.k-dropdown,.form-group')?.querySelector('[role=listbox]:not([aria-haspopup]),ul.k-list')
 }
 const choicesIn=list=>[...(list?.querySelectorAll(combine('[role=option],li.k-item,[data-automation-id=promptOption]',adapter.option))||[])]
   .filter(n=>n.getAttribute('aria-disabled')!=='true'&&!n.disabled&&tidy(txt(n))&&!placeholder(txt(n)))
 const choicesFor=e=>choicesIn(menu(e))
 const delay=ms=>new Promise(r=>setTimeout(r,ms))
 // Wake on menu mutations, with a timer for DOM properties and missed events.
 const wake=(root,ms=180)=>new Promise(resolve=>{
   if(!root?.nodeType||typeof MutationObserver==='undefined')return setTimeout(resolve,ms)
   const finish=()=>{clearTimeout(timer);observer.disconnect();resolve()}
   const timer=setTimeout(finish,ms),observer=new MutationObserver(finish)
   observer.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-expanded','aria-busy','hidden','aria-disabled']})
 })
 const loading=n=>n?.closest?.('[aria-busy=true]')||n?.querySelector?.('[aria-busy=true],[role=progressbar],.is-loading')
 const unsafe=e=>e.closest('a,button:not([type=button]),input[type=submit],input[type=image],input[type=reset],[contenteditable=true]')
 const canOpen=e=>!unsafe(e)&&
   (territory(e)||e.matches('[aria-haspopup=listbox],[role=combobox],button[data-automation-id=selectWidget],.k-dropdown,.k-picker')||
    (e.matches('[role=listbox]')&&(e.hasAttribute('aria-expanded')||e.hasAttribute('aria-owns')||adp)))
 // Collect labels, never detached list items. Reacquire the chosen row on the
 // second opening because virtual lists recycle nodes while scrolling.
 const explore=async (e,options,target,close,f)=>{
   const labels=new Set()
   const list=options[0]?.closest?.('[role=listbox],ul.k-list')||menu(e)
   let box=list
   for(let n=options[0]?.parentElement;n&&n!==list?.parentElement?.parentElement&&n!==e.ownerDocument?.body;n=n.parentElement){
     if(n.clientHeight&&n.scrollHeight>n.clientHeight+1&&/auto|scroll/.test(getComputedStyle(n).overflowY)){box=n;break}
   }
   const virtual=box?.clientHeight&&box.scrollHeight>box.clientHeight+1
   if(virtual&&box.scrollTop){box.scrollTop=0;await delay(70)}
   for(let step=0;step<=56&&!cancelled()&&e.isConnected;step++){
     if(virtual&&list)options=choicesIn(list).filter(visible)
     const names=options.map(o=>tidy(txt(o)))
     if(new Set(names).size!==names.length)return {options:[],labels:[],close}
     for(const name of names)labels.add(name)
     if(target&&names.includes(target)||!virtual||!list||box.scrollTop+box.clientHeight>=box.scrollHeight-1)break
     const y=box.scrollTop
     box.scrollTop+=Math.max(1,box.clientHeight-8)
     if(box.scrollTop===y)break
     if(f)track(f,'scroll')
     await delay(65)
     for(let i=0;i<8&&loading(list);i++)await wake(list,100)
   }
   return {options,labels:[...labels],close}
 }
 const openChoices=async (e,target,f,query)=>{
   let searched=false
   const lists=()=>roots.flatMap(root=>[...root.querySelectorAll('[role=listbox],ul.k-list')]).filter(visible)
   const before=new Set(lists())
   e.scrollIntoView?.({block:'nearest'})
   const opened=e.getAttribute('aria-expanded')==='true'
   const trigger=adp?e.querySelector('.k-dropdown-wrap,.k-select,.k-input')||e:e
   const toggle=()=>{if(!unsafe(trigger))trigger.click()}
   if(!opened){
     if(f)track(f,'open')
     if(e.matches?.('.MuiSelect-select')&&!unsafe(trigger))fire(trigger,'mousedown')
     else toggle()
   }
   const close=()=>{
     if(!opened&&e.matches?.('.MuiSelect-select,mat-select')&&e.getAttribute('aria-expanded')==='true'){
       const panel=menu(e)
       ;(panel||e).dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))
       return
     }
     if(!opened&&e.isConnected&&(e.getAttribute('aria-expanded')==='true'||lists().some(n=>!before.has(n))))toggle()
   }
   for(let i=0,end=Date.now()+7000;Date.now()<end&&!cancelled()&&e.isConnected;i++){
     if(i===7&&!loading(menu(e))&&!unsafe(trigger)&&!opened&&e.getAttribute('aria-expanded')!=='true'&&!lists().some(n=>!before.has(n))){
       if(f)track(f,'pointer open')
       trigger.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,buttons:1}))
       if(e.getAttribute('aria-expanded')==='true'||lists().some(n=>!before.has(n)))continue
       trigger.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0,buttons:1}))
       trigger.dispatchEvent(new MouseEvent('mouseup',{bubbles:true,button:0}))
     }
     await wake(e.ownerDocument,100)
     if(loading(menu(e)))continue
     // A trigger can own a separate search field in a portal. Never type into
     // an unrelated page search, or overwrite an existing query.
     if(query&&!searched&&i>=1&&menu(e)&&!choicesFor(e).some(visible)){
       const inputs=[...menu(e).querySelectorAll('input[type=search],input[role=searchbox]')].filter(visible)
       const input=inputs.length===1&&inputs[0]
       if(input&&!input.value&&!unsafe(input)&&!cancelled()){
         searched=true
         input.focus()
         Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input),'value').set.call(input,query)
         input.dispatchEvent(new Event('input',{bubbles:true}))
         if(f)track(f,'portal search')
         continue
       }
     }
     let options=choicesFor(e).filter(visible)
     if(!options.length){
       const added=lists().filter(n=>!before.has(n)&&n!==e)
       if(added.length===1)options=choicesIn(added[0]).filter(visible)
     }
     if(options.length)return explore(e,options,target,close,f)
     if(i===14&&!opened&&!lists().length&&e.getAttribute('aria-expanded')!=='true'){
       if(f)track(f,'keyboard open')
       e.focus?.();e.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}))
     }
     if(adp&&i>4&&choicesFor(e).length)return {options:choicesFor(e),close}
   }
   return {options:[],close}
 }
 const widget=e=>e.matches?.('.MuiSelect-select')?'Material UI':e.closest?.('.select__control,[class*="-control"]')?'React Select':
   e.closest?.('mat-select,ng-select')?'Angular':e.tagName==='SELECT'?'Native select':e.getAttribute('role')==='combobox'?'ARIA combobox':'Other'
 const nativeOptions=e=>[...e.options].filter(o=>o.value&&!o.disabled&&!placeholder(o.text))
 const dropdowns=[]
 const norm=s=>tidy(s||'').normalize('NFKC').toLowerCase().replace(/[’'.]/g,'').replace(/[\s,()/-]+/g,' ').trim()
 const matchesLookup=(s,f)=>[f.value,...(f.alternatives||[])].some(v=>norm(s)===norm(v))
 // Keep the attempt budget in the isolated document across popup, queue and observer rescans.
 const cache=globalThis.__glideSelections??={attempts:new Map(),committed:new WeakMap()}
 cache.ids??=new Map()
 cache.models??=new WeakMap()
 cache.native??=new Map()
 cache.address??=new Map()
 const identityKey=(e,label)=>JSON.stringify([expectedURL,label,e.name,e.id,e.closest?.('section,fieldset')?.querySelector?.('legend,h2,h3')?.textContent])
 const attemptKey=f=>JSON.stringify([expectedURL,f.context,f.ordinal,f.label,f.type,f.value])
 const prompt=e=>e.closest(combine(adapter.field,'.MuiInputBase-root,ng-select,mat-form-field,[data-automation-id=multiSelectContainer],[data-automation-id^="formField-"],.select__control,[class*="-control"],.select__container,.form-group,.field,[data-field]'))
 const selected=e=>{
   const node=prompt(e)?.querySelector('[data-automation-id=selectedItem],[data-automation-id=selectedItemList] [data-automation-id=promptOption],.select__single-value,[class*="-singleValue"],[class*="-multiValue"],.select2-selection__rendered')
   return node&&tidy(txt(node))&&!placeholder(txt(node))?node:null
 }
 const model=e=>{
   let box=prompt(e)
   if(!box&&e.ownerDocument&&e.parentElement?.querySelectorAll?.('[role=combobox]').length===1&&e.parentElement.querySelector(':scope > input[type=hidden]'))box=e.parentElement
   if(!box)return
   // React Select places its form input beside the control, outside it.
   if(box.matches?.('.select__control,[class*="-control"]')&&!box.querySelector('input[type=hidden]')&&
     box.parentElement?.querySelectorAll('[role=combobox]').length===1&&box.parentElement.querySelector(':scope > input[type=hidden]'))box=box.parentElement
   const fields=box.querySelectorAll('input[type=hidden],input.MuiSelect-nativeInput')
   if(fields.length===1)return fields[0]
   return [...fields].find(n=>n.name&&n.name===e.name)
 }
 const registered=(e,f)=>{
   const hidden=model(e),expected=cache.ids.get(identityKey(e,f.label))
   if(hidden&&hidden.value&&(!expected||hidden.value===expected))cache.models.set(hidden,hidden.value)
   return e.getAttribute('aria-expanded')!=='true'&&matchesLookup(valueText(e),f)&&
     (!hidden||!!hidden.value&&(!expected||expected===hidden.value))
 }
 const terms=f=>['skills','programming','languages'].includes(f.kind)?f.value.split(/[,;\n]/).map(s=>s.trim()).filter(Boolean):[]
 const chips=e=>[...(prompt(e)?.querySelectorAll?.('.select__multi-value__label,[class$="-MultiValueGeneric"],[data-automation-id=selectedItem]')||[])].map(n=>norm(txt(n)))
 const multipleRegistered=(e,f)=>{
   const values=terms(f).map(norm),labels=chips(e)
   const fields=[...prompt(e).parentElement.querySelectorAll(':scope > input[type=hidden]')]
   return values.length===labels.length&&values.every(s=>labels.includes(s))&&
     (!fields.length||fields.length===values.length&&fields.every(n=>n.value)&&new Set(fields.map(n=>n.value)).size===values.length)
 }
 async function multiple(e,f,set){
   const items=terms(f)
   if(items.length>30||new Set(items.map(norm)).size!==items.length)return false
   for(const [i,value] of items.entries()){
     if(cancelled()||!e.isConnected||!visible(e)||chips(e).length!==i)return false
     e.focus()
     set(value)
     let option
     for(let j=0;j<30&&!cancelled();j++){
       await wake(e.ownerDocument,100)
       const list=menu(e)
       if(loading(list))continue
       if(!list||list.getAttribute('aria-multiselectable')!=='true')continue
       const rows=choicesIn(list).filter(visible)
       const matches=rows.filter(o=>norm(txt(o))===norm(value))
       if(matches.length===1){option=matches[0];break}
     }
     if(!option||cancelled()||unsafe(option)||!option.isConnected)return false
     track(f,'multi option')
     choose(option)
     for(let j=0;j<20&&!chips(e).includes(norm(value));j++)await delay(50)
     if(!chips(e).includes(norm(value)))return false
   }
   e.blur()
   await delay(120)
   return !cancelled()&&multipleRegistered(e,f)
 }
 // A calling code alone cannot distinguish countries on the same numbering
 // plan. Require the selected country flag or a matching accessible country.
 const matchesChip=(chip,f)=>{
   if(matchesLookup(txt(chip),f))return true
   if(f.kind!=='phoneCountry'||!/^\+\d{1,4}$/.test(tidy(txt(chip))))return false
   const code=tidy(txt(chip))
   const names=[f.value,...(f.alternatives||[])]
   if(!names.some(n=>n.match(/\+\d+/)?.[0]===code))return false
   const iso=names.includes('United States')?'us':names.includes('Canada')?'ca':''
   if(iso&&chip.querySelector('.iti__flag.iti__'+iso+', [data-country-code="'+iso+'"]'))return true
   return [chip,...chip.querySelectorAll('[aria-label],[title],[alt]')].some(n=>
     ['aria-label','title','alt'].some(attr=>n.getAttribute(attr)&&matchesLookup(n.getAttribute(attr),f)))
 }
 const committed=(e,f)=>{
   const chip=selected(e),hidden=model(e)
   if(e.getAttribute('aria-expanded')==='true'||e.getAttribute('aria-invalid')==='true')return false
   if(terms(f).length>1)return multipleRegistered(e,f)
   const prior=cache.ids.get(identityKey(e,f.label))
   if(hidden&&(!hidden.value||prior&&prior!==hidden.value||!prior&&!chip&&cache.committed.get(e)!==hidden.value))return false
   if(hidden?.value)cache.models.set(hidden,hidden.value)
   if(chip)return matchesChip(chip,f)
   if(hidden&&hidden.value)return matchesLookup(e.value,f)||!e.value&&(prior===hidden.value||cache.committed.get(e)===hidden.value)
   return matchesLookup(e.value,f)&&cache.committed.get(e)===e.value
 }
 const fire=(node,event)=>node.dispatchEvent(new MouseEvent(event,{bubbles:true,cancelable:true,button:0,buttons:event==='mousedown'?1:0}))
 const choose=node=>{
   if(!node.ownerDocument){node.click();return}
   fire(node,'mousedown')
   if(node.isConnected)fire(node,'mouseup')
   if(node.isConnected)node.click()
 }
 const finish=async done=>{
   const used={}
   for(let {e,f} of dropdowns){
     try{
     if(cancelled()||!e.isConnected||!visible(e)||getLabel(e)!==f.label||e.type==='submit')continue
     e.scrollIntoView?.({block:'nearest'})
     const text=valueText(e)
     if(text&&!placeholder(text))continue
     const id=attemptKey(f)
     const attempts=cache.attempts.get(id)||0
     if(!f.explicit&&attempts>=2)continue
     cache.attempts.set(id,attempts+1)
     track(f,attempts?'retry':'start',{retries:attempts})
     if(calendar(e)){
       const date=f.value,linked=e.getAttribute('aria-controls')
       if(!/^\d{4}-\d\d-\d\d$/.test(date)||!['gradDate','schoolStart','availability','endDate'].includes(f.kind)||unsafe(e)||attempts)continue
       track(f,'open calendar')
       e.click()
       for(let i=0;i<24&&location.href===expectedURL&&(!mode.channel||globalThis.__glideOwner===mode.channel);i++){
         await delay(80)
         const panel=byId(e,linked)
         if(!e.isConnected||e.value||!panel||!visible(panel)||!panel.matches('[role=grid],dialog,[role=dialog]'))continue
         const live=globalThis.__glideGate?.()
         if(live?.login||live?.consequential||live?.dialog&&!live.dialog.contains(panel))break
         const days=[...panel.querySelectorAll('button[type=button][data-date]')].filter(n=>visible(n)&&n.dataset.date===date&&
           !n.matches('[aria-disabled=true],[formaction]')&&!n.closest('a')&&/^0?\d{1,2}$/.test(txt(n))&&Number(txt(n))===Number(date.slice(-2)))
         if(days.length!==1)continue
         track(f,'choose calendar day')
         days[0].click()
         await delay(140)
         if(e.value===date&&!visible(panel)&&!cancelled()){done.push(f.index);cache.attempts.delete(id)}
         break
       }
       continue
     }
     if(f.type==='lookup'){
       if(selected(e)||model(e)?.value||unsafe(e)||f.value.length>180)continue
       const set=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value')?.set
       if(!set)continue
       const doc=e.ownerDocument||document
       const selector=combine('[role=option],[data-automation-id=promptOption],li.ui-menu-item',adapter.option)
       const before=new Set([...doc.querySelectorAll(selector)].filter(visible))
       const original=e,root=e.getRootNode?.()||doc,wrapper=prompt(e)
       const reacquire=()=>{
         if(e.isConnected)return true
         const found=original.id?[byId(original,original.id)]:wrapper?.isConnected?[...wrapper.querySelectorAll('input')]:[]
         const valid=found.filter(n=>n&&n.getRootNode()===root&&visible(n)&&lookup(n)&&n.name===original.name&&getLabel(n)===f.label)
         if(valid.length!==1)return false
         e=valid[0]
         track(f,'reacquired')
         return true
       }
       const type=value=>{
         set.call(e,value)
         const Input=e.ownerDocument?.defaultView?.InputEvent||Event
         e.dispatchEvent(new Input('input',{bubbles:true,composed:true,data:value||null,inputType:value?'insertText':'deleteContentBackward'}))
       }
       const region=f.kind==='state'&&f.alternatives?.find(s=>/^(?:[A-Z]{2}-)?[A-Z]{2,3}$/.test(f.value)?/^[A-Za-z ]{4,}$/.test(s):/^[A-Z]{2,3}$/.test(s))
       const short=f.kind==='school'&&f.alternatives?.find(s=>s!==f.value&&s+' University'===f.value)
       if(terms(f).length>1&&widget(e)==='React Select'){
         try{if(await multiple(e,f,type)){done.push(f.index);cache.attempts.delete(id)}}
         finally{if(e.isConnected&&!cancelled()&&terms(f).includes(e.value)){type('');e.blur()}}
         continue
       }
       const phrase=attempts&&short?short:attempts&&region?region:attempts&&/^bachelor|^master/i.test(f.value)?f.value.split(/[’' ]/)[0]:f.value
       const react=widget(e)==='React Select'
       const openFirst=react||(f.strategy==='open-first')!==!!attempts
       used[f.index]=openFirst?'open-first':'type-first'
       const expanded=()=>e.getAttribute('aria-expanded')==='true'
       const control=()=>e.closest('.select__control,[class*="-control"]')||e
       const key=key=>e.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
       const press=node=>{
         if(!node||unsafe(node)||cancelled())return
         if(!node.ownerDocument){choose(node);return}
         node.dispatchEvent(new PointerEvent('pointerdown',{pointerType:'mouse',bubbles:true,button:0,buttons:1}))
         if(node.isConnected)fire(node,'mousedown')
         if(node.isConnected)node.dispatchEvent(new PointerEvent('pointerup',{pointerType:'mouse',bubbles:true,button:0}))
         if(node.isConnected)fire(node,'mouseup')
         if(node.isConnected&&!cancelled())node.click()
       }
       // A portalled menu may mount with a new ID before aria-controls catches up.
       // Never use a list that was already open or belongs to a different field.
       const locate=()=>{
         let list=menu(e)
         let options=choicesIn(list).filter(visible)
         if(options.length||loading(list))return {list,options}
         const active=e.getAttribute('aria-activedescendant')
         const owner=active&&byId(e,active)?.closest('[role=listbox]')
         if(owner&&visible(owner))return {list:owner,options:choicesIn(owner).filter(visible)}
         if(doc.activeElement!==e&&root.activeElement!==e&&!expanded())return {list,options}
         const fresh=[...doc.querySelectorAll(selector)].filter(n=>!before.has(n)&&visible(n))
         const owners=new Set(fresh.map(n=>n.closest('[role=listbox],.select__menu-list')||n.parentElement))
         if(owners.size===1){
           const [box]=owners
           if(box===doc.body||box===doc.documentElement||box.closest('form')&&box.closest('form')!==e.form)return {list,options}
           if(box.id&&[...doc.querySelectorAll('[aria-controls],[aria-owns]')].some(n=>n!==e&&
             [n.getAttribute('aria-controls'),n.getAttribute('aria-owns')].join(' ').split(/\s+/).includes(box.id)))return {list,options}
           return {list:box,options:fresh.filter(n=>!placeholder(txt(n))&&n.getAttribute('aria-disabled')!=='true'),portal:true}
         }
         return {list,options}
       }
       const start=Date.now()
       let scrolls=0,query='',searched=0,opened=false,portalSeen=false,stableSince=0,previous=''
       track(f,used[f.index])
       e.focus()
       try{
         if(openFirst&&!expanded()&&!cancelled()&&!e.value){
           if(react&&attempts)key('ArrowDown')
           else press(control())
         }
         if(!openFirst&&!cancelled()&&!e.value){type(query=phrase);searched=Date.now()}
         while(Date.now()-start<6500&&!cancelled()){
           await wake(doc,opened&&searched?120:55)
           if(cancelled())break
           if(!reacquire()||getLabel(e)!==f.label){track(f,'changed',{reason:'control changed during search'});break}
           if(e.value!==query){track(f,'changed',{reason:'query changed during search'});break}
           const {list,options,portal}=locate()
           const elapsed=Date.now()-start
           if(portal&&!portalSeen){track(f,'portal');portalSeen=true}
           if(!opened&&(expanded()||options.length)){opened=true;track(f,'opened')}
           if(loading(list)||loading(prompt(e)))continue
           if(!searched&&!opened&&elapsed<130)continue
           if(!searched&&!opened&&elapsed<245){
             const toggle=control().querySelector('.select__dropdown-indicator,[class*="-indicatorContainer"]')
             if(toggle&&toggle.matches('.select__dropdown-indicator')&&visible(toggle))press(toggle)
             else key('ArrowDown')
             await delay(120)
             continue
           }
           if(!searched&&(!react||!options.some(o=>matchesLookup(txt(o),f)))&&elapsed>=100){
             type(query=phrase)
             searched=Date.now()
             track(f,'search')
             continue
           }
           if(!searched&&(!react||!options.length))continue
           const age=Date.now()-(searched||start)
           if(searched&&!options.length){
             const notice=prompt(e)?.parentElement?.querySelector('.select__menu-notice--no-options')
             const timeout=notice&&visible(notice)?600:!list&&!expanded()?800:react&&!list?1450:(short||region)&&!attempts?2400:6200
             if(age>timeout){track(f,'empty',{reason:opened?'no usable options':'menu did not open'});break}
             continue
           }
           if(mode.trace&&options.length)details[f.index].available=options.map(o=>tidy(txt(o)))
           const exact=options.filter(o=>tidy(txt(o)).toLowerCase()===tidy(f.value).toLowerCase())
           if(!exact.length&&age>=(searched?250:95)){
             const specific=options.filter(o=>f.equivalents?.some(s=>norm(s)===norm(txt(o)))||
               short&&norm(txt(o)).startsWith(norm(f.value)+' ')&&matchesLookup(txt(o),f))
             if(!specific.length&&short&&options.some(o=>norm(txt(o)).startsWith(norm(f.value)+' ')))break
             exact.push(...(specific.length?specific:options.filter(o=>matchesLookup(txt(o),f))))
           }
           if(!exact.length&&list&&options.length&&scrolls<32&&list.scrollHeight>list.scrollTop+list.clientHeight+1){
             list.scrollTop+=Math.max(1,list.clientHeight-8)
             scrolls++
             continue
           }
           if(exact.length>1){track(f,'ambiguous',{reason:'multiple matching options'});break}
           if(!exact.length&&searched&&options.length){
             const signature=options.map(n=>tidy(txt(n))).join('|')
             if(previous!==signature){previous=signature;stableSince=Date.now()}
             if(Date.now()-stableSince>850){track(f,'unmatched',{reason:'no matching option'});break}
           }
           if(exact.length!==1||unsafe(exact[0])||exact[0].getAttribute('aria-disabled')==='true')continue
           const optionID=exact[0].getAttribute('data-value')||exact[0].getAttribute('data-id')
           if(optionID&&model(e))cache.ids.set(identityKey(e,f.label),optionID)
           const option=exact[0]
           if(mode.trace)details[f.index].picked=tidy(txt(option))
           option.scrollIntoView?.({block:'nearest'})
           if(attempts&&!(short||region)&&option.id&&list&&e.getAttribute('aria-expanded')==='true'){
             for(let k=0;k<Math.min(options.length,60)&&e.getAttribute('aria-activedescendant')!==option.id&&!cancelled();k++){
               const prior=e.getAttribute('aria-activedescendant')
               key('ArrowDown')
               await delay(40)
               if(prior===e.getAttribute('aria-activedescendant'))break
             }
             const active=doc.getElementById(e.getAttribute('aria-activedescendant'))
             if(!cancelled()&&doc.activeElement===e&&active?.id===option.id&&list.contains(active)&&visible(active)&&!unsafe(active)&&
                active.getAttribute('aria-disabled')!=='true'&&matchesLookup(txt(active),f)&&
                (!optionID||(active.getAttribute('data-value')||active.getAttribute('data-id'))===optionID))key('Enter')
             else if(!cancelled()&&option.isConnected&&visible(option)&&matchesLookup(txt(option),f)&&!unsafe(option))choose(option)
             track(f,'keyboard')
           }else {track(f,'pointer');press(option)}
           for(let j=0;j<45&&!cancelled();j++){
             await delay(65)
             if(!reacquire())break
             const hidden=model(e),chip=selected(e)
             if(e.getAttribute('aria-expanded')==='true'||hidden&&!hidden.value)continue
             if(hidden&&optionID&&hidden.value!==optionID)break
             if(!chip&&!hidden&&(!(e.value!==query||option.getAttribute('aria-selected')==='true')||!matchesLookup(e.value,f)||choicesFor(e).some(o=>o.ownerDocument&&visible(o))))continue
             if(chip&&!matchesChip(chip,f))break
             cache.committed.set(e,hidden?.value||e.value)
             break
           }
           if(e.isConnected&&!cancelled()){
             e.dispatchEvent(new Event('change',{bubbles:true}))
             e.blur?.()
             await delay(140)
           }
           if(!cancelled()&&reacquire()&&committed(e,f)){
             done.push(f.index)
             cache.attempts.delete(id)
           }else track(f,'rejected',{reason:'selection did not persist after blur'})
           break
         }
       }finally{
         if(!cancelled()&&e.isConnected&&!done.includes(f.index)&&!selected(e)&&!model(e)?.value&&e.value===query){
           if(query)type('')
           e.blur?.()
         }
       }
       continue
     }
     if(!canOpen(e)||!f.choices.includes(f.value))continue
     const {options,close}=await openChoices(e,f.value,f,f.search)
     const exact=options.filter(o=>visible(o)&&tidy(txt(o))===f.value)
     if(exact.length===1&&!cancelled()&&e.isConnected&&getLabel(e)===f.label&&
        !unsafe(exact[0])){
       if(mode.trace)details[f.index].picked=tidy(txt(exact[0]))
       const item=exact[0],code=item.getAttribute('data-value')||item.getAttribute('data-id')
       if(code&&model(e))cache.ids.set(identityKey(e,f.label),code)
       if(attempts&&item.id&&e.getAttribute('aria-expanded')==='true'){
         track(f,'keyboard')
         const press=key=>e.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}))
         for(let i=0;i<Math.min(60,options.length)&&byId(e,e.getAttribute('aria-activedescendant'))!==item&&!cancelled();i++){
           press('ArrowDown');await delay(35)
         }
         if(!cancelled()&&item.isConnected&&byId(e,e.getAttribute('aria-activedescendant'))===item&&tidy(txt(item))===f.value)press('Enter')
       }else{
         track(f,attempts?'pointerdown':'click')
         if(attempts&&item.ownerDocument)item.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,buttons:1}))
         if(item.isConnected)choose(item)
       }
       for(let i=0;i<15&&e.isConnected&&!registered(e,f)&&!cancelled();i++)await delay(65)
       e.blur?.()
       if(e.isConnected&&registered(e,f)){done.push(f.index);cache.attempts.delete(id)}
       else close()
     }else close()
     }catch{track(f,'exception',{reason:'menu interaction error'})}
     finally{track(f,done.includes(f.index)?'registered':'unverified')}
   }
   return output(done,used)
 }
 // ADP places the required marker on a section heading. Several unrelated
 // questions may share an empty name and the same "Decline" caption.
 const identity=new Map()
 const radioShown=n=>!n.closest('[hidden],[inert],[aria-hidden=true]')&&
   (n.checkVisibility({visibilityProperty:true})&&n.getBoundingClientRect().width>0||
    [...(n.labels||[])].some(visible))
 const radioText=n=>{
   const label=tidy(basicLabel(n))
   if(label)return label
   const next=n.nextSibling
   const sibling=tidy(next?.nodeType===3&&next.textContent.trim()?next.textContent:txt(n.nextElementSibling))
   if(sibling)return sibling
   const row=n.parentElement
   return row?.querySelectorAll('input[type=radio]').length===1?tidy(txt(row)):''
 }
 const key=s=>tidy(s).toLowerCase()
 let followUp=false
 if(adp&&/voluntary self.identif/i.test(page)){
   const radios=nodes.filter(n=>n.type==='radio'&&radioShown(n))
   // Some ADP descriptions are siblings outside the label. Only accept a
   // caption bounded by consecutive controls and its known explanatory text.
   const optionText=(i,expected)=>{
     const matches=s=>key(s)===key(expected)||key(s).replace(/\s/g,'').startsWith(key(expected).replace(/\s/g,'')+'nothispanicorlatino.')
     const caption=radioText(radios[i])
     if(matches(caption))return caption
     if(!radios[i+1]||!document.createRange)return ''
     const range=document.createRange()
     range.setStartAfter(radios[i])
     range.setEndBefore(radios[i+1])
     const between=tidy(range.toString())
     return matches(between)?between:''
   }
   const identify=(question,options,active=true)=>{
     const matches=[]
     for(let i=0;i<=radios.length-options.length;i++){
       if(options.every((o,j)=>optionText(i+j,o)))matches.push(i)
     }
     if(matches.length!==1)return
     const group=radios.slice(matches[0],matches[0]+options.length)
     const choices=options.map((option,i)=>optionText(matches[0]+i,option).slice(0,option.length))
     for(const n of group)identity.set(n,{group,choices,label:question,active,verify:()=>optionText(radios.indexOf(n),options[group.indexOf(n)])})
     return group
   }
   if(/are you hispanic or latino\?/i.test(page)){
     const origin=identify('Are you Hispanic or Latino?',['Yes','No','Decline to identify'])
     followUp=!!identify('Which category best describes your race?',['White','Black or African American','Asian','Native Hawaiian or Other Pacific Islander','American Indian or Alaska Native','Two or More Races','Decline to identify'],!!origin?.[1].checked)
   }
   if(/identification of gender/i.test(page))identify('Voluntary self-identification of gender',['Male','Female','Other','Decline to identify'])
   if(/protected veteran/i.test(page))identify('Voluntary self-identification as a protected veteran',['I am a protected veteran','I am not a protected veteran','I choose not to self identify'])
 }
 const lookup=e=>!calendar(e)&&e.tagName==='INPUT'&&['text','search'].includes(e.type)&&
   (e.matches(combine('[role=combobox],[aria-autocomplete=list],[data-automation-id=searchBox]',adapter.lookup))||
    e.closest('[data-automation-id=multiSelectContainer],[data-automation-id=multiSelectInputContainer]'))
 const seen=new Set()
 for(const e of nodes){
   try{
   if(gate?.skip(e)||e.autocomplete==='one-time-code')continue
   if(e.tagName==='BUTTON'&&!custom(e))continue
   if(['submit','hidden','reset','image','password'].includes(e.type)||e.type==='search'&&!custom(e)&&!lookup(e)||e.type==='button'&&!custom(e))continue
   const section=identity.get(e)
   if(section){
     const {group,choices,label,active}=section
     if(active&&e===group[0]&&(mode.verify||!group.some(n=>n.checked))){
       const manual=group.some(n=>n.disabled||n.readOnly||n.getAttribute('aria-disabled')==='true')
       entries.push({e,group,label,type:'radio',choices,required:true,manual,followUp:followUp&&label==='Are you Hispanic or Latino?'})
     }
     continue
   }
   if(e.closest('form[role=search],nav,[role=search],footer,form[action*="newsletter" i],form[action*="subscribe" i]'))continue
   const resumeLabel=e.type==='file'&&resumePrompt(e)
   if(resumeLabel==='parser')continue
   if(!resumeLabel&&e!==resumeInput&&!visible(e)&&!(lookup(e)&&selected(e)&&visible(prompt(e)))&&!(e.type==='radio'&&radioShown(e))&&!(e.type==='file'&&!e.disabled&&!e.closest('[inert],[aria-hidden=true]')&&(e.labels?.[0]&&visible(e.labels[0])||fileWrapper(e))))continue
   const academic=adapter.education&&e.closest(adapter.education)
   const employment=adapter.employment&&e.closest(adapter.employment)
   const box=academic||employment||e.closest('fieldset,[role=group],section,[data-section]')
   // Include already populated sections so later scans keep the same ordinal.
   const index=sel=>[...e.getRootNode().querySelectorAll(sel)].filter(n=>!n.closest('[hidden],[inert],[aria-hidden=true]')).indexOf(box)+1
   const education=(adapter.id==='greenhouse'||location.hostname.endsWith('.greenhouse.io'))&&e.id?.match(/^(?:school|degree|discipline|(?:start|end)-(?:year|month))--(\d+)$/)
   const context=academic?'Education '+index(adapter.education):employment?'Work Experience '+index(adapter.employment):education?'Education '+(Number(education[1])+1):(box?.getAttribute?.('data-section')||txt(box?.querySelector('legend,h2,h3'))).slice(0,150)
   const category=/education|academic|university|college/i.test(context)?'education':/employment|work experience|work history/i.test(context)?'employment':''
   let ordinal=0
   if(category){
     if(!blocks.has(category))blocks.set(category,new Set())
     const boxes=blocks.get(category)
     boxes.add(box)
     const explicit=Number(context.match(/(?:#|\s)(\d+)\s*$/)?.[1]||0)
     ordinal=explicit?explicit-1:Math.max([...boxes].indexOf(box),category==='education'&&/previous|prior/i.test(context)?1:0)
   }
   let label=resumeLabel||getLabel(e),choices=[],group=[e],manual=false
   if(!mode.verify&&(e.getAttribute('aria-invalid')==='true'||e.value&&e.type!=='checkbox'&&e.type!=='radio'&&e.validity?.valid===false))issues.push('Validation failed — '+(label||'Unlabeled control'))
   if(lookup(e)){
     if(!mode.verify){
       const hidden=model(e)
       if(selected(e)||e.value||hidden?.value){
         const prior=cache.ids.get(identityKey(e,label))
         if(hidden&&(!hidden.value||prior&&hidden.value!==prior)||e.getAttribute('aria-expanded')==='true'||!hidden&&!selected(e)&&cache.committed.get(e)!==e.value)issues.push('Choose a suggestion for '+label)
         continue
       }
     }
     choices=choicesFor(e).map(o=>tidy(txt(o)))
     manual=e.getAttribute('aria-disabled')==='true'
   }else if(custom(e)&&!calendar(e)){
     if(e.closest('[role=option]')||e.querySelector?.('input:not([type=hidden]),select')&&[...e.querySelectorAll('input,select')].some(visible))continue
     const text=valueText(e)
     if(!mode.verify&&text&&!placeholder(text)){
       const prior=cache.ids.get(identityKey(e,label))
       if(model(e)&&(!model(e).value||prior&&model(e).value!==prior))issues.push('Check selection on site — '+label)
       continue
     }
     choices=choicesFor(e).map(o=>tidy(txt(o)))
     manual=e.getAttribute('aria-disabled')==='true'||e.getAttribute('aria-multiselectable')==='true'||e.type==='submit'
   }else if(e.type==='radio'){
     if(seen.has(e))continue
     const container=e.closest('[role=radiogroup],fieldset,[data-automation-id^="formField-"],[role=group][aria-label],[role=group][aria-labelledby]')
     group=nodes.filter(n=>n.type==='radio'&&!identity.has(n)&&n.name===e.name&&n.form===e.form&&radioShown(n)&&(!container||container.contains(n)))
     group.forEach(n=>seen.add(n))
     label=txt(container?.querySelector('legend,[data-automation-id=formLabel]'))||groupLabel(container)||''
     if(!label&&group.length>1){
       let box=e.parentElement
       for(let i=0;box&&i<6;i++,box=box.parentElement){
         if(box.matches('body,form')||!group.every(n=>box.contains(n))||box.querySelectorAll('input[type=radio]').length!==group.length)continue
         const question=box.querySelector('legend,.question-text,.control-label,label:not([for]),[class*="question-label"]')
         if(question&&!question.querySelector('input')&&!group.some(n=>n.labels?.[0]===question)){label=txt(question);break}
       }
     }
     if(container?.getAttribute('aria-required')==='true'&&!star.test(label)&&label)label+=' *'
     choices=group.map(n=>radioText(n)||getLabel(n))
     manual=!e.name&&!container||!label||choices.some(c=>!c)||new Set(choices).size!==choices.length
     if(!mode.verify&&group.some(n=>n.checked))continue
   }else if(['select-one','select-multiple'].includes(e.type)){
     choices=nativeOptions(e).map(o=>tidy(o.text))
     manual=new Set(choices).size!==choices.length
     if(!mode.verify&&e.value&&!placeholder(e.selectedOptions?.[0]?.text||''))continue
   }else if(e.type==='checkbox'){if(!mode.verify&&e.checked)continue;choices=['Yes','No']}
   else if(!mode.verify&&e.value)continue
   if((!lookup(e)&&!custom(e)&&!['text','email','tel','url','number','textarea','date','month','radio','file','checkbox','select-multiple','select-one'].includes(e.type))||e.autocomplete?.startsWith('cc-'))manual=true
   const required=!!dateParts.get(e)?.required||e===resumeInput||group.some(n=>n.required||n.getAttribute('aria-required')==='true'||n.getAttribute('data-required')==='true'||n.getAttribute('aria-labelledby')?.split(/\s+/).some(id=>marked(document.getElementById(id))))||star.test(label)||marked(e.labels?.[0])||nearby(e).required||!!e.labels?.[0]?.querySelector('.required,[aria-label="required"]')
   if(!label||label.length>1000||e.type==='file'&&e.accept&&!e.accept.split(',').some(a=>['.pdf','application/pdf','*/*'].includes(a.trim().toLowerCase())))manual=true
   const hint=(e.getAttribute('aria-describedby')?.split(/\s+/).map(id=>txt(byId(e,id))).join(' ')?.trim()||e.placeholder||'').slice(0,300)
   const attributes=[e.name,e.id,e.autocomplete,e.getAttribute('data-automation-id')].filter(Boolean).join(' ').slice(0,250)
   const component=[adapter.id||'universal',e.tagName,e.getAttribute('role'),!!e.getAttribute('aria-controls'),!!model(e),!!e.closest('[data-automation-id=multiSelectContainer]')].join('/')
   entries.push({e,group,widget:widget(e),component,context,ordinal,hint,attributes,part:dateParts.get(e)?.part,format:e.placeholder||'',label:label.trim().slice(0,1000),type:calendar(e)?e.type:lookup(e)?'lookup':custom(e)?'dropdown':e.type,choices,required,manual})
   }catch{issues.push('Unreadable control')}
 }
 if(missingResume&&!resumeInput&&!uploads.some(e=>e.files?.length||e.value)&&
    !entries.some(f=>f.type==='file'&&f.required&&/resume/i.test(f.label))){
   entries.push({label:'Resume',type:'resume-card',required:true,manual:true,choices:[]})
 }
 const fields=entries.map(({e,group,...f})=>({...f,manual:f.manual||entries.filter(x=>x.label===f.label&&x.context===f.context&&(x.ordinal||0)===(f.ordinal||0)&&x.part===f.part).length>1}))
 if(!instructions){
   if(gate){
     const basics=new WeakMap()
     fields.forEach((f,i)=>{
       if(f.manual||f.ordinal||f.part||!['text','email','tel','url','select-one'].includes(f.type))return
       if(!/^(?:first name|last name|preferred (?:first )?name|e-?mail(?: address)?|phone(?: number)?|city|state|zip code|postal code|school|college|university|academic institution|major|field of study|degree|linkedin(?: url)?|github(?: url)?|portfolio(?: url)?|personal website|minor|graduation year|notice period)[ *:]*$/i.test(f.label))return
       if(/reference|emergency|parent|prior|guardian|manager|employer|supervisor|referrer|previous|salary|password|secret|security|account|card|visa|passport|ssn/i.test([f.context,f.hint,f.attributes].join(' ')))return
       basics.set(entries[i].e,{label:f.label,type:f.type})
     })
     globalThis.__glideBasics=basics
   }
   if(globalThis.__glidePage)globalThis.__glidePage.unanswered=fields
   const scan={fields,...posting(),url:location.href,issues}
   if(mode.trace)scan.debug={platform:adapter.id||'universal',section:globalThis.__glidePage?.section||txt(document.querySelector('[aria-current=step],h2')),controls:entries.slice(0,50).map(({e})=>e&&globalThis.__glideStructure?.(e))}
   if(gate?.blocked&&!gate.consequential&&!fields.length&&!mode.quick&&issues.length===1){
     const dialog=gate.dialog
     const candidates=[...dialog.querySelectorAll('button[type=button]')].filter(b=>visible(b)&&!b.hasAttribute('formaction')&&!b.closest('a')&&!b.getAttribute('aria-disabled'))
     // Compare only complete address fields filled by this document. A new
     // apartment number, different street or changed postal code requires review.
     if(/^(?:verify (?:your )?address|suggested address(?:es)?|address verification)$/i.test(txt(dialog.querySelector('h1,h2,h3'))||dialog.ariaLabel||'')){
       const saved=cache.address
       const row=['address','address2','city','state','zip'].filter(k=>k!=='address2'||saved.has(k)).map(k=>saved.get(k))
       const sameForm=row.every(x=>x?.node.isConnected&&x.node.form===row[0].node.form&&x.actual===x.node.value)
       if(sameForm&&!nodes.some(n=>!dialog.contains(n)&&n.value&&/apartment|suite|address (?:line )?2/i.test(basicLabel(n))&&n!==saved.get('address2')?.node)){
         const cleanAddress=s=>s.toLowerCase().replace(/[,\s]+/g,' ').trim()
         const locations=row.reduce((lines,x)=>lines.flatMap(line=>x.values.map(v=>line+' '+v)),['']).map(cleanAddress)
         const exact=candidates.filter(b=>b.matches('[role=option]')&&locations.includes(cleanAddress(txt(b)))&&(!b.ariaLabel||b.ariaLabel===txt(b)))
         if(exact.length===1&&!cancelled()&&!globalThis.__glideDialogs?.has(dialog)){
           ;(globalThis.__glideDialogs??=new WeakSet()).add(dialog)
           exact[0].click()
           return (async()=>{
             for(let i=0;i<12&&gate.current()===dialog;i++)await delay(75)
             if(gate.current()!==dialog&&row.every(x=>x.node.isConnected&&x.node.value===x.actual))scan.resolvedDialog=true
             return scan
           })()
         }
       }
     }
     const inputs=[...dialog.querySelectorAll('input:not([type=hidden]),textarea,select')].filter(visible)
     const safe=inputs.length&&inputs.every(n=>globalThis.__glideDialogValues?.get(n)===n.value&&n.value&&n.validity.valid&&n.getAttribute('aria-invalid')!=='true')
     const done=candidates.filter(b=>/^(done|save details|save information)$/i.test(txt(b))&&!b.hasAttribute('aria-haspopup')&&(!b.ariaLabel||b.ariaLabel===txt(b)))
     if(safe&&done.length===1&&!cancelled()&&!globalThis.__glideDialogs?.has(dialog)){
       ;(globalThis.__glideDialogs??=new WeakSet()).add(dialog)
       done[0].click()
       return (async()=>{
         for(let i=0;i<12&&gate.current()===dialog;i++)await delay(75)
         if(gate.current()!==dialog)scan.resolvedDialog=true
         return scan
       })()
     }
   }
   const waiting=f=>fields.some(n=>n.context===f.context&&n.ordinal===f.ordinal&&
     (/^(?:country|country of residence)[ *:]*$/i.test(n.label)&&/^(state|province|city)/i.test(f.label)||/^(state|province)/i.test(n.label)&&/^city/i.test(f.label)))
   const pending=fields.filter(f=>f.type==='dropdown'&&(f.required||mode.all)&&!f.manual&&!mode.quick&&!waiting(f))
   if(!pending.length)return scan
   return (async()=>{
     for(const f of pending){
       const {e}=entries[fields.indexOf(f)]
       try{
       if(!canOpen(e)||!e.isConnected||location.href!==expectedURL){f.manual=true;continue}
       if(!f.choices.length||menu(e)?.scrollHeight>menu(e)?.clientHeight){
         const search=mode.queries?.find(q=>q.label===f.label&&q.context===f.context&&q.ordinal===f.ordinal)?.value
         const {options,labels,close}=await openChoices(e,null,null,search)
         if(search)f.search=search
         f.choices=labels||options.map(o=>tidy(txt(o)))
         close()
         await delay(60)
         for(let i=0;i<10&&e.isConnected&&!visible(e);i++)await delay(40)
       }
       f.manual=!f.choices.length||new Set(f.choices).size!==f.choices.length
       }catch{f.manual=true}
     }
     return scan
   })()
 }
 const done=[]
 if(mode.verify){
   const changed=[]
   for(const f of instructions){
     const found=entries.filter(x=>x.label===f.label&&(x.ordinal||0)===(f.ordinal||0)&&x.part===f.part&&x.type===f.type&&(x.context||'')===(f.context||''))
     if(found.length!==1){if(found.length>1)changed.push(f.index);continue}
     const {e,group}=found[0]
     if(!e.isConnected||e.getAttribute('aria-invalid')==='true'||e.validity?.valid===false||model(e)?.getAttribute?.('aria-invalid')==='true'){
       changed.push(f.index);continue
     }
     let ok=e.value===f.value
     if(f.kind==='phone'&&['tel','text'].includes(e.type)){
       const digits=s=>/^\+?[\d ().-]+$/.test(s)?s.replace(/\D/g,''):''
       const expected=digits(f.value)
       ok=ok||expected.length>=7&&digits(e.value)===expected
     }
     if(f.type==='radio')ok=group[f.choices.indexOf(f.value)]?.checked
     if(f.type==='checkbox')ok=e.checked&&f.value==='Yes'
     if(f.type==='file')ok=e.files?.[0]?.name===f.value
     if(f.type==='select-one'){
       const code=cache.native.get(attemptKey(f))
       ok=!!e.value&&(!code||code===e.value)&&tidy(e.selectedOptions?.[0]?.text||'')===f.value
     }
     if(f.type==='select-multiple')ok=JSON.stringify([...e.selectedOptions].map(o=>tidy(o.text)).sort())===JSON.stringify(f.value.split('\n').sort())
     if(f.type==='dropdown')ok=registered(e,f)
     if(f.type==='lookup')ok=committed(e,f)
     if(ok)done.push(f.index)
     else changed.push(f.index)
   }
   return mode.audit?{done,changed}:{done}
 }
 for(const f of instructions){
   try{
   if(cancelled())break
   track(f,f.type)
   // Earlier answers may have removed controls or revealed new ones.
   const same=x=>x.label===f.label&&(x.ordinal||0)===(f.ordinal||0)&&x.part===f.part&&x.type===f.type&&x.required===f.required&&(!f.context||(x.context||'')===(f.context||''))
   const at=fields[f.index]&&same(fields[f.index])?f.index:fields.findIndex(same)
   const entry=entries[at],current=fields[at]
   if(!entry||current.manual||f.manual||f.hint!==undefined&&current.hint!==f.hint||f.attributes!==undefined&&current.attributes!==f.attributes||!f.value||current.label!==f.label||current.type!==f.type||current.required!==f.required||(f.type!=='dropdown'&&f.type!=='lookup'&&JSON.stringify(current.choices)!==JSON.stringify(f.choices)))continue
   let {e,group}=entry
   if(calendar(e)||f.type==='dropdown'||f.type==='lookup'){dropdowns.push({e,f});continue}
   if(e.type!==f.type||!e.isConnected||location.href!==expectedURL||e.disabled||e.readOnly)continue
   if(f.type==='radio'){
     if(group.some(n=>n.checked))continue
     e=group[f.choices.indexOf(f.value)]
     if(!e||!e.isConnected||e.disabled||e.readOnly)continue
     if(identity.has(e)){
       if(!radioShown(e)||!group.every(n=>identity.get(n)?.active)||!identity.get(e).verify().startsWith(f.value))continue
       if(e.name&&nodes.some(n=>n.type==='radio'&&n.name===e.name&&n.form===e.form&&!group.includes(n)&&n.checked))continue
       e.click()
       if(e.checked)done.push(f.index)
       continue
     }else if(!radioShown(e)||(radioText(e)||getLabel(e))!==f.value)continue
     e.click()
     if(e.checked)done.push(f.index)
     continue
   }else{
     if((f.type!=='checkbox'&&e.value&&!(f.type==='select-one'&&placeholder(e.selectedOptions?.[0]?.text||'')))||getLabel(e).trim()!==f.label)continue
     if(f.type==='checkbox'){
       if(e.checked||f.value!=='Yes'||!visible(e))continue
       e.click()
       if(e.checked)done.push(f.index)
       continue
     }else if(f.type==='select-multiple'){
       const values=f.value.split('\n')
       if(!visible(e)||e.selectedOptions.length||!values.every(v=>current.choices.includes(v)))continue
       for(const o of nativeOptions(e))o.selected=values.includes(tidy(o.text))
     }else if(f.type==='file'){
       const file=resume?.[f.document]||resume
       if(e.accept&&!e.accept.split(',').some(a=>['.pdf','application/pdf','*/*'].includes(a.trim().toLowerCase())))continue
       if(!(f.document||f.resume)||!file||file.name!==f.value||e.files?.length||(e===resumeInput&&!desktopPicker(e)))continue
       const transfer=new DataTransfer()
       transfer.items.add(new File([Uint8Array.from(atob(file.data),x=>x.charCodeAt(0))],file.name,{type:'application/pdf'}))
       e.files=transfer.files
     }else{
       if(!visible(e))continue
       let value=f.value
       if(f.type==='select-one')value=nativeOptions(e).find(o=>tidy(o.text)===value)?.value
       if(!value||e.maxLength>=0&&value.length>e.maxLength)continue
       const set=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value')?.set
       if(!set)continue
       const previous=e.value
       set.call(e,value)
       if(e.value!==value||!e.validity.valid){set.call(e,previous);continue}
       if(e.type==='select-one')cache.native.set(attemptKey(f),value)
     }
   }
   e.dispatchEvent(new Event('input',{bubbles:true}))
   e.dispatchEvent(new Event('change',{bubbles:true}))
   if(e.ownerDocument){
     e.dispatchEvent(new FocusEvent('blur'))
     e.dispatchEvent(new FocusEvent('focusout',{bubbles:true}))
   }
   if(f.kind&&['address','address2','city','state','zip'].includes(f.kind)&&e.value&&e.validity.valid&&e.type!=='file'){
     cache.address.set(f.kind,{node:e,actual:e.value,values:[f.value,...(f.equivalents||[])]})
   }
   if(gate?.blocked&&e.value===f.value)(globalThis.__glideDialogValues??=new WeakMap()).set(e,e.value)
   done.push(f.index)
   }catch{track(f,'exception',{reason:'field interaction error'})}
 }
 if(gate?.current?.()!==gate?.dialog)return {...output(done),interrupted:true}
 return dropdowns.length?finish(done):output(done)
}

export {inspectForm}
