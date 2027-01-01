// Collect public question labels only. No profile or answers are loaded.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {loadCache,jobs} from '../jobs.mjs'
loadCache()
const labels=new Map(),seen=new Set()
const audit=process.argv.includes("--audit")
const final=process.argv.includes('--final')
const finalJobs=new Map()
const holdout=process.argv.includes('--holdout')
const companies=new Set()
const output=audit?'.data/qa-audit.json':final?'.data/qa-final.json':holdout?'.data/qa-holdout.json':'.data/qa-public.json'
if(fs.existsSync(output))throw Error('Sample already exists. Keep the labeled snapshot for reproducibility.')
for(const job of jobs.values()){
 if(!job.id.startsWith('gh:')||job.type!=='Internship'||seen.has(job.slug)||!/^\w+$/.test(job.slug))continue
 if(final||audit){
   const index=(finalJobs.get(job.slug)||0)+1
   finalJobs.set(job.slug,index)
   const count=[...jobs.values()].filter(j=>j.slug===job.slug&&j.id.startsWith('gh:')&&j.type==='Internship').length
   if(audit?(index!==count||count<4):index!==Math.max(3,Math.ceil(count/2)))continue
 }
 if(holdout&&!companies.has(job.slug)){companies.add(job.slug);continue}
 seen.add(job.slug)
 try{
   const url='https://boards-api.greenhouse.io/v1/boards/'+job.slug+'/jobs/'+job.id.slice(3)+'?questions=true'
   const listing=JSON.parse(execFileSync('curl',['-fsS','--max-time','10',url],{stdio:['ignore','pipe','ignore']}))
   for(const q of [...listing.questions,...listing.education_questions||[]]){
     if(!q.label)continue
     if(!labels.has(q.label))labels.set(q.label,{label:q.label,type:q.fields?.[0]?.type,choices:q.fields?.[0]?.values?.map(v=>v.label)||[],sources:[]})
     labels.get(q.label).sources.push(job.slug)
   }
   console.log(job.slug,listing.questions.length)
 }catch{console.log('Unavailable',job.slug)}
}
fs.writeFileSync(output,JSON.stringify([...labels.values()]))
console.log(labels.size,'distinct prompts')
