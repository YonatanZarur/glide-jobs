import test from 'node:test'
import assert from 'node:assert/strict'
import {inspectForm} from '../extension/form.js'
import {resolve} from '../answers.mjs'

test('ADP résumé card requires an exposed, unambiguous empty desktop picker',t=>{
 const url='https://recruiting.adp.com/documents'
 const body={innerText:'Upload your resume/CV. Required\nResume \uf05e None submitted SELECT'}
 let exposed=false
 const picker={innerText:'Your Desktop SELECT FILES',closest:()=>null,checkVisibility:()=>true,
  getBoundingClientRect:()=>({left:0,right:100,top:0,bottom:50,width:100}),
  contains:n=>n===file,querySelectorAll:()=>[file],parentElement:body}
 const file={type:'file',files:[],closest:()=>null,checkVisibility:()=>false,parentElement:picker,
   getAttribute:()=>null,isConnected:true}
 global.location=new URL(url)
 global.innerWidth=800
 global.innerHeight=600
 global.document={body,querySelector:()=>null,querySelectorAll:()=>[file],elementFromPoint:()=>exposed?file:body}
 t.after(()=>{for(const k of ['location','innerWidth','innerHeight','document'])delete global[k]})
 const scan=()=>inspectForm(url).fields
 assert.equal(scan()[0].type,'resume-card')
 exposed=true
 const field=scan()[0]
 assert.equal(field.required,true)
 assert.equal(field.type,'file')
 const plan=resolve({...field,index:0},{resume:{name:'test.pdf'}},[],'job')
 assert.equal(plan.value,'test.pdf')
 assert.equal(resolve(field,{},[],'job').value,'')
 exposed=false
 assert.deepEqual(inspectForm(url,[plan],{name:'test.pdf'}),{done:[]})
 exposed=true
 file.files=[{}]
 assert.deepEqual(scan(),[])
 file.files=[]
 body.innerText+=' Cover Letter'
 assert.equal(scan()[0].manual,true)
 body.innerText='Required Resume Uploaded'
 assert.deepEqual(scan(),[])
})
