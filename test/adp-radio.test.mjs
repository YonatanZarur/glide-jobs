import test from 'node:test'
import assert from 'node:assert/strict'
import {inspectForm} from '../extension/form.js'
import {resolve} from '../answers.mjs'

test('ADP separates unnamed self-identification options and rechecks conditional eligibility before filling',t=>{
 const url='https://recruiting.adp.com/apply'
 const group=labels=>labels.map(innerText=>({
  type:'radio',name:'',checked:false,isConnected:true,closest:()=>null,getAttribute:()=>null,
  checkVisibility:opts=>!opts.opacityProperty,getBoundingClientRect:()=>({width:15}),
  nextElementSibling:{innerText},click(){this.checked=true}
 }))
 const initial=group(['Yes','No','Decline To Identify'])
 const race=group(['White','Black or African American','Asian','Native Hawaiian or Other Pacific Islander','American Indian or Alaska Native','Two or More Races','Decline to identify'])
 const gender=group(['Male','Female','Other','Decline to identify'])
 const veteran=group(['I AM A PROTECTED VETERAN','I AM NOT A PROTECTED VETERAN','I CHOOSE NOT TO SELF IDENTIFY'])
 gender[2].checked=true
 const radios=[...initial,...race,...gender,...veteran]
 global.location=new URL(url)
 global.document={body:{innerText:'Voluntary Self-Identification of Race/Ethnicity * Are you Hispanic or Latino? Voluntary Self-Identification of Gender * Voluntary Self-Identify As A Protected Veteran *'},
  querySelectorAll:()=>radios,querySelector:()=>null}
 t.after(()=>{delete global.document;delete global.location})
 // ADP leaves one control unlabelled and places its text between inputs.
 race[0].nextElementSibling=null
 document.createRange=()=>({
   setStartAfter(n){this.start=n},setEndBefore(n){this.end=n},
   toString(){return this.start===race[0]&&this.end===race[1]?'WhiteNot Hispanic or Latino. Description':''}
 })
 const scan=()=>inspectForm(url).fields
 const fields=scan()
 assert.deepEqual(fields.map(f=>f.choices.length),[3,3])
 assert.equal(fields[0].followUp,true)
 assert.ok(fields.every(f=>f.required&&!f.manual&&!resolve(f,{},[],'job').value))
 assert.deepEqual(inspectForm(url,[{...fields[0],index:0,value:'No'}]).done,[0])
 assert.equal(initial[1].checked,true)
 const follow=scan()[0]
 assert.equal(follow.choices.length,7)
 initial[1].checked=false
 initial[2].checked=true
 assert.deepEqual(inspectForm(url,[{...follow,index:0,value:follow.choices[0]}]).done,[])
 assert.equal(race.some(n=>n.checked),false)
 assert.equal(gender[2].checked,true)
 assert.equal(scan().length,1)
 veteran[1].disabled=true
 assert.equal(scan()[0].manual,true)
})
