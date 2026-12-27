import {usageText} from './usage.js'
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
 if(!request.fields.length)throw Error('No empty fields found. Open the application form directly. Embedded forms and custom controls may need manual entry.')
 const prepare=extra=>run(app,async (url,body)=>{
   if(location.href!==url)return {error:'Open the Glide dashboard first.'}
   return await (await fetch(body.match?'/api/match':'/api/prepare',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json()
 },base,{...request,...extra})
 const {plan,account,record}=await prepare({})
 if(!plan.length)throw Error('No empty fields match your autofill settings. Check the form manually.')
 message('Review what will be shared with '+new URL(tab.url).hostname+'. Uncheck any field to skip it. Glide never submits.')
 const meter=add(form,'p',usageText(record.ai))
 add(form,'small','Scanning, saved answers, uploads and filling use no AI tokens.')
 const inputs=[]
 for(const f of plan){
   const row=add(form,'section')
   const title=add(row,'label')
   const check=add(title,'input')
   check.type='checkbox'
   check.checked=!f.manual&&!(f.resume&&!f.value)
   check.disabled=!check.checked
   add(title,'strong',f.label||'Unlabeled field')
   if(!check.checked){add(row,'p','Complete this on the site.');continue}
   add(row,'small',f.source)
   if(f.value){add(row,'p',f.value);inputs.push({f,check});continue}
   const input=add(row,f.choices.length?'select':'textarea')
   if(f.choices.length){
     input.add(new Option('Choose an answer',''))
     f.choices.forEach(c=>input.add(new Option(c,c)))
   }else input.placeholder='Your answer'
   const label=add(row,'label'), local=add(label,'input')
   local.type='checkbox';local.checked=f.local;local.disabled=f.restricted
   add(label,'span',f.restricted?'Only for this job':'Remember only for this job')
   if(f.matcher){
     add(row,'p','Optional AI sends this question and up to 12 reusable question labels to '+f.matcher+'. Uses tokens.')
     const match=add(row,'button','Find a saved answer with AI')
     match.type='button'
     match.onclick=async()=>{
       if(input.value.trim())return
       match.disabled=true
       match.textContent='Checking saved questions…'
       try{
         const result=await prepare({match:true,account,index:f.index})
         meter.textContent=usageText(result.ai)
         const a=result.suggestion
         match.remove()
         if(!a)return add(row,'p','No confirmed match. Enter your own answer.')
         add(row,'p','Possible match · '+a.label+' — '+a.value)
         const accept=add(row,'button','Use this answer for review')
         accept.type='button'
         accept.onclick=()=>{if(!input.value.trim()){input.value=a.value;accept.remove()}}
       }catch(e){match.textContent=e.message}
     }
     input.oninput=()=>{if(match.isConnected&&!match.disabled)match.hidden=!!input.value.trim()}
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
     meter.textContent=usageText(result.record.ai)
     form.replaceChildren(meter)
     for(const f of approved){
       const row=add(form,'section')
       add(row,'strong',f.label)
       add(row,'p',done.includes(f.index)?f.value:'Skipped · Check on the site')
     }
     message('Filled '+done.length+' of '+approved.length+' selected fields. Review remaining questions, submit on the site, then mark this job applied in Glide.')
   }catch(e){note.textContent=e.message;submit.disabled=false}
 }
}
start().catch(e=>message(e.message))

