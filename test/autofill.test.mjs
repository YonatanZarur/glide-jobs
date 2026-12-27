import test from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from '../answers.mjs'
import {inspectForm} from '../extension/form.js'
import {matchQuestion} from '../match.mjs'
import {usageText} from '../extension/usage.js'

test('only equivalent questions and unique choices are reused',()=>{
 const bank=[{label:'Notice period',value:'14 days'},{label:'Why this role?',value:'Old global'}]
 const answer=(label,choices)=>resolve({label,choices,required:true},{authorized:'Yes'},bank,'job').value
 assert.equal(answer('How long is your notice period? *'),'14 days')
 assert.equal(answer('Why this role?'),'')
 assert.equal(answer('Are you legally authorized to work in the U.S.?',['YES','NO']),'YES')
 assert.equal(answer('Are you legally authorized to work in Canada?'),'')
 assert.equal(answer('Are you legally authorized to work in the U.S.?',['Yes','YES']),'')
 bank.push({label:'Your notice period?',value:'One month'})
 assert.equal(answer('How long is your notice period?'),'')
 assert.equal(answer('Notice period'),'14 days')
})

test('mock application fills a native dropdown, radio group and PDF only after review',t=>{
 const url='https://example.org/apply'
 class Control{
   constructor(type,label){
     Object.assign(this,{type,labels:[{innerText:label}],required:true,isConnected:true,validity:{valid:true},maxLength:-1,name:type})
   }
   get value(){return this.v||''}
   set value(v){this.v=v}
   getAttribute(){return null}
   closest(selector){if(selector==='fieldset')return {querySelector:()=>({innerText:'Are you willing to relocate?'})}}
   checkVisibility(){return true}
   getBoundingClientRect(){return {width:100}}
   dispatchEvent(){}
 }
 const menu=new Control('select-one','Degree')
 menu.options=[{value:'',text:'Select'},{value:'b',text:'BSc'}]
 const yes=new Control('radio','Yes'),no=new Control('radio','No'),file=new Control('file','Resume / CV')
 const nodes=[menu,yes,no,file,new Control('file','Transcript'),new Control('submit','Submit')]
 global.location=new URL(url)
 global.document={querySelectorAll:()=>nodes,querySelector:()=>null}
 global.DataTransfer=class{files=[];items={add:f=>this.files.push(f)}}
 t.after(()=>{delete global.location;delete global.document;delete global.DataTransfer})
 const resume={name:'example.pdf',data:btoa('%PDF-1.7')}
 const plan=inspectForm(url).fields.map((f,index)=>resolve({...f,index},{degree:'BSC',relocation:'No',resume},[],'job'))
 assert.equal(menu.value,'')
 assert.equal(file.files,undefined)
 assert.equal(plan[3].manual,true)
 assert.deepEqual(inspectForm(url,plan,resume).done,[0,1,2])
 assert.equal(menu.value,'b')
 assert.equal(no.checked,true)
 assert.equal(yes.checked,undefined)
 assert.equal(file.files[0].name,resume.name)
 assert.equal(nodes[4].files,undefined)
})

test('timeouts and invented responses never become answers or fake zero costs',async()=>{
 for(const send of [async()=>{throw Error('timeout')},async()=>Response.json({choices:[{message:{content:'invented'}}]})]){
   const {delta,suggestion}=await matchQuestion('Question',[{label:'Other',value:'Value'}],{},send)
   assert.equal(suggestion,undefined)
   assert.equal(delta.calls,1)
   assert.match(usageText(delta),/incomplete/)
 }
})

test('popup requires explicit review of a suggested answer before saving and filling',async t=>{
 const elements=[],requests=[],fills=[]
 class Element{
   constructor(tag){this.tag=tag;this.value='';elements.push(this)}
   append(){}
   remove(){}
   replaceChildren(){}
 }
 const form=new Element('form'),status=new Element('p')
 global.document={querySelector:q=>q==='form'?form:status,createElement:tag=>new Element(tag)}
 const tab={id:1,url:'https://example.org/apply'},app={id:2,url:'http://127.0.0.1:4317/'}
 const field={index:0,label:'What do friends call you?',type:'text',choices:[],required:true,value:'',matcher:'mock',local:true}
 global.chrome={tabs:{query:async q=>[q.active?tab:app]},scripting:{executeScript:async({target,args})=>{
   const body=args[1]
   if(target.tabId===tab.id){
     if(body)fills.push(body)
     return [{result:body?{done:[0]}:{url:tab.url,fields:[field]}}]
   }
   requests.push(body)
   if(body.match)return [{result:{suggestion:{label:'Preferred name',value:'Jamie'},ai:{calls:1}}}]
   return [{result:{plan:[{...field,value:body.answers?.[0]?.value||''}],account:'mock',record:{ai:{}}}}]
 }}}
 t.after(()=>{delete global.chrome;delete global.document})
 await import('../extension/popup.js')
 await new Promise(resolve=>setImmediate(resolve))
 const button=text=>elements.find(e=>e.tag==='button'&&e.textContent===text)
 assert.equal(requests.length,1)
 await button('Find a saved answer with AI').onclick()
 const input=elements.find(e=>e.tag==='textarea')
 assert.equal(input.value,'')
 assert.equal(fills.length,0)
 button('Use this answer for review').onclick()
 assert.equal(input.value,'Jamie')
 assert.equal(fills.length,0)
 assert.equal(requests.some(r=>r.answers),false)
 await form.onsubmit({preventDefault(){}})
 assert.equal(requests.at(-1).answers[0].local,true)
 assert.equal(fills.length,1)
 assert.equal(fills[0][0].value,'Jamie')
 assert.match(status.textContent,/Filled 1 of 1/)
})
