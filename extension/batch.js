import {base,api,run,session,samePosting,applicationURL,originsFor} from './engine.js'
import {navigation} from './navigate.js'
import {observeApplication} from './watch.js'
import {review,add} from './view.js'
import {inspectSubmission} from './submit.js'
const $=s=>document.querySelector(s)
const status=$('#status'),start=$('#start'),stop=$('#stop')
let stopped=false
stop.onclick=()=>{approved.clear();auto.textContent='Approve automatic submission';stopped=true;stop.disabled=true;status.textContent='Stopping after the current step…'}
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
const approved=new Set()
const auto=control($('header'),'Approve automatic submission',requestApproval)
async function requestApproval(){
 if(approved.size){approved.clear();auto.textContent='Approve automatic submission';return}
 const selected=itemsForApproval.filter(i=>!i.stopped?.())
 if(!selected.length)return
 const roles=selected.map(i=>i.job.company+' — '+i.job.title+' ('+new URL(i.target).hostname+')')
 if(!confirm('Authorize Glide to submit these applications as soon as supported forms are complete?\n\n'+roles.join('\n')+'\n\nGlide will send your saved details, chosen documents and any answers you provide. Unknown optional answers stay blank. You will not be asked again for these roles in this queue. Login, agreements and unsupported forms still need you.'))return
 for(const i of selected){approved.add(i.job.id);i.resumeAuto?.()}
 auto.textContent='Stop automatic submission'
}
auto.hidden=true
let itemsForApproval=[]
function revoke(id){
 approved.delete(id)
 if(!approved.size)auto.textContent='Approve automatic submission'
}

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
async function submitReview(root,tab,job,app,email,lock,attempted,valid,autoAllowed,reviewStep){
 if(!valid())return
 const {snapshot}=await run(tab,inspectSubmission,tab.url,null,reviewStep)
 if(!valid())return
 if(!snapshot){revoke(job.id);add(root,'p','This form needs on-site review and submission.');return}
 if(approved.has(job.id)&&!autoAllowed){revoke(job.id);add(root,'p','The employer changed websites. Review and approve '+new URL(tab.url).hostname+' here.')}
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
 const item={root,check,title:job.company+' — '+job.title,submit:async(automatic=false)=>{
   await navigator.locks.request(lock,async()=>{
     const state=await api(app,'me',{expectedUser:email,forAutofill:true})
     if(!valid()||automatic&&!approved.has(job.id))return
     if(localStorage.getItem(lock)||state.records.some(r=>(r.id===job.id||samePosting(r.url,job.url))&&r.kind==='applied'))throw Error('Submission already attempted. Verify on site.')
     if(!state.records.some(r=>r.id===job.id&&r.kind==='draft'))throw Error('Draft unavailable. Check My jobs.')
     revoke(job.id)
     localStorage.setItem(lock,'pending')
     const result=await run(tab,inspectSubmission,tab.url,snapshot,reviewStep).catch(()=>null)
     if(result?.manual){localStorage.removeItem(lock);throw Error('Form changed. Check again before submitting.')}
     attempted()
     add(root,'p','Check the employer tab for confirmation. Mark applied in My jobs only if accepted. Glide will not retry automatically.')
   })
 }}
 if(approved.has(job.id)&&autoAllowed&&valid()){
   check.disabled=true
   await item.submit(true)
   if(valid())check.disabled=false
 }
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
 const walked=new Set(read(key)?.walked||[])
 let settling='',lastStep='',settles=0,saving=false
 item.stopped=()=>halt()
 item.resumeAuto=()=>{if(state.phase==='Ready for Review'||['Needs Information','Waiting for Information'].includes(state.phase)&&![...form.querySelectorAll('textarea,select')].some(n=>n.value))schedule(0)}
 function attempted(){
   epoch++
   set('Needs Information','Sent to employer form. Checking for receipt…')
   let polls=0
   const verify=async()=>{
     try{
       const current=await chrome.tabs.get(state.tab)
       if(current.url&&current.status==='complete'&&current.url.startsWith('https://')&&new URL(current.url).origin===state.origin){
         const {receipt}=await run(current,navigation,current.url,'receipt')
         if(receipt){
           await api(app,'job',{url:job.url,kind:'applied',expectedUser:email})
           invalidate();set('Submitted','Employer confirmed receipt')
           return
         }
       }
     }catch{}
     if(state.phase==='Submitted')return
     if(++polls<14)setTimeout(verify,900)
     else set('Needs Information','Verify submission on site. Glide will not send it again.')
   }
   setTimeout(verify,450)
 }
 async function advance(tab,kind,active){
   const nav=await run(tab,navigation,tab.url,kind)
   if(!active())return true
   if(nav.receipt){revoke(job.id);set('Needs Information','Receipt detected. Confirm submitted if this is the correct job.');return true}
   if(nav.blocked||nav.ambiguous){
     set('Needs Information',nav.blocked||'Multiple possible buttons. Choose on site.')
     if(nav.blocked?.startsWith('Waiting')&&settles++<3)schedule(1200)
     return true
   }
   if(!nav.signature)return false
   const stepID=await digest(nav.signature)
   if(walked.has(stepID)||walked.size>=24){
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
   walked.add(stepID);state.walked=[...walked];save(key,state)
   applyOrigin=nav.destination;applyUntil=Date.now()+30000
   set('Navigating',kind==='apply'?'Opening application':'Continuing to next step')
   const result=await run(tab,navigation,tab.url,kind,nav.signature)
   if(result.open&&active()){
     const childTab=await chrome.tabs.create({url:result.open,active:false})
     child(childTab.id)
   }else if(result.blocked){walked.delete(stepID);state.walked=[...walked];save(key,state)}
   schedule(result.dropdown?320:1800)
   return true
 }

 const state=read(key)||{}
 let busy=false,again=false,timer,attempts=0,changes=0,epoch=0,applyUntil=0,applyOrigin,transient=0
 const form=add(root,'form'),final=add(root,'div')
 const actions=add(root,'div')
 const set=(phase,detail='')=>{
   if(manualApply&&phase==='Needs Information')phase='Waiting for Information'
   if(!root.dataset?.elapsed&&root.dataset&&['Ready for Review','Needs Information','Waiting for Information','Failed','Waiting for Login'].includes(phase))root.dataset.elapsed=String(Date.now()-openedAt)
   state.phase=phase
   note.textContent=phase+(detail?' · '+detail:'')
   save(key,state)
 }
 function invalidate(){
   reviewed.delete(final);updateSend();final.replaceChildren()
 }
 function halt(){return stopped||state.paused||state.cancelled||state.phase==='Submitted'||!!localStorage.getItem(lock)}
 const fail=e=>{if(!halt())set('Failed',e.message||'Page unavailable')}
 function schedule(ms=300){
   if(halt())return
   clearTimeout(timer)
   timer=setTimeout(()=>check().catch(fail),ms)
 }
 function track(id){
   if(controllers.get(state.tab)?.channel===channel)controllers.delete(state.tab)
   state.tab=id
   controllers.set(id,{channel,learned:()=>{if(['Needs Information','Waiting for Information'].includes(state.phase)&&!saving&&!form.querySelector('textarea:focus,select:focus')&&![...form.querySelectorAll('textarea,select')].some(n=>n.value))schedule(100)},changed,child,close,focus:()=>{root.scrollIntoView({block:'start'});form.querySelector('textarea,select')?.focus()},adopt:async address=>{if(!halt()&&new URL(address).protocol==='https:'){revoke(job.id);state.approved=new URL(address).origin;state.route=await digest(address);schedule(0)}},email,title:job.title,accepts:address=>Date.now()<applyUntil&&address&&new URL(address).origin===state.origin})
   save(key,state)
 }
 function changed(event,destination){
   if(event==='submittedOnSite'&&!halt()){
     revoke(job.id)
     localStorage.setItem(lock,'pending')
     invalidate()
     attempted()
     return
   }
   if(event==='redirect'&&Date.now()<applyUntil){applyOrigin=destination;return}
   if(event==='apply'){applyOrigin=destination;applyUntil=Date.now()+20000;return}
   if(event==='navigation'){epoch++;invalidate();changes=0;settles=0;form.replaceChildren();settling='';lastStep=''}
   if(saving&&event==='changed')return
   if(halt())return
   if(event==='changed'&&++changes>36){set('Needs Information','Frequent changes. Use Retry when the page settles.');return}
   if(event==='changed'&&form.querySelector?.('textarea,select')&&[...form.querySelectorAll('textarea,select')].some(n=>n.value))return
   schedule()
 }
 function child(id){
   if(halt()||Date.now()>applyUntil||id===state.tab)return
   epoch++;invalidate();track(id);schedule()
 }
 function close(){
   controllers.delete(state.tab)
   revoke(job.id);epoch++;invalidate();state.tab=null
   if(!halt())set('Failed','Tab closed. Retry to reopen.')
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
       else set('Failed','Page load timed out. Retry when ready.')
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
     const fingerprint=await digest(tab.url)
     if(!same&&state.route!==fingerprint){
       const differentJob=/\/(?:jobs?|positions)\/[^/]+/i.test(url.pathname)&&!samePosting(job.url,tab.url)
       if(!trusted||differentJob&&Date.now()>applyUntil||Date.now()>applyUntil&&!(state.route&&state.origin===url.origin)){
         revoke(job.id);set('Needs Information','Check redirected site '+url.hostname+' before continuing.')
         return
       }
     }
     if(!same&&Date.now()<applyUntil)state.approved=url.origin
     if(!same&&/\/(?:jobs?|positions)\/[^/]+/i.test(url.pathname)&&!samePosting(job.url,tab.url)&&state.route!==fingerprint&&url.origin===new URL(target).origin){
       revoke(job.id)
       set('Needs Information','Posting changed. Verify the role before using Fill current tab.')
       return
     }
     state.route=fingerprint;state.origin=url.origin
     const scan=await run(tab,observeApplication,channel)
     if(scan.login&&settles++<25)schedule(2000)
     if(!active())return
     if(scan.login||!scan.ready&&!(scan.review&&walked.size)){
       form.replaceChildren()
       if(!scan.login&&automaticLaunch&&!manualApply&&await advance(tab,'apply',active))return
       set(scan.login?'Waiting for Login':'Waiting for Apply',scan.login?'Complete sign-in or verification on site.':'Click Apply on the posting.')
       return
     }
     set('Autofilling')
     const flow=session(app,tab,email,job,active,tab.url)
     const result=await withSlot(()=>flow.process({attach,refresh:true}))
     if(!active())return
     transient=0
     result.filled.unshift(...history)
     const left=result.result?.plan.length||0
     const issues=result.request.issues||[]
     const blocked=skipped||issues.length||result.request.fields.some(f=>f.required)
     const unresolved=blocked||left&&!approved.has(job.id)
     if(issues.some(issue=>issue.startsWith('Waiting for upload'))&&settles++<25){
       set('Detecting Form','Waiting for upload or pending fields.');schedule(1000);return
     }
     if(!blocked&&automaticLaunch){
       const fingerprint=JSON.stringify([tab.url,scan.step,result.request.fields.map(f=>f.label)])
       if(settling!==fingerprint||result.filled.length){
         if(settling===fingerprint&&++settles>3){set('Needs Information','The site keeps resetting this step. Check the form.');return}
         settling=fingerprint
         lastStep=result.filled
         schedule(650)
         return
       }
       if(lastStep)result.filled.unshift(...lastStep)
       lastStep=''
       if(await advance(tab,'next',active))return
     }
     settling=''
     set(unresolved?'Needs Information':'Ready for Review',result.filled.length+' filled'+(left?' · '+left+' to check':''))
     review(form,flow,result,check,flag=>{
       saving=flag
       if(flag){clearTimeout(timer);again=false}
     },()=>{for(const c of controllers.values())if(c.channel!==channel&&c.email===email)c.learned()})
     if(skipped)add(form,'p',skipped+' answer(s) were not registered. Check the field on site or edit the answer here.')
     if(!unresolved&&active())await submitReview(final,tab,job,app,email,lock,attempted,active,originsFor(job.url).includes(url.origin+'/*'),!!scan.review&&walked.size>0)
   }catch(e){
     if(active()&&/frame|navigat|page changed|loading/i.test(e.message)&&++transient<3)schedule(600)
     else if(active())fail(e)
   }finally{
     busy=false
     if(again){again=false;schedule(550)}
   }
 }
 const action=(label,fn)=>{const b=control(actions,label,fn);b.className='secondary';return b}
 action('View application',async()=>{if(state.tab)await chrome.tabs.update(state.tab,{active:true})})
 const pause=action('Pause',async()=>{
   revoke(job.id);epoch++;invalidate();state.paused=!state.paused
   pause.textContent=state.paused?'Resume':'Pause'
   if(state.paused)set('Paused')
   else if(!state.tab)await open()
   else{set('Autofilling');schedule(0)}
 })
 action('Retry',async()=>{
   if(localStorage.getItem(lock))throw Error('Verify the previous submission on site.')
   walked.clear();state.walked=[];settles=0;state.paused=false;state.cancelled=false;pause.textContent='Pause';attempts=changes=0
   await open()
 })
 action('Autofill Current Tab',async()=>{
   if(!state.tab||state.phase==='Submitted'||localStorage.getItem(lock))return
   const tab=await chrome.tabs.get(state.tab)
   if(!tab.url)throw Error('Open the employer tab and click Glide to grant temporary access.')
   const site=new URL(tab.url)
   if(site.protocol!=='https:'||!confirm('Fill '+job.title+' for '+job.company+' on '+site.hostname+'?'))return
   revoke(job.id);state.approved=site.origin;state.route=await digest(tab.url)
   state.paused=state.cancelled=false;pause.textContent='Pause'
   await check()
 })
 action('Cancel',()=>{revoke(job.id);epoch++;invalidate();state.cancelled=true;form.replaceChildren();set('Cancelled')})
 action('Confirm submitted',async()=>{
   if(!confirm('Did '+job.company+' confirm receipt of this application?'))return
   await api(app,'job',{url:job.url,kind:'applied',expectedUser:email})
   invalidate();epoch++;set('Submitted')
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
     await api(app,'job',{url:job.url,title:job.title,company:job.company,kind:'draft',expectedUser:email})
     if(!tab){
       walked.clear();state.walked=[];delete state.route;delete state.approved
       set('Opening')
       tab=await chrome.tabs.create({url:target,active:false})
     }
     state.cancelled=false
     track(tab.id)
     set('Detecting Form')
   })
   await check()
 }
 if(state.phase==='Submitted'||localStorage.getItem(lock)){
   set(state.phase==='Submitted'?'Submitted':'Needs Information','Check submission status on site.');return
 }
 if(restore&&(state.paused||state.cancelled)){
   revoke(job.id)
   pause.textContent=state.paused?'Resume':'Pause'
   set(state.paused?'Paused':'Cancelled')
   if(await previousTab(state.tab))track(state.tab)
   else{state.tab=null;save(key,state)}
   return
 }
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
 if(!manualApply&&message.kind==='requestApproval'&&sender.url===chrome.runtime.getURL?.('background.js')){
   chrome.tabs.getCurrent().then(t=>{if(t.id===message.tabId&&!approved.size)requestApproval()})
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
 if(c&&sender.frameId===0&&message.channel===c.channel)c.changed(message.kind,message.destination)
})
let automaticLaunch=false,manualApply=false
async function main(){
 const payload=JSON.parse(decodeURIComponent(location.hash.slice(1)))
 const automatic=Array.isArray(payload.attach)
 automaticLaunch=automatic
 manualApply=payload.manualApply===true
 limit=Math.min(10,Math.max(1,parseInt(payload.parallel)||4))
 const ids=[...new Set(payload.ids||payload)]
 const app=(await chrome.tabs.query({url:'http://127.0.0.1/*'})).find(t=>t.url===base)
 if(!app)throw Error('Keep your Glide dashboard open.')
 const user=await api(app,'me',{forAutofill:true})
 if(!user.profile?.first)throw Error('Sign in and complete your profile first.')
 $('#pdf').hidden=!user.profile.resume
 $('#moreDocs').hidden=!user.profile.coverLetter&&!user.profile.transcript
 const sessionKey='batch-'+await digest(JSON.stringify([user.email,ids]))
 const previous=read(sessionKey)
 const promptOnOpen=!manualApply&&payload.auto&&performance.getEntriesByType?.('navigation')?.[0]?.type==='navigate'
 if(automatic){
   $('#pdf').hidden=true;$('#moreDocs').hidden=true
   const names=payload.attach.filter(k=>['resume','coverLetter','transcript'].includes(k))
   add($('header'),'small',names.length?'Attachments requested — '+names.join(', '):'Automatic attachments off')
 }
 const items=[]
 for(const id of ids){
   const root=add($('#queue'),'article')
   try{
     const job=await api(app,'detail',{id,expectedUser:user.email})
     add(root,'h2',job.title+' · '+job.company)
     if(job.id!==id||user.records.some(r=>r.kind==='applied'&&samePosting(r.url,job.url))||items.some(i=>samePosting(i.job.url,job.url)))throw Error('Already applied or listing changed.')
     const target=manualApply?job.url:applicationURL(job.url),site=new URL(target)
     if(site.port||site.hostname==='localhost'||site.hostname.endsWith('.local')||/^[\d.]+$|^\[/.test(site.hostname))throw Error('Use a public employer website.')
     add(root,'small',originsFor(job.url).map(o=>o.slice(0,-2)).join(' / ')+' · '+job.location)
     const note=add(root,'p','Queued')
     note.className='status'
     items.push({job,root,note,target})
   }catch(e){add(root,'p',e.message)}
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
     itemsForApproval=items
     auto.hidden=manualApply
     if(promptOnOpen)await requestApproval()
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
     status.textContent+=' · '+(stopped?'Queue stopped.':'Review the results below.')+' Automatic submission requires approval.'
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
       if(saved.cancelled||saved.phase==='Submitted'||localStorage.getItem(key.replace('queue-','attempt-')))return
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
