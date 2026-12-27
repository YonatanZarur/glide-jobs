import http from 'node:http'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {Vault,fail} from './vault.mjs'
import {jobs,loadCache,refresh,refreshing,lastUpdate,questions,search,identity,jobURL} from './jobs.mjs'
import {settings,candidates,usage,matchQuestion} from './match.mjs'
import {clean,resolve,option,jobOnly} from './answers.mjs'

const ai=settings()
const port=Number(process.env.PORT||4317)
const host='127.0.0.1:'+port
const vault=new Vault(process.env.GLIDE_DATA||'.data/users')
const fields='first last email phone city state country zip school major degree gpa linkedin github portfolio year authorized sponsorship scope q location mode level type min sponsor availability relocation'.split(' ')
const str=(s,n=500)=>typeof s==='string'?s.trim().slice(0,n):''
const when=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)?s:''
const summary=({description,...j})=>j
function link(value){
  try{return jobURL(value).href}catch{fail('Enter a valid HTTPS job posting URL.')}
}
function current(state){
  const {profile,records,answers,email,seen}=state
  const notices=[]
  const now=Date.now()
  for(const r of records){
    if(r.kind==='applied')continue
    if(r.missing?.length)notices.push({id:r.id,title:r.title,text:r.missing.length+' questions need your input',time:r.updated})
    const days=Math.ceil((Date.parse(r.deadline+'T23:59:59')-now)/86400000)
    if(days>=0&&days<=7)notices.push({id:r.id,title:r.title,text:'Apply by '+r.deadline,time:Date.parse(r.deadline+'T23:59:59')-7*86400000})
  }
  if(profile.type){
    const matches=search({...profile,year:''},state).filter(j=>Date.parse(j.posted)>Math.max(seen,now-7*86400000)&&!records.some(r=>r.id===j.id))
    if(matches.length)notices.push({title:'New matches',text:matches.length+' new roles match your preferences',time:now})
  }
  return {email,profile:{...profile,resume:profile.resume?.name},records,answers,notices,seen}
}
function saveProfile(state,b){
  const p=Object.fromEntries(fields.map(k=>[k,str(b[k])]))
  if(!['Full-time','Internship','Both'].includes(p.type)||!p.first||!p.last||!p.email)fail('Add your name, email and job type.')
  p.companies=[...new Set((b.companies||[]).map(s=>str(s,80)).filter(Boolean))]
  if(p.companies.length>10)fail('Choose up to 10 companies.')
  if(b.resume){
    const raw=Buffer.from(str(b.resume.data,7100000),'base64')
    if(raw.length>5242880||raw.subarray(0,5).toString()!=='%PDF-')fail('Choose a PDF résumé up to 5 MB.')
    p.resume={name:str(b.resume.name,150),data:raw.toString('base64')}
  }else if(!b.removeResume)p.resume=state.profile.resume
  state.profile=p
}
function saveAnswers(state,items,scope=''){
  for(const a of items){
    const label=str(a.label,1000),value=str(a.value,12000)
    if(!label||!value)fail('Enter both a question and an answer.')
    const editing=a.uid&&state.answers.find(x=>x.uid===a.uid)
    if(a.uid&&!editing)fail('Answer no longer exists.',409)
    const idScope=editing?.scope??(a.local||jobOnly(label)?scope:'')
    if(!idScope&&jobOnly(label))fail('Save this answer on the application so it stays with that job.')
    const matches=state.answers.filter(x=>clean(x.label)===clean(label)&&x.scope===idScope)
    if(!editing&&matches.length>1)fail('Resolve conflicting answers in the answer library first.')
    const old=editing||matches[0]
    const item={label,value,scope:old?.scope??idScope,uid:old?.uid||randomUUID()}
    if(old)Object.assign(old,item)
    else state.answers.push(item)
  }
}
function remember(state,b,kind){
  const url=link(b.url),id=identity(url),j=jobs.get(id)
  let r=state.records.find(r=>r.id===id)
  if(r?.kind==='applied')fail('Already marked as applied. Autofill is locked for this job.',409)
  if(r&&kind==="draft"){
    if(str(b.title)&&!j)r.title=str(b.title)
    if(str(b.company)&&!j&&b.company!==new URL(url).hostname)r.company=str(b.company)
    r.url=url
  }
  if(!r){
    r={id,url,company:j?.company||str(b.company)||new URL(url).hostname,title:j?.title||str(b.title)||'Job application',deadline:j?.deadline||'',kind,updated:Date.now()}
    state.records.unshift(r)
  }
  if(kind!=='saved')r.kind=kind
  if('deadline' in b)r.deadline=when(b.deadline)
  r.updated=Date.now()
  return r
}
function handle(state,action,b){
  switch(action){
    case 'profile':saveProfile(state,b);break
    case 'answer':saveAnswers(state,[b]);break
    case 'forget':state.answers=state.answers.filter(a=>a.uid!==b.uid);break
    case 'seen':state.seen=Date.now();break
    case 'remove':
      state.records=state.records.filter(r=>r.id!==b.id)
      state.answers=state.answers.filter(a=>a.scope!==b.id)
      break
    case 'job':{
      if(!['saved','draft','applied'].includes(b.kind))fail('Invalid status')
      remember(state,b,b.kind)
      break
    }
    case 'prepare':{
      if((b.fill||b.account!==undefined)&&b.account!==state.email)fail('Account changed. Reopen Glide.',409)
      if(!state.profile.first)fail('Finish setting up your profile in Glide.')
      const r=remember(state,b,'draft')
      if(!Array.isArray(b.fields)||b.fields.length>300)fail('Unsupported form size.')
      const fields=b.fields.map((f,index)=>({index,label:str(f.label,1000),type:str(f.type),required:!!f.required,manual:!!f.manual,choices:Array.isArray(f.choices)?f.choices.slice(0,1000).map(c=>str(c)):[]}))
      const seen=new Set(),duplicates=new Set()
      for(const f of fields){
        const key=clean(f.label)
        if(seen.has(key))duplicates.add(key)
        seen.add(key)
      }
      for(const f of fields)if(duplicates.has(clean(f.label)))f.manual=true
      const select=()=>fields.map(f=>resolve(f,state.profile,state.answers,r.id)).filter(Boolean)
      if(b.answers){
        const allowed=select().filter(f=>!f.manual&&!f.resume&&!f.value)
        saveAnswers(state,b.answers.filter(a=>allowed.some(f=>f.label===a.label&&(!f.choices.length||f.choices.includes(a.value)))).map(a=>({...a,uid:undefined})),r.id)
      }
      const plan=select()
      usage(r)
      if(ai)for(const f of plan)if(candidates(f,state.answers).length)f.matcher=ai.host
      r.missing=plan.filter(f=>!f.value).map(f=>f.label||'Unlabeled field')
      return {account:state.email,plan,record:r,resume:b.fill&&plan.some(f=>f.resume&&f.value)?state.profile.resume:undefined}
    }
    default:fail('Unknown action.',404)
  }
}
async function api(req,res,action){
  if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')fail('Forbidden',403)
  let bytes=0,buf=[]
  for await (const c of req){if((bytes+=c.length)>8000000)fail('File too large.',413);buf.push(c)}
  let b
  try{b=JSON.parse(Buffer.concat(buf))}catch{fail('Invalid request')}
  let token=req.headers.cookie?.match(/(?:^|; )glide=([a-f0-9]+)/)?.[1]
  const cookie=t=>res.setHeader('Set-Cookie','glide='+t+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(t?28800:0))
  if(action==='login'||action==='register'){
    const next=await vault.open(b.email,b.password,action==='register')
    vault.close(token);token=next;cookie(token);action='me'
  }
  if(action==='logout'){vault.close(token);cookie('');return {}}
  const session=vault.session(token)
  const state=session?vault.read(session):null
  if(b.expectedUser!==undefined&&b.expectedUser!==state?.email)fail('Account changed. Refresh this page.',409)
  if(action==='me')return state?current(state):{}
  if(action==='search'){
    const list=search(b,state||{})
    return {items:list.slice(0,Math.min(20000,Number(b.limit)||12)).map(summary),total:list.length,refreshing,lastUpdate}
  }
  if(action==='detail')return jobs.get(b.id)||fail('Listing no longer available.',404)
  if(!state)fail('Sign in to Glide and try again.',401)
  if(action==='delete'){vault.delete(session);cookie('');return {}}
  if(action==='lookup'){
    const url=link(b.url),id=identity(url),j=jobs.get(id),record=state.records.find(r=>r.id===id)
    if(record?.kind==='applied')fail('You already applied for this position.',409)
    const meta=await questions(url).catch(()=>null)
    return {url,title:j?.title||record?.title||meta?.title,company:j?.company||record?.company||meta?.company,fields:meta?.fields,deadline:record?.deadline||j?.deadline||meta?.deadline}
  }
  if(action==='match'){
    if(!ai||b.account!==state.email)fail('Matching unavailable.',409)
    const id=identity(link(b.url))
    const existing=state.records.find(r=>r.id===id)
    if(!existing)fail('Review the application first.',409)
    const {plan}=handle({...state,records:[{...existing}]},'prepare',{url:b.url,fields:b.fields})
    const field=plan.find(f=>f.index===b.index)
    const bank=candidates(field,state.answers)
    if(!bank.length)fail('No match needed.',409)
    // Count an attempt even if the popup closes or the session expires mid-request.
    const pending=usage(existing)
    pending.calls++
    pending.unknown++
    vault.save(session,state)
    const {delta,suggestion}=await matchQuestion(field.label,bank,ai)
    // Re-read after network I/O to preserve concurrent profile and application edits.
    if(vault.session(token)!==session)fail('Please sign in again.',401)
    const latest=vault.read(session)
    const job=latest.records.find(r=>r.id===id)
    if(!job)fail('Application removed.',409)
    const totals=usage(job)
    if(totals.unknown<1)fail('Application changed.',409)
    totals.unknown+=delta.unknown-1
    for(const k of ['input','output','cost','unpriced'])totals[k]+=delta[k]
    vault.save(session,latest)
    const saved=suggestion&&latest.answers.find(a=>a.uid===suggestion.uid&&!a.scope&&a.label===suggestion.label&&a.value===suggestion.value)
    return {ai:totals,suggestion:saved&&{label:saved.label,value:option(saved.value,field.choices)}}
  }
  const result=handle(state,action,b)
  vault.save(session,state)
  return result||current(state)
}

