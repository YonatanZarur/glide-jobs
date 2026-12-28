// Runs in the employer tab. Only a single, standard, same-origin final
// application form qualifies. Rebuild the review at the instant of submission.
export function inspectSubmission(url,approved=null){
 if(location.href!==url)return {error:'Posting changed. Review on site.'}
 const manual={manual:true}
 const shown=e=>e.checkVisibility({visibilityProperty:true,opacityProperty:true})&&e.getBoundingClientRect().width>0
 const buttons=[...document.querySelectorAll('button,input[type=submit]')].filter(e=>e.type==='submit'&&e.form&&!e.disabled&&shown(e)&&/^submit (?:my )?application$/i.test((e.innerText||e.value||'').trim()))
 if(buttons.length!==1)return manual
 const button=buttons[0],form=button.form
 if(form.method!=='post'||form.noValidate||button.formNoValidate||button.hasAttribute('formaction')||button.hasAttribute('formmethod')||
    new URL(form.action).origin!==location.origin||form.querySelector('iframe,[role=combobox],[role=listbox],[contenteditable=true],input[type=password],input[type=checkbox]')||
    document.querySelector('[class*="captcha" i],[data-sitekey],[aria-invalid=true]'))return manual
 const rows=[],hidden=[],seen=new Set()
 for(const e of form.elements){
   if(e.type==='hidden'){hidden.push([e.name,e.value]);continue}
   if(e.type==='submit'||e.type==='button'||e.tagName==='FIELDSET')continue
   if(e.disabled||!shown(e)||!e.validity?.valid||!['text','email','url','tel','number','date','textarea','select-one','file','radio'].includes(e.type))return manual
   let label=(e.labels?.[0]?.innerText||e.getAttribute('aria-label')||'').trim()
   let text=e.type==='select-one'?e.selectedOptions[0]?.text||'':e.value
   let value=e.value
   if(e.type==='radio'){
     if(!e.name)return manual
     if(seen.has(e.name))continue
     seen.add(e.name)
     const group=[...form.elements].filter(r=>r.name===e.name&&r.type==='radio')
     const checked=group.find(r=>r.checked)
     label=e.closest('fieldset')?.querySelector('legend')?.innerText.trim()
     if(!checked||!checked.labels?.[0])return manual
     text=checked.labels[0].innerText.trim()
     value=checked.value
   }
   if(e.type==='file'){
     if(e.files.length!==1||!/resume|résumé|\bcv\b/i.test(label))return manual
     const file=e.files[0]
     value=[file.name,file.size,file.lastModified]
     text=file.name
   }
   if(!label||/signature|consent|agree|certif|attest|social security|ssn|password|passport|tax id|bank|credit card/i.test(label))return manual
   if(!value&&(/\*|required/i.test(label)||e.required||e.getAttribute('aria-required')==='true'))return manual
   rows.push({label,name:e.name,value,text})
 }
 if(!rows.some(row=>row.value)||new Set(rows.map(r=>r.label)).size!==rows.length)return manual
 // Hidden workflow values remain in the page's isolated world.
 const snapshot={action:form.action,rows,button:button.name,submitValue:button.value}
 if(!approved){
   const ticket=crypto.randomUUID()
   globalThis.__glideFinal={ticket,form,button,hidden:JSON.stringify(hidden),snapshot:JSON.stringify(snapshot)}
   return {snapshot:{...snapshot,ticket}}
 }
 const prior=globalThis.__glideFinal
 if(!prior||prior.ticket!==approved.ticket||prior.form!==form||prior.button!==button||
    prior.hidden!==JSON.stringify(hidden)||prior.snapshot!==JSON.stringify(snapshot))return manual
 delete globalThis.__glideFinal
 HTMLFormElement.prototype.requestSubmit.call(form,button)
 return {attempted:true}
}
