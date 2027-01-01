// Runs in the isolated world. Reinspect the destination and form immediately before clicking.
export function navigation(url,mode='inspect',expected=''){
 if(location.href!==url)return {blocked:'Page changed'}
 const visible=e=>!!e&&!e.closest('[hidden],[inert],[aria-hidden=true]')&&e.checkVisibility({visibilityProperty:true,opacityProperty:true})&&e.getBoundingClientRect().width>1&&e.getBoundingClientRect().height>0
 const adapter=globalThis.__glideAdapter||{}
 const combine=(...s)=>s.filter(Boolean).join(',')
 const gate=globalThis.__glideGate?.()
 if(gate?.blocked)return {blocked:'Resolve the active dialog on site.'}
 if(gate?.login)return {blocked:'Sign in or verify on site'}
 const frames=[...document.querySelectorAll('iframe')].filter(n=>visible(n)&&n.contentDocument?.location.origin===location.origin)
 const docs=gate?.roots||[document,...frames.map(e=>e.contentDocument)]
 if(!gate)for(const root of docs)for(const n of root.querySelectorAll('*'))if(n.shadowRoot)docs.push(n.shadowRoot)
 const all=s=>docs.flatMap(doc=>[...doc.querySelectorAll(s)].filter(n=>visible(n)&&!gate?.skip(n)))
 const clean=s=>String(s||'').replace(/[\ue000-\uf8ff›»→]/g,'').replace(/\s+/g,' ').trim()
 const caption=e=>clean(e.innerText||e.value||e.getAttribute('aria-label')||e.title)
 const buttons=all('a[href],button,[role=button],input[type=submit],input[type=button]').filter(e=>(!e.closest('footer')||e.closest('form')||adapter.next&&e.matches(adapter.next))&&!e.closest('[role=menu],[role=listbox],aside,form[role=search]'))
 const receipt=all(combine('h1,h2,h3,[role=status],[data-automation-id=confirmationMessage]',adapter.receipt)).some(e=>/^(?:thank you for (?:your application|applying)|(?:your )?application (?:has been |was )?(?:successfully )?(?:submitted|received)|we (?:have )?received your application)(?:[.!\s]|$)/i.test(caption(e)))
 if(receipt||mode==='receipt')return {receipt}
 if(!gate&&all('input[type=password],input[autocomplete=one-time-code],iframe[src*="captcha" i],.g-recaptcha,[data-sitekey]').some(e=>!e.closest('.grecaptcha-badge')))return {blocked:'Sign in or verify on site'}
 const error=all(combine('[aria-invalid=true],[role=alert],.field-error,.validation-error,[data-automation-id=inputError]',adapter.error)).find(e=>e.getAttribute('aria-invalid')==='true'||caption(e))
 const controls=all('input:not([type=hidden],[type=submit],[type=button]),select,textarea,[role=combobox],button[aria-haspopup=listbox],button[data-automation-id=selectWidget]').filter(e=>!e.closest('nav,footer,[role=search],form[role=search]')&&!e.disabled)
 const menuLinks=all('[role=menuitem],.dropdown-menu a,[role=menu] a').filter(e=>/^(apply now|apply manually|apply for this (job|position)|apply with resume)$/i.test(caption(e))&&!e.closest('form'))
 const apply=buttons.filter(e=>/^(?:apply(?: now| manually| for this (?:job|position|role))?|start (?:my |your )?application|begin(?: application)?|i['’]m interested)$/i.test(caption(e))&&!e.form&&!e.closest('form'))
 const next=buttons.filter(e=>!/submit|finish|finalize|consent|accept|agree|certif/i.test(e.getAttribute('aria-label')||'')&&/^(?:next(?: step| page| section)?|go to (?:the )?next step|proceed|continue application|save (?:and|&) proceed to (?:the )?(?:following|next) section|continue(?: to (?:next step|review|application))?|save (?:and|&) (?:continue|next)|review(?: application)?|proceed to review)$/i.test(caption(e))&&!e.closest('nav')&&!e.hasAttribute('formaction'))
 const step=clean((all(adapter.step||'[aria-current=step]')[0]||all('[aria-current=step]')[0]||all('h2')[0]||all('h1')[0])?.innerText)
 const workdayReview=adapter.id==='workday'&&/^review(?: (?:your )?application)?$/i.test(step)
 const submit=buttons.filter(e=>/^submit (?:my )?application$/i.test(caption(e))||
   workdayReview&&e.matches(adapter.next)&&/^submit$/i.test(caption(e)))
 const kind=mode==='apply'?'apply':'next'
 const menuButtons=apply.filter(e=>e.getAttribute('aria-haspopup')==='true'||e.getAttribute('aria-haspopup')==='menu'||e.matches('[data-toggle=dropdown],.dropdown-toggle'))
 const pool=kind==='apply'?(menuLinks.length?menuLinks:menuButtons.length===apply.length&&apply.every(e=>caption(e)===caption(apply[0]))?apply.slice(0,1):apply):next
 const unique=pool.length===1||pool.length&&pool[0].href&&pool.every(e=>e.href===pool[0].href)
 const b=unique&&pool[0]
 if(!b){
   const ambiguous=pool.length>1||submit.length>1
   const pending=all(combine('[aria-busy=true],progress:not([value]),[role=combobox][aria-expanded=true]',adapter.busy)).length
   const final=!ambiguous&&submit.length===1&&!error&&!pending&&!submit[0].disabled&&
     submit[0].getAttribute('aria-disabled')!=='true'&&!controls.some(e=>e.validity?.valid===false)
   if(!final&&!ambiguous&&kind==='next'){
     const actions=buttons.filter(e=>e.closest('form')&&!e.disabled&&!e.matches('a,[aria-haspopup]')).map(caption)
       .filter(s=>s&&/^[a-zA-Z ’-]{3,70}$/.test(s)).slice(-3)
     if(actions.length)return {ambiguous,final,actions}
   }
   return {ambiguous,final}
 }
 // Recheck machine-readable actions even when the visible text says Review or Continue.
 const attributes=[b.name,b.id,b.title,b.value,b.getAttribute('aria-label'),b.getAttribute('data-action'),b.getAttribute('data-automation-id'),b.getAttribute('formaction'),b.getAttribute('onclick')?.match(/(?:requestSubmit|submit(?:Application)?|sendApplication|finalize)\s*\(/i)?.[0]].join(' ')
 if(/submit|send[-_ ]?(?:my[-_ ]?)?application|finalize|complete[-_ ]?application|certif|consent|agree|accept|sign[-_ ]?in/i.test(attributes))return {blocked:'Review the action on site'}
 if(kind==='next'&&/^(?:review(?: (?:your )?application)?|final review)$/i.test(step))return {blocked:'Check the final action on site'}
 const dropdown=menuButtons.includes(b)
 const dest=b.href&&!dropdown?new URL(b.href):null
 if(dest&&(dest.protocol!=='https:'||dest.username||dest.password||b.hasAttribute('download')))return {blocked:'Check link on site'}
 const progress=all('progress,[role=progressbar]').map(e=>e.getAttribute('aria-valuenow')||e.getAttribute('value'))
 const signature=JSON.stringify([url,step,attributes,progress,dropdown,caption(b),dest?.href,...controls.map(n=>[n.id,n.name,n.type,n.getAttribute('aria-label'),n.labels?.[0]?.innerText?.slice(0,90)])])
 if(docs.some(doc=>/\bby (?:clicking|selecting|continuing|proceeding|applying)[^.]{0,120}\b(agree|consent|acknowledge|certify|authorize)\b/i.test(doc.body?.innerText||'')))return {blocked:'Review the agreement on site'}
 if(kind==='next'){
   const description=[b.name,b.id,b.title,b.value,b.getAttribute('onclick')?.match(/(?:requestSubmit|submit(?:Application)?)\s*\(/i)?.[0],b.getAttribute('aria-label'),b.getAttribute('data-automation-id'),b.getAttribute('href')].join(' ')
   if(/submit|complete application|finish|finalize|consent|accept|agree|certif|sign in|log in/i.test(description)||b.type==='submit'&&(/(?:submit|finalize|finish|send)(?:[-_/?.]|$)/i.test(b.form?.getAttribute('action')||'')||/^(?:review(?: (?:your )?application)?|final review)$/i.test(step)))return {blocked:'Check the final action on site'}
   if(all(combine('[aria-busy=true],progress:not([value]),[role=combobox][aria-expanded=true]',adapter.busy)).length)return {blocked:'Waiting for pending fields'}
   if(submit.length||b.form&&new URL(b.form.action).origin!==location.origin||!controls.length||b.form&&controls.every(c=>c.form!==b.form)||dest&&dest.origin!==location.origin)return {blocked:'Check the next step on site'}
   if(error||controls.some(e=>e.validity?.valid===false)||all('form :invalid').length)return {blocked:'Check required fields or validation errors on site'}
 }
 if(b.disabled||b.getAttribute('aria-disabled')==='true')return {blocked:'Waiting for the site to enable '+caption(b)}
 if(kind==='next'&&docs.some(doc=>/by (?:clicking |selecting )?(?:next|continue|proceed|saving)[^.]{0,90}(submit|send|finalize)/i.test(doc.body?.innerText||'')))return {blocked:'Confirm the action on site'}
 if(!expected)return {signature,destination:dest?.origin||location.origin,href:dest?.href,popup:b.target==='_blank'}
 if(expected!==signature)return {blocked:'Form changed'}
 if(kind==='apply'&&dest&&b.target==='_blank')return {open:dest.href}
 b.click()
 return {clicked:true,dropdown}
}
