import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {recommendation,resumeText} from '../recommend.mjs'
import {metrics,classify} from '../match.mjs'
import {prototypes} from '../extension/intent.js'
import {sharedKey} from '../extension/shared.js'
import {chooseMethod,memoryKeys,record,strategy} from '../extension/memory.js'
import {jobs,normalize,search} from '../jobs.mjs'
import {describe,suggestChoice} from '../advice.mjs'

test('nearby job interests, explicit requirements, history and corrections are explained',()=>{
 const p={q:'Engineering',roles:'Electrical engineer',location:'CA',degree:'Bachelor of Science',year:'2028',skills:'RTL design',projects:'Firmware',experience:'1'}
 const items=[{kind:'saved',title:'FPGA internship'},{kind:'applied',title:'Embedded systems intern'}]
 const j={title:'Hardware engineer',description:'RTL and Verilog. Masters preferred. Five years of experience preferred.'}
 const match=recommendation(p,items,'Verilog')(j)
 assert.ok(match.reasons.some(s=>s.includes('Résumé')))
 assert.ok(match.reasons.some(s=>s.includes('rtl')))
 assert.equal(match.warnings.length,0)
 assert.ok(match.score>recommendation(p,[],'Verilog')(j).score)
 assert.ok(match.score>recommendation({...p,avoid:'hardware'},items,'Verilog')(j).score)
 const required=recommendation(p,items)({...j,description:'Must graduate in 2026. Minimum 3 years of experience. Masters required.'})
 assert.equal(required.warnings.length,3)
})
test('local resume reader isolates sessions and handles unsupported PDFs',async()=>{
 const stream='BT /F1 16 Tf 10 40 Td (Verilog circuit design) Tj ET'
 const parts=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 100] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream']
 let pdf='%PDF-1.4\n',xref='xref\n0 6\n0000000000 65535 f \n'
 for(const [i,part] of parts.entries()){
   xref+=String(pdf.length).padStart(10,'0')+' 00000 n \n'
   pdf+=i+1+' 0 obj\n'+part+'\nendobj\n'
 }
 pdf+=xref+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF'
 const session={},file={data:Buffer.from(pdf).toString('base64')}
 const text=resumeText(session,file)
 assert.equal(text,resumeText(session,file))
 assert.match(await text,/Verilog circuit design/)
 assert.equal(await resumeText({},null),'')
 assert.equal(await resumeText(session,{data:'AA=='}),'')
})
test('deduplicate Workday locale variants and exclude applications already sent',()=>{
 const add=path=>{
   const job=normalize({title:'Hardware Intern',location:'California',company_name:'Fiction',jobUrl:'https://example.wd1.myworkdayjobs.com/'+path,publishedAt:new Date().toISOString()},{slug:'fiction'})
   jobs.set(job.id,job)
   return job
 }
 const a=add('en-US/Careers/job/CA/Hardware_REQ01')
 add('Careers/job/CA/Hardware_REQ01/apply/applyManually')
 add('Careers/job/CA/Hardware_REQ02')
 const f={q:'Hardware',personalize:true},profile={first:'Jane',skills:'Hardware'}
 assert.equal(search(f,{profile}).length,2)
 assert.equal(search(f,{profile,records:[{...a,kind:'applied'}]}).length,1)
 assert.ok([...jobs.values()].every(j=>!j.match))
 jobs.clear()
})
test('shared requests combine only unambiguous equivalent prompts',()=>{
 const field={type:'select-one',choices:['Yes','No'],required:true,label:'Are you willing to relocate?'}
 const k=sharedKey(field)
 assert.ok(k)
 assert.equal(sharedKey({...field,label:'Are you open to relocation?',choices:['No','Yes']}),k)
 for(const label of ['Are you unwilling to relocate?','Are you willing to relocate to Tokyo?','Do you require sponsorship?','Have you worked for us?','Gender','What is your phone number?'])assert.equal(sharedKey({...field,label}),undefined)
 assert.equal(sharedKey({...field,localOnly:true}),undefined)
 assert.notEqual(sharedKey({...field,choices:['Yes','No','Unsure']}),k)
})
test('strategy weights survive compatible employers but expire or invalidate on failures',async()=>{
 const rows={},store={get:async()=>rows,set:async patch=>Object.assign(rows,patch)}
 const keys=memoryKeys('example.test','workday/INPUT/combobox','school')
 await record(store,keys,'type-first',false)
 await record(store,keys,'open-first',true)
 assert.equal(await strategy(store,memoryKeys('other.test','workday/INPUT/combobox','school')),'open-first')
 assert.equal(await strategy(store,memoryKeys('other.test','workday/INPUT/search','school')),'type-first')
 assert.equal(chooseMethod(Object.values(rows),Date.now()+46*86400000),'type-first')
 await record(store,keys,'open-first',false)
 await record(store,keys,'open-first',false)
 assert.equal(await strategy(store,keys),'type-first')
})
test('one local encoder deduplicates simultaneous requests and keeps label sets separate',{skip:!fs.existsSync('.data/minilm/onnx/model_quantized.onnx')},async()=>{
 const answers=await Promise.all(Array.from({length:15},()=>classify('when will you finish your studies',prototypes)))
 assert.equal(metrics.modelLoads,1)
 assert.ok(answers.every(a=>a===answers[0]&&a.key==='graduation'))
 const count=metrics.embeddings
 await classify('when will you finish your studies',prototypes)
 assert.equal(metrics.embeddings,count)
 assert.equal(await describe('Review',['Submit application']),'')
 assert.equal(await suggestChoice({label:'Citizenship',choices:['United States']},{citizenship:'USA'}),undefined)
})
test('only Suggested expands a known discipline, retaining job-type preferences',()=>{
 const add=(id,title)=>{
   const j=normalize({title,company_name:'Mock',location:'Boston',jobUrl:'https://board.test/'+id,publishedAt:new Date().toISOString()},{slug:'mock'})
   jobs.set(j.id,j)
 }
 add(1,'Firmware Intern');add(2,'Mechanical Engineering Intern');add(3,'Firmware Director')
 const state={profile:{first:'A',roles:'Embedded systems'},records:[]}
 const q='Electrical engineering internship'
 assert.equal(search({q},state).length,0)
 assert.deepEqual(search({q,related:true},state).map(j=>j.title),['Firmware Intern'])
 jobs.clear()
})
