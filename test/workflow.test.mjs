import test from 'node:test'
import assert from 'node:assert/strict'
import {equivalent} from '../extension/options.js'
import {lookupOptions} from '../extension/choices.js'
import {resolve,choice} from '../extension/answers.js'
import {applicationURL,samePosting,session,automatic,selectedItems} from '../extension/engine.js'
import {inspectSubmission} from '../extension/submit.js'
import {inspectForm} from '../extension/form.js'

test('education lookups match saved months and years without inventing a term',()=>{
 const dates=lookupOptions('2028-09-12','gradDate',{})
 assert.ok(dates.includes('September 2028')&&dates.includes('Sep 2028'))
 assert.ok(!dates.includes('Fall 2028')&&!dates.includes('September')&&!dates.includes('2028'))
 assert.ok(lookupOptions('September','schoolStart',{}).includes('09'))
 assert.deepEqual(lookupOptions('2028','gradDate',{}),[])
})

test('paired graduation date windows use school context and preserve uncertain dates',()=>{
 const profile={country:'United States',schoolLocation:'Stanford, CA'}
 const label='Please select your anticipated graduation date:*'
 const choices=['Spring/Summer 2027','Spring/Summer 2028','Fall/Winter 2028','Grad date not listed']
 const select=(date,p=profile)=>equivalent('graduation',date,choices,p,label)
 assert.equal(select('2028-05-12'),'Spring/Summer 2028')
 assert.equal(select('2028-10-10'),'Fall/Winter 2028')
 assert.equal(select('2028-09-10'),'')
 assert.equal(select('2028-01-10'),'')
 assert.equal(select('2028-05-12',{}),'')
 assert.equal(select('2028-05-12',{...profile,schoolCountry:'Australia'}),'')
 assert.equal(select('2028-05-12',{term:'Fall'}),'Fall/Winter 2028')
 assert.equal(select('2032-05-12'),'')
 assert.ok(lookupOptions('2028-05-12','gradDate',profile,label).includes(choices[1]))
 assert.ok(!lookupOptions('2028-05-12','gradDate',profile,'Graduation semester').includes(choices[1]))
 assert.ok(lookupOptions('Spring 2028','gradDate',{},label).includes(choices[1]))
})

