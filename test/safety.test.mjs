import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {resolve,interpret} from '../answers.mjs'
import {profile} from '../qa/fixtures.mjs'

const p={...profile,sponsorship:'No',visa:'F-1',citizenship:'Canada',opt:'Yes',cpt:'No',age18:'Yes',
 permits:[{country:'Canada',authorized:'No',sponsorNow:'Yes',sponsorFuture:'No'}]}
const value=async(label,extra={},bank=[])=>resolve({label,required:true,...extra,prediction:await interpret({label,...extra})},p,bank,'a').value
test('time, jurisdiction, polarity and declarations',async()=>{
 const cases=[
 ['Are you authorized to work in the U.S.?','Yes'],
 ['Are you legally authorized to work in Canada?','No'],
 ['Are you legally authorized to work in Singapore?',''],
 ['Are you authorized to work in the US without sponsorship?',''],
 ['Are you ineligible to work in the United States?',''],
 ['Are you NOT authorized to work in the United States?','No'],
 ['Will you now or in the future require sponsorship for employment visa status in the United States?','No'],
 ['Will you require visa sponsorship in the United States in the future?','Yes'],
 ['Do you currently require visa sponsorship in the United States?','No'],
 ['Do you currently require visa sponsorship in Canada?','Yes'],
 ['Will you need company support for a work visa?',''],
 ['Are you able to work without visa sponsorship?',''],
 ['Are you a United States citizen?',''],
 ['Country of citizenship','Canada'],['Country of residence','United States'],
 ['Are you a US permanent resident?',''],['Visa status',''],['US visa status','F-1'],
 ['Are you eligible for OPT?','Yes'],['Are you eligible for CPT?','No'],
 ['If yes, are you eligible for the OPT extension?',''],
 ['Are you at least 18 years of age?','Yes'],['Will you be at least 18 on your start date?',''],
 ['Are you willing to relocate?','Yes'],['Are you unwilling to relocate?','No'],
 ['Are you willing to relocate to Denver?',''],['I certify I am authorized to work in the United States',''],
 ['I consent to the privacy notice',''],['I agree to the terms',''],['Electronic signature','']
 ]
 for(const [label,answer] of cases)assert.equal(await value(label),answer,label)
 for(const hint of ['Select yes if you are not eligible','This question is about Canada','Without visa sponsorship']){
   assert.equal(await value('Are you authorized to work in the US?',{hint}),'')
 }
 for(const label of ['Consent to terms','I certify this is accurate','I acknowledge the privacy notice']){
   assert.equal(await value(label,{type:'checkbox'},[{label,value:'Yes'}]),'')
 }
})
test('aliases, context, fuzzy matching, dates and incompatible options',async()=>{
 for(const l of ['School','University','College','Academic institution','Where are you currently enrolled?','Which institution are you pursuing your degree at?','Universty','What college do you attend?'])assert.equal(await value(l),p.school,l)
 for(const l of ['Expected graduation date','Anticipated graduation','When will you complete your degree?','Expected completion of undergraduate studies'])assert.equal(await value(l),p.gradDate,l)
 assert.equal(await value('Start date',{context:'Education'}),p.schoolStart)
 assert.equal(await value('End date year',{context:'Education 1'}),'2028')
 assert.equal(await value('Graduation date',{choices:['May/June 2028','May 2028']}),'')
 assert.equal(await value('Graduation date',{choices:['May/June 2028','May 2027']}),'May/June 2028')
 assert.equal(await value('First name',{context:'Emergency contact'}),'')
 assert.equal(await value('Email',{attributes:'supervisor_email'}),'')
 assert.equal(await value('School',{hint:'Degree'}),'')
 assert.equal(await value('Job title',{context:'Employment 2',ordinal:1}),'Intern')
 assert.equal(await value('School',{context:'Education 3',ordinal:2}),'')
 for(const l of ['University address','Where did you attend high school','Are you attending university','What is your school email','When did you graduate?','Do you have a LinkedIn profile','Previous job title','When did you start working?'])assert.equal(await value(l),'',l)
})
test('confirmed mappings follow edits, stay scoped and can be deleted',()=>{
 const f={label:'Which institution do you call home?',required:true}
 const bank=[{label:f.label,mapping:'school',scope:'a'}]
 const read=(user,id)=>resolve(f,user,bank,id).value
 assert.equal(read(p,'a'),p.school)
 assert.equal(read(p,'b'),'')
 assert.equal(read({...p,school:'Updated University'},'a'),'Updated University')
 bank[0].mapping='major'
 assert.equal(read(p,'a'),p.major)
 bank.pop()
 assert.equal(read(p,'a'),'')
})
test('offline semantic inference and ambiguity margin',{skip:!existsSync('.data/minilm/onnx/model_quantized.onnx')},async()=>{
 const label='When will you finish your studies?'
 const first=await interpret({label})
 assert.equal(first.key,'graduation')
 assert.equal(await interpret({label}),first)
 assert.equal(await value(label),p.gradDate)
 assert.equal(resolve({required:true,label,prediction:{key:'graduation',score:.81,margin:.01}},p,[],'a').value,'')
})
test('long choices cannot swap authorization, sponsorship or time frames',async()=>{
 const choices=['Yes, I am currently eligible to work in the United States.','No, I am not currently eligible to work in the United States.']
 assert.equal(await value('Are you authorized to work in the United States?',{choices}),choices[0])
 for(const q of ['Are you not authorized to work in the United States?','Will you now or in the future require visa sponsorship in the United States?','Are you 18 or older?'])
   assert.equal(await value(q,{choices}),'',q)
 assert.equal(await value('Are you unable to relocate?'),'')
 assert.equal(resolve({label:'Will you be enrolled in a university?',required:true},{...p,enrolled:'Yes'},[],'a').value,'')
})
test('citizenship alone never establishes sponsorship',()=>{
 const ask=(label,p,jobLocation='',extra={})=>resolve({label,jobLocation,required:true,...extra},p,[],'job').value
 const citizen={citizenship:'United States'}
 for(const prompt of ['Will you in the future need sponsorship?','Will you need visa sponsorship in the future?','Do you now or in the future require sponsorship for employment visa status?','Will you require sponsorship now or in the future?']){
   assert.equal(ask(prompt,citizen,'Boston, MA, United States'),'',prompt)
   assert.equal(ask(prompt,{sponsorship:'No'},'Boston, MA, United States'),'No',prompt)
   assert.equal(ask(prompt,citizen,'Toronto, Canada'),'')
   assert.equal(ask(prompt,citizen),'')
   assert.equal(ask(prompt,{country:'United States',authorized:'Yes'},'United States'),'')
 }
 const q='Will you need sponsorship in the future in the United States?'
 assert.equal(ask(q,citizen),'')
 assert.equal(ask(q,{citizenship:'US',sponsorFuture:'Yes'}),'Yes')
 assert.equal(ask(q,{citizenship:'USA',visa:'F-1'}),'')
 assert.equal(ask(q,{sponsorship:'No'}),'No')
 assert.equal(ask(q,{sponsorship:'Yes'}),'')
 assert.equal(ask(q,citizen,'',{hint:'This is for Canada'}),'')
 assert.equal(ask('Will you in the future need sponsorship in the UK?',citizen,'United States'),'')
 assert.equal(ask('Will you not need visa sponsorship in the future?',citizen,'United States'),'')
 assert.equal(ask('Are you eligible to work without sponsorship?',citizen,'United States'),'')
 assert.equal(ask('Will you need sponsorship now or in the future?',{sponsorNow:'No',sponsorFuture:'Yes'},'USA'),'Yes')
})

