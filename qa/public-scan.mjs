// Read-only public smoke check. No user browser context, clicks, typing, profile or submissions.
import {createRequire} from 'node:module'
import {jobs,loadCache} from '../jobs.mjs'
import {applicationURL} from '../extension/engine.js'
import {platforms} from '../extension/platforms/index.js'
import {observeApplication} from '../extension/watch.js'
import {inspectForm} from '../extension/form.js'
const {chromium}=createRequire(import.meta.url)(process.env.GLIDE_PLAYWRIGHT||'playwright')
loadCache()
const b=await chromium.launch({channel:'chromium',headless:true})
try{
 const scan=async vendor=>{
   const domain={test:host=>vendor.hosts.some(s=>host===s||host.endsWith('.'+s))}
   const jobsOnSite=[...jobs.values()].filter(j=>j.type==='Internship'&&domain.test(new URL(j.url).hostname)).sort((a,b)=>Date.parse(b.posted)-Date.parse(a.posted))
   if(!jobsOnSite.length){console.log(vendor.id,'No listing');return}
   for(const j of jobsOnSite.slice(0,2)){
     const u=new URL(j.url)
     for(const k of [...u.searchParams.keys()])if(!/^(?:job|jobId|rid|reqId|c|d|r|_reqID|lang|locale|company)$/i.test(k))u.searchParams.delete(k)
     u.hash=''
     if(u.protocol!=='https:')continue
     if(u.hostname==='jobs.lever.co'&&!u.pathname.endsWith('/apply'))u.pathname+='/apply'
     if(u.hostname==='jobs.ashbyhq.com'&&!u.pathname.endsWith('/application'))u.pathname+='/application'
     const p=await b.newPage({serviceWorkers:'block'})
     await p.route('**/*',r=>['GET','HEAD'].includes(r.request().method())?r.continue():r.abort())
     try{
       const res=await p.goto(applicationURL(u.href),{waitUntil:'domcontentloaded',timeout:16000})
       if(!res.ok()){console.log(u.host,res.status());if([401,403,429].includes(res.status()))break;continue}
       await p.waitForTimeout(2200)
       if(u.hostname==='jobs.smartrecruiters.com'){
         const href=await p.locator('a[href]').evaluateAll(links=>links.find(a=>/^(i.m interested|apply now|apply)$/i.test(a.innerText.trim()))?.href)
         if(href&&/^https:\/\/(jobs|apply|careers)\.smartrecruiters\.com\//.test(href)){await p.goto(href,{waitUntil:'domcontentloaded',timeout:12000});await p.waitForTimeout(1800)}
       }
       const {platform}=await p.evaluate('('+observeApplication.toString()+')(null,false,'+JSON.stringify(platforms)+')')
       console.log('Detection',u.host,platform,await p.evaluate(marker=>!!document.querySelector(marker),vendor.marker)?'structure':'hostname only')
       const summary=await p.evaluate('('+inspectForm.toString()+')(location.href,null,null,{quick:true})')
       console.log(u.host,summary.error||[summary.fields.length,summary.fields.filter(f=>f.required).length,summary.fields.filter(f=>f.manual).length,summary.fields.map(f=>f.type+' '+f.label.slice(0,85))])
       if(summary.fields?.length)console.log(u.host,await p.locator('form').evaluateAll(fs=>fs.map(f=>[f.method,f.noValidate,[...f.querySelectorAll('button,input[type=submit]')].filter(e=>e.type==='submit').map(b=>[b.innerText||b.value,b.type]),f.querySelectorAll('iframe,[data-sitekey]').length])))
       if(summary.error)console.log(u.host,await p.locator('iframe[src*="captcha" i],.g-recaptcha,[data-sitekey],input[type=password]').evaluateAll(ns=>ns.map(n=>[n.title,n.className,n.offsetWidth,n.offsetHeight,!!n.closest('.grecaptcha-badge')])) )
       if(summary.fields?.length||summary.error)break
     }catch(e){console.log(u.host,e.message.split('\n')[0].slice(0,100))}
     finally{await p.close()}
   }
 }
 const queue=platforms.filter(p=>!['greenhouse','ashby'].includes(p.id))
 await Promise.all(Array.from({length:3},async()=>{while(queue.length)await scan(queue.shift())}))
}finally{await b.close()}
