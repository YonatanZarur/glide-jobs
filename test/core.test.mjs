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
 const srv=spawn(process.execPath,['server.mjs'],{env:{...process.env,PORT:port,GLIDE_DATA:dir,GLIDE_OFFLINE:'1'}})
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
 assert.equal((await b('me')).answers.length,0)
 await b('job',{expectedUser:credentials.email,url,kind:'applied'},409)
 const region=context=>({label:'State',context,type:'text',required:true})
 const sections={...request,fields:[region('Home'),region('Education')]}
 const consent=await a('prepare',{...sections,answers:[{index:1,label:'State',value:'Massachusetts'}]})
 assert.deepEqual(consent.plan.map(f=>f.value),['','Massachusetts'])
 assert.deepEqual((await a('prepare',sections)).plan.map(f=>f.value),['','Massachusetts'])
 await a('job',{url,kind:'applied'})
 await a('prepare',{...request,url:'https://example.com/job/22/'},409)
 await a('logout')
 await a('login',credentials)
 assert.equal((await a('me')).records.length,2)
 for(const f of fs.readdirSync(dir)){
   const raw=fs.readFileSync(path.join(dir,f),'utf8')
   for(const v of [file,'PrivateName',credentials.email,'Global answer',password])assert.ok(!raw.includes(v))
 }
 await a('delete');await b('delete')
 assert.deepEqual(fs.readdirSync(dir),[])
})

test('Google migration requires the existing password and binds to the verified UID',async t=>{
 const {Vault}=await import('../vault.mjs')
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'google-test-'))
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}))
 const v=new Vault(dir), person={email:'local@example.org',uid:'test-uid'}
 const pass='local-only-test-credentials'
 const old=await v.open(person.email,pass,true)
 const state=v.read(v.session(old))
 state.profile.first='Example'
 v.save(v.session(old),state)
 assert.equal(await v.google(person),null)
 await v.google(person,pass)
 assert.equal(v.session(old),undefined)
 assert.equal(v.read(v.session(await v.google(person))).profile.first,'Example')
 assert.equal(await v.google({...person,uid:'different'}),null)
 const {googleUser}=await import('../firebase.mjs')
 await assert.rejects(googleUser('invalid.token'),{status:401})
})