const files={'/':['index.html','text/html'],'/style.css':['style.css','text/css'],'/app.js':['app.js','text/javascript'],'/sky.svg':['sky.svg','image/svg+xml'],'/mark.svg':['mark.svg','image/svg+xml']}
const server=http.createServer(async(req,res)=>{
  res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'")
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cache-Control','no-store')
  try{
    if(req.headers.host!==host)fail('Use http://'+host,403)
    if(req.url==='/usage.js'&&req.method==='GET'){
      res.setHeader('Content-Type','text/javascript; charset=utf-8')
      return res.end(fs.readFileSync('extension/usage.js'))
    }
    const file=Object.hasOwn(files,req.url)&&files[req.url]
    if(file&&req.method==='GET'){
      res.setHeader('Content-Type',file[1]+'; charset=utf-8')
      return res.end(fs.readFileSync('public/'+file[0]))
    }
    if(!req.url.startsWith('/api/'))fail('Not found',404)
    res.setHeader('Content-Type','application/json')
    const data=JSON.stringify(await api(req,res,req.url.slice(5)))
    res.end(data)
  }catch(e){
    res.statusCode=e.status||500
    res.end(JSON.stringify({error:e.status?e.message:'Could not complete that action. Please try again.'}))
  }
})
loadCache()
server.listen(port,'127.0.0.1',()=>console.log('Glide • http://'+host))
if(!process.env.GLIDE_OFFLINE){
  refresh().catch(console.error)
  setInterval(()=>refresh().catch(console.error),5*60000).unref()
}
setInterval(()=>{for(const t of vault.sessions.keys())vault.session(t)},60000).unref()
