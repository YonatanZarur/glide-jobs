import {debugging,fieldLog,logEvent,sectionName,probe,failure} from './debug.js'
import {memoryKeys,strategy,record} from './memory.js'
import {platforms} from './platforms/index.js'
import {observeApplication} from './watch.js'
import {lookupOptions,variants} from './choices.js'
import {documents,mappingKeys} from './profile.js'
import {resolve,fieldInfo} from './answers.js'
import {inspectForm} from './form.js'

export const base='http://127.0.0.1:4317/'
export async function run(tab,func,...args){
 if(func===observeApplication)args=[args[0],args[1]||false,platforms]
 const trace=func===observeApplication||func.name==='navigation'
 const start=Date.now()
 try{
 const [r]=await chrome.scripting.executeScript({target:{tabId:tab.id},func,args})
 if(!r?.result||r.result.error)throw Error(r?.result?.error||'Unable to read this page. Reopen Glide.')
 if(trace&&await debugging())await logEvent({action:func.name,platform:r.result.platform?.id,section:sectionName(r.result.step),ms:Date.now()-start,
   result:r.result.login?'authentication required':r.result.blocked?'blocked':r.result.final?'review':r.result.ready?'form found':'injected',invalid:r.result.invalid})
 return r.result
 }catch(error){
   if(trace||func===inspectForm)await logEvent({action:func.name,ms:Date.now()-start,error:failure(error)})
   throw error
 }
}
export function api(app,path,body={}){
 return run(app,async (url,path,body)=>{
   if(location.href!==url)return {error:'Keep the Glide dashboard open.'}
   return (await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})).json()
 },base,path,body)
}
function workday(u){
 if(!u.hostname.endsWith('.myworkdayjobs.com'))return
 const path=u.pathname.replace(/^\/[a-z]{2}-[A-Z]{2}\//,'/')
 const match=path.match(/^\/([^/]+)\/job\/(?:[^/]+\/)*[^/]*_([a-z\d-]+)(?:\/apply(?:\/applyManually)?)?\/?$/i)
 if(match)return u.host+'/'+match[1]+'/'+match[2]
}
function adp(u){
 const p=u.searchParams
 if(u.hostname==='myjobs.adp.com'&&u.pathname.endsWith('/cx/job-details'))return [u.pathname.split('/')[1],p.get('reqId')]
 if(u.hostname==='recruiting.adp.com')return [p.get('ncsp'),p.get('_reqID')||p.get('r')]
}
export function originsFor(url){
 const u=new URL(url)
 const origins=[u.origin+'/*']
 if(u.hostname==='myjobs.adp.com'&&adp(u)?.[1])origins.push('https://recruiting.adp.com/*')
 return origins
}
export function applicationURL(value){
 const u=new URL(value)
 if(u.protocol!=='https:'||u.username||u.password)throw Error('Open an HTTPS application first.')
 if(workday(u)&&!u.pathname.includes('/apply'))u.pathname=u.pathname.replace(/\/$/,'')+'/apply/applyManually'
 if(u.hostname==='jobs.ashbyhq.com'&&!/\/application\/?$/.test(u.pathname))u.pathname=u.pathname.replace(/\/$/,'')+'/application'
 if(u.hostname==='jobs.lever.co'&&!/\/apply\/?$/.test(u.pathname))u.pathname=u.pathname.replace(/\/$/,'')+'/apply'
 return u.href
}
export function samePosting(a,b){
 try{
   const left=new URL(a),right=new URL(b)
   if([left,right].some(u=>u.protocol!=='https:'||u.username||u.password))return false
   if(workday(left))return workday(left)===workday(right)
   const x=adp(left),y=adp(right)
   if(x?.[0]&&x[1]&&y)return x[0]===y[0]&&x[1]===y[1]
   const normalize=s=>{
     const u=new URL(applicationURL(s))
     for(const k of [...u.searchParams.keys()])if(/^(utm_.+|gh_src|source|ref|refId|trk)$/i.test(k))u.searchParams.delete(k)
     u.searchParams.sort()
     u.pathname=u.pathname.replace(/\/$/,'')
     if(u.hash==='#app')u.hash=''
     return u.href
   }
   return normalize(a)===normalize(b)
 }catch{return false}
}
export function privateQuestion(label){
 return /\b(gender|race|ethnic\w*|hispanic|latino|self.identif\w*|veteran|disabilit\w*|pronouns?|sexual|religion|health|birth|medical|criminal|salary|compensation|citizenship|nationality|visa status|security clearance|demographic\w*)\b/i.test(label)
}
export function automatic(plan,attach=false){
 return plan.filter(f=>f.value&&!f.manual&&(!f.document&&!f.resume||attach===true&&f.resume||Array.isArray(attach)&&attach.includes(f.document))&&!privateQuestion(f.label)&&
   !(['dropdown','select-one','radio'].includes(f.type)&&!f.choices.includes(f.value)))
}
export function selectedItems(items){
 return items.filter(i=>i.check.checked&&(i.f.value||i.input?.value.trim()))
}
// Coalesce concurrent reads only. Never cache the active account after a request.
const reads=new Map()
function sharedRead(key,fn){
 if(!reads.has(key))reads.set(key,fn().finally(()=>reads.delete(key)))
 return reads.get(key)
}
export function session(app,tab,email,job,guard=()=>true,approvedRoute='',report=()=>{},channel=''){
 const url=tab.url
 const active=()=>{if(!guard())throw Error('Paused')}
 const call=(path,data)=>{active();return api(app,path,{...data,expectedUser:email,forAutofill:true})}
 const methods=new Map()
 let context,attachments=[],trace=false,meta={}
 // Values for a small set of nonsensitive menus stay in the extension
 // document. Only redacted metadata goes to storage or JSON.
 const live=(f,phase,selected='')=>{
   if(!trace||!['state','country','school','major','degree','gradMonth'].includes(f.kind)||!globalThis.document)return
   const info=fieldInfo(f,context.profile)
   const expected=info.geo?.[f.kind]||context.profile[f.kind]||''
   document.dispatchEvent(new CustomEvent('glide-preview',{detail:{run:meta.run,kind:f.kind,scope:f.locationScope||f.kind,
     expected,normalized:f.value,selected,phase}}))
 }
 const audit=(action,data={})=>trace&&logEvent({...meta,action,...data})
 const scan=async (quick,queries)=>{
   if(!job&&!context)await run(tab,observeApplication,null)
   context??=await sharedRead(JSON.stringify([app.id,email]),()=>call('me',{}))
   const related=context.records.filter(r=>samePosting(r.url,url)||job&&samePosting(r.url,job.url))
   if(related.some(r=>r.kind==='applied'))throw Error('Already applied. Autofill is locked for this job.')
   if(trace&&!meta.run){
     meta.run=crypto.randomUUID().slice(0,8)
     await run(tab,probe)
   }
   const start=Date.now()
   const request=await run(tab,inspectForm,url,null,null,{quick,queries,trace,all:!['links','required'].includes(context.profile.scope),channel})
   if(trace){
     Object.assign(meta,{platform:request.debug.platform,section:sectionName(request.debug.section)})
     await audit('scan',{ms:Date.now()-start,count:request.fields.length,issues:request.issues.map(s=>/validation/i.test(s)?'validation':/dialog/i.test(s)?'dialog':'site check'),controls:request.debug.controls})
     delete request.debug
   }
   if(job&&url!==approvedRoute&&!samePosting(url,job.url))throw Error('Open the selected posting to continue.')
   if(!job&&related.length){
     const match=related.find(r=>r.title&&r.company&&!r.company.includes('.myworkdayjobs.com')&&!r.company.endsWith('adp.com'))||related[0]
     request.url=match.url
     if(match.title)request.title=match.title
     if(match.company)request.company=match.company
   }
   if(job)Object.assign(request,{url:job.url,company:job.company,title:job.title})
   return request
 }
 async function prepare(request,extra={}){
   const state=context||await call('me',{})
   const profile={scope:'known',...state.profile}
   for(const k of documents)if(profile[k])profile[k]={name:profile[k]}
   const fields=request.fields.map(f=>({
     ...f,required:profile.scope==='all'||f.required||f.type==='file'&&attachments.includes(fieldInfo(f,profile).name),
     label:f.type==='file'&&fieldInfo(f,profile).name==='resume'?'Resume':f.label
   }))
   const result=await call('prepare',{...request,fields,account:email,...extra})
   if(result.account!==email||job&&result.record.id!==job.id)throw Error('Account or job changed. Start again.')
   // Local resolution retains control metadata for the post-render check.
   const fresh=extra.answers?.length?await call('me',{}):state
   context=fresh
   result.plan=request.fields.map((f,index)=>{
     const remote=result.plan.find(r=>r.index===index)
     const input={...fields[index],prediction:remote?.prediction}
     const local=resolve({...input,jobLocation:job?.location,index},profile,fresh.answers,result.record.id,result.record.company)
     if(!f.required&&profile.scope!=='all'&&(!local||local.manual||!remote?.value&&!local.value&&!profile[fieldInfo(f,profile).name]))return null
     if(!local)return local
     if(['dropdown','select-one','lookup'].includes(f.type)&&(!remote?.value&&!local.value||local.manual)){
       const known=resolve({...input,manual:false,choices:[]},profile,fresh.answers,result.record.id,result.record.company)
       if(known?.value&&!known.manual)return {...(remote||local),kind:fieldInfo(input,profile).name,context:f.context,operationFailed:true,manual:!f.choices.length||local.manual}
     }
     if(local.manual)return local
     const chosen=remote?{...remote,label:f.label,hint:f.hint,attributes:f.attributes,context:f.context}:local
     const {name:kind,geo}=fieldInfo(input,profile)
     const row=f.ordinal?profile.education?.[f.ordinal-1]||{}:profile
     const location=geo||(chosen.locationScope?{country:chosen.regionCountry}:row)
     const alternatives=['dropdown','lookup'].includes(f.type)?lookupOptions(chosen.value,f.part==='month'?'gradMonth':kind,location,f.label):[]
     const equivalents=kind==='state'||kind==='degree'?variants(chosen.value||'',kind,location.country):[]
     return {...chosen,search:f.search,widget:f.widget,component:f.component,kind,part:f.part,alternatives,equivalents,required:f.required}
   }).filter(Boolean)
   if(trace){
     for(const f of result.plan)live(f,f.operationFailed?'NEEDS_USER_INPUT':f.value?'MATCHED':'PENDING')
     await audit('match',{usage:result.usage,fields:result.plan.map(fieldLog)})
   }
   result.links=Object.fromEntries(mappingKeys.filter(k=>typeof profile[k]==='string'&&profile[k]).map(k=>[k,profile[k]]))
   return result
 }
 const fill=async (fields,result)=>{
   if(!fields.length)return []
   active()
   const files=Object.fromEntries(fields.filter(f=>f.document).map(f=>[f.document,result.files?.[f.document]||(f.resume?result.resume:null)]))
   const host=new URL(url).hostname
   const store=chrome.storage?.local
   const strategies=new Map()
   for(const f of fields.filter(f=>f.type==='lookup')){
     const kind=f.kind||fieldInfo(f,context.profile).name
     if(!kind||!store)continue
     const keys=memoryKeys(host,f.component||'universal',kind)
     const key=keys[0]
     if(!methods.has(key))methods.set(key,await strategy(store,keys))
     strategies.set(f.index,{keys,kind})
     f.strategy=methods.get(key)
   }
   const learn=async confirmed=>{
     for(const [index,{keys,kind}] of strategies){
       if(!used[index])continue
       const success=confirmed.includes(index)
       await record(store,keys,used[index],success)
       // Preserve the v1.9 strategy indicator for older clients.
       if(success)await store.set({['lookup:'+host+':'+kind]:used[index]}).catch(()=>{})
     }
     if(trace)for(const f of fields){
       const d=details?.[f.index]
       live(f,confirmed.includes(f.index)?'VERIFIED':'FAILED',confirmed.includes(f.index)?d?.picked||f.value:'')
       if(d)delete d.picked
     }
     if(trace)await audit('verification',{ms:Date.now()-started,fields:fields.map(f=>({...fieldLog(f),...details?.[f.index],
       verified:confirmed.includes(f.index),reason:confirmed.includes(f.index)?undefined:done.includes(f.index)?'registration lost after rerender':details?.[f.index]?.reason||'control rejected interaction'}))})
     return confirmed
   }
   active()
   report(fields.some(f=>['lookup','dropdown','select-one','select-multiple'].includes(f.type))?'WAITING_FOR_OPTIONS':'FILLING_FIELDS',fields)
   if(trace)await audit('progress',{phase:'FILLING',fields:fields.map(fieldLog)})
   const started=Date.now()
   const {done,used={},details,interrupted}=await run(tab,inspectForm,url,fields,files,{channel,trace})
   if(trace)for(const d of Object.values(details||{}))if(d.available){
     Object.assign(d,{options:fieldLog({choices:d.available}).options,optionCount:d.available.length})
     delete d.available
   }
   active()
   report('VERIFYING_FIELDS',fields.filter(f=>done.includes(f.index)))
   if(trace)await audit('progress',{phase:'VERIFYING',fields:fields.map(fieldLog)})
   if(interrupted){
     await audit('dialog interrupted interaction')
     return Object.assign(await learn([]),{interrupted:true})
   }
   if(!done.length)return learn([])
   await new Promise(r=>setTimeout(r,260))
   active()
   const verified=await run(tab,inspectForm,url,fields.filter(f=>done.includes(f.index)),null,{verify:true})
   const menus=fields.filter(f=>['dropdown','lookup','select-one','select-multiple'].includes(f.type)&&verified.done.includes(f.index))
   if(!menus.length)return learn(verified.done)
   await new Promise(r=>setTimeout(r,360))
   active()
   const settled=await run(tab,inspectForm,url,menus,null,{verify:true})
   const confirmed=verified.done.filter(index=>!menus.some(f=>f.index===index)||settled.done.includes(index))
   return learn(confirmed)
 }
 async function process({attach=false,automaticFill=true,refresh=false}={}){
   trace=await debugging()
   context=null
   attachments=Array.isArray(attach)?attach:attach?['resume']:[]
   const identity=f=>[f.context,f.label,f.ordinal,f.part].filter(Boolean).join(' · ')
   const filled=[],attempted=new Map(),failures=new Map()
   let request,result,waits=0
   const priority=['country','state','city','address','address2','zip','school','degree','major','minor']
   const rank=f=>priority.includes(f.kind)?priority.indexOf(f.kind):priority.length
   const menu=f=>['lookup','dropdown','select-one','select-multiple'].includes(f.type)
   for(let pass=0;pass<=48;pass++){
     active()
     report('ANALYZING_PAGE',[])
     const quick=pass===0&&automaticFill
     const queries=result?.plan.filter(f=>!f.manual&&f.type==='dropdown'&&!f.choices.length&&
       ['state','school','country','degree','major','city'].includes(f.kind)&&f.value&&f.value.length<=120)
       .map(({label,context,ordinal,value})=>({label,context,ordinal,value}))
     request=await scan(quick,queries)
     if(request.resolvedDialog){await audit('dialog completed');continue}
     if(!request.fields.length&&!job&&!result&&!refresh&&!request.issues?.length)break
     result=await prepare(request)
     const stage=(phase,fields)=>{if(trace&&fields.length)audit('progress',{phase,fields:fields.map(fieldLog)})}
     stage('DETECTED',request.fields)
     const blocked=f=>result.plan.some(n=>n!==f&&menu(n)&&n.context===f.context&&n.ordinal===f.ordinal&&
       (n.kind==='country'&&['state','city'].includes(f.kind)||n.kind==='state'&&f.kind==='city'))
     const waiting=result.plan.filter(f=>blocked(f)||f.type==='select-one'&&!f.choices.length)
     stage('WAITING_FOR_DEPENDENCY',waiting)
     stage('PENDING',result.plan.filter(f=>!f.value&&!waiting.includes(f)))
     const candidates=automatic(result.plan,attach).filter(f=>!waiting.includes(f)&&(attempted.get(identity(f))||0)<(f.document?1:2)).sort((a,b)=>rank(a)-rank(b))
     // Finish independent text fields before a slow menu can monopolize focus.
     // Re-scan between menus and after changes to country, state or school.
     const independent=candidates.filter(f=>['text','email','tel','url','number'].includes(f.type)&&
       ['first','last','preferred','email','phone','schoolStart','gradDate'].includes(f.kind)&&
       !(f.kind==='phone'&&candidates.some(n=>n.kind==='phoneCountry')))
     const boundary=candidates.findIndex(menu)
     const ready=boundary<0?candidates:independent.length?independent:candidates.slice(0,boundary||1)
     const needsMenus=quick&&request.fields.some(f=>f.type==='dropdown'&&(f.required||!['required','links'].includes(context.profile.scope))&&!f.choices.length&&!f.manual)
     if(automaticFill&&!ready.length&&waits<7&&(waiting.some(f=>!blocked(f))||request.issues?.some(s=>s.includes('pending fields')))){
       await new Promise(r=>setTimeout(r,Math.min(650,160+waits++*100)))
       continue
     }
     if(!ready.length)stage('NEEDS_USER_INPUT',result.plan)
     if(!automaticFill||pass===48||!ready.length&&!needsMenus&&!(quick&&request.issues?.some(s=>s.includes('active dialog'))))break
     if(!ready.length)continue
     if(ready.some(f=>f.document))result=await prepare(request,{fill:true,documents:ready.map(f=>f.document).filter(Boolean)})
     const safe=ready.filter(f=>result.plan.some(n=>n.index===f.index&&n.value===f.value))
     stage('MATCHED',safe)
     stage('RETRYING',safe.filter(f=>attempted.has(identity(f))))
     const done=await fill(safe,result)
     if(done.interrupted)continue
     for(const f of ready){
       attempted.set(identity(f),(attempted.get(identity(f))||0)+1)
       if(done.includes(f.index)){if(!filled.some(old=>identity(old)===identity(f)))filled.push(f);failures.delete(identity(f))}
       else failures.set(identity(f),f)
     }
     report('VERIFIED',ready.filter(f=>done.includes(f.index)))
     report('FAILED',ready.filter(f=>!done.includes(f.index)))
     if(!done.length)await new Promise(r=>setTimeout(r,180))
   }
   active()
   report('VERIFYING_FIELDS',[])
   for(const f of result?.plan||[])if(failures.has(identity(f))&&!f.document)f.failed=true
   if(failures.size)request.issues=[...(request.issues||[]),'Check on site — '+[...failures.keys()].join(', ')]
   return {request,result,filled}
 }
 async function answer(request,selected){
   context=null
   const answerOf=i=>i.f.value||(i.input?.multiple?[...i.input.selectedOptions].map(o=>o.value).join('\n'):i.input?.value.trim())
   const answers=selected.filter(i=>i.input&&i.remember?.checked!==false).map(i=>({index:i.f.index,label:i.f.label,value:answerOf(i),correct:!!i.f.failed,local:i.local.checked,mapping:i.input.dataset?.mappingValue===answerOf(i)?i.input.dataset.mapping:undefined}))
   const result=await prepare(request,{answers,fill:selected.some(i=>i.f.document),documents:selected.map(i=>i.f.document).filter(Boolean)})
   const approved=selected.flatMap(i=>{
     const actual=result.plan.find(a=>a.index===i.f.index)
     if(!actual||actual.manual)return []
     // The user just selected this exact field. A concurrent saved answer or
     // normalization must never silently discard that explicit selection.
     if(i.input&&!actual.document)return [{...actual,value:answerOf(i),alternatives:[]}]
     return actual.value===answerOf(i)?[actual]:[]
   })
   for(const f of approved)f.explicit=true
   const done=[]
   for(const field of approved){
     let verified=await fill([field],result)
     if(!verified.length&&!field.document)verified=await fill([field],result)
     done.push(...verified)
   }
   return approved.filter(f=>done.includes(f.index))
 }
 // Popup, follow-up worker and overlapping queues share the extension origin.
 // A tab lock covers the whole scan, interaction and registration check.
 const exclusive=fn=>(...args)=>globalThis.navigator?.locks
   ?navigator.locks.request('glide-form-'+tab.id,()=>{active();return fn(...args)})
   :fn(...args)
 return {process:exclusive(process),answer:exclusive(answer)}
}
