import {api,base,session} from './engine.js'
import {fieldLog,logEvent} from './debug.js'

chrome.runtime.onMessage.addListener(({url},sender,respond)=>{
 if(sender.url!=='http://127.0.0.1:4317/'||sender.frameId!==0||!url?.startsWith(chrome.runtime.getURL('batch.html')+'#'))return
 navigator.locks.request('glide-queue',async()=>{
   const contexts=await chrome.runtime.getContexts({contextTypes:['TAB']})
   const identity=s=>s?.startsWith(chrome.runtime.getURL('batch.html')+'#')?JSON.stringify(JSON.parse(decodeURIComponent(s.split('#')[1])).ids?.sort()):null
   const found=contexts.find(c=>identity(c.documentUrl)===identity(url))
   if(found)await chrome.tabs.update(found.tabId,{active:true})
   else await chrome.tabs.create({url})
 }).then(()=>respond(true),()=>respond(false))
 return true
})
// Return optional site access once the last queue closes.
async function release(){
 const queues=await chrome.runtime.getContexts({contextTypes:['TAB']})
 if(queues.some(c=>c.documentUrl?.startsWith(chrome.runtime.getURL('batch.html'))))return
 const {origins}=await chrome.permissions.getAll()
 const optional=origins.filter(s=>s.startsWith('https://'))
 if(optional.length)await chrome.permissions.remove({origins:optional})
}
chrome.tabs.onRemoved.addListener(release)
chrome.runtime.onStartup.addListener(release)

// Reloading an unpacked extension invalidates the existing content script.
// Reconnect only the exact local dashboard and leave its unsaved state intact.
chrome.runtime.onInstalled.addListener(async()=>{
 const tabs=await chrome.tabs.query({url:'http://127.0.0.1/*'})
 for(const tab of tabs.filter(t=>t.url===base)){
   try{await chrome.scripting.executeScript({target:{tabId:tab.id},files:['bridge.js']})}
   catch{await logEvent({action:'dashboard reconnect',error:'dashboard unavailable'})}
 }
})
chrome.runtime.onMessage.addListener((message,sender)=>{
 if(message.kind!=='step'||message.channel!=='individual'||!sender.tab||sender.frameId!==0||!sender.url?.startsWith('https://'))return
 const tab={id:sender.tab.id,url:sender.url}
 async function next(){
   const app=(await chrome.tabs.query({url:'http://127.0.0.1/*'})).find(t=>t.url===base)
   if(!app)return
   const {email}=await api(app,'me')
   if(!email||email!==message.owner)return
   const {result}=await session(app,tab,email).process()
   const count=result?.plan.length||0
   await chrome.action.setBadgeText({tabId:tab.id,text:count?String(count):''})
 }
 next().catch(()=>chrome.action.setBadgeText({tabId:tab.id,text:'?'}).catch(()=>{}))
})

chrome.runtime.onMessage.addListener((m,sender,respond)=>{
 if(m.kind!=='glide-field'||!sender.tab||sender.frameId!==0||!sender.url?.startsWith('https://'))return
 logEvent({action:'reported field',platform:m.platform,structure:m.structure,...fieldLog({...m,context:m.section,manual:true})}).then(saved=>respond(!!saved))
 return true
})
