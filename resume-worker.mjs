// Parse a bounded number of pages off the server thread, without file or URL inputs.
import {workerData,parentPort} from 'node:worker_threads'
import {getDocumentProxy} from 'unpdf'
try{
 const pdf=await getDocumentProxy(new Uint8Array(workerData),{isEvalSupported:false,stopAtErrors:true})
 let text=''
 for(let i=1;i<=Math.min(pdf.numPages,6)&&text.length<30000;i++){
   const page=await pdf.getPage(i)
   const content=await page.getTextContent()
   text+=' '+content.items.map(w=>w.str||'').join(' ')
 }
 parentPort.postMessage(text.slice(0,30000))
}catch{parentPort.postMessage('')}
