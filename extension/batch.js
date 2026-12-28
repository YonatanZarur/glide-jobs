import {base,api,run,session,samePosting,applicationURL,originsFor} from './engine.js'
import {followSteps} from './steps.js'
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
async function load(tab,target){
 for(let i=0;i<60;i++){
   if(stopped)throw Error('Stopped.')
   const live=await chrome.tabs.get(tab.id)
   if(live.status==='complete'&&!live.url)throw Error('Site access unavailable or redirected. Check this tab.')
   if(live.status==='complete'&&live.url&&live.url!=='about:blank'){
     if(!samePosting(target,live.url))throw Error('Posting redirected. Check the destination before filling.')
     return live
   }
   await wait(300)
 }
 throw Error('Page took too long to load. Check the tab.')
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
async function submitReview(root,tab,job,app,email,lock){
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
     const state=await api(app,'me',{expectedUser:email})
     if(localStorage.getItem(lock)||state.records.some(r=>(r.id===job.id||samePosting(r.url,job.url))&&r.kind==='applied'))throw Error('Submission already attempted. Verify on site.')
     if(!state.records.some(r=>r.id===job.id&&r.kind==='draft'))throw Error('Draft unavailable. Check My jobs.')
     localStorage.setItem(lock,'pending')
     const result=await run(tab,inspectSubmission,tab.url,snapshot).catch(()=>null)
     if(result?.manual){localStorage.removeItem(lock);throw Error('Form changed. Check again before submitting.')}
     add(root,'p','Check the employer tab for confirmation. Mark applied in My jobs only if accepted. Glide will not retry automatically.')
   })
 }}
 check.onchange=()=>{
   if(check.checked)reviewed.set(root,item)
   else reviewed.delete(root)
   updateSend()
 }
}
async function launch(item,app,email,attach){
 const {job,root,note,target}=item
 const fingerprint=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([email,job.id])))
 const lock='attempt-'+Array.from(new Uint8Array(fingerprint)).join('-')
 if(localStorage.getItem(lock))throw Error('Already attempted. Check the employer site and My jobs.')
 await api(app,'job',{url:job.url,title:job.title,company:job.company,kind:'draft',expectedUser:email})
 note.textContent='Opening form…'
 const opened=await chrome.tabs.create({url:target,active:false})
 control(root,'View application',()=>chrome.tabs.update(opened.id,{active:true})).className='secondary'
 const rescan=control(root,'Check again',()=>refresh())
 rescan.className='secondary'
 const form=add(root,'form'),final=add(root,'div')
 const channel=crypto.randomUUID()
 const next=(message,sender)=>{
   if(message.kind!=='step'||message.channel!==channel||sender.tab?.id!==opened.id||sender.frameId!==0||rescan.disabled||stopped)return
   if(form.querySelector('textarea,select')&&[...form.querySelectorAll('textarea,select')].some(e=>e.value.trim())){
     note.textContent='Step changed. Finish or clear your unsaved answers before checking again.'
     return
   }
   rescan.click()
 }
 chrome.runtime.onMessage.addListener(next)

 async function refresh(history=[],skipped=0){
   reviewed.delete(final);updateSend()
   final.replaceChildren()
   let tab=await load(opened,target)
   let followed=false
   note.textContent='Looking for fields…'
   for(let i=0;i<10;i++){
     const {ready,links=[]}=await run(tab,url=>{
       if(location.href!==url)return {error:'Page changed. Check again.'}
       const visible=e=>e.getBoundingClientRect().width>0&&e.checkVisibility({visibilityProperty:true})
       const controls=[...document.querySelectorAll('input:not([type=hidden],[type=search],[type=password]),textarea,select,[role=combobox]')].filter(e=>visible(e)&&!e.closest('footer,nav,[role=search],form[role=search],form[action*="newsletter" i],form[action*="subscribe" i]'))
       const login=[...document.querySelectorAll('input[type=password]')].some(visible)
       const links=[...document.querySelectorAll('a[href]')].filter(a=>visible(a)&&/^(apply|apply now|apply for this (job|position)|apply manually)$/i.test(a.innerText.trim())).map(a=>a.href)
       return {ready:!login&&(controls.length>0||/required\s*resume[\s\ue000-\uf8ff]*none submitted/i.test(document.body.innerText)),links:login?[]:links}
     },tab.url)
     const matches=[...new Set(links.filter(link=>link!==tab.url&&samePosting(target,link)&&originsFor(job.url).includes(new URL(link).origin+'/*')))]
     if(!ready&&!followed&&matches.length===1&&!stopped){
       followed=true
       await chrome.tabs.update(tab.id,{url:matches[0]})
       await wait(350)
       tab=await load(opened,target)
       i=-1
       continue
     }
     if(ready)break
     if(i===9){note.textContent='Open the application step or sign in, then choose Check again.';return}
     await wait(400)
   }
   if(stopped)return
   const flow=session(app,tab,email,job)
   const state=await flow.process({attach})
   if(!history.length&&!state.request.fields.length&&!state.filled.length){form.replaceChildren();note.textContent='No matching controls. Check the employer tab for sign-in or another step.';return}
   await run(tab,followSteps,tab.url,email,channel)
   state.filled.unshift(...history)
   const left=state.result?.plan.length||0
   note.textContent=state.filled.length+' filled · '+(left?left+' to check':'Review on site')+(skipped?' · '+skipped+' skipped':'')
   review(form,flow,state,refresh)
   if(!left&&state.filled.length&&!skipped&&!state.request.issues?.length&&!state.request.fields.some(f=>f.required))await submitReview(final,tab,job,app,email,lock)
 }
 rescan.disabled=true
 try{await refresh()}finally{rescan.disabled=false}
}
async function main(){
 const ids=[...new Set(JSON.parse(decodeURIComponent(location.hash.slice(1))))]
 const app=(await chrome.tabs.query({url:'http://127.0.0.1/*'})).find(t=>t.url===base)
 if(!app)throw Error('Keep your Glide dashboard open.')
 const user=await api(app,'me')
 if(!user.profile?.first)throw Error('Sign in and complete your profile first.')
 $('#pdf').hidden=!user.profile.resume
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
 start.onclick=async()=>{
   const origins=[...new Set(items.flatMap(i=>originsFor(i.job.url)))]
   try{
     start.disabled=true
     if(!await chrome.permissions.request({origins}))throw Error('Access declined. No forms filled.')
     start.hidden=true;stop.hidden=false;$('#pdf input').disabled=true
     const pending=items.slice()
     let count=0
     const worker=async()=>{
       while(pending.length&&!stopped){
         const item=pending.shift()
         try{await launch(item,app,user.email,$('#pdf input').checked)}
         catch(e){item.note.textContent=e.message}
         status.textContent=++count+' of '+items.length+' checked'
       }
     }
     await Promise.all([worker(),worker()])
     stop.hidden=true
     status.textContent+=' · '+(stopped?'Queue stopped.':'Review the results below.')+' Nothing submitted automatically.'
     stopped=false
   }catch(e){status.textContent=e.message;start.disabled=false}
 }
}
main().catch(e=>status.textContent=e.message)
