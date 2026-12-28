import {base,api,run,session,samePosting,applicationURL,originsFor} from './engine.js'
import {observeApplication} from './watch.js'
import {review,add} from './view.js'
import {inspectSubmission} from './submit.js'
const $=s=>document.querySelector(s)
const status=$('#status'),start=$('#start'),stop=$('#stop')
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
let stopped=false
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
async function submitReview(root,tab,job,app,email,lock,attempted){
 const {snapshot}=await run(tab,inspectSubmission,tab.url)
 if(!snapshot){add(root,'p','Finish and submit on the employer site.');return}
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
     if(localStorage.getItem(lock)||state.records.some(r=>(r.id===job.id||samePosting(r.url,job.url))&&r.kind==='applied'))throw Error('Submission already attempted. Verify on site.')
     if(!state.records.some(r=>r.id===job.id&&r.kind==='draft'))throw Error('Draft unavailable. Check My jobs.')
     localStorage.setItem(lock,'pending')
     const result=await run(tab,inspectSubmission,tab.url,snapshot).catch(()=>null)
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
 const token=await digest(JSON.stringify([email,job.id])),lock='attempt-'+token,key='queue-'+token
 const channel=crypto.randomUUID()
 const state=read(key)||{}
 let busy=false,again=false,timer,attempts=0,changes=0,epoch=0,applyUntil=0,applyOrigin,transient=0
 const form=add(root,'form'),final=add(root,'div')
 const actions=add(root,'div')
 const set=(phase,detail='')=>{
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
   if(state.tab)controllers.delete(state.tab)
   state.tab=id
   controllers.set(id,{channel,changed,child,close,adopt:async address=>{if(!halt()&&new URL(address).protocol==='https:'){state.approved=new URL(address).origin;state.route=await digest(address);schedule(0)}},email,title:job.title,accepts:address=>Date.now()<applyUntil&&address&&new URL(address).origin===state.origin})
   save(key,state)
 }
 function changed(event,destination){
   if(event==='apply'){applyOrigin=destination;applyUntil=Date.now()+20000;return}
   if(event==='navigation'){epoch++;invalidate();changes=0;form.replaceChildren()}
   if(halt())return
   if(event==='changed'&&++changes>12){set('Needs Information','Frequent changes. Use Retry when the page settles.');return}
   if(event==='changed'&&form.querySelector?.('textarea,select')&&[...form.querySelectorAll('textarea,select')].some(n=>n.value))return
   schedule()
 }
 function child(id){
   if(halt()||Date.now()>applyUntil)return
   epoch++;invalidate();track(id);schedule()
 }
 function close(){
   controllers.delete(state.tab)
   epoch++;invalidate();state.tab=null
   if(!halt())set('Failed','Tab closed. Retry to reopen.')
 }
 async function check(history=[],skipped=0){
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
         set('Needs Information','Check redirected site '+url.hostname+' before continuing.')
         return
       }
     }
     if(!same&&Date.now()<applyUntil)state.approved=url.origin
     state.route=fingerprint;state.origin=url.origin
     const scan=await run(tab,observeApplication,channel)
     transient=0
     if(!active())return
     if(scan.login||!scan.ready){
       form.replaceChildren()
       set(scan.login?'Waiting for Login':'Waiting for Apply',scan.login?'Complete sign-in or verification on site.':'Click Apply on the posting.')
       return
     }
     set('Autofilling')
     const flow=session(app,tab,email,job,active,tab.url)
     const result=await flow.process({attach,refresh:true})
     if(!active())return
     result.filled.unshift(...history)
     const left=result.result?.plan.length||0
     const issues=result.request.issues||[]
     const unresolved=left||skipped||issues.length||result.request.fields.some(f=>f.required)
     set(unresolved?'Needs Information':'Ready for Review',result.filled.length+' filled'+(left?' · '+left+' to check':''))
     review(form,flow,result,check)
     if(!unresolved&&active())await submitReview(final,tab,job,app,email,lock,()=>{epoch++;set('Needs Information','Submission attempted. Confirm receipt on the employer site.')})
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
 const pause=action('Pause',()=>{
   epoch++;invalidate();state.paused=!state.paused
   pause.textContent=state.paused?'Resume':'Pause'
   if(state.paused)set('Paused')
   else{set('Autofilling');schedule(0)}
 })
 action('Retry',async()=>{
   if(localStorage.getItem(lock))throw Error('Verify the previous submission on site.')
   state.paused=false;state.cancelled=false;pause.textContent='Pause';attempts=changes=0
   await open()
 })
 action('Fill current tab',async()=>{
   if(!state.tab||state.phase==='Submitted'||localStorage.getItem(lock))return
   const tab=await chrome.tabs.get(state.tab)
   if(!tab.url)throw Error('Open the employer tab and click Glide to grant temporary access.')
   const site=new URL(tab.url)
   if(site.protocol!=='https:'||!confirm('Fill '+job.title+' for '+job.company+' on '+site.hostname+'?'))return
   state.approved=site.origin;state.route=await digest(tab.url)
   state.paused=state.cancelled=false;pause.textContent='Pause'
   await check()
 })
 action('Cancel',()=>{epoch++;invalidate();state.cancelled=true;form.replaceChildren();set('Cancelled')})
 action('Confirm submitted',async()=>{
   if(!confirm('Did '+job.company+' confirm receipt of this application?'))return
   await api(app,'job',{url:job.url,kind:'applied',expectedUser:email})
   invalidate();epoch++;set('Submitted')
 })
 async function open(){
   await lockTask(key,async()=>{
     const existing=read(key)
     const id=existing?.tab||state.tab
     let tab=id?await chrome.tabs.get(id).catch(()=>null):null
     if(!tab&&chrome.tabs.query){
       const available=await chrome.tabs.query({url:originsFor(job.url)})
       tab=available.find(t=>t.url&&samePosting(target,t.url)&&!controllers.has(t.id))
     }
     await api(app,'job',{url:job.url,title:job.title,company:job.company,kind:'draft',expectedUser:email})
     if(!tab){
       tab=await chrome.tabs.create({url:target,active:false})
     }
     state.cancelled=false
     track(tab.id)
     set('Autofilling','Opening application')
   })
   await check()
 }
 if(state.phase==='Submitted'||localStorage.getItem(lock)){
   set(state.phase==='Submitted'?'Submitted':'Needs Information','Check submission status on site.');return
 }
 if(restore&&(state.paused||state.cancelled)){
   pause.textContent=state.paused?'Resume':'Pause'
   set(state.paused?'Paused':'Cancelled')
   if(state.tab)track(state.tab)
   return
 }
 if(restore&&state.tab){
   track(state.tab)
   try{await check()}catch(e){fail(e)}
   return
 }
 await open()
}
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
 if(sender.url===chrome.runtime.getURL?.('popup.html')&&message.kind==='associate'){
   const item=controllers.get(message.id)
   if(!item||item.email!==message.email)return
   if(message.address)item.adopt(message.address)
   respond({title:item.title})
   return
 }
 const c=controllers.get(sender.tab?.id)
 if(c&&sender.frameId===0&&message.channel===c.channel)c.changed(message.kind,message.destination)
})
async function main(){
 const payload=JSON.parse(decodeURIComponent(location.hash.slice(1)))
 const automatic=Array.isArray(payload.attach)
 const ids=[...new Set(payload.ids||payload)]
 const app=(await chrome.tabs.query({url:'http://127.0.0.1/*'})).find(t=>t.url===base)
 if(!app)throw Error('Keep your Glide dashboard open.')
 const user=await api(app,'me',{forAutofill:true})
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
     const job=await api(app,'detail',{id,expectedUser:user.email})
     add(root,'h2',job.title+' · '+job.company)
     if(job.id!==id||user.records.some(r=>r.kind==='applied'&&samePosting(r.url,job.url))||items.some(i=>samePosting(i.job.url,job.url)))throw Error('Already applied or listing changed.')
     const target=applicationURL(job.url),site=new URL(target)
     if(site.port||site.hostname==='localhost'||site.hostname.endsWith('.local')||/^[\d.]+$|^\[/.test(site.hostname))throw Error('Use a public employer website.')
     add(root,'small',originsFor(job.url).map(o=>o.slice(0,-2)).join(' / ')+' · '+job.location)
     const note=add(root,'p','Waiting')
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
     await Promise.all(Array.from({length:4},worker))
     stop.hidden=true
     status.textContent+=' · '+(stopped?'Queue stopped.':'Review the results below.')+' Nothing submitted automatically.'
     stopped=false
   }catch(e){status.textContent=e.message;start.disabled=false}
 }
 if(!items.length)return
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
