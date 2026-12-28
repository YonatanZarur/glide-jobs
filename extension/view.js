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
 const cardHelp='Click SELECT on the résumé card and reopen Glide while Your Desktop is visible.'
 if(!result){add(form,'p','No empty accessible fields. Check the current step or open the application directly.');return}
 const {plan,record,aiHost}=result
 const meter=add(form,'small')
 function report(u={}){
   const cost=u.missing||u.unpriced?'cost unknown':'$'+(u.cost||0).toFixed(6)+' estimated'
   meter.textContent='AI · '+(u.calls||0)+' calls · '+((u.input||0)+(u.output||0))+' known tokens · '+cost+'. '+(aiHost?'Only “Suggest match” uses AI.':'All matching is local.')
 }
 report(record.usage)
 if(request.issues?.length)add(form,'p',request.issues.join(' · '))
 if(!plan.length)add(form,'p','No more matching fields detected. Check the employer form before submitting.')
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
   if(f.manual||(['select-one','dropdown','radio'].includes(f.type)&&!f.choices.length)){add(row,'p','Complete this on the site.');continue}
   if(f.value&&!f.failed){add(row,'small',' · '+f.source);add(row,'p',f.value);inputs.push({f,check});continue}
   if(f.failed)add(row,'p','The site did not accept '+f.value+'. Correct it here or choose the option on site.')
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
   if(aiHost&&f.unrecognized&&!privateQuestion(f.label)&&!f.choices.length){
     const ask=add(row,'button','Suggest match · uses AI')
     ask.type='button'
     add(row,'small','Sends question labels only to '+aiHost+'.')
     ask.onclick=async()=>{
       ask.disabled=true
       try{
         const {suggestion,usage}=await flow.match(request,f)
         report(usage)
         if(!suggestion){add(row,'p','No confident match.');return}
         const accept=add(row,'button','Use '+suggestion.label+' · '+suggestion.value)
         accept.type='button'
         accept.onclick=()=>{input.value=suggestion.value;check.checked=true;input.dataset.mapping=suggestion.key||'';input.dataset.mappingValue=suggestion.value;accept.remove()}
       }catch(e){add(row,'p',e.message)}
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
