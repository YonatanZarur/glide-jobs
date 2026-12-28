import {inspectForm} from './form.js'

const status=document.querySelector('#status'), form=document.querySelector('form')
const base='http://127.0.0.1:4317/'
function message(text){status.textContent=text}
function add(parent,tag,text){
 const node=document.createElement(tag)
 node.textContent=text||''
 parent.append(node)
 return node
}
async function run(tab,func,...args){
 const [response]=await chrome.scripting.executeScript({target:{tabId:tab.id},func,args})
 if(!response?.result||response.result.error)throw Error(response?.result?.error||'Unable to access this tab. Reopen Glide.')
 return response.result
}
async function start(){
 const [tab]=await chrome.tabs.query({currentWindow:true,active:true})
 if(!tab?.url?.startsWith('https://'))throw Error('Open an HTTPS application form to begin.')
 const [app]=await chrome.tabs.query({url:'http://127.0.0.1/*'}).then(tabs=>tabs.filter(t=>t.url===base))
 if(!app)throw Error('Open '+base+' in Chrome and sign in before using Glide Autofill.')
 const request=await run(tab,inspectForm,tab.url)
 const cardHelp='Required résumé missing. Click SELECT on the Resume card, then reopen Glide while Your Desktop is visible. You can also use SELECT FILES on ADP.'
 if(request.fields.length===1&&request.fields[0].type==='resume-card'){message(cardHelp);return}
 if(!request.fields.length)throw Error('No empty fields found. Open the application form directly. Embedded forms and custom controls may need manual entry.')
 const prepare=(extra,path='prepare')=>run(app,async (url,body,path)=>{
   if(location.href!==url)return {error:'Open the Glide dashboard first.'}
   return await (await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json()
 },base,{...request,...extra},path)
 const {plan,account,record,aiHost}=await prepare({})
 if(!plan.length)throw Error('No empty fields match your autofill settings. Check the form manually.')
 message('Review what will be shared with '+new URL(tab.url).hostname+'. Uncheck any field to skip it. Glide never submits.')
 const meter=add(form,'small')
 function report(u={}){
   const cost=u.missing||u.unpriced?'cost unknown':'$'+(u.cost||0).toFixed(6)+' estimated'
   meter.textContent='AI · '+(u.calls||0)+' calls · '+((u.input||0)+(u.output||0))+' known tokens · '+cost+'. '+(aiHost?'Only “Suggest match” uses AI.':'AI off. All matching is local.')
 }
 report(record.usage)
 const inputs=[]
 for(const f of plan){
   const row=add(form,'section')
   if(f.type==='resume-card'){add(row,'p',cardHelp);continue}
   if(f.resume&&!f.value){add(row,'p','Required résumé missing. Add a PDF to your Glide profile or choose a file on the application.');continue}
   if(f.resume)add(row,'p','Required résumé missing. Filling this field may upload the file immediately.')
   const title=add(row,'label')
   const check=add(title,'input')
   check.type='checkbox'
   check.checked=!f.manual&&!(f.resume&&!f.value)
   check.disabled=!check.checked
   add(title,'strong',f.label||'Unlabeled field')
   if(request.fields[f.index]?.followUp)add(row,'p','If you choose No, reopen Glide after filling to review the follow-up question.')
   if(['radio','dropdown','select-one'].includes(f.type))add(row,'small',f.choices.length?' · '+f.choices.length+' choices':' · Options unavailable')
   if(!check.checked){add(row,'p','Complete this on the site.');continue}
   if(f.value){add(row,'small',' · '+f.source);add(row,'p',f.value);inputs.push({f,check});continue}
   const input=add(row,f.choices.length?'select':'textarea')
   if(f.choices.length){
     input.add(new Option('Choose an answer',''))
     f.choices.forEach(c=>input.add(new Option(c,c)))
   }else input.placeholder=f.type==='dropdown'?'Exact option text':'Your answer'
   const label=add(row,'label'), local=add(label,'input')
   local.type='checkbox';local.checked=f.localOnly||!f.source
   local.disabled=!!f.localOnly
   add(label,'span','Remember only for this job')
   if(aiHost&&f.unrecognized&&!['radio','dropdown','select-one'].includes(f.type)&&!/^(address|phone|state|country|zip|city|legal |postal|street|province)/i.test(f.label)){
     add(row,'p','Optional AI sends this question and reusable question labels to '+aiHost+'. No saved values are sent.')
     const ask=add(row,'button','Suggest match · uses AI')
     ask.type='button'
     ask.onclick=async()=>{
       ask.disabled=true
       try{
         const {suggestion,usage}=await prepare({account,field:f},'match')
         report(usage)
         if(!suggestion){add(row,'p','No confident match. Enter your answer.');return}
         add(row,'p','Possible match for “'+suggestion.label+'” — '+suggestion.value)
         const accept=add(row,'button','Use this saved answer')
         accept.type='button'
         accept.onclick=()=>{input.value=suggestion.value;accept.remove()}
       }catch(e){add(row,'p',e.message)}
     }
   }
   inputs.push({f,check,input,local})
 }
 const footer=add(form,'footer')
 const note=add(footer,'p')
 const submit=add(footer,'button','Save answers and fill')
 if(!inputs.length){submit.remove();return}
 form.onsubmit=async event=>{
   event.preventDefault()
   submit.disabled=true
   try{
     const selected=inputs.filter(i=>i.check.checked)
     if(!selected.length)throw Error('Select at least one field.')
     const answers=selected.filter(i=>i.input).map(i=>({label:i.f.label,value:i.input.value.trim(),local:i.local.checked}))
     if(answers.some(a=>!a.value))throw Error('Answer each question or uncheck it to skip.')
     const result=await prepare({account,answers,fill:true})
     const approved=selected.map(i=>{
       const actual=result.plan.find(a=>a.index===i.f.index)
       if(!actual||actual.value!==(i.f.value||i.input.value.trim()))throw Error('Profile changed. Reopen Glide to review.')
       return actual
     })
     const {done}=await run(tab,inspectForm,tab.url,approved,approved.some(f=>f.resume)?result.resume||null:null)
     form.replaceChildren()
     const skipped=approved.filter(f=>!done.includes(f.index)).map(f=>f.label)
     message('Filled '+done.length+' of '+approved.length+' selected fields. '+(skipped.length?'Check manually — '+skipped.join(', ')+'. ':'')+'Review the form before submitting yourself.')
   }catch(e){note.textContent=e.message;submit.disabled=false}
 }
}
start().catch(e=>message(e.message))

