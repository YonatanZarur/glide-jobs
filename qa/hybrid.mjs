import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {profile as base} from './regression.mjs'
export const profile={...base,skills:'CAD, Python',enrolled:'Yes',employment:[{employer:'Mock',state:'Ontario',country:'Canada'}],
 currentLocation:'Denver, CO',preferredJobLocation:'Austin, TX or Boston, MA'}
export const moreFixtures=[]
const select=(name,opts,label='State')=>'<select required aria-label="'+label+'" name="'+name+'"><option value="-1">Select your state</option>'+opts.map(s=>'<option>'+s+'</option>').join('')+'</select>'
const expected=[['CA'],['brandeis'],['CA - California'],['CA'],['cad','python'],['California, United States','MA','CA-ON'],['USA','CA','Oakland'],['CA',profile.email],['Brandeis University','Yes','Yes','Engineering Sciences','Bachelor'],['']]
export const fixtures=[
 ...['material','react','vue','angular','multi'].map(kind=>'<div id=root class=field data-kind="'+kind+'"></div><script src="/components.js"></script>'),
 '<fieldset><legend>Home address</legend>'+select('home',['MA','California, United States'])+'</fieldset><fieldset><legend>Education</legend>'+select('school',['CA','MA'])+'</fieldset><fieldset><legend>Employment</legend>'+select('work',['CA','CA-ON'])+'</fieldset>',
 '<select required name=country aria-label=Country><option value="">Choose</option><option>USA</option></select><select required name=state aria-label=State disabled><option value="">Select</option></select><input required aria-label=City name=city disabled><script>const {country,state,city}=document.forms[0].elements;country.onchange=()=>{state.disabled=false;setTimeout(()=>state.add(new Option("CA","CA")),1450)};state.onchange=()=>city.disabled=false</script>',
 '<div class=field><input required role=combobox aria-controls=list aria-label=State id=region><input type=hidden name=state></div><div id=list role=listbox></div><input required name=email aria-label=Email type=email><script>region.oninput=e=>{if(!document.forms[0].elements.email.value)throw Error("Contact field blocked by menu");const copy=e.target.cloneNode();copy.value=e.target.value;e.target.replaceWith(copy);setTimeout(()=>list.innerHTML=\'<div role=option data-value=CA>California (CA)</div>\',400);list.onclick=()=>{copy.value="CA";document.forms[0].elements.state.value="CA";list.innerHTML=""}}</script>',
 '<input name=school required aria-label="Where are you currently attending university?">'+select('stem',['Yes','No'],'Are you pursuing a STEM degree?')+select('python',['No','Yes'],'Do you have experience with Python?')+select('major',['Engineering Sciences','Other'],'Major')+select('degree',['Bachelor','Master'],'Degree'),
 '<div class=field><div role=combobox aria-required=true aria-label=State tabindex=0>California</div><input name=state type=hidden></div>'
]
export function html(url){
 const content=fixtures[Number(url.split('/').pop())-1]
 return content?'<!doctype html><form method=post class=application--form>'+content+'<button type=submit>Submit Application</button></form>':''
}
export async function verify({ctx,page,errors,outgoing,worker,api,listings}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'glide-evidence-'))
 console.log('Synthetic evidence',dir)
 await worker.evaluate(()=>chrome.storage.local.set({glideDebug:true}))
 await ctx.tracing.start({screenshots:true,snapshots:true})
 await page.fill('[name=q]','Fixture')
 await page.click('[data-act=pickall]')
 await page.getByText('10 selected',{exact:true}).waitFor()
 await page.selectOption('#parallel','6')
 const opened=ctx.waitForEvent('page')
 await page.click('[data-act=batch]')
 const q=await opened
 await q.waitForURL(/batch\.html/)
 await q.waitForFunction(()=>document.querySelectorAll('article:is([data-state=READY_FOR_REVIEW],[data-state=NEEDS_USER_INPUT],[data-state=ERROR])').length===10,null,{timeout:50000}).catch(()=>{})
 await q.waitForTimeout(1200)
 const checks=[]
 for(let i=1;i<=10;i++){
   const p=ctx.pages().find(p=>p.url().endsWith('/job/'+i))
   const card=q.locator('article').filter({hasText:'Fixture Internship '+i+' ·'})
   const state=await card.getAttribute('data-state')
   const result=await p.evaluate(()=>({values:[...new FormData(document.forms[0]).values()],valid:document.forms[0].checkValidity()}))
   const ok=state===(i===10?'NEEDS_USER_INPUT':'READY_FOR_REVIEW')&&(i===10||result.valid)&&JSON.stringify(result.values)===JSON.stringify(expected[i-1])
   checks.push(ok)
   console.log(i,ok,state,result,...ok?[]:[(await card.innerText()).slice(0,220)])
   fs.writeFileSync(dir+'/'+i+'.html',await p.content())
   await p.screenshot({path:dir+'/'+i+'.png'})
 }
 // A late location question must reopen review, without guessing between
 // preferences or blocking the two other fields on the same page.
 const tab=ctx.pages().find(p=>p.url().endsWith('/job/6'))
 const options=['CA','TX','MA','CO']
 const extra=select('preferred',options,'Preferred work state')+
   select('residence',options,'State of current residence')+
   select('university',options,'In what state is your school located?')
 await tab.evaluate(html=>document.forms[0].insertAdjacentHTML('beforeend',html),extra)
 await q.locator('article[data-state=NEEDS_USER_INPUT]').filter({hasText:'Fixture Internship 6 ·'}).waitFor({timeout:20000})
 const values=await tab.evaluate(()=>[...new FormData(document.forms[0]).values()])
 assert.deepEqual(values,[...expected[5],'-1','CO','MA'])
 console.log('PASS late location questions, ambiguous preference held',values)
 const records=(await api('me')).records
 const usage=listings.map(j=>records.find(r=>r.id===j.id)?.usage||{localCalls:0,localInput:0})
 console.log('Local model runs and tokens',usage.map(u=>[u.localCalls,u.localInput]))
 await q.locator('summary').filter({hasText:'Diagnostics'}).first().click()
 await q.getByText('Show live menu answers on this device',{exact:true}).click()
 await q.getByText(/VERIFIED.*state|state.*VERIFIED/i).first().waitFor()
 await q.screenshot({path:dir+'/diagnostics.png'})
 const {events}=await worker.evaluate(()=>chrome.storage.local.get('events'))
 fs.writeFileSync(dir+'/events.json',JSON.stringify(events,null,2))
 await ctx.tracing.stop({path:dir+'/trace.zip'})
 console.log('passed',checks.filter(Boolean).length,'/10',errors,[...outgoing])
 assert.equal(errors.length+outgoing.size,0)
 assert.ok(usage.every((u,i)=>i===8?u.localCalls>0&&u.localInput>0:u.localCalls===0))
 assert.doesNotMatch(JSON.stringify(events),/Brandeis|Jamie|Oakland|AcmeSecret|PrivateTestKey|example\.test|https?:|\.pdf/i)
 assert.ok(checks.every(Boolean))
}
