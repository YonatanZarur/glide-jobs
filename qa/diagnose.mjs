// Run with qa/batch.mjs --diagnose. Browser and dashboard only, no engine calls.
// --pristine uses the project directory unchanged and requires native site permission.
import assert from 'node:assert/strict'
import {profile} from './regression.mjs'
export {profile}
const state=`<div data-automation-id="formField-addressSection_countryRegion"><label id=s>State or Province *</label>
<button type=button aria-labelledby=s data-automation-id=selectWidget aria-haspopup=listbox aria-controls=states aria-expanded=false>Select One</button>
<input type=hidden name=state></div><script>
const b=document.querySelector('button')
b.onclick=()=>{
 if(document.getElementById('states')){states.remove();b.ariaExpanded='false';return}
 const box=document.createElement('div');box.id='states';box.role='listbox'
 box.style='height:60px;overflow:auto';document.body.append(box);b.ariaExpanded='true'
 const paint=()=>{
 const y=Math.floor(box.scrollTop/30)
 box.innerHTML='<div style="height:'+y*30+'px"></div>'+['AL','AK','AZ','AR','California (CA)','CO','CT','DE','FL'].slice(y,y+3).map(v=>'<div style="height:30px" role=option data-value="'+v.slice(0,2).toUpperCase()+'">'+v+'</div>').join('')+'<div style="height:'+Math.max(0,6-y)*30+'px"></div>'
 }
 box.onscroll=paint;paint()
 box.onclick=e=>{b.textContent=e.target.innerText;document.querySelector('[name=state]').value=e.target.dataset.value;b.click()}
}
</script>`
function search(label,name,options,alias,css='select__input'){
 return `<div class=select><label class=select__label for=${name}--0>${label}*</label><div class=select__control><div class="select__input-container remix-css-19bb58m">
 <input id=${name}--0 role=combobox aria-expanded=false aria-required=true class="${css}"></div></div>
 <input type=hidden name=${name}></div><script>{
 const input=document.getElementById('${name}--0'),model=document.querySelector('[name=${name}]')
 input.oninput=()=>{
   document.querySelector('#options')?.remove()
   if(!input.value)return
   const ul=document.createElement('ul');ul.role='listbox';ul.id='options';document.body.append(ul)
   input.ariaExpanded='true';input.setAttribute('aria-controls',ul.id)
   setTimeout(()=>{if(!ul.isConnected)return
     if(${JSON.stringify(alias)}&&input.value!=='${alias}')return
     ul.innerHTML=${JSON.stringify(options)}.map((s,i)=>'<li role=option data-value="m'+i+'">'+s+'</li>').join('')
     ul.onclick=e=>{
       input.value='';input.ariaExpanded='false';ul.remove()
       const chip=document.createElement('span');chip.className='select__single-value'
       chip.innerText=e.target.innerText;input.before(chip)
       model.value=e.target.dataset.value
     }
   },120)
 }
 input.onblur=()=>{document.querySelector('#options')?.remove();input.ariaExpanded='false'}
}</script>`
}
const final='<button type=submit>Submit Application</button>'
const ask='<input required aria-label="Where are you currently attending university?">'
export const fixtures=[
 state,
 search('University','school',['Brandeis University, Other Campus','Brandeis University, Waltham, MA'],''),
 search('Degree','degree',['Master’s Degree','Bachelor’s Degree'],''),
 search('State','state',['GA','CA'],'CA','ashby-application-form-input-autocomplete'),
 `<input aria-label="Email" type=email required onchange="document.querySelector('dialog').showModal()">
 <input required aria-label="First name" onchange="if(document.querySelector('dialog').open)document.body.dataset.early=1">
 <dialog><h2>Additional information</h2><input required aria-label="Last name"><button type=button onclick="if(this.previousSibling.value){this.parentNode.close();document.body.dataset.resolved=1}">Done</button></dialog>`,
 `<div role=alertdialog aria-modal=true>Confirm privacy choices<button type=button onclick="document.body.dataset.early=1">Accept</button></div><input required aria-label="First name">`,
 `<label>State<select required name=state><option value="">Choose</option><option value="registered">US-CA</option></select></label>
 <button type=button onclick="if(this.previousElementSibling.firstElementChild.value==='registered')this.parentNode.innerHTML=document.querySelector('template').innerHTML">Next</button>
 <template><h2>Education</h2>${ask}${final}</template>`,
 ask,
 '<div class="application-field full-width required-field"><label class=application-label>LinkedIn<textarea class=card-field-input required></textarea></label></div>',
 '<input type=text aria-label="AcmeSecret42 private question" required><input type=hidden value="PrivateTestKey"><input type=email required aria-label=Email>'
]
export const moreFixtures=[]
export function html(url){
 const i=Number(url.split('/').pop())
 if(!fixtures[i-1])return ''
 return '<!doctype html><form method=post class="application--form">'+fixtures[i-1]+(i===7?'':final)+'</form>'
}
export async function verify({ctx,page,worker,errors,outgoing}){
 const v=await worker.evaluate(()=>chrome.runtime.getManifest().version)
 console.log('version',v)
 const debug=v!=='1.10.0'
 if(debug){
   const ui=await ctx.newPage()
   await ui.goto(new URL('popup.html',worker.url()).href)
   await ui.locator('summary').first().click()
   await ui.getByLabel('Debug Mode').check()
   await ui.getByText(/Recording\. Reopen/).waitFor()
   await ui.close()
 }
 await page.fill('[name=q]','Fixture')
 await page.click('[data-act=pickall]')
 await page.getByText('10 selected',{exact:true}).waitFor()
 await page.selectOption('#parallel','6')
 page.once('dialog',d=>d.accept())
 const next=ctx.waitForEvent('page')
 await page.click('[data-act=batch]')
 const q=await next
 await q.waitForURL(/batch\.html/)
 q.on('pageerror',e=>errors.push(e.message))
 if(process.argv.includes('--pristine')){
   await q.getByRole('button',{name:'Allow site access and fill'}).click({timeout:20000})
   console.log('Awaiting optional permissions')
 }
 await q.waitForFunction(()=>document.querySelectorAll('article:is([data-state=NEEDS_USER_INPUT],[data-state=READY_FOR_REVIEW],[data-state=ERROR])').length===10,null,{timeout:process.argv.includes('--headed')?120000:65000}).catch(()=>{})
 const tab=i=>ctx.pages().find(p=>p.url().endsWith('/job/'+i))
 const checks=[]
 for(let i=1;i<=10;i++){
   const p=tab(i)
   const result=p&&await p.evaluate(()=>({values:[...document.querySelectorAll('input,textarea')].map(e=>e.value),early:!!document.body.dataset.early,resolved:!!document.body.dataset.resolved}))
   const actual=result?.values.join('|')
   const card=q.locator('article').filter({hasText:'Fixture Internship '+i+' ·'})
   const status=await card.getAttribute('data-state',{timeout:1000}).catch(()=>null)
   const expected=['CA','|m1','|m1','|m1',profile.email+'|'+profile.first+'|'+profile.last,'',profile.school,profile.school,profile.linkedin,'|PrivateTestKey|'+profile.email][i-1]
   const pass=actual===expected&&!result.early&&(i!==5||result.resolved)&&status===([6,10].includes(i)?'NEEDS_USER_INPUT':'READY_FOR_REVIEW')
   checks.push(pass)
   console.log(i,pass,status,actual)
 }
 if(debug){
   const last=q.locator('article').filter({hasText:'Fixture Internship 10 ·'})
   await last.getByText('More',{exact:true}).click()
   await last.getByRole('button',{name:'Report Failed Field'}).click()
   const question=tab(10).locator('[aria-label^=AcmeSecret]')
   await question.click()
   await tab(10).getByText(/Field added to your local report/).waitFor()
   assert.equal(await question.inputValue(),'')
   await q.bringToFront()
   await q.locator('summary').first().click()
   const download=q.waitForEvent('download')
   await q.getByText('Export Debug Report').click()
   const {events}=JSON.parse(await (await import('node:fs/promises')).readFile(await (await download).path(),'utf8'))
   const fields=events.flatMap(e=>e.fields||[])
   console.log('events',events.length,'model',fields.filter(f=>f.localModel!=='not used').map(f=>[f.label,f.localModel,f.candidate,f.score]))
   assert.doesNotMatch(JSON.stringify(events),/Jamie|Brandeis|AcmeSecret|PrivateTestKey|example\.test|https?:|\.pdf/i)
   assert.ok(fields.some(f=>f.localModel==='MiniLM'&&f.verified))
   assert.ok(fields.some(f=>f.localModel==='cache'&&f.verified))
   assert.ok(events.some(e=>e.controls?.[0]?.ancestry.length))
   assert.ok(events.some(e=>e.action==='reported field'&&e.structure.ancestry[0].tag==='INPUT'))
   await q.getByText('Clear debug history').click()
   await q.getByText('History cleared.').waitFor()
   assert.equal((await worker.evaluate(async()=>await chrome.storage.local.get('events'))).events,undefined)
 }
 console.log('passed',checks.filter(Boolean).length,'of 10','errors',errors,'external',[...outgoing])
 assert.ok(!errors.length&&!outgoing.size&&checks.every(Boolean))
}
