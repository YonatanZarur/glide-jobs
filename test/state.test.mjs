import {test} from 'node:test'
import assert from 'node:assert/strict'
import {move} from '../extension/state.js'
import {resolve,choice} from '../extension/answers.js'
test('intermediate steps cannot become review or submitted without evidence',()=>{
 const state={}
 for(const phase of ['WAITING_FOR_APPLICATION','ANALYZING_PAGE','WAITING_FOR_OPTIONS','VERIFYING_FIELDS','NAVIGATING','WAITING_FOR_PAGE_LOAD','ANALYZING_PAGE','FILLING_FIELDS','VERIFYING_FIELDS']){
   move(state,phase)
   assert.throws(()=>move(state,'SUBMITTED',{receipt:true}))
   assert.throws(()=>move(state,'READY_FOR_REVIEW'))
 }
 move(state,'READY_FOR_REVIEW',{final:true})
 assert.throws(()=>move(state,'SUBMISSION_PENDING'))
 move(state,'SUBMISSION_PENDING',{approved:true})
 assert.throws(()=>move(state,'SUBMITTED'))
 move(state,'SUBMITTED',{receipt:true})
 assert.throws(()=>move(state,'ANALYZING_PAGE'))
 assert.throws(()=>move(state,'WAITING_FOR_APPLICATION'))
 move(state,'WAITING_FOR_APPLICATION',{resume:true})
 move(state,'PAUSED')
 assert.throws(()=>move(state,'NAVIGATING',{manual:true}))
})
test('location, degree and institution alternatives are scoped and unambiguous',()=>{
 for(const v of ['CA','US-CA','California (CA)'])assert.equal(choice('California',['MA',v],'state','USA'),v)
 assert.equal(choice('CA',['California'],'state','Canada'),'')
 assert.equal(choice('Ontario',['CA-ON'],'state','Canada'),'CA-ON')
 assert.equal(choice('WA',['Washington'],'state','Australia'),'')
 assert.equal(choice('WA',['Western Australia'],'state','Australia'),'Western Australia')
 assert.equal(choice('DE',['Germany'],'country'),'Germany')
 assert.equal(choice('Bachelor of Science',['BA','BS','Bachelors'],'degree'),'BS')
 assert.equal(choice('Brandeis University',['Brandeis University Extension','Other'],'school'),'')
 for(const context of ['School location','Preferred job location','Permanent address']){
   const result=resolve({context,label:'State',required:true},{state:'California'},[],'demo')
   assert.ok(!result.value)
 }
})
test('completed degree and education locations require separate saved facts',()=>{
 const p={degree:'Bachelor of Science',address:'81 Mock Ave',city:'Oakland',state:'California'}
 const answer=(label,choices=[],more={})=>resolve({label,required:true,choices,context:'Education'},{...p,...more},[],'demo').value
 assert.equal(answer('Degree completed',['Yes','No']),'')
 assert.equal(answer('Degree completed',['Yes','No'],{degreeCompleted:'No'}),'No')
 assert.equal(answer('Degree completed',['Bachelor of Science'],{degreeCompleted:'No'}),'')
 assert.equal(answer('School location'),'')
 assert.equal(answer('University address'),'')
 assert.equal(answer('School location',[],{schoolLocation:'Waltham'}),'Waltham')
})
