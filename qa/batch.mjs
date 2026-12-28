import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {X509Certificate,createHash} from 'node:crypto'
import https from 'node:https'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import {gzipSync} from 'node:zlib'
import {normalize} from '../jobs.mjs'
import {fixtures,profile,html} from './fixtures.mjs'
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'glide-batch-'))
const ext=path.join(temp,'ext'),base='http://127.0.0.1:4317/',cache=path.join(temp,'cache.gz')
fs.cpSync('extension',ext,{recursive:true})
const manifest=JSON.parse(fs.readFileSync(ext+'/manifest.json'))
manifest.host_permissions=['http://127.0.0.1/*','https://jobs.test/*','https://other.test/*']
delete manifest.optional_host_permissions
fs.writeFileSync(ext+'/manifest.json',JSON.stringify(manifest))
const key=temp+'/key.pem',cert=temp+'/cert.pem'
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-keyout',key,'-out',cert,'-subj','/CN=jobs.test'],{stdio:'ignore'})
const fingerprint=createHash('sha256').update(new X509Certificate(fs.readFileSync(cert)).publicKey.export({format:'der',type:'spki'})).digest('base64')
const components=buildSync({entryPoints:['qa/components.js'],bundle:true,write:false,define:{'process.env.NODE_ENV':'"production"'}}).outputFiles[0].text
const mock=https.createServer({key:fs.readFileSync(key),cert:fs.readFileSync(cert)},(req,res)=>{
 if(req.method!=='GET')errors.push('Unexpected '+req.method)
 if(req.url==='/components.js'){res.setHeader('Content-Type','text/javascript');return res.end(components)}
 if(req.url==='/redirect'){res.writeHead(302,{location:'https://other.test/apply/16'});return res.end()}
 res.setHeader('Content-Type','text/html; charset=utf-8')
 res.end(html(req.url))
})
mock.listen(0,'127.0.0.1')
await once(mock,'listening')
const {port}=mock.address()
const listings=fixtures.map((_,i)=>normalize({title:'Fixture Internship '+(i+1),location:'Boston',descriptionPlain:'Synthetic job',jobUrl:(i===2?'https://other.test/job/':'https://jobs.test/job/')+(i+1),publishedAt:new Date().toISOString()},{slug:'synthetic'}))
fs.writeFileSync(cache,gzipSync(JSON.stringify({listings,time:Date.now()})))
const server=spawn(process.execPath,['server.mjs'],{env:{...process.env,GLIDE_CACHE:cache,GLIDE_DATA:path.join(temp,'users'),PORT:'4317',GLIDE_OFFLINE:'1'}})
server.stderr.pipe(process.stderr)
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let ctx,me,rows,api
const start=Date.now(),outgoing=new Set(),errors=[]
try{
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Port 4317 unavailable')})])
 const launchBrowser=async()=>{
   ctx=await chromium.launchPersistentContext(path.join(temp,'browser'),{channel:'chromium',headless:true,args:['--ignore-certificate-errors-spki-list='+fingerprint,'--no-proxy-server','--host-resolver-rules=MAP jobs.test 127.0.0.1:'+port+', MAP other.test 127.0.0.1:'+port+', MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--disable-extensions-except='+ext,'--load-extension='+ext,'--disable-background-timer-throttling']})
   ctx.setDefaultTimeout(7000)

   await ctx.route('**/*',async route=>{
     const u=new URL(route.request().url())
     if(u.origin+'/'===base||u.protocol==='chrome-extension:')return route.continue()
     if(!['jobs.test','other.test'].includes(u.hostname)){outgoing.add(u.host);return route.abort()}
     return route.continue()
   })
 }
 await launchBrowser()
 let page=await ctx.newPage()
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(base)
 const worker=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker')
 worker.on('console',msg=>{if(msg.type()==='error')console.error('Worker error',msg.text())})
 api=(action,data={})=>page.evaluate(async([action,data])=>{
   const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
   const json=await res.json()
   if(!res.ok)throw Error(json.error)
   return json
 },[action,data])
 await api('register',{email:profile.email,password:'test-only-passphrase'})
 await api('profile',profile)
 await page.reload()

 await page.click('[data-act=account]')
 await page.click('[data-act=edit]')
 assert.equal(await page.inputValue('[name=school]'),profile.school)
 await page.getByText("Experience and skills",{exact:true}).click()
 await page.fill('[name=skills]','Testing')
 await page.click('#dialogForm .actions .primary')
 await page.waitForSelector('dialog:not([open])',{state:'attached'})
 assert.equal((await api('me')).profile.education[0].school,'Previous College')
 await page.fill('[name=q]','Fixture')
 await page.waitForSelector('[data-act=pickall]')
 await page.selectOption('#parallel','6')
 const count=async n=>page.getByText(n+' selected',{exact:true}).waitFor()
 await page.click('[data-act=pickall]')
 await count(fixtures.length)
 await page.click('[data-act=unpick]')
 await count(0)
 await page.click('[data-act=pickall]')
 await count(fixtures.length)
 await page.locator('.pick').first().click()
 await count(fixtures.length-1)
 await page.locator('.pick').first().click()
 await count(fixtures.length)
 await page.check('[data-doc=resume]')
 const started=Date.now()
 page.once("dialog",async d=>{assert.equal(d.message(),"Open "+fixtures.length+" employer tabs?");await d.accept()})
 const opened=ctx.waitForEvent('page')
 await page.click('[data-act=batch]')
 let q=await opened
 await q.waitForURL(/batch\.html/)
 q.on('pageerror',e=>errors.push(e.message))
 const card=i=>q.locator('article').filter({hasText:'Fixture Internship '+i+' ·'})
 const click=(i,name)=>card(i).getByRole('button',{name,exact:true}).click()
 await card(1).locator('.status').waitFor()
 const tab=i=>ctx.pages().find(p=>p.url().endsWith('/apply/'+i))||ctx.pages().find(p=>p.url().endsWith('/job/'+i))
 const sync=async()=>{
   me=await api('me')
   rows=await q.evaluate(()=>Object.fromEntries([...document.querySelectorAll('article')].map(a=>{
     const i=a.querySelector('h2')?.textContent.match(/Internship (\d+)/)?.[1]
     const [status,note]=(a.querySelector('.status')?.textContent||a.innerText).split(' · ')
     return [i,{status,note}]
   })))
 }
 const until=async(check,ms=30000)=>{
   const end=Date.now()+ms
   do{await sleep(350);await sync();if(await check())return}while(Date.now()<end)
   throw Error('Timed out waiting for '+check.toString().slice(0,125))
 }
 const clicked=new Set()
 await until(async()=>{
   for(const i of [15,16,17])if(!clicked.has(i)&&rows[i].status==='Waiting for Apply'){
     clicked.add(i)
     await tab(i).locator('a,button').first().click({timeout:3000})
   }
   if(rows[30].status==='Waiting for Apply'&&tab(30))await tab(30).close()
   return Object.keys(rows).length===fixtures.length&&Object.values(rows).every(r=>['Ready for Review','Waiting for Information','Failed','Waiting for Login'].includes(r.status))
 })
 const elapsed=Date.now()-started
 const durations=await q.locator('article').evaluateAll(nodes=>nodes.map(n=>Number(n.dataset.elapsed)))
 assert.ok(durations.every(Number.isFinite))
 const meanMs=Math.round(durations.reduce((s,n)=>s+n,0)/durations.length)
 const strategy=await q.evaluate(()=>chrome.storage.local.get('lookup:other.test:school'))
 assert.ok(['type-first','open-first'].includes(strategy['lookup:other.test:school']))
 for(const [id,text] of [[39,profile.first],[40,profile.email],[41,profile.last]]){
   assert.equal(await tab(id).textContent('output'),text,'framework state '+id)
   assert.equal(await tab(id).inputValue('input'),text,'controlled value '+id)
 }
 assert.equal(me.records.length,fixtures.length)
 const missing=[24,25,26,27,28,33],login=[29,34]
 for(let i=1;i<=fixtures.length;i++){
   assert.equal(rows[i].status,i===30?'Failed':login.includes(i)?'Waiting for Login':missing.includes(i)?'Waiting for Information':'Ready for Review','fixture '+i+' '+rows[i].note)
 }
 const value=i=>tab(i).locator('#answer').inputValue()
 const expected={1:'Jamie',2:'Sample',3:profile.school,5:'b',6:profile.gradDate,8:profile.school,11:profile.school,12:profile.email,14:profile.major,15:profile.email,16:profile.email,17:profile.school,18:profile.city,19:profile.email,20:'Yes',21:'Yes',22:'No',23:'No',24:'',25:'',27:profile.email,28:'',31:'Developer',32:profile.phone,33:'',34:'',36:profile.school,37:'Jamie',38:profile.schoolStart}
 for(const [i,answer] of Object.entries(expected))assert.equal(await value(i),answer,'fixture '+i)
 assert.equal(await tab(3).inputValue('#schoolId'),'U42')
 assert.equal(await tab(28).inputValue('#schoolId'),'')
 assert.equal(await tab(4).inputValue(':checked'),'1')
 assert.equal(await tab(7).locator('#answer').evaluate(n=>n.files[0].name),'example.pdf')
 assert.deepEqual(await tab(9).locator('#answer').evaluate(n=>[...n.selectedOptions].map(o=>o.value)),['en','fr'])
 assert.equal(await tab(10).isChecked('#answer'),true)
 assert.equal(await tab(11).inputValue('#prior'),'Previous College')
 assert.equal(await tab(13).frameLocator('iframe').locator('#answer').inputValue(),profile.school)
 assert.equal(await tab(26).isChecked('#answer'),false)
 assert.equal(await tab(31).inputValue('#prior'),'Intern')
 assert.equal(await tab(32).evaluate(()=>window.saved),profile.phone)
 assert.equal(await tab(35).textContent('#answer'),'BSc')
 await click(1,'Pause')
 await until(()=>rows[1].status==='Paused')
 await page.reload()
 await q.reload()
 await card(1).locator('.status').waitFor()
 await until(()=>rows[1].status==='Paused')
 await click(1,'Resume')
 await until(()=>rows[1].status==='Ready for Review')
 await tab(1).reload()
 await until(async()=>await value(1)==='Jamie')
 await click(24,'Link to a profile field')
 await card(24).locator('select').selectOption('school')
 await click(24,'Save and fill answers')
 await until(()=>[24,25].every(i=>rows[i].status==='Ready for Review'))
 for(const i of [24,25])assert.equal(await value(i),profile.school)
 await tab(29).evaluate(()=>document.querySelector('[type=password]').outerHTML='<input aria-label="Email" id="answer" required>')
 await tab(34).evaluate(()=>document.querySelector('[data-sitekey]').remove())
 await until(()=>[29,34].every(i=>rows[i].status==='Ready for Review'))
 await click(30,'Retry')
 await until(()=>rows[30].status==='Waiting for Apply')
 await click(30,'Cancel')
 await until(()=>rows[30].status==='Cancelled')
 for(const p of ctx.pages())assert.ok(!await p.evaluate(()=>window.sent),'Unexpected submission on '+p.url())
 assert.deepEqual([...outgoing],[])
 assert.deepEqual(errors,[])
 assert.equal(me.answers.find(a=>a.label==='Which campus is home base?')?.mapping,'school')
 assert.equal(me.records.reduce((s,r)=>s+(r.usage?.calls||0),0),0)
 assert.equal(me.lastBatch.length,fixtures.length)
 await click(1,'Pause')
 await until(()=>rows[1].status==='Paused')
 await q.close()
 await ctx.close()
 await launchBrowser()
 page=await ctx.newPage()
 await page.goto(base)
 if(!(await api('me')).email)await api('login',{email:profile.email,password:'test-only-passphrase'})
 await page.reload()
 await page.click('[data-act=jobs]')
 page.once('dialog',d=>d.accept())
 const reopened=ctx.waitForEvent('page')
 await page.click('[data-act=reopen]')
 q=await reopened
 await q.waitForURL(/batch\.html/)
 q.on('pageerror',e=>errors.push(e.message))
 await until(()=>rows[1]?.status==='Paused'&&rows[30]?.status==='Cancelled'&&rows[24]?.status==='Ready for Review')
 assert.equal(tab(30),undefined)
 assert.equal(tab(1),undefined)
 assert.equal(await value(24),profile.school)
 await click(1,'Resume')
 await until(()=>rows[1].status==='Ready for Review')
 assert.equal(await value(1),profile.first)
 assert.deepEqual([...outgoing],[])
 assert.deepEqual(errors,[])
 for(const p of ctx.pages())assert.ok(!await p.evaluate(()=>window.sent),'Unexpected restart submission on '+p.url())
 console.log('PASS browser and extension restart, saved batch, paused/cancelled jobs and linked answer')
 console.log({applications:fixtures.length,meanMs,firstPassMs:elapsed,wallMsPerJob:Math.round(elapsed/fixtures.length),totalMs:Date.now()-start,externalRequests:outgoing.size,submits:0})
}catch(e){
 console.error('Dashboard errors',errors,'Unexpected network',[...outgoing])
 if(rows)for(const i of [7,12,15,16,19]){
   const p=ctx.pages().find(p=>p.url().endsWith('/'+i))
   if(p)console.error(i,p.url(),await p.evaluate(()=>[document.body.innerText.slice(0,100),document.querySelector('input')?.value,document.querySelector('input')?.files?.length]))
 }
 if(rows)console.error(Object.entries(rows).filter(([,r])=>r.status!=='Ready for Review').map(([i,r])=>i+' '+r.status+' '+(r.note||'')).join('\n'))
 throw e
}finally{
 if(ctx)await ctx.close()
 mock.close()
 server.kill()
 fs.rmSync(temp,{recursive:true,force:true})
}
