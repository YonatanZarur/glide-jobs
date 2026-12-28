import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {inspectForm} from '../extension/form.js'
import {navigation} from '../extension/navigate.js'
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
 for(const kind of ['keyboard','virtual','react','wrong','cancel']){
   await page.reload()
   await page.evaluate(kind=>{
     document.body.innerHTML='<div class="field"><input required aria-label="University" role=combobox aria-controls=portal><input type=hidden id=model></div><div role=listbox id=portal style="height:42px;overflow:auto"></div>'
     const n=document.querySelector('input')
     const reveal=()=>portal.innerHTML='<div id=target role=option data-id=U42>Brandeis University</div>'
     const register=()=>{
       model.value=kind==='wrong'?'bad':'U42'
       n.setAttribute('aria-expanded','false')
       portal.innerHTML=''
       if(kind==='react'){
         n.value=''
         n.insertAdjacentHTML('beforebegin','<span class="css-singleValue">Brandeis University</span>')
       }
     }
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
   if(['cancel','wrong'].includes(kind)){
     assert.deepEqual(result.done,[])
     if(kind==='cancel')assert.equal(await page.inputValue('#model'),'')
     else assert.ok((await run(inspectForm)).issues.length)
   }else{
     assert.deepEqual(result.done,[0],kind)
     assert.deepEqual((await run(inspectForm,plan,null,{verify:true})).done,[0])
     assert.equal(await page.inputValue('#model'),'U42')
   }
   console.log('PASS',kind)
 }
 await page.reload()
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
}finally{await browser.close()}
