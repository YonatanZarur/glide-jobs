// Browser regression cases. All pages live on the two isolated fixture servers.
import assert from 'node:assert/strict'
import {profile,fixtures as source} from './diagnose.mjs'
export {profile}
export const moreFixtures=[]
const input=(q,more='')=>'<input required aria-label="'+q+'" '+more+'>'
const end='<button type=submit>Submit Application</button>'
const address=(street)=>input('Address 1')+input('City')+input('State')+input('Zip Code','onchange="document.querySelector(\'dialog\').showModal()"')+
 `<dialog aria-label="Verify address"><h2>Suggested address</h2>
 <button type=button role=option onclick="document.body.dataset.wrong=1">88 Wrong street, Oakland, CA 94601</button>
 <button type=button role=option onclick="document.body.dataset.resolved=1;this.parentElement.close()">${street}, Oakland, CA 94601</button></dialog>`+end
export const fixtures=[
 source[1],
 '<h2>Review your application</h2>'+input('First name')+'<button type=button onclick="document.body.dataset.wrong=1">Continue</button>',
 input('Email')+'<button type=button data-action="sendApplication" onclick="document.body.dataset.wrong=1">Review</button>',
 input('First name')+'<button type=button onclick="this.parentElement.innerHTML=document.querySelector(\'template\').innerHTML">Continue</button><template>'+input('Your primary area of academic focus')+input('Town where you currently reside')+input('Best telephone number to reach you')+end+'</template>',
 input('Expected graduation date','readonly aria-haspopup=dialog aria-controls=cal onclick="cal.showModal()"')+
 '<dialog id=cal aria-label="Calendar"><div role=grid><button type=button data-date=2027-05-17 onclick="document.body.dataset.wrong=1">17</button><button type=button data-date=2028-05-17 onclick="document.querySelector(\'input\').value=this.dataset.date;cal.close()">17</button></div></dialog>'+end,
 address(profile.address),address('81 Mock Street'),
 input('Email')+'<select aria-label="State" required><option value="">Select</option><option value="wrong">Arizona</option></select>'+end,
 '<div role=dialog><h2>Additional information</h2>'+input('Last name')+'<button type=button aria-label="Submit application" onclick="document.body.dataset.wrong=1">Done</button></div>'+end,
 '<div class=field><input required role=combobox aria-label="Degree" aria-controls=degrees><input type=hidden name=degree></div><div role=listbox id=degrees></div>'+
 `<script>const el=document.querySelector('input');el.oninput=()=>{if(el.value)degrees.innerHTML='<div role=option data-id="degree1">B.S.</div><div role=option data-id="degree2">Bachelor’s Degree</div>'}
 degrees.onclick=event=>{el.value=event.target.innerText;document.getElementsByName('degree')[0].value=event.target.dataset.id;degrees.innerHTML=''}</script>`+end
]
export function html(url){
 const i=Number(url.split('/').pop())
 return fixtures[i-1]?'<!doctype html><form method=post class=application--form>'+fixtures[i-1]+(i===1?end:'')+'</form>':''
}
export async function verify({ctx,page,errors,outgoing}){
 // A developer-mode update invalidates injected listeners in the already-open dashboard.
 if(process.argv.includes('--reload')){
   const settings=await ctx.newPage()
   await settings.goto('chrome://extensions/')
   const item=settings.locator('extensions-item').filter({hasText:'Glide Autofill'})
   const dev=settings.locator('extensions-toolbar #devMode')
   if(!await dev.evaluate(n=>n.checked))await dev.click()
   await item.locator('#dev-reload-button').click()
   await settings.waitForTimeout(1200)
   await settings.close()
 }
 await page.fill('[name=q]','Fixture')
 await page.click('[data-act=pickall]')
 await page.getByText('10 selected',{exact:true}).waitFor()
 await page.selectOption('#parallel','6')
 const opened=ctx.waitForEvent('page',{timeout:18000})
 await page.click('[data-act=batch]')
 const q=await opened
 await q.waitForURL(/batch\.html/)
 q.on('pageerror',e=>errors.push(e.message))
 if(process.argv.includes('--pristine'))await q.getByRole('button',{name:'Allow site access and fill'}).click({timeout:20000})
 const card=i=>q.locator('article').filter({hasText:'Fixture Internship '+i+' ·'})
 const tab=i=>ctx.pages().find(p=>p.url().endsWith('/job/'+i))
 await q.waitForFunction(()=>document.querySelectorAll('article:is([data-state=READY_FOR_REVIEW],[data-state=NEEDS_USER_INPUT],[data-state=ERROR])').length===10,null,{timeout:45000}).catch(()=>{})
 assert.equal(await card(1).getAttribute('data-state'),'READY_FOR_REVIEW')
 assert.equal(await tab(1).inputValue('[name=school]'),'m1')
 // Simulate a late React rerender that clears the backing value but leaves the chip.
 await tab(1).evaluate(()=>document.querySelector('[name=school]').value='')
 await card(1).locator('.status').filter({hasText:'Waiting for Information'}).waitFor({timeout:4000}).catch(()=>{})
 const checks=[]
 for(let i=1;i<=10;i++){
   const p=tab(i)
   const status=await card(i).getAttribute('data-state')
   const ready=[4,5,6,10].includes(i)
   const result=await p.evaluate(()=>({data:[...document.querySelectorAll('input')].map(e=>e.value),...document.body.dataset}))
   const ok=status===(ready?'READY_FOR_REVIEW':'NEEDS_USER_INPUT')&&!result.wrong&&(
     i===4?result.data.join('|')===[profile.major,profile.city,profile.phone].join('|'):
     i===5?result.data[0]===profile.gradDate:
     i===6?!!result.resolved:
     i===7?!result.resolved:
     i===8?(await card(i).innerText()).includes('Glide knows this answer'):
     i===10?result.data[1]==='degree1':true)
   checks.push(!!ok)
   console.log(i,!!ok,status,result)
 }
 // Unrelated DOM churn must not starve validation and updated summary checks.
 await tab(4).evaluate(()=>{
   const noise=document.createElement('span')
   document.body.append(noise)
   window.tick=setInterval(()=>noise.textContent=Date.now(),60)
   document.querySelector('input').setAttribute('aria-invalid','true')
 })
 try{
   await card(4).locator('.status').filter({hasText:'Waiting for Information'}).waitFor({timeout:3500})
   assert.equal(await card(4).getAttribute('data-state'),'NEEDS_USER_INPUT')
   await tab(4).evaluate(()=>document.querySelector('input').removeAttribute('aria-invalid'))
   await card(4).locator('.status').filter({hasText:'Ready for Review'}).waitFor({timeout:3500})
 }finally{await tab(4).evaluate(()=>clearInterval(window.tick))}
 console.log('passed',checks.filter(Boolean).length,'of 10',errors,[...outgoing])
 assert.ok(checks.every(Boolean)&&!errors.length&&!outgoing.size)
}
