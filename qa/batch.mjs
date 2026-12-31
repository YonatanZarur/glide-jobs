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
const platforms=process.argv.includes('--platforms')
const unfamiliar=process.argv.includes('--unfamiliar')
const hybrid=process.argv.includes('--hybrid')
const edges=process.argv.includes('--edges'),diagnose=hybrid||edges||process.argv.includes('--diagnose'),pristine=diagnose&&process.argv.includes('--pristine')
const regress=diagnose||platforms||unfamiliar||process.argv.includes('--regression')
const {fixtures,moreFixtures,profile,html,verify}=await import(hybrid?'./hybrid.mjs':edges?'./edges.mjs':diagnose?'./diagnose.mjs':platforms?'./platforms.mjs':unfamiliar?'./unfamiliar.mjs':regress?'./regression.mjs':'./fixtures.mjs')
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'glide-batch-'))
const localPort=String(23000+Math.floor(Math.random()*16000))
const source=path.resolve(process.env.GLIDE_TEST_EXTENSION||'extension'),ext=pristine?source:path.join(temp,'ext'),base='http://127.0.0.1:'+(diagnose?4317:localPort)+'/',cache=path.join(temp,'cache.gz')
if(!pristine){
  fs.cpSync(source,ext,{recursive:true})
  if(!diagnose)for(const name of ['engine','background','bridge']){
   const file=ext+'/'+name+'.js'
   fs.writeFileSync(file,fs.readFileSync(file,'utf8').replaceAll('127.0.0.1:4317','127.0.0.1:'+localPort))
  }
  const manifest=JSON.parse(fs.readFileSync(ext+'/manifest.json'))
  manifest.host_permissions=['http://127.0.0.1/*','https://jobs.test/*','https://other.test/*']
  delete manifest.optional_host_permissions
  fs.writeFileSync(ext+'/manifest.json',JSON.stringify(manifest))
}
const key=temp+'/key.pem',cert=temp+'/cert.pem'
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-keyout',key,'-out',cert,'-subj','/CN=jobs.test'],{stdio:'ignore'})
const fingerprint=createHash('sha256').update(new X509Certificate(fs.readFileSync(cert)).publicKey.export({format:'der',type:'spki'})).digest('base64')
const components=buildSync({entryPoints:[hybrid?'qa/hybrid-ui.js':'qa/components.js'],bundle:true,write:false,define:{'process.env.NODE_ENV':'"production"'}}).outputFiles[0].text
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
const listings=fixtures.map((_,i)=>normalize({title:'Fixture Internship '+(i+1),location:'Boston, MA, United States',descriptionPlain:'Synthetic job',jobUrl:(i===2?'https://other.test/job/':'https://jobs.test/job/')+(i+1),publishedAt:new Date().toISOString()},{slug:'synthetic'}))
for(const [i] of moreFixtures.entries()){
 const id=fixtures.length+i+1
 listings.push(normalize({title:'Additional Internship '+id,location:i===4?'Toronto, Canada':i===5?'Remote':'Boston, MA, United States',descriptionPlain:'Synthetic job',jobUrl:'https://jobs.test/job/'+id,publishedAt:new Date().toISOString()},{slug:'synthetic'}))
}
fs.writeFileSync(cache,gzipSync(JSON.stringify({listings,time:Date.now()})))
const server=spawn(process.execPath,['server.mjs'],{env:{...process.env,GLIDE_CACHE:cache,GLIDE_DATA:path.join(temp,'users'),PORT:localPort,GLIDE_OFFLINE:'1'}})
server.stderr.pipe(process.stderr)
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let ctx,me,rows,api
const start=Date.now(),outgoing=new Set(),errors=[]
try{
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('Test port unavailable')})])
 const launchBrowser=async()=>{
   ctx=await chromium.launchPersistentContext(path.join(temp,'browser'),{channel:'chromium',headless:!process.argv.includes('--headed'),args:['--ignore-certificate-errors-spki-list='+fingerprint,'--no-proxy-server','--host-resolver-rules=MAP jobs.test 127.0.0.1:'+port+', MAP other.test 127.0.0.1:'+port+', MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--disable-extensions-except='+ext,'--load-extension='+ext,'--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--renderer-process-limit=6']})
   ctx.setDefaultTimeout(7000)

   await ctx.route('**/*',async route=>{
     const u=new URL(route.request().url())
     if(diagnose&&u.origin+'/'===base){
       const req=route.request(),headers={...req.headers(),origin:'http://127.0.0.1:'+localPort}
       delete headers.host
       const response=await ctx.request.fetch(req.url().replace(':4317',':'+localPort),{method:req.method(),headers,data:req.postDataBuffer()||undefined,maxRedirects:0})
       return route.fulfill({response})
     }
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

 if(regress){
   await verify({ctx,page,worker,api,errors,outgoing,listings})
 }else{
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
 await page.selectOption('#parallel','6')
 assert.equal(await page.isChecked('[data-doc=resume]'),true)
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
   console.error('Queue evidence',await q.evaluate(async()=>{
     const tasks=Object.keys(localStorage).filter(k=>k.startsWith('queue-')).map(k=>JSON.parse(localStorage[k]))
     const counts=tasks.reduce((m,r)=>{m[r.automation]=(m[r.automation]||0)+1;return m},{})
     return {counts,locks:(await navigator.locks.query()).held.map(l=>l.name).slice(0,12),first:tasks.slice(0,2).map(r=>[r.phase,r.automation,r.lastError])}
   }))
   throw Error('Timed out waiting for '+check.toString().slice(0,125))
 }
 const clicked=new Set()
 await until(async()=>{
   for(const i of [15,16,17])if(!clicked.has(i)&&rows[i].status==='Waiting for Apply'){
     clicked.add(i)
     await tab(i).locator('a,button').first().click({timeout:12000})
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
 const missing=[24,25,26,27,28,33,49,50,53,56,57,60],login=[29,34,44,45]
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
 assert.equal(await value(42),profile.email)
 assert.equal(await tab(42).inputValue('#signin'),'')
 assert.equal(await value(43),profile.school)
 for(const id of [44,45,49,50,60])assert.equal(await value(id),'','blocked fixture '+id)
 for(const id of [46,47,48,51,61])assert.deepEqual(await tab(id).locator('#answer').evaluate(el=>[el.files.length,el.files[0]?.name,el.files[0]?.type]),[1,'example.pdf','application/pdf'],'upload '+id)
 assert.equal(await tab(61).locator('#parser').evaluate(n=>n.files.length),0)
 assert.equal(await tab(62).locator('#resume').evaluate(n=>n.files[0]?.name),'example.pdf')
 assert.equal(await value(63),profile.first)
 assert.equal(await tab(63).inputValue('[type=password]'),'')
 assert.equal(await value(64),profile.email)
 await q.check('#attention')
 assert.equal(await card(42).isVisible(),false)
 assert.equal(await card(44).isVisible(),true)
 await q.uncheck('#attention')
 assert.equal(await tab(51).evaluate(()=>window.registered),Buffer.from(profile.resume.data,'base64').length)
 assert.match(rows[53].note,/Check the next step/)
 assert.equal(await value(58),'Yes')
 assert.equal(await value(59),'Yes')
 const spa=tab(54)
 for(const id of [52,54,55])await tab(id).getByRole('tab').click()
 assert.equal(await value(53),profile.first)
 await tab(53).getByText('Next section').click()
 await until(async()=>await value(52)===profile.school&&await value(53)===profile.email&&await spa.inputValue('#answer')===profile.email&&await value(55)===profile.school)
 assert.ok(spa.url().endsWith('/step/2'))
 await tab(56).fill('#answer','Mathematics')
 await tab(56).press('#answer','Tab')
 await until(async()=>await value(57)==='Mathematics')
 assert.equal(me.answers.find(a=>a.label==='Minor')?.value,'Mathematics')
 console.log('PASS optional sign-in, blocked gates, upload controls, manual step changes, tab transfer and on-site learning')
 assert.equal(await q.getByRole('button',{name:/^(Pause|Retry|Resume)$/}).count(),0)
 assert.equal((await api('search',{q:'Fixture',limit:100})).total,0)
 await page.getByText('0 selected',{exact:true}).waitFor({state:'attached'})
 assert.equal(await page.locator('.pick').count(),0)
 await page.fill('[name=q]','Additional')
 await page.locator('.pick').first().waitFor()
 assert.equal(await page.locator('.pick').count(),moreFixtures.length)
 await page.click('[data-act=jobs]')
 await page.getByText('In progress',{exact:true}).first().waitFor()
 assert.equal(await page.locator('.record').count(),fixtures.length)
 await click(30,'Reopen application')
 await until(()=>rows[30].status==='Waiting for Apply')
 await card(30).getByText('More',{exact:true}).click()
 await click(30,'Cancel')
 await until(()=>rows[30].status==='Cancelled')
 await page.reload()
 await q.reload()
 await card(1).locator('.status').waitFor()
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
 for(const p of ctx.pages())assert.ok(!await p.evaluate(()=>window.sent),'Unexpected submission on '+p.url())
 assert.deepEqual([...outgoing],[])
 assert.deepEqual(errors,[])
 assert.equal(me.answers.find(a=>a.label==='Which campus is home base?')?.mapping,'school')
 assert.equal(me.records.reduce((s,r)=>s+(r.usage?.calls||0),0),0)
 assert.ok(me.records.every(r=>!(r.usage?.localCalls>0)||r.usage.localInput>0&&r.usage.localCost===0))
 assert.equal(me.lastBatch.length,fixtures.length)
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
 await until(()=>rows[1]?.status==='Ready for Review'&&rows[30]?.status==='Cancelled'&&rows[24]?.status==='Ready for Review')
 assert.equal(tab(30),undefined)
 assert.ok(tab(1))
 assert.equal(await value(24),profile.school)
 await until(async()=>rows[57]?.status==='Ready for Review'&&await value(57)==='Mathematics')
 await until(()=>rows[1].status==='Ready for Review')
 assert.equal(await value(1),profile.first)
 assert.deepEqual([...outgoing],[])
 assert.deepEqual(errors,[])
 for(const p of ctx.pages())assert.ok(!await p.evaluate(()=>window.sent),'Unexpected restart submission on '+p.url())
 console.log('PASS browser and extension restart, saved batch, cancelled jobs and linked answer')
 // A separate batch exercises explicit sponsorship answers and both privacy controls.
 await api('profile',{citizenship:'United States',sponsorNow:'',sponsorFuture:'',sponsorship:'No'})
 await page.reload()
 await page.fill('[name=q]','Additional')
 await page.locator('.pick').first().waitFor()
 await page.click('[data-act=pickall]')
 await page.getByText(moreFixtures.length+' selected',{exact:true}).waitFor()
 await page.uncheck('[data-doc=resume]')
 await page.uncheck('#learnBasics')
 const nextQueue=ctx.waitForEvent('page')
 await page.click('[data-act=autoapply]')
 q=await nextQueue
 await q.waitForURL(/batch\.html/)
 q.on('pageerror',e=>errors.push(e.message))
 await until(()=>Object.keys(rows).length===moreFixtures.length&&Object.values(rows).every(r=>['Waiting for Information','Ready for Review'].includes(r.status)))
 for(const id of [65,66,67,68])assert.equal(await value(id),'No','US sponsorship '+id)
 for(const id of [69,70,71,72,73])assert.equal(await value(id),'','held '+id)
 assert.equal(await value(74),'Mathematics')
 await tab(72).fill('#answer','Opted out')
 await tab(72).press('#answer','Tab')
 await until(()=>rows[72].status==='Ready for Review')
 assert.equal(await value(73),'')
 assert.ok(!me.answers.some(a=>a.value==='Opted out'))
 assert.equal(await tab(71).locator('#answer').evaluate(e=>e.files.length),0)
 assert.equal((await api('search',{q:'Internship'})).total,0)
 await page.reload()
 assert.equal(await page.evaluate(()=>localStorage.getItem('glide-learn-basics')),'off')
 assert.equal(await page.evaluate(()=>localStorage.getItem('glide-attach-resume')),'off')
 assert.deepEqual([...outgoing],[])
 assert.deepEqual(errors,[])
 for(const p of ctx.pages())assert.ok(!await p.evaluate(()=>window.sent),'Submission on '+p.url())
 console.log('PASS second batch, confirmed US sponsorship, other or unknown countries held, upload and learning disabled, earlier manual answer reused')
 console.log({applications:fixtures.length,additional:moreFixtures.length,meanMs,firstPassMs:elapsed,wallMsPerJob:Math.round(elapsed/fixtures.length),totalMs:Date.now()-start,externalRequests:outgoing.size,submits:0})
 }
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
