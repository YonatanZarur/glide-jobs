chrome.runtime.onMessage.addListener(({url},sender,respond)=>{
 if(sender.url!=='http://127.0.0.1:4317/'||sender.frameId!==0||!url?.startsWith(chrome.runtime.getURL('batch.html')+'#'))return
 navigator.locks.request('glide-queue',async()=>{
   const contexts=await chrome.runtime.getContexts({contextTypes:['TAB']})
   const identity=s=>s?.startsWith(chrome.runtime.getURL('batch.html')+'#')?JSON.stringify(JSON.parse(decodeURIComponent(s.split('#')[1])).ids?.sort()):null
   const found=contexts.find(c=>identity(c.documentUrl)===identity(url))
   if(found){
     await chrome.tabs.update(found.tabId,{active:true})
     if(JSON.parse(decodeURIComponent(url.split('#')[1])).auto)await chrome.runtime.sendMessage({kind:'requestApproval',tabId:found.tabId}).catch(()=>{})
   }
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

import {api,base,session} from './engine.js'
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
