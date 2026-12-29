import assert from 'node:assert/strict'
import {profile as sample} from './fixtures.mjs'
export const profile={...sample,school:'Brandeis University',degree:'Bachelor of Science',major:'Engineering Science',minor:'Physics',
 schoolLocation:'Waltham, MA',degreeCompleted:'No',state:'California',address:'81 Mock Ave',city:'Oakland',zip:'94601',gpa:'3.82',skills:'CAD',certifications:'Mock credential',
 linkedin:'https://linkedin.com/in/synthetic',github:'https://github.com/synthetic',portfolio:'https://example.test/sample'}
const input=(k,label=k,attrs='required')=>`<input aria-label="${label}" name="${k}" ${attrs}>`
const select=(k,opts,attrs='required')=>`<select aria-label="${k}" name="${k}" ${attrs}><option value="">Select</option>${opts.map((v,i)=>'<option value="'+k+i+'">'+v+'</option>').join('')}</select>`
const combo=delay=>`<div class=field><input required role=combobox aria-label="University" aria-controls="portal" data-delay="${delay}"><input type=hidden name=school></div>`
const state=select('State',['NY','CA'])
const email=input('email','Email','required type=email')
const five=[input('first','First name'),email,input('major','Field of study'),input('minor'),input('gpa')]
const delays=[100,500,1000,3000,5000]
const tests=[
 [five,{first:profile.first,email:profile.email,major:profile.major,minor:profile.minor,gpa:profile.gpa}],
 ...delays.map((ms,i)=>[[combo(ms)+select('Degree',['MBA',['BS','B.S.','Bachelors','Bachelor’s Degree',"Undergraduate Bachelor's Degree"][i]])],{school:'U42',Degree:'Degree1'}]),
 [[state],{State:'State1'}],
 [[select('State',[], 'disabled required')+select('Country',['Canada','USA'])],{Country:'Country1',State:'CA'}],
 [[['address','city','State','country','zip'].map(k=>k==='State'?select(k,['US-NY','US-CA'],''):input(k,k==='zip'?'Postal code':k,'')).join('')],{address:profile.address,city:profile.city,State:'State1',country:profile.country,zip:profile.zip}],
 [[input('school','Where are you pursuing your undergraduate education?'),input('phone','Phone number')],{school:profile.school,phone:profile.phone}],
 [[state+input('city')],{State:'State1',city:profile.city}],
 [[email,input('minor')],{email:profile.email,minor:profile.minor}],
 [[input('full','Full name')+input('resume','Resume','type=file required accept=".pdf"')],{full:'Jamie Sample',resume:'example.pdf'}],
 [[input('unknown','Describe your capstone')+select('University',['Brandeis University – Graduate School','Brandeis International Business School','Other'])],{}],
 [[email],{email:profile.email}],
 [[['linkedin','github','portfolio','certifications','skills'].map(k=>input(k,k,'')).join('')],Object.fromEntries(['linkedin','github','portfolio','certifications','skills'].map(k=>[k,profile[k]]))],
 [[input('gradDate','Graduation date','required type=date')+input('authorized','Are you legally authorized to work in the United States?')+input('schoolLocation','School location','')+select('Degree completed',['Yes','No'])],{gradDate:profile.gradDate,authorized:'Yes',schoolLocation:profile.schoolLocation,'Degree completed':'Degree completed1'}],
 [['<section><h2>Work Experience</h2>'+input('title','Job title')+'</section>',email],{title:'Developer',email:profile.email}],
 [[select('State',['MA','California (CA)']),input('school','What academic institution are you currently attending?')],{State:'State1',school:profile.school}],
 [[input('first','First name')],{first:profile.first}]
]
export const fixtures=tests,moreFixtures=[]
function application(pages,id){
 const form=document.querySelector('form')
 const jitter=()=>50+Math.random()*410
 let step=0
 window.log={steps:[],sent:0,attempts:0,order:[],payload:{}}
 const payload=()=>Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v instanceof File?v.name:v]))
 window.snapshot=()=>({...log,payload:{...log.payload,...payload()}})
 function render(){
   const last=step===pages.length-1
   if(last)log.finalAt=Date.now()
   const label=id===15?'Advance section':last?'Submit Application':id===10?'Save and proceed to the following section':id===12?'Next':id===18?'Continue Application':id===19?'Review':'Save and Continue'
   document.querySelector('h2').textContent=['Personal Information','Contact Information','Education','Additional Information','Review'][step]
   form.innerHTML=pages[step]+'<button type=submit>'+label+'</button>'
   form.oninput=e=>{
     const n=e.target
     if(n.name==='email')n.removeAttribute('aria-invalid')
     if(!n.dataset.delay||!n.value)return
     log.order.push('query')
     portal.setAttribute('aria-busy','true')
     setTimeout(()=>{
       portal.removeAttribute('aria-busy')
       portal.innerHTML=['Brandeis University – Graduate School','Brandeis International Business School','Brandeis University','Other'].map((t,i)=>'<div role=option data-value="U4'+i+'">'+t+'</div>').join('')
       portal.onclick=e=>{
         form.elements.school.value=e.target.dataset.value
         log.order.push('registered')
         portal.innerHTML=''
         if(id===4)form.elements.Degree.replaceWith(form.elements.Degree.cloneNode(true))
       }
     },Number(n.dataset.delay))
   }
   form.onchange=e=>{
     if(e.target.name==='Degree')log.order.push('degree')
     if(e.target.name==='Country')setTimeout(()=>{
       const s=form.elements.State
       s.add(new Option('CA','CA'));s.disabled=false
     },1000+jitter())
     if(id===11&&e.target.name==='State'&&!window.cleared)setTimeout(()=>{
       window.cleared=true
       form.elements.State.replaceWith(form.elements.State.cloneNode(true))
     },180)
   }
   form.onsubmit=e=>{
     e.preventDefault()
     if(last){log.sent++;return}
     if(id===12&&!log.attempts++){
       setTimeout(()=>{form.elements.email.value='';form.elements.email.setAttribute('aria-invalid','true')},950)
       return
     }
     log.steps.push(step)
     Object.assign(log.payload,payload())
     form.innerHTML='<div aria-busy=true>Loading</div>'
     setTimeout(()=>{step++;render()},jitter())
   }
 }
 render()
}
export function html(url){
 const i=Number(url.split('/').pop())
 if(!tests[i-1])return ''
 return '<!doctype html><h2></h2><form method=post></form><div role=listbox id=portal></div><script>('+application+')('+JSON.stringify(tests[i-1][0])+','+i+')</script>'
}
export async function verify({ctx,page,worker,api,errors,outgoing,listings}){
 const ids=listings.map(j=>j.id)
 await api('queue',{ids})
 const q=await ctx.newPage()
 q.on('pageerror',e=>errors.push(e.message))
 const started=Date.now()
 await q.goto(new URL('batch.html',worker.url()).href+'#'+encodeURIComponent(JSON.stringify({ids,attach:['resume'],parallel:8})))
 const tab=i=>ctx.pages().find(p=>p.url().endsWith('/job/'+i))
 const card=i=>q.locator('article').nth(i-1)
 const statuses=()=>q.locator('.status').allTextContents()
 await q.evaluate(()=>{
   window.events=[]
   new MutationObserver(()=>document.querySelectorAll('article').forEach((a,i)=>{
     const s=a.querySelector('.status')?.innerText
     if(/Submitted|Ready for Review/.test(s))events.push([i+1,s,Date.now()])
   })).observe(document.body,{childList:true,subtree:true})
 })
 try{
   await q.waitForFunction(()=>document.querySelectorAll('article.ready').length===18,null,{timeout:25000})
   await q.waitForTimeout(800)
   const states=await statuses()
   for(const i of [14,15])assert.match(states[i-1],/Waiting for Information/)
   assert.ok(await card(14).locator('textarea').count())
   assert.equal(await tab(14).inputValue('select'),'')
   assert.equal(await tab(14).inputValue('input'),'')
   const events=await q.evaluate(()=>events)
   assert.ok(!events.some(([i,s])=>[14,15].includes(i)||s.includes('Submitted')))
   let fields=0,optional=0,menus=0,steps=0
   for(const [j,[pages,expected]] of tests.entries()){
     const i=j+1
     const result=await tab(i).evaluate(()=>snapshot())
     assert.equal(result.sent,0)
     assert.ok(result.finalAt&&events.every(([job,,time])=>job!==i||time>=result.finalAt),'premature review '+i)
     if(i===14)continue
     assert.deepEqual(result.payload,expected,'payload '+i)
     assert.deepEqual(result.steps,pages.slice(1).map((_,k)=>k))
     if(i>=2&&i<=6)assert.deepEqual(result.order,['query','registered','degree'])
     if(i===12)assert.equal(result.attempts,2)
     steps+=result.steps.length
     fields+=Object.keys(expected).length
     if(i===17)optional++
     if([9,16].includes(i))optional+=Object.keys(expected).length
     menus+=Object.keys(expected).filter(k=>['State','Country','Degree','Degree completed'].includes(k)||k==='school'&&i<=6).length
   }
   const meanMs=await q.evaluate(()=>[...document.querySelectorAll('article')].reduce((n,a)=>n+Number(a.dataset.elapsed),0)/20)
   console.log({fields,optional,menus,steps,meanMs,wall:Date.now()-started})
   assert.equal(await card(20).locator('input[type=checkbox]').count(),1)
   await card(20).getByText('More',{exact:true}).click()
   await card(20).getByText('Pause automation',{exact:true}).click()
   await tab(20).fill('input','')
   await api('job',{url:listings[6].url,kind:'applied'})
   await tab(7).selectOption('select','')
   await q.reload()
   await card(20).getByText('Resume autofill',{exact:true}).click()
   await tab(20).waitForFunction(()=>document.querySelector('input').value==='Jamie')
   await tab(15).evaluate(()=>document.querySelector('button').textContent='Submit Application')
   await card(15).locator('.status').filter({hasText:'Ready for Review'}).waitFor()
   await card(7).getByText('More',{exact:true}).click()
   const correct=()=>card(7).getByText('Mark as incomplete',{exact:true}).click()
   q.once('dialog',d=>d.dismiss())
   await correct()
   assert.equal(await tab(7).inputValue('select'),'')
   assert.ok((await api('me')).records.some(r=>r.kind==='applied'))
   q.once('dialog',d=>d.accept())
   await correct()
   await tab(7).waitForFunction(()=>document.querySelector('select').value==='State1')
   await tab(14).selectOption('select','University2')
   await tab(14).fill('input','Manual')
   await tab(14).locator('input').press('Tab')
   assert.equal(await tab(14).inputValue('select'),'University2')
   await q.waitForFunction(()=>document.querySelectorAll('article.ready').length===20)
   for(let i=1;i<=20;i++)assert.equal(await tab(i).evaluate(()=>log.sent),0)
   // A review summary that conflicts with the first verified page must block approval.
   await tab(1).evaluate(()=>{
     document.querySelector('h2').innerText='Review your application'
     document.querySelector('form').innerHTML='<dl><dt>First name</dt><dd>Incorrect</dd></dl><button type=submit>Submit Application</button>'
   })
   await card(1).getByText(/Review summary differs/).waitFor()
   assert.equal(await card(1).locator('input[type=checkbox]').count(),0)
   await tab(1).evaluate(()=>document.querySelector('dd').textContent='Jamie')
   await card(1).locator('.status').filter({hasText:'Ready for Review'}).waitFor()
   assert.deepEqual(errors,[])
   assert.deepEqual([...outgoing],[])
   assert.ok(!(await api('me')).records.some(r=>r.kind==='applied'))
   console.log('PASS 20 isolated forms, manual recovery, no submissions or external requests')
 }catch(e){
   console.error(await statuses())
   console.error('Review check',await card(1).innerText(),await tab(1).locator('body').innerText())
   for(const i of [1,5,8,12,14,15])console.error(i,await tab(i)?.evaluate(()=>snapshot()))
   throw e
 }
}
