import {chromium} from 'playwright'
import {inspectForm} from '../extension/form.js'
import {navigation} from '../extension/navigate.js'
import {resolve} from '../extension/answers.js'
const browser=await chromium.launch({channel:'chromium'})
try{
 const page=await browser.newPage()
 await page.route('https://jobs.test/**',r=>r.fulfill({contentType:'text/html',body:`<h2>Education</h2><form>
 <div class=field><input aria-label="University" role=combobox aria-controls=list required><input type=hidden id=schoolId></div>
 <input aria-label="Degree" role=combobox aria-controls=degrees required>
 <button type=submit>Save and Continue</button></form><div id=list role=listbox></div><div id=degrees role=listbox></div>
 <script>window.trace=[]
 document.oninput=e=>{
 const n=e.target,l=n.getAttribute('aria-label'),box=l==='University'?list:degrees
 trace.push([l,n.value,Math.round(performance.now())])
 if(!n.value)return
 setTimeout(()=>{if(!n.value)return
 box.innerHTML='<div role=option data-value="42">'+n.value+'</div>'
 box.onclick=()=>{if(box===list)schoolId.value='42';box.innerHTML=''}
 },box===list?3000:100)
 }</script>`}))
 await page.goto('https://jobs.test/job')
 const run=(fn,...args)=>page.evaluate(([source,args])=>eval('('+source+')')(...args),[String(fn),[page.url(),...args]])
 console.log(await run(navigation,'next'))
 for(let i=0;i<2;i++){
 const {fields}=await run(inspectForm)
 const plan=fields.map((f,index)=>resolve({...f,index},{school:'Brandeis University',degree:'Bachelor of Science'},[],'test'))
 if(plan.length)console.log(await run(inspectForm,plan))
 }
 console.log(await page.evaluate(()=>[trace,schoolId.value]))
 await page.evaluate(()=>document.body.innerHTML='<h2>Application Questions</h2><input aria-label="First name" value="Jamie"><button>Advance section</button>')
 console.log(await run(navigation,'next'))
}finally{await browser.close()}
