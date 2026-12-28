import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {gzipSync} from 'node:zlib'
import https from 'node:https'
import {createPublicKey,createHash} from 'node:crypto'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {createRequire} from 'node:module'
import {inspectForm} from '../extension/form.js'
import {identity} from '../jobs.mjs'
const require=createRequire(import.meta.url)
const {chromium}=require(process.env.GLIDE_PLAYWRIGHT||'playwright')
const root=fs.mkdtempSync(path.join(os.tmpdir(),'glide-browser-'))
const ext=path.join(root,'extension')
fs.cpSync('extension',ext,{recursive:true})
fs.mkdirSync(root+'/.data')
fs.symlinkSync(path.resolve('public'),root+'/public')
const port=String(21600+Math.floor(Math.random()*15000))
const base='http://127.0.0.1:'+port+'/'
for(const f of ['background.js','engine.js','bridge.js']){
 const file=ext+'/'+f
 fs.writeFileSync(file,fs.readFileSync(file,'utf8').replaceAll('127.0.0.1:4317','127.0.0.1:'+port))
}
const manifest=JSON.parse(fs.readFileSync(ext+'/manifest.json'))
if(!process.env.GLIDE_CHECK_PERMISSIONS)manifest.host_permissions.push('https://external.glide.test/*',...['greenhouse','lever','workday','ashby','smartrecruiters','manual','redirect','popup','conditional','login','broken','embed','unknown','validation'].map(s=>'https://'+s+'.glide.test/*'))
fs.writeFileSync(ext+'/manifest.json',JSON.stringify(manifest))
const platforms=['greenhouse','lever','workday','ashby','smartrecruiters','manual','redirect','popup','conditional','login','broken','embed','unknown','validation']
const jobs=platforms.map((p,i)=>{
 const url='https://'+p+'.glide.test/jobs/'+i
 return {id:identity(url),company:p,title:'Engineering Intern '+p,slug:p,type:'Internship',posted:new Date().toISOString(),years:[],description:'Test',location:'Mock',url}
})
fs.writeFileSync(root+'/.data/listings.gz',gzipSync(JSON.stringify({time:Date.now(),listings:jobs})))
const server=spawn(process.execPath,[path.resolve('server.mjs')],{cwd:root,env:{PATH:process.env.PATH,GLIDE_OFFLINE:'1',PORT:port,GLIDE_DATA:root+'/users'}})
server.stderr.pipe(process.stderr)
let browser,q,app,mock
const received=[],errors=[]
const decline=!!process.env.GLIDE_DECLINE
const auto=!!process.env.GLIDE_AUTO
let approvals=0
const click=(p,name)=>p.getByRole('button',{name,exact:true}).first().click({timeout:5000})
const pause=ms=>new Promise(r=>setTimeout(r,ms))
const wait=async(fn,msg,timeout=13000)=>{
 for(let end=Date.now()+timeout;Date.now()<end;){if(await fn())return;await pause(120)}
 throw Error(msg)
}
const common='<label>First name<input required name="first"></label><label>Last name<input required name="last"></label><label>Email<input name="email" required type="email"></label>'
function fixture(p,route){
 const start=route.startsWith('/jobs/')
 if(p==='redirect'&&auto&&!start)return '<h2>Contact</h2><form>'+common+'<button type=button onclick="const f=this.form;const data=new FormData(f);document.querySelector(\'h2\').textContent=\'Review your application\';f.method=\'post\';f.action=\'/submitted\';f.innerHTML=\'<dl><dt>Candidate</dt><dd>\'+data.get(\'email\')+\'</dd></dl><button type=submit>Submit application</button>\';f.onsubmit=e=>{e.preventDefault();fetch(f.action,{method:\'POST\',body:JSON.stringify([...data])}).then(()=>document.body.innerHTML=\'<h1>Application received</h1>\')}">Save and Continue</button></form>'
 if(start&&p==='manual')return '<button aria-haspopup="menu" onclick="document.getElementById(\'applymenu\').hidden=false">Apply now</button><div id="applymenu" role="menu" hidden><a role=menuitem href="https://external.glide.test/apply">Apply Now</a></div><button aria-haspopup="menu">Apply now</button>'
 if(start&&p==='popup')return '<button onclick="window.open(\'/apply\')">Apply now</button>'
 if(start&&p==='redirect')return '<a href="/redirect">Apply</a>'
 if(start&&p==='login')return '<input type=password><button onclick="location.href=\'/apply\'">Mock sign in</button>'
 if(p==='broken')return '<div data-sitekey="mock">Verification required</div>'
 if(p==='embed'&&start)return '<iframe width="600" height="420" src="/embedded"></iframe>'
 const extras={
 greenhouse:'<label>State<select required name="state"><option value="">Select one</option><option value="MA">Massachusetts</option><option value="NJ">New Jersey</option></select></label><label>LinkedIn<input type="url" name="link" required></label>',
 lever:'<label>Résumé<input type="file" required name="resume"></label><label>Cover letter<input type="file" required name="cover"></label><label>Transcript<input type="file" required name="transcript"></label>',
 workday:'<div data-automation-id="formField-school"><label for="school">School or University *</label><input id="school" role="combobox" required aria-controls="menu" aria-expanded="false" autocomplete="off"><input type=hidden name="school"><ul id="menu" role="listbox" hidden><li role="option">Example Community College</li><li role="option">Example University</li></ul></div><script>school.oninput=()=>{menu.hidden=false;school.setAttribute("aria-expanded","true")};menu.onclick=e=>{document.querySelector("[name=school]").value=e.target.textContent==="Example University"?"uni42":"wrong";menu.hidden=true;school.setAttribute("aria-expanded","false")}</script>',
 ashby:'<label>Technical skills<select required name="skills" multiple><option>Rust</option><option>Python</option><option>SQL</option></select></label><label>I am currently enrolled<input type=checkbox required name="enrolled"></label><label>When will you finish university?<input name=grad type=date required></label>',
 smartrecruiters:'<fieldset><legend>Are you legally authorized to work in the US? *</legend><label><input type=radio required name=auth value=yes>Yes</label><label><input type=radio name=auth value=no>No</label></fieldset><label>Tell us about yourself<textarea name=about required></textarea></label>',
 conditional:'<label>Are you willing to relocate?<select required name=move onchange="document.querySelector(\'#extra\').hidden=false"><option value="">Choose</option><option>Yes</option><option>No</option></select></label><div hidden id=extra><label>City<input required name=city></label></div><button type=button onclick="sessionStorage.city=document.querySelector(\'[name=city]\').value;location.href=\'/step-2\'">Next</button>',
 unknown:'<label>Preferred editor<input name=editor required onblur="if(!window.resetOnce){this.value=\'\';window.resetOnce=true}"></label><label>Which college or university do you currently attend? *<input name=college required></label><label>Are you currently legally authorized to work in the United States? *<select name=eligible required><option value="">Choose</option><option>Yes</option><option>No</option></select></label>',
 popup:'<label>Preferred editor *<input name=editor required></label>',
 validation:'<div class="grecaptcha-badge"><div data-sitekey="mock">Badge</div></div><label for="degree">Degree *</label><button type=button aria-haspopup=listbox aria-expanded=false id=degree data-automation-id=selectWidget aria-controls=degrees onclick="degrees.hidden=!degrees.hidden;this.setAttribute(\'aria-expanded\',String(!degrees.hidden))">Select One</button><input type=hidden name=degree><ul id=degrees role=listbox hidden><li role=option>Master’s Degree</li><li role=option onclick="degree.innerText=this.innerText;document.querySelector(\'[name=degree]\').value=\'BS\';degrees.hidden=true;degree.setAttribute(\'aria-expanded\',\'false\')">Bachelor’s Degree</li></ul><label>City<input required name=city onblur="if(!window.rebuilt){window.rebuilt=true;setTimeout(()=>{let b=this.cloneNode();b.value=\'\';this.replaceWith(b)},75)}"></label>'
 }
 if(p==='workday')extras[p]+=`<div data-automation-id="formField-major"><label for="study">Field of Study *</label><input type=text id=study role=combobox aria-controls=majors aria-expanded=false><input name=major type=hidden><div id=majors role=listbox hidden><div role=option>Mechanical Engineering</div><div role=option>Mechanical Engineering Technology</div></div></div>
 <script>
 window.picks=0
 study.oninput=()=>{majors.hidden=false;study.setAttribute("aria-expanded","true")}
 majors.onmousedown=ev=>{
   const saved=document.querySelector('[name=major]')
   majors.hidden=true
   study.setAttribute("aria-expanded","false")
   study.value=""
   saved.value=ev.target.innerText==="Mechanical Engineering"?"me-21":"other"
   const tag=document.createElement('span')
   tag.setAttribute('data-automation-id','selectedItem')
   tag.textContent=ev.target.textContent
   study.parentElement.append(tag)
   if(++window.picks===1)setTimeout(()=>{saved.value="";tag.remove()},570)
 }
 </script>`
 if(p==='validation')extras[p]+=`<div role="group" aria-label="* Are you legally authorized to work in the United States?"><label><input type=radio name=usa value=1>Yes</label><label><input type=radio name=usa value=0>No</label></div>
 <div role="group" aria-label="*Will you now or in the future require employer sponsorship for employment authorization in the United States?"><label><input type=radio name=sponsor value=1>Yes</label><label><input type=radio name=sponsor value=0>No</label></div>
 <div role="group" aria-label="* When can you start?"><div role="group" aria-label="Date Input"><input aria-label="Month" name=month required maxlength=2><input aria-label="Day" name=day required maxlength=2><input aria-label="Year" name=year required maxlength=4></div></div>`
 if(p==='conditional'&&start)extras[p]=extras[p].replace('City<input required name=city>', 'City is required *<input required name=city aria-invalid=true oninput="this.removeAttribute(&quot;aria-invalid&quot;)">').replace('Next</button>','Next &#xf054;</button>').replace('sessionStorage.city=', 'sessionStorage.state=document.getElementById(&quot;region&quot;).innerText;sessionStorage.zip=document.querySelector(&quot;[name=zip]&quot;).value;sessionStorage.city=')+`<label>Zip Code is required*<input name=zip required></label><div role="group" aria-label="State / Territory *"><button id=region type=button onclick="regions.hidden=false">Select one...</button><ul id=regions role=listbox hidden><li role=option onclick="region.innerText=this.innerText;regions.hidden=true">Massachusetts</li><li role=option>Florida</li></ul></div>`
 const content=route==='/step-2'?'<label>When do you expect to complete your degree?<input name=grad required type=month></label>':common+(extras[p]||'')
 return '<!doctype html><title>'+p+'</title><h1>Engineering Intern</h1><form method=post action=/submitted enctype="multipart/form-data">'+content+(p==='conditional'&&start?'':'<button type=submit>Submit application</button>')+'</form><script>document.addEventListener("submit",e=>{e.preventDefault();fetch("/submitted",{method:"POST",body:JSON.stringify([...new FormData(e.target)].map(([k,v])=>[k,v instanceof File?v.name:v]))}).then(()=>{document.body.innerHTML="<h1>Application submitted</h1>"})})</script>'
}
try{
 await once(server.stdout,'data')
 const key=root+'/key.pem',cert=root+'/cert.pem'
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=*.glide.test','-keyout',key,'-out',cert],{stdio:'ignore'})
 const pin=createHash('sha256').update(createPublicKey(fs.readFileSync(cert)).export({type:'spki',format:'der'})).digest('base64')
 mock=https.createServer({key:fs.readFileSync(key),cert:fs.readFileSync(cert)},(req,res)=>{
   const p=req.headers.host.split('.')[0]
   if(!platforms.includes(p)&&p!=='external'){res.writeHead(404);res.end();return}
   if(req.url==='/redirect'){res.writeHead(302,{location:'/apply'});res.end();return}
   if(req.url==='/submitted'){
     let body=''
     req.on('data',c=>body+=c)
     req.on('end',()=>{received.push([p==='external'?'manual':p,JSON.parse(body)]);res.end('ok')})
     return
   }
   res.setHeader('Content-Type','text/html; charset=utf-8')
   res.end(fixture(p==='external'?'manual':p,req.url))
 })
 mock.listen(0,'127.0.0.1')
 await once(mock,'listening')
 browser=await chromium.launchPersistentContext(root+'/chrome',{channel:'chromium',headless:true,args:['--disable-extensions-except='+ext,'--load-extension='+ext,'--no-first-run','--disable-background-networking','--no-proxy-server','--host-resolver-rules=MAP *.glide.test 127.0.0.1:'+mock.address().port+', MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--ignore-certificate-errors-spki-list='+pin]})
 browser.on('page',page=>{
   page.on('pageerror',e=>errors.push(e.message))
   if(auto||decline)page.on('dialog',d=>{
     if(d.message().includes('Authorize Glide')&&d.message().includes('greenhouse')&&d.message().includes('conditional')&&++approvals===1)return decline?d.dismiss():d.accept()
     return d.dismiss()
   })
 })
 app=await browser.newPage()
 app.setDefaultTimeout(5000)
 await app.goto(base)
 const api=(action,b={})=>app.evaluate(async([action,b])=>{const response=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});const result=await response.json();if(!response.ok)throw Error(result.error);return result},[action,b])
 await api('register',{email:'mock@example.org',password:'isolated-example-password'})
 await app.reload()
 await click(app,'My profile')
 await click(app,'Edit profile & autofill settings')
 const field=k=>app.locator('dialog [name="'+k+'"]')
 await field('type').selectOption('Internship')
 for(const [k,v] of Object.entries({first:'Ana',last:'Doe',q:'Engineering',city:'Boston',state:'MA',zip:'02139',availability:'2027-06-08',school:'Example University',degree:'B.S.',major:'Mechanical Engineering',companies:'Workday, Missing Company',linkedin:'https://example.org/profile'}))await field(k).fill(v)
 for(const section of ['Academic details','Experience and skills','Short answers','Cover letter and transcript'])await app.locator('summary').filter({hasText:section}).click()
 for(const [k,v] of Object.entries({gradDate:'2028-05-15',skills:'Python, SQL',about:'Mock student.'}))await field(k).fill(v)
 await field('sponsorship').selectOption('No')
 for(const k of ['relocation','authorized','enrolled'])await field(k).selectOption('Yes')
 for(const k of ['resume','coverLetter','transcript'])await field(k).setInputFiles({name:k+'.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-fixture-'+k)})
 await click(app,'Save profile')
 await app.locator('dialog').waitFor({state:'hidden'})
 await app.reload();await click(app,'My profile');await click(app,'Edit profile & autofill settings')
 assert.equal(await field('gradDate').inputValue(),'2028-05-15')
 await field('city').fill('Cambridge')
 await click(app,'Save profile')
 await app.locator('dialog').waitFor({state:'hidden'})
 const {profile}=await api('me')
 assert.equal(profile.city,'Cambridge')
 assert.equal(profile.transcript,'transcript.pdf')
 console.log('PASS profile create/edit/reload + 3 PDFs')
 await click(app,'Suggested')
 await app.locator('#targets').getByText('Workday · 1',{exact:true}).click()
 await wait(async()=>await app.locator('.pick').count()===1,'target company filter')
 await app.locator('#targets').getByText('Show all companies').click()
 await wait(async()=>await app.locator('.pick').count()>1,'clear company filter')
 await click(app,'Select All')
 await app.getByText('14 selected',{exact:true}).waitFor()
 await app.locator('.pick').first().click()
 await app.getByText('13 selected',{exact:true}).waitFor()
 await app.locator('.pick').first().click()
 await app.reload()
 await click(app,'Suggested')
 for(const k of ['resume','coverLetter','transcript'])await app.locator('[data-doc="'+k+'"]').check()
 await app.locator('#openApply').check()
 await click(app,auto||decline?'Auto-apply to 14':'Autofill 14 roles')
 await wait(()=>q=browser.pages().find(p=>p.url().includes('batch.html')),'queue did not open')
 q.setDefaultTimeout(5000)
 await q.locator('article').first().waitFor()
 console.log('PASS select all, deselect, select, refresh')

 const card=p=>q.locator('article').filter({has:q.locator('h2').filter({hasText:'· '+p})})
 const state=p=>card(p).locator('.status').innerText()
 const tab=p=>browser.pages().find(page=>page.url().startsWith('https://'+p+'.glide.test/'))
 await pause(1800)
 console.log('Running',await q.locator('#status').innerText())
 await wait(()=>platforms.every(p=>tab(p)||p==='manual'&&tab('external')),'missing employer tabs',10000)
 if(process.env.GLIDE_CHECK_PERMISSIONS){
   await q.getByRole('button',{name:'Allow site access and fill'}).waitFor()
   assert.equal(await tab('greenhouse').locator('[name=first]').inputValue(),'')
   assert.equal(received.length,0)
   console.log('PASS fresh permissions, 14 tabs opened, no data released')
 }else{
 await wait(async()=>/Waiting for Login/.test(await state('login')),'waiting states')
 if(auto||decline)assert.equal(approvals,1)
 await tab('broken').close()
 await wait(async()=>/Failed/.test(await state('broken')),'closed job isolated')
 await click(card('broken'),'Retry')
 await wait(async()=>/Waiting for Login/.test(await state('broken')),'retry')
 await click(tab('login'),'Mock sign in')
 await wait(async()=>/Needs Information/.test(await state('unknown')),'unknown not detected')
 await wait(async()=>/Needs Information/.test(await state('popup')),'popup did not reach new question')
 assert.equal(await card('unknown').locator('textarea,select').count(),1,'profile prompts repeated')
 await card('unknown').locator('textarea').fill('Editor A')
 await click(card('unknown'),'Save and fill answers')
 if(auto){
   await wait(async()=>received.length>=12,'automatic mock submission',18000)
   await pause(1800)
   console.log('Automatic receipts',received.map(([p])=>p))
   for(const p of ['greenhouse','lever','workday','ashby','smartrecruiters','popup','redirect','login','unknown','conditional','embed','validation']){
     await wait(async()=>/Submitted/.test(await state(p)),p+' receipt',7000)
     assert.equal(received.filter(([name])=>name===p).length,1)
     const payload=Object.fromEntries(received.find(([name])=>name===p)[1])
     if(p==='conditional')assert.deepEqual(payload,{grad:'2028-05'})
     else{
       if(p==='workday')assert.deepEqual([payload.school,payload.major],['uni42','me-21'])
       if(p==='validation')assert.deepEqual([payload.degree,payload.month,payload.day,payload.year,payload.usa,payload.sponsor],['BS','06','08','2027','1','0'])
       if(p==='ashby'){assert.equal(payload.grad,profile.gradDate);assert.deepEqual(received.find(([name])=>name===p)[1].filter(([k])=>k==='skills').map(([,v])=>v),['Python','SQL'])}
       if(p==='lever')assert.deepEqual([payload.resume,payload.cover,payload.transcript],['resume.pdf','coverLetter.pdf','transcript.pdf'])
       assert.equal(payload.first,'Ana')
       assert.equal(payload.email,'mock@example.org')
       if(['unknown','popup'].includes(p))assert.equal(payload.editor,'Editor A')
       if(p==='unknown'){assert.equal(payload.college,'Example University');assert.equal(payload.eligible,'Yes')}
     }
   }
   assert.ok(!received.some(([p])=>['broken','manual'].includes(p)))
   await click(tab('external'),'Submit application')
   await wait(async()=>/Submitted/.test(await state('manual')),'manual site receipt')
   assert.equal(received.length,13)
   console.log('PASS manual employer-site submission with receipt tracked separately')
   const {records}=await api('me')
   assert.ok(!records.some(r=>r.usage?.calls))
   assert.equal(records.filter(r=>r.kind==='applied').length,received.length)
   await app.locator('nav [data-act=history]').click()
   await app.getByRole('heading',{name:'Applied',exact:true}).waitFor()
   assert.equal(await app.locator('.record').count(),received.length)
   console.log('PASS Applied tab shows only confirmed applications')
   const n=received.length
   await q.reload()
   await pause(2400)
   assert.equal(received.length,n)
   assert.equal(approvals,1)
   assert.deepEqual(errors,[])
   console.log('PASS approved automatic submission, confirmed receipts and no repost after refresh')
 }else{
 await wait(async()=>/Ready for Review/.test(await state('unknown')),'unknown not saved')
 await wait(async()=>await tab('conditional').locator('[name=grad]').count()&&await tab('conditional').locator('[name=grad]').inputValue()==='2028-05','automatic step two')
 assert.deepEqual(await tab('conditional').evaluate(()=>[sessionStorage.city,sessionStorage.state,sessionStorage.zip]),['Cambridge','Massachusetts','02139'])
 console.log('PASS conditional, steps and saved unknown')
 await wait(async()=>/Ready for Review/.test(await state('popup')),'popup')
 await pause(1000)
 for(const p of platforms.filter(p=>p!=='broken'))if(!/Ready for Review/.test(await state(p)))console.log('pending',p,await card(p).innerText())
 for(const p of platforms.filter(p=>p!=='broken'))assert.match(await state(p),/Ready for Review/,p)
 assert.equal(received.length,0)
 console.log('PASS automatic apply, popup, login, redirect, isolated batch')
 await tab('unknown').reload()
 await wait(async()=>await tab('unknown').locator('[name=editor]').inputValue()==='Editor A','learned answer not reused')
 await click(card('broken'),'Pause');assert.match(await state('broken'),/Paused/)
 await q.reload()
 await wait(async()=>q.locator('article .status').count().then(n=>n===14),'restore')
 await wait(async()=>/Paused/.test(await state('broken')),'restore pause')
 await click(card('broken'),'Resume')
 await wait(async()=>/Waiting for Login/.test(await state('broken')),'resume')
 await click(card('broken'),'Cancel')
 await wait(async()=>/Ready for Review/.test(await state('unknown')),'restore automatic')
 await pause(1300)
 const pages=browser.pages().filter(p=>new URL(p.url()).hostname.endsWith('.glide.test'))
 assert.equal(pages.length,15,JSON.stringify(pages.map(p=>p.url())))
 assert.equal(received.length,0)
 const checks={greenhouse:{state:'MA',link:profile.linkedin},lever:{resume:'resume.pdf',cover:'coverLetter.pdf',transcript:'transcript.pdf'},workday:{school:'uni42',major:'me-21'},ashby:{skills:['Python','SQL'],enrolled:'on',grad:profile.gradDate},smartrecruiters:{auth:'yes',about:'Mock student.'},manual:{},redirect:{},popup:{editor:'Editor A'},login:{},conditional:{grad:'2028-05'},embed:{},unknown:{editor:'Editor A',college:'Example University',eligible:'Yes'},validation:{city:'Cambridge',degree:'BS',month:'06',day:'08',year:'2027',usa:'1',sponsor:'0'}}
 let count=0
 for(const [p,extra] of Object.entries(checks)){
   const page=p==='manual'?tab('external'):p==='popup'?pages.find(t=>t.url().includes('popup.glide.test/apply')):tab(p)
   const frame=p==='embed'?page.frames()[1]:page.mainFrame()
   const data=await frame.locator('form').evaluate(f=>[...new FormData(f)].map(([k,v])=>[k,v instanceof File?v.name:v]))
   const expected=p==='conditional'?extra:{first:'Ana',last:'Doe',email:'mock@example.org',...extra}
   for(const [k,v] of Object.entries(expected)){
     assert.deepEqual(data.filter(([key])=>key===k).map(([,v])=>v),[v].flat(),p+' '+k)
     count++
   }
 }
 assert.equal(await tab('workday').evaluate(()=>window.picks),2)
 console.log('PASS '+count+' registered values on 13 mock forms, restored queue and no duplicate tabs')
 const me=await api('me')
 assert.equal(me.answers.find(a=>a.label==='Preferred editor')?.value,'Editor A')
 assert.ok(!me.records.some(r=>r.usage?.calls))
 assert.equal(received.length,0)
 if(decline){assert.equal(received.length,0);console.log('PASS canceled auto-apply authorization, no submissions')}else{
 for(const p of ['greenhouse','manual']){
   await card(p).getByText('Review final form for submission').click()
   await card(p).locator('details label input').check()
 }
 q.once('dialog',d=>d.dismiss())
 await q.locator('button').filter({hasText:'Submit reviewed applications'}).click()
 assert.equal(received.length,0)
 q.once('dialog',d=>d.accept())
 await q.locator('button').filter({hasText:'Submit reviewed applications'}).click()
 await wait(()=>received.length===2,'no mock submission')
 for(const [p,fields] of received){
   assert.ok(['manual','greenhouse'].includes(p))
   assert.deepEqual(Object.fromEntries(fields),{first:'Ana',last:'Doe',email:'mock@example.org',...checks[p]})
   assert.equal(received.filter(([name])=>name===p).length,1)
 }
 assert.deepEqual(errors,[])
 console.log('PASS 2 approved mock posts, none before approval. AI calls 0.')
 const reject=await browser.newPage()
 await reject.goto('https://workday.glide.test/test')
 await reject.setContent(`<div data-automation-id="formField-school"><label for="univ">University *</label><input id="univ" role=combobox aria-controls=choices aria-expanded=false required><input type=hidden name=school><ul role=listbox hidden id=choices><li role=option>Example University</li></ul></div>
 <script>window.tries=0;univ.oninput=()=>{choices.hidden=!univ.value;univ.setAttribute('aria-expanded',String(!choices.hidden))};choices.onclick=()=>{window.tries++;choices.hidden=true;univ.setAttribute('aria-expanded','false')}</script>`)
 const inspect=async (items=null,mode={})=>reject.evaluate('('+inspectForm.toString()+')(location.href,'+JSON.stringify(items)+',null,'+JSON.stringify(mode)+')')
 const field={...(await inspect()).fields[0],index:0,value:'Example University'}
 for(let i=0;i<5;i++)assert.deepEqual((await inspect([field])).done,[])
 assert.equal(await reject.evaluate(()=>window.tries),2)
 assert.equal(await reject.locator('#univ').inputValue(),'')
 assert.equal(await reject.locator('[name=school]').inputValue(),'')
 console.log('PASS rejected dropdown stopped after two attempts across five scans, no phantom selection')
 }
 }
} } catch(e){
 if(q)console.log('Pending',await q.locator('article').filter({hasText:/Needs Information|Failed/}).allInnerTexts().then(xs=>xs.join(' ').slice(0,900)))
 if(q)console.log('Queue:',await q.locator('#status').textContent(),await q.locator('.status').allTextContents())
 console.log('Browser errors',errors.slice(0,5))
 throw e
}finally{await browser?.close();server.kill();mock?.close();fs.rmSync(root,{recursive:true,force:true})}
