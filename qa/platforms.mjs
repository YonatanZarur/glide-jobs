import assert from 'node:assert/strict'
import {profile as sample} from './regression.mjs'
export const profile={...sample,relocation:'',education:[{school:'Prior College',major:'Mathematics'}]}
// Independent replicas of field wrappers, labels and validation elements.
// Each employer has a distinct form implementation, served on a non-ATS domain.
const skins={
 workday:['data-automation-id=formField-legalNameSection_firstName','data-automation-id=formLabel','data-automation-id=errorMessage'],
 greenhouse:['class="application--form input-wrapper" id=grnhse_app','class=label','class=input-error'],
 lever:['class=application-field','class=application-label','class=application-error'],
 ashby:['class=ashby-application-form-question-container','class=ashby-application-form-question-title','class=ashby-application-form-field-error'],
 smartrecruiters:['class=sr-field','class=spl-label','class=sr-error'],
 icims:['class=iCIMS_FormField','class=iCIMS_FieldLabel','class=iCIMS_Error'],
 oracle:['class="apply-flow input-row"','class=input-row__label','class=input-row__error'],
 taleo:['class="taleo taleo-field"','class=fieldlabel','class=errorText'],
 successfactors:['class=sfApplyField','class=sfApplyLabel','class=sapMMessageStripError'],
 bamboohr:['class="BambooHR-ATS-Application fab-FormField"','class=fab-Label','class=fab-FormField__error'],
 jobvite:['class="jv-apply-form jv-form-field"','class=jv-label','class=jv-error'],
 adp:['class=adp-form-group','class=adp-label','class=adp-error'],
 recruitee:['class=recruitee-field','class=recruitee-label','class=recruitee-error'],
 universal:['class=field','class=label','role=alert']
}
export const fixtures=Object.keys(skins).flatMap(id=>[0,1].map(variant=>({id,variant})))
export const moreFixtures=[]
function simulate({id,variant},[wrapper,label,error],i){
 const form=document.querySelector('form')
 const heading=document.querySelector('h2')
 const random=()=>Math.random()*160+80
 const values=()=>Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,v instanceof File?v.name:v]))
 window.report={data:{},navigation:0,attempts:0,sent:0,queries:0}
 const input=(name,label,type='text')=>'<input required name="'+name+'" type="'+type+'" aria-label="'+label+'">'
 const menu=(name,label,option)=>'<select required name="'+name+'" aria-label="'+label+'"><option value="">Select</option><option value="other">Other</option><option value="ok">'+option+'</option></select>'
 const ask=variant?'Are you open to relocation?':'Are you willing to relocate?'
 const tag=id==='smartrecruiters'?'spl-input':'div'
 const person='<'+tag+' '+wrapper+'><span '+label+'>First name</span><input name="a" required></'+tag+'>'
 const contact=input('contact','Email','email')
 const region=menu('region','State',variant?'CA':'US-CA')
 const personal=(variant?region+contact+person:person+contact+region)+(id==='smartrecruiters'?'<spl-error hidden></spl-error>':'<div '+error+' hidden></div>')
 const school='<div class="field"><input required aria-label="School or University" role=combobox aria-controls=options><input name=college type=hidden></div>'
 const education=school+menu('program','Degree',variant?'B.S.':'Bachelor’s Degree')+'<div id=extra></div>'+input('end','Expected graduation date','date')
 const jobs=id==='workday'?'<div data-automation-id=workExperience-1>'+input('title','Job title')+'</div><div data-automation-id=workExperience-2>'+input('prior','Job title')+'</div><div data-automation-id=education-2>'+input('one','University')+'</div><div data-automation-id=education-3>'+input('two','University')+'</div>':'<section><h3>Work Experience</h3>'+input('title','Job title')+'</section>'
 const pages=[personal,education,jobs+input('file','Resume','file'),'<select name=move required aria-label="'+ask+'"><option value="">Select</option><option value=y>Yes</option><option value=n>No</option></select>']
 let step=0
 function render(){
   heading.textContent=['My Information','Education','My Experience','Application Questions','Review'][step]
   form.innerHTML=(pages[step]||'<dl><dt>First name</dt><dd>'+report.data.a+'</dd></dl>')+'<button '+(id==='workday'?'data-automation-id=bottom-navigation-next-button':'')+' type=submit>'+(step===4?(id==='workday'&&variant?'Submit':'Submit Application'):variant?'Save &amp; Continue':'Next Step')+'</button>'
   if(step===4){report.final=Date.now();return}
   if(step===1){
     const n=form.querySelector('[role=combobox]'),list=document.querySelector('#options')
     n.oninput=()=>{
       if(!n.value)return
       report.queries++
       if(variant&&!n.dataset.open)return
       n.setAttribute('aria-expanded','true')
       list.setAttribute('aria-busy','true')
       setTimeout(()=>{
         list.removeAttribute('aria-busy')
         list.innerHTML='<div role=option data-id=wrong>Brandeis University – Graduate School</div><div role=option data-id=U42>Brandeis University</div>'
       },random()+i*8)
     }
     n.onmousedown=()=>n.dataset.open='1'
     list.onclick=e=>{
       form.elements.college.value=e.target.dataset.id
       n.value=e.target.innerText;n.setAttribute('aria-expanded','false');list.innerHTML=''
     }
     form.elements.program.onchange=()=>setTimeout(()=>document.querySelector('#extra').innerHTML=input('major','Field of study'),random())
   }
 }
 form.onsubmit=e=>{
   e.preventDefault()
   if(step===4){report.sent++;return}
   if(step===0&&!report.attempts++){
     setTimeout(()=>{
       const n=form.elements.contact,warning=form.querySelector('[hidden]')
       warning.hidden=false;warning.textContent='Check email'
       n.value='';n.setAttribute('aria-invalid','true')
       n.oninput=()=>{warning.hidden=true;n.removeAttribute('aria-invalid')}
     },random())
     return
   }
   Object.assign(report.data,values())
   report.navigation++
   form.innerHTML='<span aria-busy=true>Loading</span>'
   setTimeout(()=>{step++;render()},random())
 }
 render()
}
export function html(url){
 const i=Number(url.split('/').pop()),f=fixtures[i-1]
 return !f?'':'<!doctype html><meta charset=utf-8><h2></h2><form method=post></form><div role=listbox id=options></div><script>('+simulate+')('+JSON.stringify(f)+','+JSON.stringify(skins[f.id])+','+i+')</script>'
}
export async function verify({ctx,worker,api,errors,outgoing,listings}){
 const ids=listings.map(j=>j.id)
 await api('queue',{ids})
 const q=await ctx.newPage()
 q.on('pageerror',e=>errors.push(e.message))
 const start=Date.now()
 await q.goto(new URL('batch.html',worker.url()).href+'#'+encodeURIComponent(JSON.stringify({ids,attach:['resume'],parallel:6})))
 const tab=i=>ctx.pages().find(p=>p.url().endsWith('/job/'+(i+1)))
 const card=i=>q.locator('article').nth(i)
 try{
   await q.waitForFunction(n=>[...document.querySelectorAll('article textarea,article select')].filter(e=>/relocat/i.test(e.getAttribute('aria-label'))).length===n,ids.length,{timeout:120000})
   assert.equal(await q.locator('article.ready').count(),0)
   // Recover every job from the blocked step. Preserve answers and the same tabs.
   const before=ctx.pages().length
   await q.evaluate(()=>document.querySelectorAll('article').forEach(card=>{
     Array.from(card.querySelectorAll('button')).find(b=>b.textContent==='Pause automation').click()
   }))
   assert.equal(await q.locator('article[data-state=PAUSED]').count(),ids.length)
   await q.reload()
   await q.waitForFunction(n=>document.querySelectorAll('article[data-state=PAUSED]').length===n,ids.length,{timeout:30000})
   await q.evaluate(()=>document.querySelectorAll('article').forEach(card=>{
     Array.from(card.querySelectorAll('button')).find(b=>b.textContent==='Resume autofill').click()
   }))
   await q.waitForFunction(n=>document.querySelectorAll('article[data-state=NEEDS_USER_INPUT] select').length===n,ids.length,{timeout:60000})
   assert.equal(ctx.pages().length,before)
   const shared=q.locator('#shared')
   assert.equal(await shared.locator('select').count(),1)
   assert.equal(await shared.locator('details p').count(),ids.length)
   await shared.locator('select').selectOption({label:'Yes'})
   await shared.getByRole('button',{name:/Save and fill/}).click()
   await q.waitForFunction(n=>document.querySelectorAll('article.ready').length===n,ids.length,{timeout:90000})
   for(const [i,f] of fixtures.entries()){
     assert.equal(await card(i).getAttribute('data-platform'),f.id)
     const r=await tab(i).evaluate(()=>window.report)
     const expected={a:profile.first,contact:profile.email,region:'ok',college:'U42',program:'ok',major:profile.major,end:profile.gradDate,title:'Developer',file:'example.pdf',move:'y'}
     if(f.id==='workday')Object.assign(expected,{prior:'Intern',one:profile.school,two:'Prior College'})
     assert.deepEqual(r.data,expected)
     assert.equal(r.sent,0);assert.equal(r.navigation,4);assert.equal(r.attempts,2);assert.ok(r.queries<=2)
     console.log(f.id,f.variant,Object.keys(expected).length,'verified',r.final-start,'ms',r.queries,'queries')
   }
   assert.equal((await api('me')).answers.filter(a=>/relocat/i.test(a.label)).length,1)
   assert.deepEqual([...outgoing],[]);assert.deepEqual(errors,[])
 }catch(e){
   console.error(await q.locator('article').evaluateAll(ns=>ns.map(n=>[n.dataset.platform,n.querySelector('.status')?.innerText,n.querySelector('form')?.innerText.slice(0,110)])),errors)
   throw e
 }
}
