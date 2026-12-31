import {metered,currentUsage} from './usage.mjs'
import {contextual} from './reason.mjs'
import {describe,suggestChoice} from './advice.mjs'
import {resumeText,semanticShortlist} from './recommend.mjs'
import {extraFields,documents,mappingKeys,repeats} from './extension/profile.js'
import {googleUser} from './firebase.mjs'
import http from 'node:http'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {Vault,fail} from './vault.mjs'
import {employer,jobs,loadCache,refresh,refreshing,lastUpdate,questions,search,identity,jobURL} from './jobs.mjs'
import {clean,resolve,specific,interpret,fieldInfo,bankKey} from './answers.mjs'

const port=Number(process.env.PORT||4317)
const host='127.0.0.1:'+port
const vault=new Vault(process.env.GLIDE_DATA||'.data/users')
const fields='avoid historyWeight first last email phone city state country zip school major degree gpa linkedin github portfolio year authorized sponsorship scope q location mode level type min sponsor availability relocation'.split(' ')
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
  if(profile.type&&profile.q?.trim()){
    const matches=search({...profile,year:''},state).filter(j=>Date.parse(j.posted)>Math.max(seen,now-7*86400000)&&!records.some(r=>r.id===j.id))
    if(matches.length)notices.push({title:'New matches',text:matches.length+' new roles match your preferences',time:now})
  }
  return {email,profile:{...profile,...Object.fromEntries(documents.map(k=>[k,profile[k]?.name]))},records,answers,notices,seen,lastBatch:state.lastBatch}
}
function saveProfile(state,b){
  const p={...state.profile}
  for(const key of fields)if(key in b)p[key]=str(b[key])
  for(const {key,type} of extraFields)if(key in b)p[key]=str(b[key],type==='long'?12000:500)
  if(!['Full-time','Internship','Both'].includes(p.type)||!p.first||!p.last||!p.email)fail('Add your name, email and job type.')
  p.companies=b.companies===undefined?p.companies||[]:[...new Set((b.companies||[]).map(s=>str(s,80)).filter(Boolean))]
  if(p.companies.length>10)fail('Choose up to 10 companies.')
  for(const key of documents){
    if(b[key]){
      const raw=Buffer.from(str(b[key].data,7100000),'base64')
      if(raw.length>5242880||raw.subarray(0,5).toString()!=='%PDF-')fail('Choose a PDF up to 5 MB.')
      p[key]={name:str(b[key].name,150),data:raw.toString('base64')}
    }else if(b['remove'+key[0].toUpperCase()+key.slice(1)])delete p[key]
  }
  for(const [kind,keys] of Object.entries(repeats)){
    const rows=b[kind]??state.profile[kind]??[]
    if(!Array.isArray(rows)||rows.length>30)fail('Use up to 30 entries per section.')
    p[kind]=rows.map(row=>Object.fromEntries(Object.keys(keys).map(k=>[k,str(row[k],2000)]))).filter(row=>Object.values(row).some(Boolean))
  }
  if(b.customLabel&&b.customValue)saveAnswers(state,[{label:b.customLabel,value:b.customValue}])
  state.profile=p
}
function saveAnswers(state,items,scope='',allowed=[]){
  for(const a of items){
    const label=str(a.label,1000),value=str(a.value,12000)
    if(!label||!value)fail('Enter both a question and an answer.')
    const recordKey=allowed.find(f=>f.index===a.index&&f.label===label)?.recordKey||''
    const location=jobs.get(scope)?.location
    const info=fieldInfo({label,jobLocation:location},state.profile)
    const intent=info.permit?'US:'+info.permit:bankKey(label)
    const idScope=recordKey||a.local||!info.permit&&specific(label)?scope:''
    if(!scope&&specific(label)&&!state.answers.some(x=>x.uid===a.uid&&x.scope))fail('Save employer-specific answers from the job review screen.')
    const old=state.answers.find(x=>a.uid?x.uid===a.uid:clean(x.label)===clean(label)&&x.scope===idScope&&(x.recordKey||'')===recordKey)
    const item={label,value,recordKey:recordKey||old?.recordKey,intent,correct:a.correct===true||old?.correct||undefined,mapping:mappingKeys.includes(a.mapping)&&state.profile[a.mapping]===value?a.mapping:undefined,scope:old?.scope??idScope,uid:old?.uid||randomUUID()}
    if(old)Object.assign(old,item)
    else state.answers.push(item)
  }
}
function remember(state,b,kind){
  const url=link(b.url),id=identity(url),j=jobs.get(id)
  let r=state.records.find(r=>r.id===id)
  if(r?.kind==='applied')fail('Already marked as applied. Autofill is locked for this job.',409)
  if(r&&kind==="draft"&&!b.fields){
    if(str(b.title)&&!j)r.title=str(b.title)
    if(str(b.company)&&!j)r.company=str(b.company)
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
    case 'learn':{
      const record=state.records.find(r=>r.id===b.id&&r.kind==='draft')
      const label=str(b.answer?.label,100),value=str(b.answer?.value,300)
      const field=fieldInfo({label,required:true},state.profile)
      if(!record||!value||field.manual||!mappingKeys.includes(field.name)||specific(label)||
         state.profile[field.name]||state.answers.some(a=>!a.scope&&bankKey(a.label)===bankKey(label)))return {saved:false}
      saveAnswers(state,[{label,value}])
      return {saved:true}
    }
    case 'queue':{
      if(!Array.isArray(b.ids)||b.ids.length>20000||b.ids.some(id=>!jobs.has(id)))fail('Refresh the job list before saving this batch.')
      state.lastBatch=[...new Set(b.ids)]
      const existing=new Map(state.records.map(r=>[r.id,r]))
      for(const id of state.lastBatch){
        const j=jobs.get(id)
        let r=existing.get(id)
        if(r?.kind==='applied')continue
        if(!r){
          r={id,url:j.url,title:j.title,company:j.company,deadline:j.deadline||''}
          state.records.push(r)
        }
        Object.assign(r,{kind:'draft',queued:true,updated:Date.now()})
      }
      return {lastBatch:state.lastBatch}
    }
    case 'profile':saveProfile(state,b);break
    case 'answer':saveAnswers(state,[b]);break
    case 'forget':state.answers=state.answers.filter(a=>a.uid!==b.uid);break
    case 'seen':state.seen=Date.now();break
    case 'remove':
      state.lastBatch=state.lastBatch?.filter(id=>id!==b.id)
      state.records=state.records.filter(r=>r.id!==b.id)
      state.answers=state.answers.filter(a=>a.scope!==b.id)
      break
    case 'reopen':{
      const record=state.records.find(r=>r.id===b.id)
      if(!record||b.confirmed!==true||b.expectedUser!==state.email)fail('Confirm reopening this application.',409)
      record.kind='draft'
      record.updated=Date.now()
      break
    }
    case 'job':{
      if(!['saved','draft','applied'].includes(b.kind))fail('Invalid status')
      remember(state,b,b.kind)
      break
    }
    case 'prepare':{
      if(b.fill&&b.account!==state.email)fail('Account changed. Reopen Glide.',409)
      if(!state.profile.first)fail('Finish setting up your profile in Glide.')
      const r=remember(state,b,'draft')
      if(!Array.isArray(b.fields)||b.fields.length>300)fail('Unsupported form size.')
      const fields=b.fields.map((f,index)=>({index,jobLocation:jobs.get(r.id)?.location||'',label:str(f.label,1000),prediction:b.predictions?.[index],resumeEvidence:b.resumeProof?.has(index),ordinal:Number.isInteger(f.ordinal)?f.ordinal:0,hint:str(f.hint),attributes:str(f.attributes),type:str(f.type),required:!!f.required,manual:!!f.manual,part:['day','month','year'].includes(f.part)?f.part:undefined,format:str(f.format,50),context:str(f.context,150),choices:Array.isArray(f.choices)?f.choices.slice(0,1000).map(c=>str(c)):[]}))
      const select=()=>fields.map(f=>resolve(f,{scope:"known",...state.profile},state.answers,r.id,r.company)).filter(Boolean)
      if(b.answers?.length){
        const allowed=select().filter(f=>!f.manual&&!f.document&&(!f.value||b.answers.some(a=>a.label===f.label&&a.correct)))
        saveAnswers(state,b.answers.filter(a=>allowed.some(f=>f.label===a.label&&(a.index===undefined?!f.recordKey:a.index===f.index)&&(!f.choices.length||f.choices.includes(a.value)||f.type==='select-multiple'&&a.value.split('\n').every(s=>f.choices.includes(s))))).map(a=>({...a,local:a.local||allowed.some(f=>f.label===a.label&&f.localOnly),uid:undefined})),r.id,allowed)
      }
      const plan=select()
      for(const f of plan){
        const d=f.prediction?.decision
        if(!d)continue
        if(d.question!==f.label||d.normalized_answer!==f.value||d.field_type!==f.type||d.context!==f.context||
           d.selected_option!==null&&!f.choices.includes(d.selected_option)){
          f.value='';f.source='Needs your answer';delete f.prediction
        }else f.source='Local model · '+d.profile_source
      }
      r.missing=plan.filter(f=>!f.value&&(f.required||state.profile.scope==='all')).map(f=>f.label||'Unlabeled field')
      const files={}
      if(b.fill)for(const f of plan)if(f.document&&f.value&&b.documents?.includes(f.document))files[f.document]=state.profile[f.document]
      return {files,account:state.email,plan,record:r,resume:b.fill&&!b.documents&&plan.some(f=>f.resume&&f.value)?state.profile.resume:undefined}
    }
    default:fail('Unknown action.',404)
  }
}
// Work on a fresh encrypted snapshot after asynchronous inference so two
// application tabs cannot overwrite one another's answers or progress.
function recordUsage(session,id,record){
  const u=currentUsage()
  if(!u.calls&&!u.hits)return u
  const snapshot=vault.read(session)
  const job=snapshot.records.find(r=>r.id===id)
  if(job){
    job.usage??={}
    for(const [key,n] of Object.entries(u)){
      const field='local'+key[0].toUpperCase()+key.slice(1)
      job.usage[field]=(job.usage[field]||0)+n
    }
    if(record)record.usage=job.usage
    vault.save(session,snapshot)
  }
  return u
}
async function api(req,res,action){
  if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')fail('Forbidden',403)
  let bytes=0,buf=[]
  for await (const c of req){if((bytes+=c.length)>23000000)fail('File too large.',413);buf.push(c)}
  let b
  try{b=JSON.parse(Buffer.concat(buf))}catch{fail('Invalid request')}
  let token=req.headers.cookie?.match(/(?:^|; )glide=([a-f0-9]+)/)?.[1]
  const cookie=t=>res.setHeader('Set-Cookie','glide='+t+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+(t?28800:0))
  if(action==='google'){
    const next=await vault.google(await googleUser(b.token),b.password)
    if(!next)return {unlock:true}
    vault.close(token);token=next;cookie(token);action='me'
  }
  if(action==='login'||action==='register'&&process.env.GLIDE_OFFLINE==='1'){
    const next=await vault.open(b.email,b.password,action==='register')
    vault.close(token);token=next;cookie(token);action='me'
  }
  if(action==='logout'){vault.close(token);cookie('');return {}}
  const session=vault.session(token)
  let state=session?vault.read(session):null
  if(b.expectedUser!==undefined&&b.expectedUser!==state?.email)fail('Account changed. Refresh this page.',409)
  if(action==='me'){
    if(b.forAutofill&&state){
      const {profile,email,answers,records}=state
      const listings=Array.isArray(b.listings)?b.listings.slice(0,20000).map(id=>jobs.get(id)).filter(Boolean).map(summary):undefined
      return {listings,profile:{...profile,...Object.fromEntries(documents.map(k=>[k,profile[k]?.name]))},email,answers,records:records.map(({url,kind,id,title,company})=>({url,kind,id,title,company}))}
    }
    return state?current(state):{}
  }
  if(action==='search'){
    const personalize=!!state?.profile?.first&&!!str(b.q)&&b.sort==='Best match'
    const cv=personalize?await resumeText(session,state.profile.resume):''
    const matches=str(b.q)?search({sort:'Newest',days:'7',...b,personalize,target:''},state?{...state,resumeText:cv}:{}):[]
    if(personalize){
      await semanticShortlist(matches,state.profile)
      if(vault.session(token)!==session)fail('Sign in again.',401)
    }
    const targets=(state?.profile.companies||[]).map(name=>({name,key:employer(name),count:0}))
    const lookup=new Map(targets.map(t=>[t.key,t]))
    const list=[]
    for(const j of matches){
      const t=lookup.get(employer(j.company))
      if(t)t.count++
      if(!b.target||t&&(b.target==='*'||t.key===b.target))list.push(j)
    }
    const items=list.slice(0,Math.min(20000,Number(b.limit)||12)).map(j=>({...summary(j),target:lookup.has(employer(j.company))}))
    return {items,targets,total:list.length,refreshing,lastUpdate}
  }
  if(action==='detail')return jobs.get(b.id)||fail('Listing no longer available.',404)
  if(!state)fail('Sign in to Glide and try again.',401)
  if(action==='delete'){vault.delete(session);cookie('');return {}}
  if(action==='describe'){
    const actions=Array.isArray(b.actions)?b.actions.slice(0,3).map(v=>str(v,80)):[]
    const hint=await describe(str(b.section,100),actions)
    if(vault.session(token)!==session)fail('Sign in again.',401)
    return {hint,usage:recordUsage(session,b.id)}
  }
  if(action==='match')fail('External matching is disabled.',409)
  if(action==='prepare'){
    if(!Array.isArray(b.fields)||b.fields.length>300)fail('Unsupported form size.')
    const confirmed=new Set(state.answers.map(a=>clean(a.label)))
    b.resumeProof=new Set()
    const priorResume=state.profile.resume?.data
    const location=jobs.get(identity(link(b.url)))?.location
    b.predictions=await Promise.all(b.fields.map(async(input,index)=>{
      const f={...input,label:str(input.label,1000),prediction:undefined,jobLocation:location,resumeEvidence:false}
      if(fieldInfo(f,state.profile).name==='softwareInternship'&&priorResume){
        const text=await resumeText(session,state.profile.resume)
        if(/(?:^|[.!?]\s+|•\s*)completed (?:a )?software engineering internship\b/i.test(text)&&!/(?:not |never |no )completed/i.test(text))b.resumeProof.add(index)
      }
      const predict=!confirmed.has(clean(f.label))&&(f.required||!state.profile.scope||['all','known'].includes(state.profile.scope))&&!['file','input_file'].includes(f.type)
      if(!predict)return null
      const prediction=await interpret(f,true)
      return contextual(f,{scope:'known',...state.profile},prediction)
    }))

    if(vault.session(token)!==session)fail('Sign in again.',401)
    if(b.predictions.length)state=vault.read(session)
    if(state.profile.resume?.data!==priorResume)b.resumeProof.clear()
  }
  if(action==='lookup'){
    const url=link(b.url),id=identity(url),j=jobs.get(id),record=state.records.find(r=>r.id===id)
    if(record?.kind==='applied')fail('You already applied for this position.',409)
    const meta=await questions(url).catch(()=>null)
    return {url,title:j?.title||record?.title||meta?.title,company:j?.company||record?.company||meta?.company,fields:meta?.fields,deadline:record?.deadline||j?.deadline||meta?.deadline}
  }
  // A queue rescan often leaves the draft unchanged. Avoid re-encrypting every PDF.
  const draft=action==='prepare'&&!b.answers?.length&&state.records.find(r=>r.url===b.url&&r.kind==='draft')
  const previous=draft&&JSON.stringify(draft.missing)
  const result=handle(state,action,b)
  if(!draft||previous!==JSON.stringify(result.record.missing))vault.save(session,state)
  if(action==='prepare'&&!b.fill&&!b.answers?.length){
    for(const f of result.plan.filter(f=>!f.value&&f.choices.length).slice(0,3)){
      const suggestion=await suggestChoice(f,state.profile)
      if(suggestion)f.suggestion=suggestion
    }
    if(vault.session(token)!==session)fail('Sign in again.',401)
  }
  if(action==='prepare'){
    result.usage=recordUsage(session,result.record.id,result.record)
  }
  return result||current(state)
}

