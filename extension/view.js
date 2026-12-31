import {privateQuestion,selectedItems} from './engine.js'
export function add(parent,tag,text){
 const node=document.createElement(tag)
 node.textContent=text||''
 parent.append(node)
 return node
}
export function summary(root,fields){
 if(!fields.length)return
 const details=add(root,'details')
 add(details,'summary','Review '+fields.length+' filled answers')
 for(const f of fields){
   add(details,'strong',f.part?f.label+' ('+f.part+')':f.label)
   add(details,'p',f.value)
 }
}
export function review(form,flow,{request,result,filled},refresh,saving=()=>{},learned=()=>{}){
 form.onsubmit=e=>e.preventDefault()
 form.replaceChildren()
 summary(form,filled)
 const cardHelp='Open the résumé picker and choose Your Desktop. Glide will check the upload field.'
 if(!result){add(form,'p','No empty accessible fields. Check the current step or open the application directly.');return}
 const {plan,record}=result
 if(record?.usage)add(form,'small','Local AI · '+(record.usage.localCalls||0)+' runs · '+(record.usage.localInput||0)+' input tokens · $0 API cost')
 if(request.issues?.length)add(form,'p',request.issues.join(' · '))
 if(!plan.length)return
 const inputs=[]
 for(const f of plan){
   const row=add(form,'section')
   if(f.type==='resume-card'){add(row,'p',cardHelp);continue}
   if(f.document&&!f.value){add(row,'p','Add a PDF to your Glide profile or choose a file on the application.');continue}
   const title=add(row,'label')
   const check=add(title,'input')
   check.type='checkbox'
   check.checked=!f.manual&&!f.document&&!(f.value&&privateQuestion(f.label))
   check.disabled=!!f.manual
   add(title,'strong',f.part?f.label+' ('+f.part+')':f.label||'Unlabeled field')
   if(f.document)add(row,'p','Check to attach. The site may upload this file immediately.')
   if(request.fields[f.index]?.followUp)add(row,'p','Choosing No will reveal a follow-up question.')
   if(f.operationFailed){add(row,'p','Glide knows this answer, but could not select a unique option. Choose it on the site or retry the field.');if(f.manual)continue}
   if(f.manual||(['select-one','dropdown','radio'].includes(f.type)&&!f.choices.length)){add(row,'p','Complete this on the site.');continue}
   if(f.value&&!f.failed){add(row,'small',' · '+f.source);add(row,'p',f.value);inputs.push({f,check});continue}
   if(f.failed)add(row,'p','The site did not accept '+f.value+'. Correct it here or choose the option on site.')
   if(!f.value&&!f.operationFailed)add(row,'small',f.prediction?.model==='unavailable'?'Local model unavailable. Please confirm this answer.':'No unique, confirmed match. Choose or enter your answer.')
   if(f.suggestion&&f.choices.includes(f.suggestion))add(row,'small','Possible match from local model · '+f.suggestion+'. Choose only if correct.')
   const input=add(row,f.choices.length?'select':'textarea')
   input.setAttribute('aria-label',f.label)
   if(f.choices.length){
     if(f.type==='select-multiple')input.multiple=true
     else input.add(new Option('Choose an answer',''))
     f.choices.forEach(c=>input.add(new Option(c,c)))
   }else input.placeholder='Leave blank to skip'
   if(f.failed){input.value=f.value;check.checked=false}
   input.oninput=()=>{check.checked=!!input.value.trim()}
   const rememberLabel=add(row,'label'),remember=add(rememberLabel,'input')
   remember.type='checkbox';remember.checked=!f.part&&!privateQuestion(f.label);remember.disabled=!!f.part
   add(rememberLabel,'span','Save this answer')
   add(row,'br')
   const label=add(row,'label'),local=add(label,'input')
   local.type='checkbox';local.checked=f.localOnly||privateQuestion(f.label)
   local.disabled=!!f.localOnly
   add(label,'span','Only for this job')
   remember.onchange=()=>{local.disabled=!!f.localOnly||!remember.checked}
   remember.onchange()
   if(f.unrecognized&&!privateQuestion(f.label)&&!f.choices.length&&Object.keys(result.links||{}).length){
     const link=add(row,'button','Link to a profile field')
     link.type='button'
     link.onclick=()=>{
       link.remove()
       const menu=add(row,'select')
       menu.setAttribute('aria-label','Link '+f.label)
       menu.add(new Option('Choose a profile field',''))
       for(const [key,value] of Object.entries(result.links)){
         const suggested=key===f.prediction?.key&&f.prediction.score>=.63
         menu.add(new Option((suggested?'Suggested · ':'')+key+' — '+value.slice(0,70),key))
       }
       menu.onchange=()=>{
         const value=result.links[menu.value]||''
         input.value=value;input.dataset.mappingValue=value;input.dataset.mapping=menu.value
         check.checked=!!value;remember.checked=true
       }
     }
   }
   inputs.push({f:f.failed?{...f,value:''}:f,check,input,local,remember})
 }
 form.onsubmit=e=>e.preventDefault()
 if(!inputs.length)return
 const footer=add(form,'footer')
 const note=add(footer,'p')
 const submit=add(footer,'button','Save and fill answers')
 form.onsubmit=async e=>{
   e.preventDefault()
   const selected=selectedItems(inputs)
   if(!selected.length){note.textContent='Choose or enter an answer first.';return}
   submit.disabled=true
   saving(true)
   note.textContent='Applying answers…'
   try{
     const done=await flow.answer(request,selected)
     saving(false)
     if(selected.some(i=>i.input&&i.remember.checked))learned()
     await refresh([...filled,...done],selected.length-done.length)
   }catch(err){saving(false);note.textContent=err.message;submit.disabled=false}
 }
}
