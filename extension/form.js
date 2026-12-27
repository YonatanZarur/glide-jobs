
// Passed as a self-contained function to Chrome's isolated world.
function inspectForm(expectedURL, instructions=null, resume=null){
 if(location.href!==expectedURL||location.protocol!=='https:')return {error:'Page changed. Reopen Glide.'}
 const entries=[]
 const txt=node=>node?.innerText?.trim()||node?.textContent?.trim()||''
 const visible=e=>!e.disabled&&!e.readOnly&&!e.closest('[inert],[hidden],[aria-hidden=true]')&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&e.getBoundingClientRect().width>2
 const labelText=e=>{
   const label=e.labels?.[0]
   if(!label?.contains?.(e))return txt(label)
   const copy=label.cloneNode(true)
   copy.querySelectorAll('select,textarea,input').forEach(node=>node.remove())
   return txt(copy)
 }
 const getLabel=e=>labelText(e)||e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')?.split(' ').map(id=>txt(document.getElementById(id))).join(' ')||''
 const selectable=o=>o.value&&!o.disabled&&!o.parentElement?.disabled
 const nodes=[...document.querySelectorAll('input,select,textarea')]
 const seen=new Set()
 for(const e of nodes){
   if(['submit','button','hidden','reset','image','password','search'].includes(e.type))continue
   if(e.disabled||e.readOnly)continue
   if(!visible(e)&&!(e.type==='file'&&e.labels?.[0]&&visible(e.labels[0])))continue
   let label=getLabel(e),choices=[],group=[e],manual=false
   if(e.type==='radio'){
     if(seen.has(e))continue
     group=nodes.filter(n=>n.type==='radio'&&n.name===e.name&&n.form===e.form&&visible(n))
     group.forEach(n=>seen.add(n))
     label=txt(e.closest('fieldset')?.querySelector('legend'))||e.closest('[role=radiogroup]')?.getAttribute('aria-label')||''
     choices=group.map(getLabel)
     manual=!e.name||!label||choices.some(c=>!c)||new Set(choices).size!==choices.length
     if(group.some(n=>n.checked))continue
   }else if(e.type==='select-one'){
     choices=[...e.options].filter(selectable).map(o=>o.text.trim())
     manual=!choices.length||new Set(choices).size!==choices.length
     if(e.value)continue
   }else if(e.type==='checkbox'){if(e.checked)continue;manual=true}
   else if(e.value)continue
   if(!['text','email','tel','url','number','textarea','date','radio','file','select-one'].includes(e.type)||e.getAttribute('role')==='combobox'||e.autocomplete?.startsWith('cc-'))manual=true
   const required=group.some(n=>n.required||n.getAttribute('aria-required')==='true')||label.includes('*')||!!e.labels?.[0]?.querySelector('.required,[aria-label="required"]')
   if(!label||label.length>1000)manual=true
   entries.push({e,group,label:label.trim().slice(0,1000),type:e.type,choices,required,manual})
 }
 const fields=entries.map(({e,group,...f})=>({...f,manual:f.manual||entries.filter(x=>x.label===f.label).length>1}))
 if(!instructions)return {fields,title:txt(document.querySelector('h1'))||document.title,url:location.href,company:location.hostname}
 const done=[]
 for(const f of instructions){
   const entry=entries[f.index],current=fields[f.index]
   if(!entry||current.manual||!f.value||current.label!==f.label||current.type!==f.type||current.required!==f.required||JSON.stringify(current.choices)!==JSON.stringify(f.choices))continue
   let {e,group}=entry
   if(!e.isConnected||location.href!==expectedURL||e.disabled||e.readOnly)continue
   if(f.type==='radio'){
     if(group.some(n=>n.checked))continue
     e=group[f.choices.indexOf(f.value)]
     if(!e||!visible(e)||getLabel(e)!==f.value)continue
     e.checked=true
   }else{
     if(e.value||getLabel(e).trim()!==f.label)continue
     if(f.type==='file'){
       if(e.accept&&!e.accept.split(',').some(t=>['application/pdf','.pdf','application/*','*/*'].includes(t.trim().toLowerCase())))continue
       if(!f.resume||!resume||resume.name!==f.value)continue
       const transfer=new DataTransfer()
       transfer.items.add(new File([Uint8Array.from(atob(resume.data),x=>x.charCodeAt(0))],resume.name,{type:'application/pdf'}))
       e.files=transfer.files
     }else{
       if(!visible(e))continue
       let value=f.value
       if(f.type==='select-one')value=[...e.options].find(o=>selectable(o)&&o.text.trim()===value)?.value
       if(!value||e.maxLength>=0&&value.length>e.maxLength)continue
       const set=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e),'value')?.set
       if(!set)continue
       set.call(e,value)
       if(e.value!==value||!e.validity.valid){set.call(e,'');continue}
     }
   }
   e.dispatchEvent(new Event('input',{bubbles:true}))
   e.dispatchEvent(new Event('change',{bubbles:true}))
   done.push(f.index)
 }
 return {done}
}

export {inspectForm}
