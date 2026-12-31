import {memoryPanel,memoryKeys,record,recheckDelay} from './memory.js'
import {sharedPanel} from './shared.js'
import {move} from './state.js'
import {inspectForm} from './form.js'
import {base,api,run,session,samePosting,applicationURL,originsFor} from './engine.js'
import {debugging,logEvent,sectionName,failure,probe} from './debug.js'
import {navigation} from './navigate.js'
import {observeApplication} from './watch.js'
import {review,add} from './view.js'
import {inspectSubmission} from './submit.js'
const $=s=>document.querySelector(s)
const status=$('#status'),start=$('#start'),stop=$('#stop')
let stopped=false,questions=()=>{}
const phases=new Map()
function progress(root,kind){
 phases.set(root,kind)
 let attention=0,ready=0
 for(const phase of phases.values()){
   if(phase==='attention')attention++
   if(phase==='ready')ready++
 }
 const totals=$('#totals')
 if(totals&&document.querySelectorAll){
   const cards=[...document.querySelectorAll('#queue article')]
   const count=type=>cards.filter(n=>n.dataset?.state===type).length
   const sent=count('SUBMITTED'),failed=count('ERROR'),pending=count('SUBMISSION_PENDING'),paused=count('PAUSED')
   const missing=cards.filter(n=>n.dataset.state==='NEEDS_USER_INPUT'&&n.dataset.missing==='true').length
   totals.textContent=[cards.length+' selected',Math.max(0,cards.length-attention-ready-sent-paused-pending)+' processing or queued',missing+' awaiting answers',Math.max(0,attention-failed-missing)+' manual',ready+' ready',paused+' paused',pending+' awaiting receipt',sent+' submitted',failed+' failed'].join(' · ')
 }
 $('#counts').textContent=attention+' need attention · '+ready+' ready'
}
stop.onclick=()=>{stopped=true;stop.disabled=true;status.textContent='Stopping after the current step…'}
function control(root,text,fn){
 const b=add(root,'button',text)
 b.type='button'
 b.onclick=async()=>{
   b.disabled=true
   try{await fn(b)}catch(e){add(root,'p',e.message)}finally{b.disabled=false}
 }
 return b
}
const reviewed=new Map()
const send=control($('header'),'Submit reviewed applications',async()=>{
 const batch=[...reviewed.values()]
 if(!batch.length||!confirm('Send these reviewed applications now?\n\n'+batch.map(x=>x.title).join('\n')))return
 for(const item of batch){
   if(reviewed.get(item.root)!==item)continue
   item.check.disabled=true
   reviewed.delete(item.root)
   try{await item.submit()}catch(e){add(item.root,'p',e.message)}
 }
 updateSend()
})
function updateSend(){
 send.hidden=!reviewed.size
 send.textContent='Submit reviewed applications ('+reviewed.size+')'
}
updateSend()
async function submitReview(root,tab,job,app,email,lock,attempted,valid,reviewStep){
 if(!valid())return
 const {snapshot}=await run(tab,inspectSubmission,tab.url,null,reviewStep)
 if(!valid())return
 if(!snapshot){add(root,'small','Check this step on the employer site. Glide will follow your next step.');return}
 const details=add(root,'details')
 add(details,'summary','Review final form for submission')
 for(const row of snapshot.rows){
   add(details,'strong',row.label)
   add(details,'p',row.text||'Left blank')
 }
 const label=add(details,'label')
 const check=add(label,'input')
 check.type='checkbox'
 add(label,'span',' I reviewed these answers. Include this application in submission.')
 const item={root,check,title:job.company+' — '+job.title,submit:async()=>{
   await navigator.locks.request(lock,async()=>{
     const state=await api(app,'me',{expectedUser:email,forAutofill:true})
     if(!valid())return
     if(localStorage.getItem(lock)||state.records.some(r=>(r.id===job.id||samePosting(r.url,job.url))&&r.kind==='applied'))throw Error('Submission already attempted. Verify on site.')
     if(!state.records.some(r=>r.id===job.id&&r.kind==='draft'))throw Error('Draft unavailable. Check My jobs.')
     localStorage.setItem(lock,'pending')
     const result=await run(tab,inspectSubmission,tab.url,snapshot,reviewStep).catch(()=>null)
     if(result?.manual){localStorage.removeItem(lock);throw Error('Form changed. Check again before submitting.')}
     attempted()
     add(root,'p','Check the employer tab for confirmation. Mark applied in My jobs only if accepted. Glide will not retry automatically.')
   })
 }}
 check.onchange=()=>{
   if(check.checked)reviewed.set(root,item)
   else reviewed.delete(root)
   updateSend()
 }
}
// Apply the limit to rechecks and redirects too, including late SPA changes.
const pendingChecks=[]
let inFlight=0,limit=4
async function withSlot(fn){
 if(inFlight>=limit)await new Promise(resolve=>pendingChecks.push(resolve))
 else inFlight++
 try{return await fn()}finally{
   const next=pendingChecks.shift()
   if(next)next()
   else inFlight--
 }
}
const controllers=new Map()
const live=()=>typeof localStorage.setItem==='function'
const save=(key,data)=>{if(live())localStorage.setItem(key,JSON.stringify(data))}
const read=key=>JSON.parse(localStorage.getItem(key)||'null')
const lockTask=(key,fn)=>globalThis.navigator?.locks?navigator.locks.request(key,fn):fn()
async function digest(s){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
 return Array.from(new Uint8Array(bytes)).join('-')
}
async function launch(item,app,email,attach,restore=false){
 const {job,root,note,target}=item
 const openedAt=Date.now()
 const token=await digest(JSON.stringify([email,job.id])),lock='attempt-'+token,key='queue-'+token
 const channel=crypto.randomUUID()
 const owner='controller-'+token
 // A second queue can take over the same job. Retire stale callbacks in the old window.
 if(live())localStorage.setItem(owner,channel)
 const superseded=()=>live()&&localStorage.getItem(owner)!==channel
 const walked=new Set(read(key)?.walked||[])
 let settling='',lastStep='',settles=0,saving=false
 function attempted(){
   move(state,'SUBMISSION_PENDING',{approved:true})
   state.lastAction='Approved submission'
   save(key,state)
   epoch++
   set('Checking receipt','Sent to employer form. Checking for receipt…')
   let polls=0
   const verify=async()=>{
     try{
       const current=await chrome.tabs.get(state.tab)
       if(current.url&&current.status==='complete'&&current.url.startsWith('https://')&&new URL(current.url).origin===state.origin){
         const {receipt}=await run(current,navigation,current.url,'receipt')
         if(!superseded()&&receipt&&state.automation==='SUBMISSION_PENDING'&&localStorage.getItem(lock)){
           await api(app,'job',{url:job.url,kind:'applied',expectedUser:email})
           invalidate();move(state,'SUBMITTED',{receipt:true});set('Submitted','Employer confirmed receipt')
           return
         }
       }
     }catch{}
     if(superseded()||state.automation!=='SUBMISSION_PENDING')return
     if(++polls<14)setTimeout(verify,900)
     else set('Needs Information','Verify submission on site. Glide will not send it again.')
   }
   setTimeout(verify,450)
 }
 async function advance(tab,kind,active){
   const nav=await run(tab,navigation,tab.url,kind)
   if(!active())return true
   if(nav.receipt){set('Needs Information','Receipt detected. Confirm submitted if this is the correct job.');return true}
   if(nav.blocked||nav.ambiguous){
     set('Needs Information',nav.blocked||'Multiple possible buttons. Choose on site.')
     if(nav.blocked?.startsWith('Waiting')&&settles++<3)schedule(1200)
     return true
   }
   if(!nav.signature){
     if(kind==='next'&&!nav.final){
       const advice=nav.actions&&await api(app,'describe',{id:job.id,expectedUser:email,section:state.section,actions:nav.actions}).catch(()=>null)
       if(active())set('Needs Information','No clear next or final action. '+(advice?.hint||'Choose the next step on site.'))
       return true
     }
     return false
   }
   const stepID=await digest(nav.signature)
   if(walked.has(stepID)&&state.repaired===stepID&&state.retry!==stepID){
     state.retry=stepID
     walked.delete(stepID)
   }
   if(walked.has(stepID)||walked.size>=24){
     if(state.pending===stepID&&Date.now()-state.clickedAt<8500){
       move(state,'WAITING_FOR_PAGE_LOAD')
       set('Waiting for page load');schedule(600);return true
     }
     set('Needs Information','Step did not advance. Check the employer tab for errors.')
     return true
   }
   if(nav.destination!==state.origin&&!await chrome.permissions.contains({origins:[nav.destination+'/*']})){
     set('Needs Information','Allow the application website to continue.')
     form.replaceChildren()
     const permit=control(form,'Allow '+new URL(nav.destination).hostname,async()=>{
       if(!await chrome.permissions.request({origins:[nav.destination+'/*']}))throw Error('Access declined.')
       permit.remove();schedule(0)
     })
     return true
   }
   if(!active())return true
   state.pattern={keys:memoryKeys(new URL(tab.url).hostname,(state.platform?.id||'universal')+'/navigation',kind),section:state.section,route:state.route}
   const recheck=await recheckDelay(chrome.storage?.local,state.pattern.keys)
   if(!active())return true
   state.pending=stepID;state.clickedAt=Date.now();walked.add(stepID);state.walked=[...walked];save(key,state)
   applyOrigin=nav.destination;applyUntil=Date.now()+30000
   set('Navigating',kind==='apply'?'Opening application':'Continuing to next step')
   const result=await run(tab,navigation,tab.url,kind,nav.signature)
   if(!active())return true
   if(result.clicked||result.open){
     changes=settles=0
     state.lastAction=kind==='apply'?'Opened application':'Continued from '+state.section
     move(state,'WAITING_FOR_PAGE_LOAD')
     set('Waiting for page load')
   }
   if(result.open&&active()){
     const childTab=await chrome.tabs.create({url:result.open,active:false})
     child(childTab.id)
   }else if(result.blocked){walked.delete(stepID);state.walked=[...walked];save(key,state)}
   schedule(result.dropdown?320:recheck)
   return true
 }

 const state=read(key)||{}
 const verified=new Map()
 const normalized=s=>String(s).trim().toLowerCase().replace(/\s+/g,' ')
 state.verification??={}
 const proof=(label,value)=>digest(JSON.stringify([token,normalized(label),normalized(value)]))
 state.job=job.id
 state.fields??={}
 state.completed??=[]
 state.automation??='QUEUED'
 const fieldKey=f=>[state.section,f.context,f.ordinal,f.label,f.part].filter(Boolean).join(' · ')
 function report(stage,fields){
   if(!['FAILED','VERIFIED'].includes(stage))move(state,stage)
   for(const f of fields){
     const id=fieldKey(f)
     state.fields[id]=stage==='FILLING_FIELDS'?'PROCESSING':stage==='VERIFYING_FIELDS'?'SELECTED':stage
     if(stage==='VERIFIED'){
       if(!state.completed.includes(id))state.completed.push(id)
       state.lastAction='Verified '+id
       verified.set(id,{section:state.section,field:f})
     }
   }
   save(key,state)
 }
 function cancel(){
   epoch++;clearTimeout(timer);again=false;invalidate()
   if(state.tab)run({id:state.tab},owner=>{
     if(globalThis.__glideOwner===owner)globalThis.__glideOwner=null
     return {cancelled:true}
   },channel).catch(()=>{})
 }
 let resumeButton,busy=false,again=false,timer,attempts=0,changes=0,epoch=0,applyUntil=0,applyOrigin,transient=0
 const form=add(root,'form'),final=add(root,'div')
 const actions=add(root,'div');actions.className='actions'
 const set=(phase,detail='')=>{
   if(phase==='Needs Information')phase='Waiting for Information'
   if(phase==='Ready for Review')move(state,'READY_FOR_REVIEW',{final:true})
   if(phase==='Navigating')move(state,'NAVIGATING',{manual:true})
   if(phase==='Waiting for Information')move(state,'NEEDS_USER_INPUT')
   if(phase==='Failed')move(state,'ERROR')
   if(phase==='Paused'||phase==='Cancelled')move(state,'PAUSED')
   if(['Waiting for Information','Failed'].includes(phase)&&detail)state.lastError=detail
   if(root.dataset?.state!==state.automation)debugging().then(on=>on&&logEvent({action:'queue',platform:state.platform?.id,section:sectionName(state.section),result:state.automation,reason:phase==='Failed'?failure(detail):undefined}))
   if(root.dataset)root.dataset.state=state.automation
   root.className=phase==='Ready for Review'?'ready':/Waiting|Failed/.test(phase)?'attention':''
   if(phase!=='Waiting for Information')questions(root)
   progress(root,root.className)
   recover.hidden=!['Waiting for Information','Failed','Cancelled'].includes(phase)||!!localStorage.getItem(lock)
   recover.textContent=phase==='Failed'||phase==='Cancelled'?'Reopen application':'Continue filling'
   view.hidden=!state.tab||phase==='Cancelled'
   options.hidden=false
   if(resumeButton)resumeButton.hidden=phase!=='Paused'
   if(!root.dataset?.elapsed&&root.dataset&&['Ready for Review','Needs Information','Waiting for Information','Failed','Waiting for Login'].includes(phase))root.dataset.elapsed=String(Date.now()-openedAt)
   state.phase=phase
   note.textContent=phase+(detail?' · '+detail:'')
   save(key,state)
 }
 function invalidate(){
   reviewed.delete(final);updateSend();final.replaceChildren()
 }
 function halt(){return superseded()||item.applied||stopped||state.paused||state.cancelled||state.phase==='Submitted'||!!localStorage.getItem(lock)}
 const fail=e=>{if(!halt())set('Failed',e.message||'Page unavailable')}
 function schedule(ms=300){
   if(halt())return
   clearTimeout(timer)
   timer=setTimeout(()=>check().catch(fail),ms)
 }
 function track(id){
   if(controllers.get(state.tab)?.channel===channel)controllers.delete(state.tab)
   state.tab=id
   controllers.set(id,{channel,remember:async answer=>{
     if(!learnBasics||halt()||!answer)return
     const result=await api(app,'learn',{expectedUser:email,id:job.id,answer})
     if(result.saved)for(const c of controllers.values())if(c.email===email&&c.channel!==channel)c.learned()
   },learned:()=>{if(['Needs Information','Waiting for Information'].includes(state.phase)&&!saving&&!form.querySelector('textarea:focus,select:focus')&&![...form.querySelectorAll('textarea,select')].some(n=>n.value))schedule(100)},changed,child,close,focus:()=>{root.scrollIntoView({block:'start'});form.querySelector('textarea,select')?.focus()},adopt:async address=>{if(!halt()&&new URL(address).protocol==='https:'){state.approved=new URL(address).origin;state.route=await digest(address);schedule(0)}},email,title:job.title,accepts:address=>Date.now()<applyUntil&&address&&new URL(address).origin===state.origin})
   save(key,state)
 }
 function changed(event,destination){
   if(halt())return
   if(event==='submittedOnSite'&&!halt()){
     localStorage.setItem(lock,'pending')
     invalidate()
     attempted()
     return
   }
   if(event==='redirect'&&Date.now()<applyUntil){applyOrigin=destination;return}
   if(event==='apply'||event==='stepClick'){
     applyOrigin=destination;applyUntil=Date.now()+20000
     epoch++;invalidate();form.replaceChildren();settling='';lastStep='';changes=settles=0
     if(!halt()){set('Navigating');schedule(450)}
     return
   }
   if(event==='navigation'){move(state,'WAITING_FOR_PAGE_LOAD');set('Waiting for page load');epoch++;invalidate();changes=0;settles=0;form.replaceChildren();settling='';lastStep=''}
   if(saving&&event==='changed')return
   if(event==='changed'&&busy){changes++;again=true;return}
   if(event==='changed')invalidate()
   if(halt())return
   if(event==='changed'&&++changes>36){set('Needs Information','Frequent changes. Continue when the page settles.');return}
   if(event==='changed'&&form.querySelector?.('textarea,select')&&[...form.querySelectorAll('textarea,select')].some(n=>n.value))return
   schedule()
 }
 function child(id){
   if(halt()||Date.now()>applyUntil||id===state.tab)return
   epoch++;invalidate();form.replaceChildren();track(id);schedule()
 }
 function close(){
   if(superseded())return
   controllers.delete(state.tab)
   epoch++;invalidate();state.tab=null
   if(!halt())set('Failed','Tab closed.')
 }
 async function check(history=[],skipped=0){
   if(saving)return
   if(busy){again=true;return}
   if(halt())return
   busy=true
   const version=epoch
   const active=()=>!halt()&&version===epoch
   try{
     invalidate()
     const tab=await chrome.tabs.get(state.tab)
     if(!active())return
     if(tab.status!=='complete'||tab.url==='about:blank'){
       if(++attempts<35)schedule(450)
       else set('Failed','Page load timed out. Reopen when ready.')
       return
     }
     attempts=0
     if(!tab.url){
       set('Needs Information','New website. Open the tab and click Glide for temporary access.')
       if(applyOrigin?.startsWith('https://')&&Date.now()<applyUntil){
         const next=applyOrigin
         form.replaceChildren()
         const permit=control(form,'Allow '+new URL(next).hostname,async()=>{
           if(!await chrome.permissions.request({origins:[next+'/*']}))throw Error('Access declined.')
           state.approved=next;applyOrigin=next;applyUntil=Date.now()+20000
           permit.remove();schedule(0)
         })
       }
       return
     }
     const url=new URL(tab.url)
     if(url.protocol!=='https:')throw Error('An HTTPS application is required.')
     const same=samePosting(target,tab.url)
     const trusted=Date.now()<applyUntil&&applyOrigin===url.origin||state.approved===url.origin||originsFor(job.url).includes(url.origin+'/*')||
       Date.now()<applyUntil&&/^(?:jobs\.(?:lever\.co|ashbyhq\.com|smartrecruiters\.com)|(?:job-)?boards\.greenhouse\.io|[a-z0-9-]+\.wd\d+\.myworkdayjobs\.com|recruiting\.adp\.com)$/.test(url.hostname)
     const original=new URL(target)
     const sameRolePath=original.origin===url.origin&&(url.pathname===original.pathname||
       url.pathname.startsWith(original.pathname.replace(/\/$/,'')+'/')&&/\/(?:apply|application|step|questions|review)(?:[/-]|$)/i.test(url.pathname.slice(original.pathname.length)))
       &&[...original.searchParams].every(([k,v])=>url.searchParams.get(k)===v)
     const fingerprint=await digest(tab.url)
     if(!same&&state.route!==fingerprint){
       const differentJob=!sameRolePath&&/\/(?:jobs?|positions)\/[^/]+/i.test(url.pathname)&&!samePosting(job.url,tab.url)
       if(!trusted||differentJob&&Date.now()>applyUntil||Date.now()>applyUntil&&!(state.route&&state.origin===url.origin)){
         set('Needs Information','Check redirected site '+url.hostname+' before continuing.')
         return
       }
     }
     if(!same&&Date.now()<applyUntil)state.approved=url.origin
     if(!same&&!sameRolePath&&/\/(?:jobs?|positions)\/[^/]+/i.test(url.pathname)&&!samePosting(job.url,tab.url)&&state.route!==fingerprint&&url.origin===new URL(target).origin){
         set('Needs Information','Posting changed. Verify the role before continuing.')
       return
     }
     if(!active())return
     state.route=fingerprint;state.origin=url.origin;state.url=tab.url
     move(state,'ANALYZING_PAGE')
     const scan=await run(tab,observeApplication,channel,learnBasics)
     if(scan.login&&settles++<25)schedule(2200)
     if(!active())return
     state.section=scan.step||''
     if(scan.platform){
       state.platform=scan.platform
       root.dataset.platform=scan.platform.id
       root.dataset.confidence=String(scan.platform.confidence)
     }
     if(scan.pending){
       move(state,'WAITING_FOR_OPTIONS')
       if(settles++<25){set('Detecting Form','Waiting for fields');schedule(500)}
       else set('Needs Information','Fields still loading. Check the page.')
       return
     }
     if(state.pattern&&!scan.login&&(scan.invalid||scan.ready||scan.review)){
       const pattern=state.pattern
       if(scan.invalid||pattern.section!==state.section||pattern.route!==state.route){
         delete state.pattern
         void record(chrome.storage?.local,pattern.keys,scan.invalid?'validation':'advance',!scan.invalid)
       }
     }
     if(scan.login||!scan.ready&&!(scan.review&&(walked.size||state.completed.length))){
       move(state,'WAITING_FOR_APPLICATION')
       form.replaceChildren()
       if(!scan.login&&automaticLaunch&&!manualApply&&await advance(tab,'apply',active))return
       if(!scan.login&&walked.size&&state.pending&&Date.now()-state.clickedAt<8500){
         move(state,'WAITING_FOR_PAGE_LOAD');set('Waiting for page load');schedule(600);return
       }
       if(!scan.login&&walked.size){set('Needs Information','No active form. Check the next step on site.');return}
       set(scan.login?'Waiting for Login':'Waiting for Apply',scan.challenge?'Complete verification on site.':scan.login?'Sign in on the employer site.':'Click Apply on the posting.')
       return
     }
     set('Autofilling')
     const flow=session(app,tab,email,job,active,tab.url,(stage,fields)=>{
       if(active())report(stage,fields)
     },channel)
     const result=await withSlot(()=>flow.process({attach,refresh:true}))
     if(!active())return
     transient=0
     result.filled.unshift(...history)
     const left=result.result?.plan.length||0
     const issues=result.request.issues??=[]
     const current=[...verified.values()].filter(v=>v.section===state.section).map(v=>v.field)
     if(current.length){
       const fields=current.map((f,index)=>({...f,index}))
       const audit=await run(tab,inspectForm,tab.url,fields,null,{verify:true,audit:true,channel})
       if(!active())return
       for(const i of audit.changed||[]){
         const f=fields[i]
         issues.push('Check changed value on site — '+f.label)
         state.fields[fieldKey(f)]='NEEDS_USER_INPUT'
       }
     }
     for(const f of result.filled){
       state.verification[fieldKey(f)]={label:normalized(f.label),hash:await proof(f.label,f.value)}
     }
     for(const [label,value] of scan.summary||[]){
       const prior=Object.values(state.verification).filter(item=>item.label===normalized(label))
       if(prior.length===1&&prior[0].hash!==await proof(label,value))issues.push('Review summary differs — '+label)
     }
     if(!active())return
     const blocked=skipped||issues.length||result.request.fields.some(f=>f.required)
     const unresolved=blocked||left
     state.questions=result.result?.plan.map(f=>f.label)||[]
     state.unresolved=[...new Set([...state.questions,...issues,...result.request.fields.filter(f=>f.required).map(f=>f.label)])]
     for(const f of result.result?.plan||[])state.fields[fieldKey(f)]=f.failed?'FAILED':'NEEDS_USER_INPUT'
     if(scan.invalid&&result.filled.length&&!unresolved)state.repaired=state.pending
     if(issues.some(issue=>issue.startsWith('Waiting for upload'))&&settles++<25){
       set('Detecting Form','Waiting for upload or pending fields.');schedule(1000);return
     }
     if(!unresolved){
       const fingerprint=JSON.stringify([tab.url,scan.step,result.request.fields.map(f=>f.label)])
       if(automaticLaunch&&(settling!==fingerprint||result.filled.length)){
         if(settling===fingerprint&&++settles>3){set('Needs Information','The site keeps resetting this step. Check the form.');return}
         settling=fingerprint
         lastStep=result.filled
         schedule(420)
         return
       }
       if(lastStep)result.filled.unshift(...lastStep)
       lastStep=''
       if(automaticLaunch){
         if(await advance(tab,'next',active))return
       }else if(!(await run(tab,navigation,tab.url,'next')).final){
         set('Needs Information','Choose the next step on site.');return
       }
       if(!active())return
     }
     settling=''
     if(root.dataset)root.dataset.missing=String(!!result.result?.plan.some(f=>!f.value&&!f.manual))
     questions(root,result.result?.plan||[])
     set(unresolved?'Needs Information':'Ready for Review',[result.filled.length?result.filled.length+' filled':'',left?left+' to check':''].filter(Boolean).join(' · '))
     review(form,flow,result,check,flag=>{
       saving=flag
       if(flag){move(state,'ANALYZING_PAGE');clearTimeout(timer);again=false}
     },()=>{for(const c of controllers.values())if(c.channel!==channel&&c.email===email)c.learned()})
     if(skipped)add(form,'p',skipped+' answer(s) were not registered. Check the field on site or edit the answer here.')
     if(!unresolved&&active()&&state.completed.length){
       const history=add(form,'details')
       add(history,'summary','Verified fields across steps ('+state.completed.length+')')
       add(history,'p',state.completed.join('\n'))
       if(scan.review)add(history,'small','Check any earlier values the employer did not show again.')
     }
     if(!unresolved&&active())await submitReview(final,tab,job,app,email,lock,attempted,active,!!scan.review&&walked.size>0)
   }catch(e){
     if(active()&&/frame|navigat|page changed|loading/i.test(e.message)&&++transient<3)schedule(600)
     else if(active())fail(e)
   }finally{
     busy=false
     if(again){
       again=false
       if(changes>36&&!halt()){clearTimeout(timer);invalidate();set('Needs Information','Frequent changes. Continue when the page settles.')}
       else schedule(300)
     }
   }
 }
 globalThis.addEventListener?.('storage',event=>{
   if(event.key!==owner||!superseded())return
   cancel()
   if(controllers.get(state.tab)?.channel===channel)controllers.delete(state.tab)
   root.className='attention';progress(root,'attention')
   note.textContent='Paused · Another queue took over this application. Reload to resume here.'
   form.replaceChildren();actions.replaceChildren()
 })
 const view=control(actions,'View application',async()=>{if(state.tab)await chrome.tabs.update(state.tab,{active:true})})
 const recover=control(actions,'Continue filling',async()=>{
   if(state.cancelled||state.paused)return resume()
   if(localStorage.getItem(lock)||state.phase==='Submitted')return
   cancel();move(state,'WAITING_FOR_APPLICATION',{resume:true});attempts=changes=settles=0;state.cancelled=false
   const tab=state.tab&&await chrome.tabs.get(state.tab).catch(()=>null)
   if(!tab){await open();return}
   if(!tab.url)throw Error('Open the employer tab and click Glide to grant temporary access.')
   const site=new URL(tab.url)
   if(site.protocol!=='https:'||state.route!==await digest(tab.url)&&!confirm('Fill '+job.title+' for '+job.company+' on '+site.hostname+'?'))return
   state.approved=site.origin;state.route=await digest(tab.url)
   schedule(0)
 })
 recover.className='secondary'
 const options=add(actions,'details')
 add(options,'summary','More')
 const picker=control(options,'Report Failed Field',async()=>{
   if(!await debugging())throw Error('Turn on Debug Mode under Diagnostics first.')
   const tab=await previousTab(state.tab)
   if(!tab)throw Error('Reopen this job first.')
   await run(tab,probe,true)
   await chrome.tabs.update(tab.id,{active:true})
 })
 picker.title='Click the failed field within 30 seconds. Escape cancels.'
 picker.hidden=true
 options.ontoggle=async()=>{if(options.open)picker.hidden=!await debugging()}
 async function resume(reset=false){
   if(superseded())return
   if(state.automation==='SUBMISSION_PENDING')throw Error('Wait for receipt verification.')
   if(state.phase==='Submitted'||state.automation==='SUBMITTED'||localStorage.getItem(lock)||item.applied){
     if(!confirm('This application may already have been submitted. Reopen as an incomplete draft and risk a duplicate?'))return
     await api(app,'reopen',{id:job.id,expectedUser:email,confirmed:true})
     localStorage.removeItem(lock);item.applied=false;item.draft=true
   }
   cancel();state.paused=state.cancelled=false;state.phase='Opening'
   move(state,'WAITING_FOR_APPLICATION',{resume:true})
   attempts=changes=settles=transient=0;settling='';lastStep=''
   if(reset){
     verified.clear()
     walked.delete(state.pending);state.walked=[...walked];delete state.retry
     if(state.tab&&await previousTab(state.tab))await run({id:state.tab},()=>{
       globalThis.__glideSelections?.attempts.clear()
       return {reset:true}
     })
   }
   save(key,state)
   await open()
 }
 resumeButton=control(actions,'Resume autofill',()=>resume())
 control(options,'Pause automation',()=>{
   if(halt())return
   cancel();state.paused=true;form.replaceChildren();set('Paused')
 })
 for(const title of ['Continue application','Rescan current page','Retry failed fields','Reopen application','Restart current page','Mark as incomplete'])
   control(options,title,()=>resume(['Retry failed fields','Restart current page','Mark as incomplete'].includes(title)))
 control(options,'Cancel',()=>{if(halt())return;cancel();state.cancelled=true;form.replaceChildren();set('Cancelled')})
 control(options,'Confirm submitted',async()=>{
   if(!state.tab||state.phase==='Submitted'||!confirm('Did you submit this application to '+job.company+'?'))return
   const tab=await previousTab(state.tab)
   if(!tab||!(await run(tab,navigation,tab.url,'receipt')).receipt)throw Error('No employer receipt found. Check on site.')
   localStorage.setItem(lock,'pending');invalidate();attempted()
 })
 // Browser restarts can recycle numeric tab IDs. Verify the saved route first.
 async function previousTab(id){
   if(!id)return null
   const tab=await chrome.tabs.get(id).catch(()=>null)
   if(!tab?.url||controllers.has(id)&&controllers.get(id).channel!==channel)return null
   return samePosting(target,tab.url)||state.route===await digest(tab.url)?tab:null
 }
 async function open(){
   await lockTask(key,async()=>{
     const existing=read(key)
     const id=existing?.tab||state.tab
     let tab=await previousTab(id)
     if(!tab&&chrome.tabs.query){
       const available=await chrome.tabs.query({url:originsFor(job.url)})
       tab=available.find(t=>t.url&&samePosting(target,t.url)&&!controllers.has(t.id))
     }
     if(!item.draft)await api(app,'job',{url:job.url,title:job.title,company:job.company,kind:'draft',expectedUser:email})
     if(!tab){
       const restoreURL=state.url&&state.route===await digest(state.url)&&new URL(state.url).protocol==='https:'&&new URL(state.url).origin===state.origin&&await chrome.permissions.contains?.({origins:[state.origin+'/*']})
       walked.clear();state.walked=[]
       if(!restoreURL){delete state.route;delete state.approved}
       set('Opening')
       tab=await chrome.tabs.create({url:restoreURL?state.url:target,active:false})
     }
     state.cancelled=false
     track(tab.id)
     set('Detecting Form')
   })
   await check()
 }
 if(item.applied||state.phase==='Submitted'||state.automation==='SUBMITTED'||localStorage.getItem(lock)){
   if(state.phase==='Submitted'&&state.automation!=='SUBMITTED')localStorage.setItem(lock,'legacy')
   if(state.automation==='SUBMITTED')set('Submitted','Employer confirmed receipt')
   else{
     if(state.automation==='PAUSED')move(state,'WAITING_FOR_APPLICATION',{resume:true})
     set('Needs Information','Check submission status on site. Use More → Mark as incomplete to reopen.')
     recover.hidden=true
   }
   return
 }
 if(state.paused){set('Paused');return}
 if(state.cancelled){
   set('Cancelled')
   return
 }
 move(state,'WAITING_FOR_APPLICATION',{resume:true})
 if(restore&&await previousTab(state.tab)){
   track(state.tab)
   try{await check()}catch(e){fail(e)}
   return
 }
 await open()
}
chrome.webNavigation?.onCreatedNavigationTarget.addListener(({sourceTabId,tabId})=>{
 setTimeout(()=>controllers.get(sourceTabId)?.child(tabId),200)
})
chrome.webNavigation?.onCommitted.addListener(e=>{
 if(e.frameId===0&&e.transitionQualifiers.includes('server_redirect'))controllers.get(e.tabId)?.changed('redirect',new URL(e.url).origin)
})
chrome.webNavigation?.onHistoryStateUpdated?.addListener(({tabId,frameId})=>{
 if(frameId===0)controllers.get(tabId)?.changed('navigation')
})
chrome.tabs.onUpdated?.addListener((id,delta)=>{
 if(delta.status==='loading'||delta.url)controllers.get(id)?.changed('navigation')
 if(delta.status==='complete')controllers.get(id)?.changed('complete')
})
chrome.tabs.onRemoved?.addListener(id=>controllers.get(id)?.close())
chrome.tabs.onCreated?.addListener(tab=>{
 // Chromium can deliver creation before the isolated world's Apply message.
 setTimeout(async()=>{
   if(controllers.has(tab.id))return
   const target=await chrome.tabs.get(tab.id).catch(()=>null)
   if(!target)return
   const parent=controllers.get(tab.openerTabId??target.openerTabId)
   if(parent)return parent.child(tab.id)
   // A separate popup window may omit openerTabId. Verify its actual opener.
   if(!target.url?.startsWith('https://'))return
   const possible=[...controllers.entries()].filter(([,c])=>c.accepts(target.url))
   if(possible.length!==1)return
   const origin=await run(target,()=>({parent:window.opener?.location?.href})).catch(()=>null)
   const source=await chrome.tabs.get(possible[0][0]).catch(()=>null)
   if(origin?.parent&&origin.parent===source?.url)possible[0][1].child(tab.id)
 },350)
})
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
 if(sender.url===base&&sender.frameId===0&&message.kind==='learned'){
   for(const c of controllers.values())c.learned()
   return
 }
 if(sender.url===chrome.runtime.getURL?.('popup.html')&&message.kind==='associate'){
   const item=controllers.get(message.id)
   if(!item||item.email!==message.email)return
   if(message.focus){
     item.focus()
     chrome.tabs.getCurrent().then(tab=>chrome.tabs.update(tab.id,{active:true}))
   }
   if(message.address)item.adopt(message.address)
   respond({title:item.title})
   return
 }
 const c=controllers.get(sender.tab?.id)
 if(c&&sender.frameId===0&&message.channel===c.channel){
   if(message.kind==='basic')c.remember(message.answer).catch(()=>{})
   else c.changed(message.kind,message.destination)
 }
})
let automaticLaunch=false,manualApply=false,learnBasics=false
async function main(){
 const payload=JSON.parse(decodeURIComponent(location.hash.slice(1)))
 const automatic=Array.isArray(payload.attach)
 automaticLaunch=automatic
 manualApply=payload.manualApply===true
 learnBasics=payload.learnBasics===true
 limit=Math.min(10,Math.max(1,parseInt(payload.parallel)||4))
 const ids=[...new Set(payload.ids||payload)]
 const app=(await chrome.tabs.query({url:'http://127.0.0.1/*'})).find(t=>t.url===base)
 if(!app)throw Error('Keep your Glide dashboard open.')
 const user=await api(app,'me',{forAutofill:true,listings:ids})
 memoryPanel($('header'),add)
 questions=sharedPanel($('#shared'),async(label,value)=>{
   await api(app,'answer',{label,value,expectedUser:user.email})
   for(const c of controllers.values())if(c.email===user.email)c.learned()
 })
 const listings=new Map(user.listings?.map(j=>[j.id,j]))
 const drafts=new Set(user.records.filter(r=>r.kind==='draft').map(r=>r.id))
 if(!user.profile?.first)throw Error('Sign in and complete your profile first.')
 $('#pdf').hidden=!user.profile.resume
 $('#moreDocs').hidden=!user.profile.coverLetter&&!user.profile.transcript
 const sessionKey='batch-'+await digest(JSON.stringify([user.email,ids]))
 const previous=read(sessionKey)
 if(automatic){
   $('#pdf').hidden=true;$('#moreDocs').hidden=true
   const names=payload.attach.filter(k=>['resume','coverLetter','transcript'].includes(k))
   add($('header'),'small',names.length?'Attachments requested — '+names.join(', '):'Automatic attachments off')
 }
 const items=[]
 for(const id of ids){
   const root=add($('#queue'),'article')
   try{
     const job=listings.get(id)||user.records.find(r=>r.id===id)||await api(app,'detail',{id,expectedUser:user.email})
     add(root,'h2',job.title+' · '+job.company)
     const applied=user.records.some(r=>r.kind==='applied'&&samePosting(r.url,job.url))
     if(job.id!==id||applied&&!automatic||items.some(i=>samePosting(i.job.url,job.url)))throw Error('Already applied or listing changed.')
     const target=manualApply?job.url:applicationURL(job.url),site=new URL(target)
     if(site.port||site.hostname==='localhost'||site.hostname.endsWith('.local')||/^[\d.]+$|^\[/.test(site.hostname))throw Error('Use a public employer website.')
     add(root,'small',originsFor(job.url).map(o=>o.slice(0,-2)).join(' / ')+' · '+job.location)
     const note=add(root,'p','Queued')
     note.className='status'
     items.push({job,root,note,target,applied,draft:drafts.has(id)})
   }catch(e){root.className='attention';progress(root,'attention');add(root,'p',e.message)}
 }
 status.textContent=items.length+' roles ready. Confirm these companies and sites before filling.'
 start.disabled=!items.length
 const begin=async(restore=false,granted=false)=>{
   const origins=[...new Set(items.flatMap(i=>originsFor(i.job.url)))]
   try{
     start.disabled=true
     if(!granted&&!await chrome.permissions.request({origins}))throw Error('Access declined. No forms filled.')
     const attach=automatic?payload.attach:restore?previous.attach:[...($('#pdf input').checked?['resume']:[]),...($('#moreDocs input').checked?['coverLetter','transcript']:[])]
     save(sessionKey,{attach})
     start.hidden=true;stop.hidden=false;$('#pdf input').disabled=true
     const pending=items.slice()
     let count=0
     const worker=async()=>{
       while(pending.length&&!stopped){
         const item=pending.shift()
         try{await launch(item,app,user.email,attach,restore)}
         catch(e){item.note.textContent='Failed · '+e.message}
         status.textContent=++count+' of '+items.length+' checked'
       }
     }
     await Promise.all(Array.from({length:limit},worker))
     stop.hidden=true
     status.textContent+=' · '+(stopped?'Queue stopped.':'Review before sending.')
     stopped=false
   }catch(e){status.textContent=e.message;start.disabled=false}
 }
 if(!items.length)return
 if(manualApply)status.textContent=items.length+' roles. Click Apply where needed. Review each form before sending.'
 const origins=[...new Set(items.flatMap(i=>originsFor(i.job.url)))]
 const granted=await chrome.permissions.contains?.({origins})
 start.onclick=()=>begin(!!previous,granted)
 if(granted&&(previous||automatic)){await begin(!!previous,true);return}
 if(automatic&&!granted){
   start.disabled=true
   status.textContent='Opening selected tabs. Allow site access here to start filling.'
   for(const item of items){
     const key='queue-'+await digest(JSON.stringify([user.email,item.job.id]))
     await lockTask(key,async()=>{
       const saved=read(key)||{}
       if(item.applied||saved.paused||saved.cancelled||saved.phase==='Submitted'||localStorage.getItem(key.replace('queue-','attempt-')))return
       if(saved.tab&&await chrome.tabs.get(saved.tab).catch(()=>null))return
       const tabs=await chrome.tabs.query({url:originsFor(item.job.url)})
       const tab=tabs.find(t=>t.url&&samePosting(item.target,t.url))||await chrome.tabs.create({url:item.target,active:false})
       save(key,{tab:tab.id,phase:'Needs Information'})
       item.note.textContent='Needs Information · Allow site access to fill'
     }).catch(e=>item.note.textContent='Failed · '+e.message)
   }
   start.textContent='Allow site access and fill'
   start.disabled=false
 }
}
main().catch(e=>status.textContent=e.message)