const files={'/':['index.html','text/html'],'/style.css':['style.css','text/css'],'/app.js':['app.js','text/javascript'],'/sky.svg':['sky.svg','image/svg+xml'],'/mark.svg':['mark.svg','image/svg+xml']}
const server=http.createServer(async(req,res)=>{
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' https://www.gstatic.com https://apis.google.com; connect-src 'self' https://*.googleapis.com https://glide-jobs.firebaseapp.com; frame-src https://glide-jobs.firebaseapp.com https://accounts.google.com; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'")
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Cache-Control','no-store')
  try{
    if(req.headers.host!==host)fail('Use http://'+host,403)
    if(req.method==='GET'&&req.url==='/profile.js'){
      res.setHeader('Content-Type','text/javascript; charset=utf-8')
      return res.end(fs.readFileSync(new URL('./extension/profile.js',import.meta.url)))
    }
    const file=Object.hasOwn(files,req.url)&&files[req.url]
    if(file&&req.method==='GET'){
      res.setHeader('Content-Type',file[1]+'; charset=utf-8')
      return res.end(fs.readFileSync('public/'+file[0]))
    }
    if(!req.url.startsWith('/api/'))fail('Not found',404)
    res.setHeader('Content-Type','application/json')
    const data=JSON.stringify(await metered(()=>api(req,res,req.url.slice(5))))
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
