import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {inspectForm} from '../extension/form.js'
import {followSteps} from '../extension/steps.js'
import {navigation} from '../extension/navigate.js'
import {lookupOptions} from '../extension/choices.js'
import {resolve} from '../extension/answers.js'
import {profile} from './regression.mjs'
const browser=await chromium.launch({channel:'chromium'})
try{
 const page=await browser.newPage()
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<main></main>'}))
 await page.goto('https://jobs.test/apply')
 const run=(fn,...args)=>page.evaluate(([source,args])=>eval('('+source+')')(...args),[String(fn),[page.url(),...args]])
 for(const kind of ['keyboard','virtual','react','invalid','unregistered','wrong','cancel']){
   await page.reload()
   await page.evaluate(kind=>{
     document.body.innerHTML='<div class="field"><input required aria-label="University" role=combobox aria-controls=portal><input type=hidden id=model></div><div role=listbox id=portal style="height:42px;overflow:auto"></div>'
     const n=document.querySelector('input')
     const reveal=()=>portal.innerHTML='<div id=target role=option data-id=U42>Brandeis University</div>'
     const register=()=>{
       if(kind==='unregistered'){n.ariaExpanded='false';portal.replaceChildren();return}
       model.value=kind==='wrong'?'bad':'U42'
       n.setAttribute('aria-expanded','false')
       portal.innerHTML=''
       if(kind==='react'||kind==='invalid'){
         if(kind==='react')n.required=false
         n.value=''
         n.insertAdjacentHTML('beforebegin','<span class="css-singleValue">Brandeis University</span>')
       }
     }
     if(kind==='unregistered')model.remove()
     n.oninput=()=>{
       if(!n.value)return
       n.setAttribute('aria-expanded','true')
       if(kind==='virtual'){
         portal.innerHTML='<div role=option style="height:500px">Other</div>'
         portal.onscroll=reveal
       }else setTimeout(reveal,200)
       if(kind==='cancel')setTimeout(()=>window.__glideOwner=null,80)
     }
     window.__glideOwner='test'
     if(kind==='keyboard')n.onkeydown=e=>{
       if(!document.getElementById('target'))return
       if(e.key==='ArrowDown')n.setAttribute('aria-activedescendant','target')
       if(e.key==='Enter'&&n.getAttribute('aria-activedescendant')==='target')register()
     }
     else portal.onclick=register
   },kind)
   const {fields:[f]}=await run(inspectForm)
   const plan=[resolve({...f,index:0},profile,[],'test')]
   let result=await run(inspectForm,plan,null,{channel:'test'})
   if(kind==='keyboard'&&!result.done.length)result=await run(inspectForm,plan,null,{channel:'test'})
   if(!result.done.length&&kind==='keyboard')console.log(plan,result,await page.evaluate(()=>[document.body.innerHTML,document.querySelector('input').value,window.__glideSelections?.attempts.size]))
   if(kind==='unregistered'){
     assert.deepEqual(result.done,[])
     assert.equal(await page.inputValue('[role=combobox]'),'')
   }else if(['cancel','wrong'].includes(kind)){
     assert.deepEqual(result.done,[])
     if(kind==='cancel')assert.equal(await page.inputValue('#model'),'')
     else assert.ok((await run(inspectForm)).issues.length)
   }else{
     assert.deepEqual(result.done,[0],kind)
     assert.deepEqual((await run(inspectForm,plan,null,{verify:true})).done,kind==='invalid'?[]:[0])
     if(kind==='invalid')assert.equal(await page.locator('[role=combobox]').evaluate(n=>n.validity.valueMissing),true)
     assert.equal(await page.inputValue('#model'),'U42')
   }
   console.log('PASS',kind)
 }
 await page.reload()
 await page.reload()
 await page.setContent('<form><div class=select__control><input role=combobox aria-label="Phone country" aria-expanded=false></div><input type=tel aria-label="Phone"></form>')
 const phoneFields=(await run(inspectForm)).fields.map((f,index)=>{
   const kind=index?'phone':'phoneCountry',value=index?'2025550147':'United States'
   return {...f,index,kind,value,alternatives:lookupOptions(value,kind,{})}
 })
 assert.equal(phoneFields.length,2)
 await page.evaluate(()=>{
   document.querySelector('[role=combobox]').insertAdjacentHTML('beforebegin','<span class=select__single-value><i class="iti__flag iti__us"></i>+1</span>')
   document.querySelector('input[type=tel]').value='(202) 555-0147'
 })
 const phoneCheck=async()=> (await run(inspectForm,phoneFields,null,{verify:true})).done
 assert.deepEqual(await phoneCheck(),[0,1])
 await page.evaluate(()=>document.querySelector('i').className='iti__flag iti__ca')
 assert.deepEqual(await phoneCheck(),[1])
 await page.evaluate(()=>{
   document.querySelector('i').remove()
   document.querySelector('input[type=tel]').value='(202) 555-0148'
 })
 assert.deepEqual(await phoneCheck(),[])
 console.log('PASS formatted phone, country flag, ambiguous dial code and changed digit')
 for(const variant of ['browse','search','dead','foreign']){
   await page.reload()
   await page.setContent('<form><div><div class="select__control"><input role=combobox aria-label="Degree" aria-required=true aria-controls=old aria-expanded=false></div><input type=hidden name=degree></div><button>Submit</button></form>')
   await page.evaluate(variant=>{
     const field=document.querySelector('[role=combobox]'),control=field.parentElement
     window.results={queries:[],opens:0,submits:0}
     document.onsubmit=e=>{e.preventDefault();results.submits++}
     function mount(){
       if(variant==='dead'||document.querySelector('#fresh'))return
       const list=document.createElement('div')
       list.id='fresh';list.role='listbox'
       list.innerHTML='<div role=option data-value=ba>Bachelor of Arts</div><div role=option data-value=bs>Bachelor’s Degree</div>'
       document.body.append(list)
       if(variant==='foreign')document.body.insertAdjacentHTML('beforeend','<input aria-controls=fresh>')
       list.onclick=e=>{
         const chip=document.createElement('span')
         chip.className='select__single-value';chip.textContent=e.target.textContent
         field.before(chip);field.value='';field.ariaExpanded='false'
         document.forms[0].elements.degree.value=e.target.dataset.value
         list.remove()
       }
     }
     control.onpointerdown=e=>{
       if(e.target!==control||variant==='dead')return
       results.opens++;field.ariaExpanded='true'
       if(variant!=='search')setTimeout(mount,45)
     }
     field.oninput=e=>{
       if(!field.value)return
       results.queries.push(field.value)
       if(variant==='search'&&results.opens&&e.inputType==='insertText')setTimeout(mount,110)
     }
     field.onblur=()=>{field.ariaExpanded='false';field.value='';document.querySelector('#fresh')?.remove()}
   },variant)
   const {fields:[field]}=await run(inspectForm)
   const value='Bachelor of Science'
   const plan=[{...field,index:0,value,kind:'degree',alternatives:lookupOptions(value,'degree',{})}]
   const start=Date.now()
   const result=await run(inspectForm,plan,null,{trace:true})
   const expected=['browse','search'].includes(variant)?[0]:[]
   assert.deepEqual(result.done,expected,JSON.stringify(result))
   if(variant==='dead'){
     assert.deepEqual((await run(inspectForm,plan)).done,[])
     assert.ok(Date.now()-start<3100,'dead menu blocked independent fields')
   }
   await page.getByRole('button').focus()
   assert.deepEqual((await run(inspectForm,plan,null,{verify:true})).done,expected)
   const data=await page.evaluate(()=>({...results,saved:new FormData(document.forms[0]).get('degree')}))
   assert.equal(data.saved,expected.length?'bs':'')
   assert.equal(data.submits,0)
   if(expected.length)assert.deepEqual(data.queries,variant==='search'?[value]:[])
   console.log('PASS menu',variant,Date.now()-start,'ms')
 }
 await page.reload()
 await page.setContent('<div class=field><button aria-controls=picker aria-haspopup=listbox aria-required=true aria-label=State type=button>Select</button><input type=hidden name=state></div>')
 await page.evaluate(()=>{
   const b=document.querySelector('button')
   b.onclick=()=>{
     const panel=document.querySelector('#picker')
     if(panel){panel.remove();b.ariaExpanded='false';return}
     b.ariaExpanded='true'
     const list=document.createElement('div')
     list.id='picker';list.role='listbox';list.innerHTML='<input type=search>'
     document.body.append(list)
     list.oninput=e=>{if(e.target.value==='California')setTimeout(()=>{
       list.insertAdjacentHTML('beforeend','<div role=option data-value=CA>California</div>')
       list.querySelector('[role=option]').onclick=()=>{document.querySelector('[name=state]').value='CA';b.textContent='California';b.click()}
     },320)}
   }
 })
 const queries=[{label:'State',context:'',ordinal:0,value:'California'}]
 const portal=await run(inspectForm,null,null,{queries})
 const action=[resolve({...portal.fields[0],index:0},profile,[],'mock')]
 assert.deepEqual((await run(inspectForm,action)).done,[0])
 assert.equal(await page.inputValue('[name=state]'),'CA')
 assert.deepEqual((await run(inspectForm,action,null,{verify:true})).done,[0])
 console.log('PASS search field inside a delayed portal')
 for(const label of ['Continue','Save & Continue','Next Step','Review','Proceed','Continue Application']){
   await page.setContent('<form><input value="Jamie"><button type=submit>'+label+'</button></form>')
   assert.ok((await run(navigation,'next')).signature,label)
 }
 for(const html of ['<button aria-label="Submit application">Next</button>','<form action="/submit"><input><button>Continue</button></form>','<button>Save & Submit</button>','<button>Submit Application</button>']){
   await page.setContent('<input>'+html)
   assert.ok(!(await run(navigation,'next')).signature)
 }
 assert.deepEqual(errors,[])
 console.log('PASS navigation labels and contradictory actions')
 // A SPA can retain existing fields while appending the next section.
 for(const [label,ms] of [['Next',5300],['Continue to next step',150],['Review application',200],['Submit Application',50]]){
   await page.reload()
   await page.setContent('<label>First name<input value="Sample"></label><button type=button>'+label+'</button>')
   await page.evaluate(ms=>{
     window.events=[]
     window.chrome.runtime={sendMessage:async event=>events.push(event.kind)}
     document.querySelector('button').onclick=()=>setTimeout(()=>document.body.insertAdjacentHTML('beforeend','<label>Email<input required></label>'),ms)
   },ms)
   await run(followSteps,'synthetic','individual')
   await page.getByRole('button',{name:label}).click()
   await page.waitForTimeout(ms+850)
   assert.deepEqual(await page.evaluate(()=>window.events),label==='Submit Application'?[]:['step'],label)
 }
 console.log('PASS delayed or appended SPA sections, submit ignored')
}finally{await browser.close()}
