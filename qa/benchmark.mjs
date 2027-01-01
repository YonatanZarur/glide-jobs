// No network. Compare identical vendor label layouts with and without adapters,
// then replay a menu that requires opening before typing.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {platforms} from '../extension/platforms/index.js'
import {observeApplication} from '../extension/watch.js'
import {inspectForm} from '../extension/form.js'
import {resolve} from '../extension/answers.js'
import {memoryKeys,record,strategy} from '../extension/memory.js'
import {fixtures,html,profile} from './platforms.mjs'
const browser=await chromium.launch({channel:'chromium'})
try{
 const page=await browser.newPage()
 let content
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:content}))
 const run=(fn,...args)=>page.evaluate(([source,args])=>eval('('+source+')')(...args),[String(fn),args])
 const measure=async adapters=>{
   const start=performance.now()
   const {platform}=await run(observeApplication,null,false,adapters)
   const scan=await run(inspectForm,page.url())
   const plan=scan.fields.map((f,index)=>resolve({...f,index},profile,[],'mock')).filter(f=>f?.value&&!f.manual)
   const answers=Object.fromEntries(plan.map(f=>[f.attributes,f.value]))
   const expected={a:profile.first,contact:profile.email,region:'US-CA'}
   for(const [k,v] of Object.entries(answers))assert.equal(v,expected[k])
   return {platform:platform.id,correct:plan.length,ms:Math.round(performance.now()-start)}
 }
 for(const [i,f] of fixtures.entries()){
   if(f.variant)continue
   content=html('/job/'+(i+1))
   await page.goto('https://board.test/job/'+i)
   // Label follows the input. No sibling, name, ID or placeholder maps to first name.
   await page.evaluate(()=>{const e=document.querySelector('[name=a]');e.parentElement.prepend(e)})
   const universal=await measure([])
   const specialized=await measure(platforms)
   assert.equal(specialized.platform,f.id)
   if(f.id!=='universal')assert.equal(specialized.correct,3)
   console.log(f.id,'fallback',universal.correct,'adapter',specialized.correct,'of 3, ms',universal.ms,specialized.ms)
 }
 content='<form><div class="field" data-automation-id=formField-school><input required aria-label="University" role=combobox aria-controls=menu><input type=hidden name=selected></div></form><div role=listbox id=menu></div>'
 const data={},store={get:async()=>data,set:async patch=>Object.assign(data,patch)}
 for(const round of ['cold','warm']){
   await page.goto('https://'+round+'.test/form')
   await page.evaluate(()=>{
     const n=document.querySelector('input')
     n.onmousedown=()=>n.dataset.open='1'
     n.oninput=()=>{
       if(!n.value||!n.dataset.open)return
       setTimeout(()=>menu.innerHTML='<div role=option data-id=U42>Brandeis University</div>',120)
     }
     menu.onclick=e=>{document.querySelector('[name=selected]').value=e.target.dataset.id;menu.innerHTML=''}
   })
   await run(observeApplication,null,false,platforms)
   const scan=await run(inspectForm,page.url())
   const f=resolve({...scan.fields[0],index:0},profile,[],'mock')
   const keys=memoryKeys(round+'.test',f.component,'school')
   f.strategy=await strategy(store,keys)
   const start=performance.now()
   let tries=0
   for(;tries<2;){
     tries++
     const {done,used}=await run(inspectForm,page.url(),[f])
     const verified=done.length&&(await run(inspectForm,page.url(),[f],null,{verify:true})).done.length
     await record(store,keys,used[0],!!verified)
     if(verified)break
   }
   assert.equal(await page.inputValue('[name=selected]'),'U42')
   assert.equal(tries,round==='cold'?2:1)
   console.log(round,tries,'attempts',Math.round(performance.now()-start),'ms')
 }
 assert.ok(!JSON.stringify(data).includes(profile.school))
 content='<iframe srcdoc="<div data-automation-id=formField-school><input aria-label=University></div>"></iframe>'
 await page.goto('https://careers.test/path')
 assert.equal((await run(observeApplication,null,false,platforms)).platform.id,'workday')
 await page.evaluate(()=>{history.pushState({},'','/new');document.body.innerHTML='<div class=application-field><span class=application-label>Last name</span></div>'})
 assert.equal((await run(observeApplication,null,false,platforms)).platform.id,'lever')
 content='<div role=combobox aria-label="Ask Me Something">Ask Me Something</div><button>Apply</button>'
 await page.goto('https://careers.oraclecloud.com/CandidateExperience/job/123')
 await run(observeApplication,null,false,platforms)
 assert.equal((await run(inspectForm,page.url())).fields.length,0)
 console.log('PASS embedded and redirected platform recognition, ignored chat widget')
}finally{await browser.close()}
