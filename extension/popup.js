import {followSteps} from './steps.js'
import {base,api,session,run} from './engine.js'
import {review} from './view.js'

const status=document.querySelector('#status'), form=document.querySelector('form')
async function start(){
 const [tab]=await chrome.tabs.query({currentWindow:true,active:true})
 if(!tab?.url?.startsWith('https://'))throw Error('Open an HTTPS job application first.')
 const app=(await chrome.tabs.query({url:'http://127.0.0.1/*'})).find(t=>t.url===base)
 if(!app)throw Error('Open '+base+' and sign in first.')
 const {email}=await api(app,'me')
 if(!email)throw Error('Sign in to Glide first.')
 const tracked=await chrome.runtime.sendMessage({kind:'associate',id:tab.id,email}).catch(()=>null)
 if(tracked?.title){
   status.textContent='This tab is tracked for '+tracked.title+'.'
   const view=document.createElement('button')
   view.textContent='Open this job in the queue'
   view.type='button'
   view.onclick=()=>chrome.runtime.sendMessage({kind:'associate',id:tab.id,email,focus:true})
   form.append(view)
   const fill=document.createElement('button')
   fill.textContent='Fill this tab on '+new URL(tab.url).hostname
   fill.type='button'
   fill.onclick=async()=>{
     await chrome.runtime.sendMessage({kind:'associate',id:tab.id,email,address:tab.url})
     status.textContent='Check your application queue for progress or resume a paused job there.'
   }
   form.append(fill)
   return
 }
 const flow=session(app,tab,email)
 async function refresh(history=[],skipped=0){
   status.textContent='Checking '+new URL(tab.url).hostname+'…'
   const state=await flow.process({refresh:!!history.length})
   state.filled.unshift(...history)
   const job=state.result?.record||state.request
   status.textContent=job.title+' · '+job.company+'\n'+state.filled.length+' filled. '+(skipped?skipped+' need a manual check. ':'')+'Blank answers are skipped. Nothing submitted.'
   review(form,flow,state,refresh)
   await chrome.action.setBadgeText({tabId:tab.id,text:''})
   if(state.request.fields.length||state.filled.length){
     await run(tab,followSteps,tab.url,email,'individual')
     const detail=document.createElement('small')
     detail.textContent='Glide fills new steps after Next on this page for 30 minutes. Reload the page to stop.'
     form.append(detail)
   }
 }
 await refresh()
}
start().catch(e=>status.textContent=e.message)
