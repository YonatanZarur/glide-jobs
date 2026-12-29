if(location.href==='http://127.0.0.1:4317/'&&!globalThis.__glideBridge){
 globalThis.__glideBridge=true
 window.addEventListener('glide:learned',()=>chrome.runtime?.id&&chrome.runtime.sendMessage({kind:'learned'}).catch(()=>{}))
 window.addEventListener('glide:batch',async e=>{
   if(!chrome.runtime?.id||!navigator.userActivation.isActive)return
   const {ids,attach,learnBasics,parallel,manualApply}=JSON.parse(e.detail)
   if(!Array.isArray(ids)||!ids.length||!ids.every(id=>typeof id==='string'))return
   // Only posting IDs travel to the extension. It looks up the trusted listing again.
   const url=chrome.runtime.getURL('batch.html')+'#'+encodeURIComponent(JSON.stringify({ids:[...new Set(ids)],attach,learnBasics:learnBasics===true,parallel,manualApply:manualApply===true}))
   const opened=await chrome.runtime.sendMessage({url})
   if(opened)window.dispatchEvent(new Event('glide:opened'))
 })
}
