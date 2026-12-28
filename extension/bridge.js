if(location.href==='http://127.0.0.1:4317/'){
 window.addEventListener('glide:batch',async e=>{
   const ids=JSON.parse(e.detail)
   if(!Array.isArray(ids)||!ids.length||!ids.every(id=>typeof id==='string'))return
   // Only posting IDs travel to the extension. It looks up the trusted listing again.
   const url=chrome.runtime.getURL('batch.html')+'#'+encodeURIComponent(JSON.stringify([...new Set(ids)]))
   const opened=await chrome.runtime.sendMessage({url})
   if(opened)window.dispatchEvent(new Event('glide:opened'))
 })
}
