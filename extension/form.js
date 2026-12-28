
// Passed as a self-contained function to Chrome's isolated world.
function inspectForm(expectedURL, instructions=null, resume=null){
 if(location.href!==expectedURL||location.protocol!=='https:')return {error:'Page changed. Reopen Glide.'}
 const entries=[]
 const adp=location.hostname==='recruiting.adp.com'
 const txt=node=>node?.innerText?.trim()||node?.textContent?.trim()||''
 const visible=e=>!e.disabled&&!e.readOnly&&!e.closest('[inert],[hidden],[aria-hidden=true]')&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&e.getBoundingClientRect().width>2
 const controls='input:not([type=hidden]),select,textarea,[role=combobox],[role=listbox],button[aria-haspopup=listbox],button[data-automation-id=selectWidget]'
 const custom=e=>e.tagName!=='SELECT'&&(e.matches?.('[role=combobox],[role=listbox],button[aria-haspopup=listbox],button[data-automation-id=selectWidget]'))
 const tidy=s=>s.replace(/[\u200b-\u200f\ufeff]/g,'').replace(/\s+/g,' ').trim()
 const placeholder=s=>/^(?:[\p{Pd}− ]*)(?:please )?(?:select|specify|choose)(?: (?:one|an option|a value))?[. …\p{Pd}−]*$/iu.test(tidy(s))
 const star=/[*＊\uf069]|\(required\)/i
 const marked=n=>{
   if(!n)return false
   if(n.matches?.('.required,.is-required,[data-required=true],[aria-required=true]')||
     n.querySelector?.('.fa-asterisk,.required-indicator,[aria-label="required" i],[data-automation-id=requiredIndicator]'))return true
   if(!n.nodeType)return false
   return [n,...n.querySelectorAll('span,i,sup')].some(x=>['::before','::after'].some(side=>star.test(getComputedStyle(x,side).content)))
 }
 const nearby=e=>{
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
   return {caption,required}
 }
 const hints={'given-name':'First name','family-name':'Last name',email:'Email',tel:'Phone number','address-line1':'Address 1','address-line2':'Address 2','address-level2':'City','address-level1':'State of residence','postal-code':'ZIP Code','country-name':'Country of residence'}
 const names={address1:'Address 1',addressline1:'Address 1',address2:'Address 2',city:'City',state:'State',stateprovince:'State',zipcode:'ZIP Code',postalcode:'Postal code',phonetype:'Phone Type',country:'Country',firstname:'First name',lastname:'Last name',email:'Email',phonenumber:'Phone number'}
 const basicLabel=e=>txt(e.labels?.[0])||e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')?.split(' ').map(id=>txt(document.getElementById(id))).join(' ')||''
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
 const getLabel=e=>{
   if(e===resumeInput)return 'Resume'
   let raw=tidy(basicLabel(e))
   const adjacent=nearby(e).caption
   if(!raw||placeholder(raw)||!raw.replace(star,'').trim())raw=adjacent
   if(!raw&&e.type!=='file'){
     const hint=hints[e.autocomplete?.split(' ').pop()]
     const key=(e.name||e.getAttribute('data-automation-id')||e.id||'').toLowerCase().replace(/[-_ ]/g,'')
     raw=hint||(Object.hasOwn(names,key)?names[key]:'')||e.placeholder||''
   }
   raw=tidy(raw.replace(/\uf069/g,'*'))
   if(/^state[ *:]*$/i.test(raw)&&adp&&/contact information/i.test(document.body.innerText))raw='State of residence'
   if(e.type!=='file'||!/^((attach|upload)( file)?)?$/i.test(raw))return raw
   const group=e.closest('fieldset,[role=group],.file-upload,.file-upload-wrapper')
   if(!group||group.querySelectorAll('input[type=file]').length!==1)return raw
   return txt(group.querySelector('legend,.label,.file-upload__label'))||group.getAttribute('aria-label')||raw
 }
 const nodes=[...document.querySelectorAll(controls)]
 const uploads=missingResume?nodes.filter(n=>n.type==='file'):[]
 const resumeInput=uploads.length===1&&/upload your resume\/cv/i.test(page)&&
   !/cover letter|additional documents/i.test(page)&&desktopPicker(uploads[0])?uploads[0]:null
 const valueText=e=>tidy(e.tagName==='INPUT'?e.value:txt(e.querySelector?.('.k-input,.k-input-value-text,[data-automation-id=selectedItem]')||e))
 const menu=e=>{
   const ids=[e.getAttribute('aria-controls'),e.getAttribute('aria-owns')].filter(Boolean).join(' ').split(/\s+/)
   const list=ids.filter(Boolean).map(id=>document.getElementById(id)).find(Boolean)
   if(list)return list
   return e.closest?.('[data-automation-id^="formField-"],.k-dropdown,.form-group')?.querySelector('[role=listbox]:not([aria-haspopup]),ul.k-list')
 }
 const choicesIn=list=>[...(list?.querySelectorAll('[role=option],li.k-item,[data-automation-id=promptOption]')||[])]
   .filter(n=>n.getAttribute('aria-disabled')!=='true'&&!n.disabled&&tidy(txt(n))&&!placeholder(txt(n)))
 const choicesFor=e=>choicesIn(menu(e))
 const delay=ms=>new Promise(r=>setTimeout(r,ms))
 const unsafe=e=>e.closest('a,button:not([type=button]),input[type=submit],input[type=image],input[type=reset],[contenteditable=true]')
 const canOpen=e=>!unsafe(e)&&
   (e.matches('[aria-haspopup=listbox],[role=combobox],button[data-automation-id=selectWidget],.k-dropdown,.k-picker')||
    (e.matches('[role=listbox]')&&(e.hasAttribute('aria-expanded')||e.hasAttribute('aria-owns')||adp)))
 const openChoices=async e=>{
   const lists=()=>[...document.querySelectorAll('[role=listbox],ul.k-list')].filter(visible)
   const before=new Set(lists())
   const opened=e.getAttribute('aria-expanded')==='true'
   const trigger=adp?e.querySelector('.k-dropdown-wrap,.k-select,.k-input')||e:e
   const toggle=()=>{if(!unsafe(trigger))trigger.click()}
   if(!opened)toggle()
   const close=()=>{
     if(!opened&&e.isConnected&&(e.getAttribute('aria-expanded')==='true'||lists().some(n=>!before.has(n))))toggle()
   }
   for(let i=0;i<24;i++){
     if(i===7&&adp&&!unsafe(trigger)&&!opened&&e.getAttribute('aria-expanded')!=='true'&&!lists().some(n=>!before.has(n))){
       trigger.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0,buttons:1}))
       trigger.dispatchEvent(new MouseEvent('mouseup',{bubbles:true,button:0}))
     }
     await delay(60)
     let options=choicesFor(e).filter(visible)
     if(!options.length){
       const added=lists().filter(n=>!before.has(n)&&n!==e)
       if(added.length===1)options=choicesIn(added[0]).filter(visible)
     }
     if(options.length)return {options,close}
     if(adp&&i>4&&choicesFor(e).length)return {options:choicesFor(e),close}
   }
   return {options:[],close}
 }
 const nativeOptions=e=>[...e.options].filter(o=>o.value&&!o.disabled&&!placeholder(o.text))
 const dropdowns=[]
 const finish=async done=>{
   for(const {e,f} of dropdowns){
     if(location.href!==expectedURL||!e.isConnected||!visible(e)||getLabel(e)!==f.label||e.type==='submit')continue
     const text=valueText(e)
     if(text&&!placeholder(text))continue
     if(!canOpen(e)||!f.choices.includes(f.value))continue
     const {options,close}=await openChoices(e)
     const exact=options.filter(o=>visible(o)&&tidy(txt(o))===f.value)
     if(exact.length===1&&location.href===expectedURL&&e.isConnected&&getLabel(e)===f.label&&
        !unsafe(exact[0])){
       exact[0].click()
       await new Promise(r=>setTimeout(r,100))
       if(valueText(e).toLowerCase()===tidy(f.value).toLowerCase())done.push(f.index)
     }else close()
   }
   return {done}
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
 const seen=new Set()
 for(const e of nodes){
   if(['submit','hidden','reset','image','password','search'].includes(e.type)||e.type==='button'&&!custom(e))continue
   const section=identity.get(e)
   if(section){
     const {group,choices,label,active}=section
     if(active&&e===group[0]&&!group.some(n=>n.checked)){
       const manual=group.some(n=>n.disabled||n.readOnly||n.getAttribute('aria-disabled')==='true')
       entries.push({e,group,label,type:'radio',choices,required:true,manual,followUp:followUp&&label==='Are you Hispanic or Latino?'})
     }
     continue
   }
   if(e!==resumeInput&&!visible(e)&&!(e.type==='file'&&e.labels?.[0]&&visible(e.labels[0])))continue
   let label=getLabel(e),choices=[],group=[e],manual=false
   if(custom(e)){
     if(e.closest('[role=option]')||e.querySelector?.('input:not([type=hidden]),select')&&[...e.querySelectorAll('input,select')].some(visible))continue
     const text=valueText(e)
     if(text&&!placeholder(text))continue
     choices=choicesFor(e).map(o=>tidy(txt(o)))
     manual=e.getAttribute('aria-disabled')==='true'||e.getAttribute('aria-multiselectable')==='true'||e.type==='submit'
   }else if(e.type==='radio'){
     if(seen.has(e))continue
     group=nodes.filter(n=>n.type==='radio'&&!identity.has(n)&&n.name===e.name&&n.form===e.form&&visible(n))
     group.forEach(n=>seen.add(n))
     label=txt(e.closest('fieldset')?.querySelector('legend'))||e.closest('[role=radiogroup]')?.getAttribute('aria-label')||''
     choices=group.map(getLabel)
     manual=!e.name||!label||choices.some(c=>!c)||new Set(choices).size!==choices.length
     if(group.some(n=>n.checked))continue
   }else if(e.type==='select-one'){
     choices=nativeOptions(e).map(o=>tidy(o.text))
     manual=new Set(choices).size!==choices.length
     if(e.value&&!placeholder(e.selectedOptions?.[0]?.text||''))continue
   }else if(e.type==='checkbox'){if(e.checked)continue;manual=true}
   else if(e.value)continue
   if((!custom(e)&&!['text','email','tel','url','number','textarea','date','radio','file','select-one'].includes(e.type))||e.autocomplete?.startsWith('cc-'))manual=true
   const required=e===resumeInput||group.some(n=>n.required||n.getAttribute('aria-required')==='true'||n.getAttribute('data-required')==='true'||n.getAttribute('aria-labelledby')?.split(/\s+/).some(id=>marked(document.getElementById(id))))||star.test(label)||marked(e.labels?.[0])||nearby(e).required||!!e.labels?.[0]?.querySelector('.required,[aria-label="required"]')
   if(!label||label.length>1000)manual=true
   entries.push({e,group,label:label.trim().slice(0,1000),type:custom(e)?'dropdown':e.type,choices,required,manual})
 }
 if(missingResume&&!resumeInput&&!uploads.some(e=>e.files?.length||e.value)&&
    !entries.some(f=>f.type==='file'&&f.required&&/resume/i.test(f.label))){
   entries.push({label:'Resume',type:'resume-card',required:true,manual:true,choices:[]})
 }
 const fields=entries.map(({e,group,...f})=>({...f,manual:f.manual||entries.filter(x=>x.label===f.label).length>1}))
 if(!instructions){
   const scan={fields,title:txt(document.querySelector('h1'))||document.title,url:location.href,company:location.hostname}
   const pending=fields.filter(f=>f.type==='dropdown'&&f.required&&!f.manual)
   if(!pending.length)return scan
   return (async()=>{
     for(const f of pending){
       const {e}=entries[fields.indexOf(f)]
       if(!canOpen(e)||!e.isConnected||location.href!==expectedURL){f.manual=true;continue}
       if(!f.choices.length){
         const {options,close}=await openChoices(e)
         f.choices=options.map(o=>tidy(txt(o)))
         close()
         await delay(220)
       }
       f.manual=!f.choices.length||new Set(f.choices).size!==f.choices.length
     }
     return scan
   })()
 }
 const done=[]
 for(const f of instructions){
   const entry=entries[f.index],current=fields[f.index]
   if(!entry||current.manual||!f.value||current.label!==f.label||current.type!==f.type||current.required!==f.required||(f.type!=='dropdown'&&JSON.stringify(current.choices)!==JSON.stringify(f.choices)))continue
   let {e,group}=entry
   if(f.type==='dropdown'){dropdowns.push({e,f});continue}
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
     }else if(!visible(e)||getLabel(e)!==f.value)continue
     e.checked=true
   }else{
     if((e.value&&!(f.type==='select-one'&&placeholder(e.selectedOptions?.[0]?.text||'')))||getLabel(e).trim()!==f.label)continue
     if(f.type==='file'){
       if(!f.resume||!resume||resume.name!==f.value||e.files?.length||(e===resumeInput&&!desktopPicker(e)))continue
       const transfer=new DataTransfer()
       transfer.items.add(new File([Uint8Array.from(atob(resume.data),x=>x.charCodeAt(0))],resume.name,{type:'application/pdf'}))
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
     }
   }
   e.dispatchEvent(new Event('input',{bubbles:true}))
   e.dispatchEvent(new Event('change',{bubbles:true}))
   done.push(f.index)
 }
 return dropdowns.length?finish(done):{done}
}

export {inspectForm}
