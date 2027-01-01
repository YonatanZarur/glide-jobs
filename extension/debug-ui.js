import {debugging,probe,logEvent} from './debug.js'
const root=document.createElement('details')
root.innerHTML='<summary>Diagnostics · Glide '+chrome.runtime.getManifest().version+'</summary><label><input type="checkbox"> Debug Mode</label><p>Local only. Keeps up to 300 redacted events. Enable before filling. Review the JSON before sharing.</p><button type="button">Export Debug Report</button><button type="button">Clear debug history</button><output role="status"></output>'
document.querySelector('h1').after(root)
const toggle=root.querySelector('input'),[download,clear]=root.querySelectorAll('button'),status=root.querySelector('output')
toggle.checked=await debugging()
chrome.storage.onChanged.addListener(changes=>{if(changes.glideDebug)toggle.checked=!!changes.glideDebug.newValue})
toggle.onchange=async()=>{
 await chrome.storage.local.set({glideDebug:toggle.checked})
 if(toggle.checked)await logEvent({action:'debug enabled'})
 status.textContent=toggle.checked?'Recording. Reopen Glide on the form to trace another attempt.':'Recording stopped.'
}
download.onclick=async()=>{
 const {events=[]}=await chrome.storage.local.get('events')
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify({events},null,2)],{type:'application/json'}))
 a.download='glide-debug.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
clear.onclick=()=>navigator.locks.request('glide-events',async()=>{
 await chrome.storage.local.remove('events');status.textContent='History cleared.'
})
if(location.pathname.endsWith('popup.html')){
 const pick=document.createElement('button')
 pick.textContent='Report Failed Field';pick.type='button';root.append(pick)
 pick.onclick=async()=>{
   if(!toggle.checked){status.textContent='Turn on Debug Mode first.';return}
   try{
     const [tab]=await chrome.tabs.query({active:true,currentWindow:true})
     if(!tab?.url?.startsWith('https://'))throw Error()
     await chrome.scripting.executeScript({target:{tabId:tab.id},func:probe,args:[true]})
     window.close()
   }catch{status.textContent='Open the extension on an accessible HTTPS application.'}
 }
 root.append('Click Report, then click the failed field within 30 seconds. Esc cancels.')
}

// Live menu values never leave this popup or queue document.
const live=document.createElement('details'),list=document.createElement('div')
const title=document.createElement('summary'),preview=document.createElement('div')
title.textContent='Show live menu answers on this device'
live.append(title,preview)
root.append(live,list)
list.style.cssText='max-height:330px;overflow:auto;overflow-wrap:anywhere'
const rows=new Map()
function reset(){rows.clear();preview.replaceChildren();live.open=false}
document.addEventListener('glide-preview',({detail:f})=>{
 if(!toggle.checked)return
 const id=[f.run,f.scope,f.kind].join(' · ')
 if(!rows.has(id)){
   const row=document.createElement('p')
   rows.set(id,row);preview.prepend(row)
   if(rows.size>40){preview.lastChild.remove();rows.delete(rows.keys().next().value)}
 }
 rows.get(id).textContent=id+' · '+f.phase+' · Expected '+(f.expected||'—')+' · Matched '+(f.normalized||'—')+' · Verified selection '+(f.selected||'—')
})
function render(events=[]){
 live.hidden=list.hidden=!toggle.checked
 if(!toggle.checked||!events.length){reset();list.replaceChildren();return}
 if(!root.open)return
 const fragment=document.createDocumentFragment()
 for(const event of events.slice(-50).reverse()){
   for(const f of event.fields||[]){
     const row=document.createElement('p')
     const phase=event.phase||(event.action==='verification'?f.verified?'VERIFIED':'FAILED':event.action)
     const path=f.actions?.map(a=>a.action).join(' → ')
     row.textContent=[event.run,phase,f.label,f.scope||f.section,f.widget||f.type,f.method,
       f.optionCount+' options',path,f.reason||f.intervention,'AI '+f.localModel,
       f.retries!=null&&f.retries+' retries',event.usage&&event.usage.calls+' runs / '+event.usage.input+' tokens'].filter(Boolean).join(' · ')
     fragment.append(row)
   }
 }
 list.replaceChildren(fragment)
}
const refresh=async()=>render((await chrome.storage.local.get('events')).events)
root.addEventListener('toggle',refresh)
chrome.storage.onChanged.addListener(changes=>{
 if(changes.glideDebug)refresh()
 else if(changes.events)render(changes.events.newValue)
})
await refresh()
