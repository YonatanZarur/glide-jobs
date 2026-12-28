// Read-only smoke test in a fresh browser. No Glide account, extension or field values.
import {platforms} from '../extension/platforms/index.js'
import {chromium} from 'playwright'
import {observeApplication} from '../extension/watch.js'
import {inspectForm} from '../extension/form.js'
const browser=await chromium.launch({channel:'chromium',headless:true})
try{
 for(const url of [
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
     const {platform}=await page.evaluate('('+observeApplication.toString()+')(null,false,'+JSON.stringify(platforms)+')')
     console.log(platform,await page.locator('form').evaluateAll(forms=>forms.map(f=>[f.className,[...f.querySelectorAll('input')].slice(0,4).map(n=>[n.name,n.parentElement.className])])) )
     const report=await page.evaluate('('+inspectForm.toString()+')(location.href,null,null,{quick:true})')
     console.log(url,res?.status(),report.title?.slice(0,80),report.fields.length,'controls',report.fields?.filter(f=>f.required).length,'required',report.fields?.filter(f=>f.type==='file'||f.label.includes('End date')).map(f=>[f.label.slice(0,50),f.context,f.required]))
   }catch(e){console.log(url,e.message.slice(0,120))}
   await page.close()
 }
}finally{await browser.close()}
