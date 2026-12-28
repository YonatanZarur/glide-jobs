import test from 'node:test'
import assert from 'node:assert/strict'
import {inspectForm} from '../extension/form.js'
import {resolve} from '../answers.mjs'

function fixture(t,adp=false){
 const url=adp?'https://recruiting.adp.com/contact':'https://mock.myworkdayjobs.com/apply'
 const common={isConnected:true,closest:()=>null,checkVisibility:()=>true,getBoundingClientRect:()=>({width:120}),querySelector:()=>null,getAttribute:()=>null,matches:()=>false}
 let open=false, clicks=0
 const attrs={'aria-controls':'items','data-automation-id':'selectWidget'}
 const button={...common,tagName:'BUTTON',type:'button',innerText:'Select One',labels:[{innerText:'Region *'}],
  matches:s=>s.includes('selectWidget'),getAttribute:k=>k==='aria-expanded'?String(open):attrs[k],
  click(){open=!open}}
 if(adp){
   const caption={...common,innerText:'Phone Type',contains:()=>false,querySelector:s=>s.includes('.fa-asterisk')?{}:null}
   button.labels=[]
   button.innerText='— Please Specify —'
   button.parentElement={...common,querySelector:()=>caption,querySelectorAll:()=>[button],childNodes:[]}
 }
 const items=(adp?['— Please Specify —','Cell','Home']:['Select One','North','South']).map(innerText=>({...common,innerText,
  click(){clicks++;button.innerText=innerText;open=false}}))
 global.location=new URL(url)
 global.document={body:{innerText:'Contact Information'},querySelector:()=>null,querySelectorAll:s=>s.startsWith('input:not')?[button]:[],
  getElementById:id=>id==='items'?{querySelectorAll:()=>open?items:[]}:null}
 t.after(()=>{delete global.document;delete global.location})
 return {url,items,button,status:()=>({open,clicks})}
}
for(const adp of [true,false])test((adp?'ADP icon':'Workday widget')+' discovers lazy options and fills only a reviewed exact choice',async t=>{
 const {url,button,status}=fixture(t,adp)
 const {fields:[field]}=await inspectForm(url)
 assert.equal(field.label,adp?'Phone Type':'Region *')
 assert.equal(field.required,true)
 assert.equal(field.manual,false)
 assert.deepEqual(field.choices,adp?['Cell','Home']:['North','South'])
 assert.deepEqual(status(),{open:false,clicks:0})
 const value=field.choices[0]
 const approved=resolve({...field,index:0},{},[{label:field.label,value,scope:''}],'job')
 assert.equal(approved.value,value)
 assert.deepEqual(await inspectForm(url,[approved]),{done:[0]})
 assert.equal(button.innerText,value)
 assert.deepEqual((await inspectForm(url)).fields,[])
 assert.deepEqual(status(),{open:false,clicks:1})
})
test('changed or ambiguous options cannot trigger a selection',async t=>{
 const {url,items,status}=fixture(t)
 const {fields:[field]}=await inspectForm(url)
 const approve=[{...field,index:0,value:'North'}]
 items[1].innerText='Northwest'
 assert.deepEqual(await inspectForm(url,approve),{done:[]})
 items[1].innerText=items[2].innerText='North'
 assert.deepEqual(await inspectForm(url,approve),{done:[]})
 assert.deepEqual(status(),{open:false,clicks:0})
})