test('previous answers supply citizenship only when confirmed, reusable and consistent',()=>{
 const f={label:'Will you in the future need sponsorship?',jobLocation:'United States',required:true}
 const saved={label:'Are you a U.S. citizen?',value:'Yes'}
 const ask=(answers,p={})=>resolve(f,p,answers,'a').value
 assert.equal(ask([saved]),'')
 assert.equal(ask([{...saved,scope:'another-job'}]),'')
 assert.equal(ask([saved],{citizenship:'Canada'}),'')
 assert.equal(ask([saved,{...saved,value:'No'}]),'')
 assert.equal(ask([{label:'Are you a US citizen or permanent resident?',value:'Yes'}]),'')
})

test('contact and academic paraphrases use confirmed profile facts without embedding',async()=>{
 for(const [label,key] of [
   ['Your primary area of academic focus','major'],['Primary academic field of study','major'],
   ['Best telephone number to reach you','phone'],['What is the best phone number to contact you?','phone'],
   ['Town where you currently reside','city'],['City where you live','city']
 ]){
   const f={label,required:true,type:'text',choices:[]}
   assert.equal(resolve(f,p,[],'a').value,p[key],label)
   assert.equal(await interpret(f),undefined)
   assert.equal(resolve(f,{},[],'a').value,'')
 }
 assert.equal(await value('Town where your university is located'),'')
 assert.equal(await value('Best phone number to reach you',{context:'Emergency contact'}),'')
 assert.equal(await value('Secondary area of academic focus'),'')
})
