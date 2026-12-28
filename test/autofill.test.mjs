import test from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from '../answers.mjs'
import {classify,optionsFor,accumulate} from '../match.mjs'
import {inspectForm} from '../extension/form.js'
const state={profile:{first:'Ada',phone:'5551234567',scope:'links',linkedin:'https://example.org/ada',resume:{name:'cv.pdf'}},answers:[
 {label:'Current or most recent employer',value:'MockCo',scope:''},
 {label:'Notice period',value:'Two weeks',scope:''},
 {label:'Why this company?',value:'Only A',scope:'jobA'}
]}
const field=(label,type='text',choices=[])=>({label,type,choices,required:true})
const config={rates:[1,2],url:'https://mock.invalid',model:'mock'}
test('known fields, prior answers, links, and scoped answers bypass model even if configured',async()=>{
 let calls=0
 for(const [label,value] of [['Please enter your first name: *','Ada'],['Mobile phone number','5551234567'],['What is your notice period?','Two weeks'],['Who is your current or most recent employer?','MockCo'],['LinkedIn Profile URL',state.profile.linkedin],['Why this company?','Only A']]){
   const f=field(label)
   assert.equal(resolve(f,state.profile,state.answers,'jobA').value,value)
   await classify(label,optionsFor(f,state,'jobA'),config,()=>{calls++})
 }
 assert.equal(calls,0)
 assert.equal(resolve(field('Why this company?'),state.profile,state.answers,'jobB').value,'')
 assert.equal(resolve(field('First name of reference'),state.profile,state.answers,'jobA').value,'')
 assert.equal(resolve(field('Notice period','select-one',['3 weeks']),state.profile,state.answers,'jobA').value,'')
})
test('model may select an index only, receives no profile values, and usage stays with the job',async()=>{
 const f=field('Usual time before you could leave work?')
 const opts=optionsFor(f,state,'jobA')
 assert.ok(opts.length)
 const job={},other={}
 for(const text of ['1','invented answer','0','999']){
   const result=await classify(f.label,opts,config,async(url,init)=>{
     assert.doesNotMatch(init.body,/Ada|MockCo|5551234567|Only A|Two weeks|cv.pdf/)
     return {ok:true,json:async()=>({choices:[{message:{content:text}}],usage:{prompt_tokens:10,completion_tokens:2}})}
   })
   assert.equal(result.suggestion,text==='1'?opts[0]:null)
   accumulate(job,result.usage)
 }
 assert.equal(job.usage.calls,4);assert.equal(job.usage.input,40);assert.equal(job.usage.output,8)
 assert.equal(job.usage.cost,56/1e6);assert.equal(other.usage,undefined)
 const failed=await classify(f.label,opts,config,async()=>{throw Error()})
 assert.equal(failed.usage.missing,1);assert.equal(failed.suggestion,null)
})
test('mock native dropdown, file input and unknown question fill only reviewed fields without submitting',async t=>{
 const url='https://mock.invalid/jobs/5'
 class Input{
   constructor(label,type){this.type=type;this.labels=[{innerText:label}];this.value='';this.isConnected=true;this.required=true;this.validity={valid:true};this.maxLength=-1}
   closest(){return null} checkVisibility(){return true} getBoundingClientRect(){return {width:60}}
   getAttribute(){return null} get value(){return this.v} set value(v){this.v=v}
   dispatchEvent(e){assert.ok(['input','change'].includes(e.type))}
 }
 const select=new Input('Notice period','select-one'),resume=new Input('Resume/CV *','file'),unknown=new Input('Tell us about a project','textarea')
 select.options=[{text:'TWO WEEKS',value:'2'},{text:'One month',value:'4'}]
 global.location=new URL(url)
 global.document={querySelectorAll:()=>[select,resume,unknown],querySelector:()=>null,title:'Mock'}
 global.DataTransfer=class {files=[];items={add:file=>this.files.push(file)}}
 t.after(()=>{delete global.DataTransfer;delete global.location;delete global.document})
 const {fields}=inspectForm(url)
 const plan=fields.map((f,index)=>resolve({...f,index},state.profile,state.answers,'jobA'))
 assert.deepEqual(inspectForm(url,plan,{name:'cv.pdf',data:btoa('%PDF-mock')}).done,[0,1])
 assert.equal(select.value,'2');assert.equal(await resume.files[0].text(),'%PDF-mock')
 assert.equal(unknown.value,'')
})
