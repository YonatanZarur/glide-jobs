// Runs in the employer tab. Only a single, standard, same-origin final
// application form qualifies. Rebuild the review at the instant of submission.
export function inspectSubmission(url,approved=null,reviewStep=false){
 if(location.href!==url)return {error:'Posting changed. Review on site.'}
 const manual={manual:true}
 if(globalThis.__glideGate?.().blocked)return manual
 const shown=e=>e.checkVisibility({visibilityProperty:true,opacityProperty:true})&&e.getBoundingClientRect().width>0
 const frames=document.body?[...document.querySelectorAll('iframe')].filter(n=>shown(n)&&n.contentDocument?.location.origin===location.origin&&n.contentDocument.querySelector('form')):[]
 if(frames.length>1||frames.length&&document.querySelector('form'))return manual
 const doc=frames[0]?.contentDocument||document
 const buttons=[...doc.querySelectorAll('button,input[type=submit]')].filter(e=>e.type==='submit'&&e.form&&!e.disabled&&shown(e)&&/^submit (?:my )?application$/i.test((e.innerText||e.value||'').trim()))
 if(buttons.length!==1)return manual
 const button=buttons[0],form=button.form
 const agreement=/\bby (?:clicking|selecting|continuing|submitting|pressing)[^.]{0,180}\b(agree|consent|acknowledge|certify|authorize|attest)\b/i
 // Only the site's own visible submit action. Active verification always pauses.
 const verification=doc.body&&[...doc.querySelectorAll('[data-sitekey],iframe[src*="captcha" i],.g-recaptcha')].some(e=>shown(e)&&e.getBoundingClientRect().height>0&&!e.closest('.grecaptcha-badge'))
 if(doc.querySelector('[aria-busy=true],form progress:not([value])')||verification||agreement.test(doc.body?.innerText||'')||form.method!=='post'||form.noValidate||button.formNoValidate||button.hasAttribute('formaction')||button.hasAttribute('formmethod')||
    new URL(form.action).origin!==location.origin||form.querySelector('iframe,[role=combobox]:not(input),[role=listbox]:not([hidden]),[contenteditable=true],input[type=password]')||
    doc.querySelector('[aria-invalid=true]')||doc.body&&[...doc.querySelectorAll('[role=alert],.field-error,.validation-error')].some(e=>shown(e)&&e.innerText.trim()))return manual
 const rows=[],hidden=[],seen=new Set()
 for(const e of form.elements){
   if(e.type==='hidden'){hidden.push([e.name,e.value]);continue}
   if(e.type==='button'&&e.getAttribute('aria-haspopup')==='listbox'){
     const label=e.labels?.[0]?.innerText||e.getAttribute('aria-label')
     const text=e.innerText.trim()
     if(!label||!text||/select|choose/i.test(text)||e.getAttribute('aria-expanded')==='true'||!shown(e)||!e.getAttribute('aria-controls')||!doc.getElementById(e.getAttribute('aria-controls'))?.hidden||!/^(degree|state|country|major|school|university)[ *]*$/i.test(label))return manual
     rows.push({label,name:e.name,value:text,text})
     continue
   }
   if(e.type==='submit'||e.type==='button'||e.tagName==='FIELDSET')continue
   if(e.disabled||!shown(e)&&!(e.type==='file'&&e.labels?.[0]&&shown(e.labels[0]))||!e.validity?.valid||!['text','email','url','tel','number','date','month','textarea','select-one','select-multiple','checkbox','file','radio'].includes(e.type))return manual
   let label=(e.labels?.[0]?.innerText||e.getAttribute('aria-label')||'').trim()
   let text=e.type==='select-one'?e.selectedOptions[0]?.text||'':e.value
   let value=e.value
   if(e.type==='checkbox'){
     if(!e.checked||!/^i am (?:currently )?enrolled[*. ]*$/i.test(label))return manual
     text='Yes'
   }
   if(e.type==='select-multiple'){
     value=[...e.selectedOptions].map(o=>o.value).join('\n')
     text=[...e.selectedOptions].map(o=>o.text).join(', ')
   }
   if(e.getAttribute('role')==='combobox'){
     const group=e.closest('[data-automation-id^="formField-"],.select__control,[class*="-control"]')
     const choice=group?.querySelector('.select__single-value,[class*="-singleValue"],[data-automation-id=selectedItem]')?.innerText.trim()
     if(e.getAttribute('aria-expanded')==='true'||!choice&&!group?.querySelector('input[type=hidden]')?.value&&(value||e.required||/\*/.test(label)))return manual
     if(choice){text=choice;value=choice}
   }
   if(e.type==='radio'){
     if(!e.name)return manual
     if(seen.has(e.name))continue
     seen.add(e.name)
     const group=[...form.elements].filter(r=>r.name===e.name&&r.type==='radio')
     const checked=group.find(r=>r.checked)
     label=e.closest('fieldset')?.querySelector('legend')?.innerText.trim()||e.closest('[role=radiogroup],[role=group][aria-label]')?.getAttribute('aria-label')
     if(!checked||!checked.labels?.[0])return manual
     text=checked.labels[0].innerText.trim()
     value=checked.value
   }
   if(e.type==='file'){
     if(!e.files.length&&!e.required&&!/\*|required/i.test(label))continue
     if(e.files.length!==1||!/resume|résumé|\bcv\b|cover letter|transcript/i.test(label))return manual
     const file=e.files[0]
     value=[file.name,file.size,file.lastModified]
     text=file.name
   }
   if(!label||/signature|consent|agree|certif|attest|social security|ssn|password|passport|tax id|bank|credit card/i.test(label))return manual
   if(!value&&(/\*|required/i.test(label)||e.required||e.getAttribute('aria-required')==='true'))return manual
   rows.push({label,name:e.name,value,text})
 }
 if(!rows.length&&reviewStep){
   const heading=[...doc.querySelectorAll('h1,h2,[aria-current=step]')].find(h=>shown(h)&&/^(?:review(?: (?:your )?application)?|final review)$/i.test(h.innerText.trim()))
   const summary=form.querySelector('[data-automation-id=reviewSection],dl,[aria-label="Application summary"]')
   if(!heading||!summary||!shown(summary)||!summary.innerText.trim()||form.querySelector('input:not([type=hidden],[type=submit]),select,textarea'))return manual
   rows.push({label:'Application summary',text:summary.innerText,value:summary.innerText})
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
 if(button.click)button.click()
 else HTMLFormElement.prototype.requestSubmit.call(form,button)
 return {attempted:true}
}
