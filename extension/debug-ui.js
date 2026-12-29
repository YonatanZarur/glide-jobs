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
