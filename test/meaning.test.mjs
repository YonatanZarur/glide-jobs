import test from 'node:test'
import assert from 'node:assert/strict'
import {resolve} from '../answers.mjs'
import {optionsFor,classify} from '../match.mjs'
const p={authorized:'Yes',sponsorNow:'No',sponsorFuture:'Yes',sponsorship:'Yes',gradDate:'2028-05-17',first:'Ana',forCompany:'Orbit',priorEmployment:'No',school:'School A',relocation:'No'}
function answer(label,extra={},company='Mock',profile=p,answers=[]){
 return resolve({label,required:true,...extra},profile,answers,'job',company)
}
test('dates, spelling and ambiguous context',()=>{
 for(const label of ['What is your anticipated graduation date?','When do you expect to complete your degree?','When will you finish university?'])assert.equal(answer(label).value,p.gradDate)
 assert.equal(answer('Expected month and year of graduation').value,'05/2028')
 assert.equal(answer('Graduation date',{type:'month'}).value,'2028-05')
 assert.equal(answer('Expected graduation date',{},'Mock',{year:'2028'}).value,'')
 assert.equal(answer('Universty').value,'School A')
 assert.equal(answer('First name',{context:'Emergency contact'}).value,'')
 assert.equal(answer('Have you worked for this company before?').value,'')
 assert.equal(answer('Have you worked for this company before?',{},'Orbit').value,'No')
})
test('polarity, country and sponsorship timing remain separate',()=>{
 for(const [q,v] of [
  ['Are you legally authorized to work in the US?','Yes'],
  ['Are you not authorized to work in the US?','No'],
  ['Do you currently require US visa sponsorship?','No'],
  ['Will you require US visa sponsorship in the future?','Yes'],
  ['Do you need sponsorship to work in the US now or in the future?','Yes'],
  ['Are you unwilling to relocate?','Yes'],
  ['Are you authorized to work in the United Kingdom?',''],
  ['Are you authorized to work in the US without sponsorship?',''],
  ['Do you need sponsorship?','']])assert.equal(answer(q).value,v,q)
 assert.equal(answer('Are you unwilling to relocate?',{},'Mock',{}).value,'')
})
test('an approved learned mapping reads the current value and never calls AI',async()=>{
 const label='Academic home institution?'
 const answers=[{label,mapping:'school',scope:'',value:'Old school'}]
 assert.equal(answer(label,{},'Mock',p,answers).value,p.school)
 const options=optionsFor({label,required:true},{answers,profile:p},'job')
 let calls=0
 await classify(label,options,{model:'mock'},()=>{calls++})
 assert.equal(calls,0)
})
test('application captions reuse explicit profile details and reject unrelated variants',()=>{
 const values={...p,degree:'BS',city:'Cambridge',state:'MA',sponsorship:'No'}
 for(const [label,want] of [
   ['Which college or university do you currently attend? *','School A'],
   ['Please select your college/university (required)*','School A'],
   ['What degree are you currently pursuing?','BS'],
   ['Current Location ✱','Cambridge, MA'],
   ['Are you currently legally authorized to work in the U.S.?','Yes'],
   ['Will you require Example to sponsor you for a work permit now or in the future in the U.S.?','No'],
   ['Will you require Example to sponsor you for a work permit now or in the future in the UK?',''],
   ['Are you currently legally authorized to work in the United States without restriction?',''],
   ['Phone country','']
 ])assert.equal(answer(label,{},'Mock',values).value,want,label)
 assert.equal(answer('Graduation month',{choices:['01','05','09']}).value,'05')
 assert.equal(answer('Phone country',{choices:['United States (+1)','Canada (+1)']},'Mock',{phoneCountry:'USA'}).value,'United States (+1)')
})
