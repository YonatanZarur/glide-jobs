// Read-only inspection. Synthetic fills only on a separate, offline copy
// of the rendered DOM. External requests, employer scripts and submits disabled.
import {resolve} from '../answers.mjs'
import {platforms} from '../extension/platforms/index.js'
import {firefox} from 'playwright'
import {observeApplication} from '../extension/watch.js'
import {inspectForm} from '../extension/form.js'
import {jobs,loadCache} from '../jobs.mjs'
import {applicationURL} from '../extension/engine.js'
loadCache()
async function replay(page){
 const context=await browser.newContext({javaScriptEnabled:false,serviceWorkers:'block'})
 try{
   const copy=await context.newPage()
   const html=await page.evaluate(()=>{
     const doc=document.documentElement.cloneNode(true)
     const nodes=doc.querySelectorAll('*')
     document.documentElement.querySelectorAll('*').forEach((el,i)=>{
       if(getComputedStyle(el).display==='none')nodes[i].setAttribute('hidden','')
     })
     return '<!doctype html>'+doc.outerHTML
   })
   await context.route('**/*',r=>r.request().url()==='https://jobs.test/'&&r.request().isNavigationRequest()
     ?r.fulfill({contentType:'text/html',body:html,headers:{'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'"}}):r.abort())
   await copy.goto('https://jobs.test/')
   const scan=async(fields=null,verify=false)=>copy.evaluate('('+inspectForm.toString()+')(location.href,'+JSON.stringify(fields)+',null,{quick:true,verify:'+verify+'})')
   await copy.evaluate('('+observeApplication.toString()+')(null,false,'+JSON.stringify(platforms)+')')
   const snapshot=await scan()
   if(!snapshot.fields)return console.log('Offline replay unavailable')
   const profile={scope:'all',first:'Test',last:'Fixture',email:'synthetic@example.test',phone:'2025550124'}
   const fields=snapshot.fields.map((f,index)=>resolve({...f,index},profile,[],'fixture')).filter(f=>f?.value&&['text','email','tel'].includes(f.type))
   if(!fields.length)return console.log('No supported contact controls to replay',snapshot.fields.length,snapshot.fields.slice(0,4).map(f=>[f.label.slice(0,35),f.type,f.manual]))
   await scan(fields)
   const result=await scan(fields,true)
   console.log('Isolated DOM replay',result.done.length,'of',fields.length,'contact fields retained')
 }finally{await context.close()}
}
const examples=['smartrecruiters.com','icims.com','jobs.lever.co','myworkdayjobs.com','job-boards.greenhouse.io','jobs.ashbyhq.com'].flatMap(domain=>{
 const j=[...jobs.values()].find(j=>j.type==='Internship'&&new URL(j.url).hostname.endsWith(domain))
 return j?[applicationURL(j.url.split('?')[0])]:[]
})
const browser=await firefox.launch({headless:true})
try{
 for(const url of [...examples,
   'https://job-boards.greenhouse.io/appian/jobs/8041237',
   'https://job-boards.greenhouse.io/sonymusicinternshipsus/jobs/8965993002',
   'https://jobs.ashbyhq.com/notion/939da8ac-3f55-4e23-8b13-ed4867a8f4e0/application'
 ]){
   const page=await browser.newPage({serviceWorkers:'block'})
   await page.route('**/*',route=>{
     const request=route.request(),u=new URL(request.url())
     const readOnly=u.hostname.endsWith('.ashbyhq.com')&&request.method()==='POST'&&/graphql/.test(u.pathname)&&/\bquery\b/.test(request.postData()||'')&&!/mutation/i.test(request.postData()||'')
     return (request.method()==='GET'||readOnly)&&!['image','font','media'].includes(request.resourceType())?route.continue():route.abort()
   })
   try{
     const res=await page.goto(url,{waitUntil:'domcontentloaded',timeout:18000})
     await page.waitForTimeout(2800)
     if(!res.ok()){console.log(new URL(url).hostname,res.status());continue}
     console.log('Structure',new URL(url).hostname,await page.locator('input[role=combobox],button[aria-haspopup=listbox],select,input[type=file],textarea').evaluateAll(nodes=>[...new Set(nodes.map(n=>[n.tagName,n.type,n.getAttribute('role'),n.className,n.parentElement.className,n.hasAttribute('aria-controls'),n.hasAttribute('aria-required')].join('|')))].slice(0,10)))
     const {platform}=await page.evaluate('('+observeApplication.toString()+')(null,false,'+JSON.stringify(platforms)+')')
     console.log(platform,await page.locator('form').evaluateAll(forms=>forms.map(f=>[f.className,[...f.querySelectorAll('input')].slice(0,4).map(n=>[n.name,n.parentElement.className])])) )
     const report=await page.evaluate('('+inspectForm.toString()+')(location.href,null,null,{quick:true})')
     console.log(url,res?.status(),report.title?.slice(0,80),report.fields.length,'controls',report.fields?.filter(f=>f.required).length,'required',report.fields?.filter(f=>f.type==='file'||f.label.includes('End date')).map(f=>[f.label.slice(0,50),f.context,f.required]))
     if(report.fields.length)await replay(page)
   }catch(e){console.log(url,e.message.slice(0,120))}
   await page.close()
 }
}finally{await browser.close()}