test('contextual dropdown aliases choose a unique equivalent, never an invented answer',()=>{
 for(const [label,key,value,option] of [
   ['State / Province*','state','NJ','New Jersey'],['Country','country','U.S.A.','United States of America'],
   ['Degree','degree','B.S.','Bachelor’s Degree'],['School or University*','school','Example University','Example University'],
   ['Legal First Name','first','Ana','Ana'],['Phone Type','phoneType','Mobile','Cell']
 ]){
   const f={label,required:true,choices:['Other',option]}
   assert.equal(resolve(f,{[key]:value},[],'job').value,option)
 }
 assert.equal(choice('CA',['Canada','Cambodia'],'state'),'')
 assert.equal(choice('CA',['California','CA - California'],'state'),'')
 assert.equal(choice('No',['No, I will need sponsorship','Not now'],'sponsorship'),'')
 assert.equal(choice('BS',['BA','Master of Science'],'degree'),'')
 assert.equal(resolve({label:'Reference email',required:true},{email:'a@example.com'},[],'job').value,'')
 assert.equal(resolve({label:'City',required:false},{scope:'all',city:'Boston'},[],'job').value,'Boston')
 const plan=['Gender','Voluntary self-identification of race','Veteran status','Email'].map(label=>({label,value:'saved'}))
 assert.deepEqual(automatic(plan).map(f=>f.label),['Email'])
 assert.equal(selectedItems([{check:{checked:true},f:{},input:{value:'  '}},{check:{checked:true},f:{value:'yes'}}]).length,1)
})
test('requisition identity survives locale and apply routes without crossing companies',()=>{
 const job='https://one.wd5.myworkdayjobs.com/External/job/City/Position_JR42'
 assert.equal(applicationURL(job),job+'/apply/applyManually')
 assert.ok(samePosting(job,applicationURL(job).replace('/External','/en-US/External')))
 assert.ok(!samePosting(job,job.replace('JR42','JR43')))
 assert.ok(!samePosting(job,job.replace('one.','two.')))
 const adp='https://myjobs.adp.com/example/cx/job-details?reqId=100'
 assert.ok(samePosting(adp,'https://recruiting.adp.com/jobs?ncsp=example&_reqID=100'))
 assert.ok(!samePosting(adp,'https://recruiting.adp.com/jobs?ncsp=other&_reqID=100'))
 assert.ok(samePosting('https://jobs.lever.co/a/42','https://jobs.lever.co/a/42/apply'))
 assert.throws(()=>applicationURL('http://localhost/apply'))
})
class Input{
 constructor(label,type='text'){
   Object.assign(this,{tagName:'INPUT',type,labels:[{innerText:label}],maxLength:-1,required:true,value:'',isConnected:true,validity:{valid:true}})
 }
 get value(){return this.v}
 set value(v){this.v=v}
 getBoundingClientRect(){return {width:180}}
 checkVisibility(){return true}
 getAttribute(){return null}
 matches(){return false}
 closest(){return null}
 dispatchEvent(){}
}
function page(t,nodes){
 const url='https://jobs.example/42'
 global.location=new URL(url)
 global.document={querySelector:()=>null,querySelectorAll:s=>s.startsWith('script')?[{textContent:JSON.stringify({'@type':'JobPosting',title:'Student Intern',hiringOrganization:{name:'Example'}})}]:nodes}
 t.after(()=>{for(const key of ['location','document','chrome','HTMLFormElement','__glideFinal'])delete global[key]})
 return url
}
test('automatic passes leave unknowns editable and keep filling after a broken field without AI',async t=>{
 const state={profile:{first:'Ana',school:'Example University',state:'NJ',last:'Test'},email:'test@example.org',records:[],answers:[]}
 const nodes=['First name','New question','School or University*','Another question','Last name'].map(s=>new Input(s))
 nodes[2].dispatchEvent=()=>{throw Error('site rejected event')}
 const dropdown=new Input('State','select-one')
 dropdown.tagName='SELECT'
 dropdown.options=[{text:'New York',value:'NY'},{text:'New Jersey',value:'NJ'}]
 nodes.push(dropdown)
 const url=page(t,nodes)
 const calls=[]
 global.chrome={scripting:{executeScript:async({target,func,args})=>{
   if(target.tabId===2)return [{result:await func(...args)}]
   const [,path,b]=args
   calls.push(path)
   if(path==='me')return [{result:state}]
   assert.equal(path,'prepare')
   assert.equal(b.company,'Example')
   assert.equal(b.title,'Student Intern')
   for(const a of b.answers||[])state.answers.push(a)
   return [{result:{account:state.email,record:{id:'42',company:b.company},plan:[]}}]
 }}}
 const flow=session({id:1},{id:2,url},state.email)
 const first=await flow.process()
 assert.deepEqual(nodes.map(e=>e.value),['Ana','','Example University','','Test','NJ'])
 assert.deepEqual(first.result.plan.map(f=>f.label),['New question','Another question'])
 const items=first.result.plan.map((f,i)=>({f,check:{checked:true},input:{value:i?'':'Approved'},local:{checked:false}}))
 await flow.answer(first.request,selectedItems(items))
 assert.equal(nodes[1].value,'Approved')
 assert.equal(nodes[3].value,'')
 assert.equal(state.answers.length,1)
 assert.ok(!calls.includes('match'))
 state.records.push({kind:'applied',url})
 await assert.rejects(flow.process(),/Already applied/)
})
test('searchable Workday input selects only the exact visible suggestion',async t=>{
 const input=new Input('Field of Study')
 const url=page(t,[input])
 input.matches=s=>s.includes('role=combobox')
 input.getAttribute=k=>k==='aria-controls'?'options':k==='aria-expanded'?'false':null
 input.focus=()=>{}
 const values=[]
 const options=['Computer Engineering','Mechanical Engineering'].map(innerText=>Object.assign(new Input(''),{innerText,click(){values.push(innerText);this.getAttribute=k=>k==='aria-selected'?'true':null}}))
 document.getElementById=()=>({querySelectorAll:()=>input.value?options:[]})
 const field=inspectForm(url).fields[0]
 assert.equal(field.type,'lookup')
 assert.deepEqual((await inspectForm(url,[{...field,index:0,value:'Mechanical Engineering'}])).done,[0])
 assert.deepEqual(values,['Mechanical Engineering'])
})
test('standard-form submission requires unchanged review and an unused ticket, using a mock submitter only',t=>{
 const input=new Input('First name')
 input.value='Ana'
 const url=page(t,[])
 const form={method:'post',action:url,elements:[input],querySelector:()=>null}
 const button=Object.assign(new Input('','submit'),{form,innerText:'Submit application',hasAttribute:()=>false})
 document.querySelectorAll=()=>[button]
 let sent=0
 global.HTMLFormElement=class {requestSubmit(){sent++}}
 const {snapshot}=inspectSubmission(url)
 assert.equal(sent,0)
 input.value='Edited'
 assert.ok(inspectSubmission(url,snapshot).manual)
 assert.equal(sent,0)
 const next=inspectSubmission(url).snapshot
 assert.ok(inspectSubmission(url,next).attempted)
 assert.ok(inspectSubmission(url,next).manual)
 assert.equal(sent,1)
 form.action='https://another.example/new'
 assert.ok(inspectSubmission(url).manual)
})
