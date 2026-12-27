import http from 'node:http'
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {identity,normalize,search,jobs} from '../jobs.mjs'
import {resolve} from '../answers.mjs'
import {inspectForm} from '../extension/form.js'

test('posting identities ignore tracking, keep distinct IDs and normalize application links',()=>{
 assert.equal(identity('https://jobs.ashbyhq.com/company/abc/application'),identity('https://jobs.ashbyhq.com/company/abc?utm_source=app'))
 assert.equal(identity('https://job-boards.greenhouse.io/foo/jobs/123'),identity('https://company.example/jobs?gh_jid=123'))
 assert.notEqual(identity('https://host.example/jobs?id=1'),identity('https://host.example/jobs?id=2'))
 assert.throws(()=>identity('javascript:alert(1)'))
})
test('unknowns, consent, ambiguous options and missing profile values stay empty',()=>{
 const p={first:'Jamie',github:'https://github.com/example',authorized:'Yes'}
 const value=(label,extra={})=>resolve({label,required:true,...extra},p,[],'abc')?.value
 assert.equal(value('First Name *'),'Jamie')
 assert.equal(value('Reference first name'),'')
 assert.equal(value('Full name'),'')
 assert.equal(value('Are you legally authorized to work in the United States?',{choices:['Not yet','Already authorized']}),'')
 assert.equal(value('GitHub',{required:false}),undefined)
 p.scope='links'
 assert.equal(value('GitHub',{required:false}),p.github)
 assert.equal(value('First name',{manual:true}),'')
 assert.equal(value('First name',{type:'checkbox'}),'')
 assert.equal(value('Signed consent',{type:'manual'}),'')
})
test('job filters and ranking use listing attributes and previously linked roles',()=>{
 const make=(id,title)=>normalize({location:'New York',title,employmentType:'Intern',jobUrl:'https://board.example/'+id,descriptionPlain:'Graduating in 2028. Visa sponsorship available.',workplaceType:'Hybrid',publishedAt:'2026-12-01'},{slug:id})
 const a=make('a','Finance Intern'),b=make('b','Legal Intern')
 jobs.set(a.id,a);jobs.set(b.id,b)
 assert.equal(search({q:'law',location:'York',level:'Student',type:'Internship',mode:'Hybrid',year:'2028',sponsor:'Sponsorship offered'})[0].id,b.id)
 assert.equal(search({min:50000}).length,0)
 assert.equal(search({},{records:[{company:'c',kind:'draft',title:'Legal Analyst'}]})[0].id,b.id)
 assert.equal(search({},{profile:{companies:['B']}})[0].id,b.id)
 assert.equal(search({},{records:[{...a,kind:'applied'}]}).length,1)
 a.posted=new Date(Date.now()-86400000).toISOString()
 b.posted=new Date(Date.now()-8*86400000).toISOString()
 assert.deepEqual(search({days:7}).map(j=>j.id),[a.id])
 assert.equal(search({days:30}).length,2)
 jobs.clear()
})
test('form scanner detects required stars, respects existing values and rechecks labels before filling',()=>{
 class Input{
   constructor(label,value=''){this.labels=[{innerText:label}];this.type='text';this.value=value;this.isConnected=true;this.validity={valid:true};this.maxLength=-1}
   set value(x){this.text=x}
   get value(){return this.text}
   checkVisibility(){return true}
   closest(){return null}
   getAttribute(){return null}
   getBoundingClientRect(){return {width:100}}
   dispatchEvent(){}
 }
 const url='https://jobs.example/1'
 const nodes=[new Input('First name *'),new Input('Email *','existing@example.org'),new Input('Unknown *')]
 global.location=new URL(url)
 global.document={querySelectorAll:()=>nodes,querySelector:()=>null,title:'Job'}
 const {fields}=inspectForm(url)
 assert.equal(fields.length,2)
 const plan=fields.map((f,index)=>resolve({...f,index},{first:'Jamie'},[],'1'))
 assert.equal(plan[1].value,'')
 nodes[0].labels[0].innerText='Other *'
 assert.deepEqual(inspectForm(url,plan).done,[])
 nodes[0].labels[0].innerText='First name *'
 assert.deepEqual(inspectForm(url,plan).done,[0])
 assert.equal(nodes[0].value,'Jamie')
 assert.equal(nodes[1].value,'existing@example.org')
 assert.equal(nodes[2].value,'')
 delete global.location;delete global.document
})
test('encrypted accounts, sessions, answer reuse, alerts, duplicate lock and deletion',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'glide-test-'))
 const port=String(15000+Math.floor(Math.random()*20000))
 const calls=[]
 const provider=http.createServer(async(req,res)=>{
   let body=''
   for await(const part of req)body+=part
   calls.push(body)
   res.end(JSON.stringify({choices:[{message:{content:'1'}}],usage:{prompt_tokens:100,completion_tokens:2}}))
 })
 provider.listen(0,'127.0.0.1')
 await once(provider,'listening')
 t.after(()=>provider.close())
 const srv=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:port,GLIDE_DATA:dir,GLIDE_OFFLINE:'1',
   GLIDE_AI_URL:'http://127.0.0.1:'+provider.address().port,GLIDE_AI_KEY:'',GLIDE_AI_MODEL:'mock',
   GLIDE_INPUT_PER_MILLION:'1',GLIDE_OUTPUT_PER_MILLION:'5'}})
 t.after(()=>{srv.kill();fs.rmSync(dir,{recursive:true,force:true})})
 srv.stderr.pipe(process.stderr)
 await Promise.race([once(srv.stdout,'data'),once(srv,'exit').then(()=>{throw Error('Server failed')})])
 const origin='http://127.0.0.1:'+port
 function client(){
   let cookie=''
   return async(action,body={},status=200,source=origin)=>{
     const r=await fetch(origin+'/api/'+action,{method:'POST',headers:{origin:source,cookie,'content-type':'application/json'},body:JSON.stringify(body)})
     const v=await r.json()
     assert.equal(r.status,status,JSON.stringify(v).slice(0,200))
     if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
     return v
   }
 }
 const a=client(),b=client(),password='synthetic-testing-credentials'
 const credentials={email:'test@example.com',password}
 await a('profile',{},401)
 await a('register',credentials)
 await b('login',{...credentials,password:'wrong-password'},401)
 await b('register',{email:'second@example.com',password})
 await a('profile',{},403,'https://fake.example')
 const file=Buffer.from('%PDF-1.7 sample resume').toString('base64')
 await a('profile',{first:'PrivateName',last:'Test',email:credentials.email,type:'Both',resume:{name:'demo.pdf',data:file}})
 const url='https://example.com/job/22?utm_campaign=test'
 const fields=['First Name','Resume','Why this role?','Your preferred name?'].map(label=>({required:true,label,type:label==='Resume'?'file':'text'}))
 const request={url,fields,title:'Test role',deadline:new Date(Date.now()+86400000).toISOString().slice(0,10)}
 const first=await a('prepare',request)
 assert.equal(first.plan[1].value,'demo.pdf')
 assert.equal(first.resume,undefined)
 assert.equal((await a('me')).notices.length,2)
 const answers=[{label:fields[2].label,value:'Job-specific',local:true},{label:fields[3].label,value:'Global answer'}]
 const filled=await a('prepare',{...request,answers,fill:true,account:credentials.email})
 assert.equal(filled.resume.data,file)
 assert.equal(filled.plan[2].value,'Job-specific')
 const other=await a('prepare',{url:'https://example.com/job/23',fields})
 assert.equal(other.plan[2].value,'')
 assert.equal(other.plan[3].value,'Global answer')
 const account=credentials.email
 const variants=['Please enter your given name:', 'Upload résumé / CV', 'What should we call you? *'].map((label,i)=>({label,type:i===1?'file':'text',required:true}))
 const known=await a('prepare',{url,fields:variants})
 assert.deepEqual(known.plan.map(f=>f.value),['PrivateName','demo.pdf','Global answer'])
 assert.equal(known.record.ai.calls,0)
 for(const index of [0,1,2])await a('match',{url,fields:variants,index,account},409)
 assert.equal(calls.length,0)
 const contextual={label:'Why do you want to join us?',required:true,type:'text'}
 await a('prepare',{url,fields:[contextual],answers:[{label:contextual.label,value:'Only here',local:false}]})
 assert.equal((await a('prepare',{url:'https://example.com/job/23',fields:[contextual]})).plan[0].value,'')
 const novel={url,fields:[{label:'What do your friends call you?',required:true,type:'text'}],account,index:0}
 assert.equal((await a('prepare',novel)).plan[0].value,'')
 assert.equal(calls.length,0)
 const match=await a('match',novel)
 assert.equal(calls.length,1)
 assert.equal(match.suggestion.value,'Global answer')
 for(const text of ['Global answer','Only here','Why this role','PrivateName',file,credentials.email])assert.ok(!calls[0].includes(text))
 assert.deepEqual(match.ai,{calls:1,input:100,output:2,cost:0.00011,unknown:0,unpriced:0})
 assert.equal((await a('prepare',novel)).plan[0].value,'')
 await a('prepare',{...novel,answers:[{label:novel.fields[0].label,value:match.suggestion.value,local:false}]})
 assert.equal((await a('prepare',novel)).plan[0].value,'Global answer')
 assert.equal(calls.length,1)
 assert.equal((await b('me')).answers.length,0)
 await b('job',{expectedUser:credentials.email,url,kind:'applied'},409)
 await a('job',{url,kind:'applied'})
 await a('prepare',{...request,url:'https://example.com/job/22/'},409)
 await a('logout')
 await a('login',credentials)
 const records=(await a('me')).records
 assert.equal(records.length,2)
 assert.equal(records.find(r=>r.id===identity(url)).ai.calls,1)
 assert.equal(records.find(r=>r.id!==identity(url)).ai.calls,0)
 for(const f of fs.readdirSync(dir)){
   const raw=fs.readFileSync(path.join(dir,f),'utf8')
   for(const v of [file,'PrivateName',credentials.email,'Global answer',password])assert.ok(!raw.includes(v))
 }
 await a('delete');await b('delete')
 assert.deepEqual(fs.readdirSync(dir),[])
})
