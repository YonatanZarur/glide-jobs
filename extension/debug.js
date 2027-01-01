// Only fixed vocabulary and component geometry cross into persistent storage.
// Never log URLs, error strings, user values, arbitrary attributes or raw HTML.
const vocabulary=new Set(('first last legal preferred middle name address street city zip code postal state region country province or territory location current contact information phone number type mobile email personal my experience work employment education school university college institution educational attend currently attending attended academic focus area major minor degree field study graduation expected date month year start end gpa resume cv cover letter transcript documents application questions details professional background additional other review required select one choose search option please which do you what where is your at of the in and for are how when will complete finish skills linkedin profile website gender race disability veteran consent privacy confirmation verification instructions calendar').split(' '))
const words=s=>String(s||'').toLowerCase().match(/[a-z]+/g)?.slice(0,30).map(x=>vocabulary.has(x)?x:'…').join(' ')||'—'
const safeOption=s=>/^(?:CA|US-CA|California(?: \(CA\))?|B\.?[AS]\.?|Bachelor(?:['’]s)?(?: of (?:Arts|Science)| Degree)?|Master(?:['’]s)?(?: Degree)?|PhD|United States(?: of America)?|Select One)$/i.test(s)&&s.length<32?s:'…'
export const fieldLog=f=>({
 widget:f.widget,scope:f.locationScope,method:f.kind==='state'?'Subdivision equivalents':f.prediction?.decision?'Local semantic match':f.kind?'Profile or equivalent':'Answer matching',
 label:words(f.label),section:words(f.context),type:f.type,required:!!f.required,
 optionCount:f.choices?.length||0,options:f.choices?.slice(0,100).map(safeOption),
 strategy:f.prediction?.method||(['Profile','Learned mapping','Answer library','This job'].includes(f.source)?f.source:'rules'),
 confidence:f.confidence??null,localModel:f.prediction?.model||'not used',
 candidate:words(f.prediction?.key),score:f.prediction?.score,margin:f.prediction?.margin,
 intervention:f.operationFailed?'known answer, no usable option':f.manual?'manual or restricted control':!f.value?'missing or ambiguous answer':undefined
})
export async function debugging(){
 try{return !!(await globalThis.chrome?.storage?.local?.get('glideDebug'))?.glideDebug}
 catch{return false}
}
export async function logEvent(event){
 try{
   return await navigator.locks.request('glide-events',async()=>{
     const {glideDebug,events=[]}=await chrome.storage.local.get(['glideDebug','events'])
     if(!glideDebug)return false
     events.push({time:new Date().toISOString(),version:chrome.runtime.getManifest().version,...event})
     while(events.length>300||JSON.stringify(events).length>1500000)events.splice(0,10)
     await chrome.storage.local.set({events})
     return true
   })
 }catch{console.warn('Glide could not write the local diagnostic history.')}
}
// Serialized into Chrome's isolated world. No strings from DOM text or IDs.
export function probe(pick=false){
 const shape=e=>{
   const attrs={}
   for(const a of ['type','role','aria-required','aria-expanded','aria-haspopup','aria-autocomplete','aria-invalid','aria-disabled','aria-busy','aria-modal','aria-selected','aria-controls','aria-labelledby','aria-owns','aria-activedescendant','required','multiple','data-automation-id']){
     const v=e.getAttribute(a)
     if(v!==null)attrs[a]=/^(?:true|false|text|button|search|selectWidget|promptOption|combobox|listbox|dialog|group|alertdialog|option|radio|checkbox|inline|both|list|grid|file|hidden|date|month|email|number|tel|url)$/.test(v)?v:'present'
   }
   return {tag:/^(INPUT|TEXTAREA|LABEL|FORM|FIELDSET|SECTION|BUTTON|SELECT|OPTION|DIV|SPAN|DIALOG|UL|LI|A|P|TABLE|TD|TR)$/.test(e.tagName)?e.tagName:'other',attrs}
 }
 globalThis.__glideStructure=e=>{
   const ancestry=[]
   for(let n=e;n&&ancestry.length<6;n=n.parentElement)ancestry.push(shape(n))
   const list=e.getRootNode().getElementById?.(e.getAttribute('aria-controls')||e.getAttribute('aria-owns'))
   return {ancestry,siblings:[...e.parentElement?.children||[]].slice(0,6).map(shape),
     list:list&&{...shape(list),scrollable:list.scrollHeight>list.clientHeight,children:[...list.children].slice(0,4).map(shape)}}
 }
 if(!pick)return {installed:true}
 const notice=document.createElement('div')
 notice.textContent='Glide · Click the failed field to report it. Esc cancels.'
 notice.style.cssText='pointer-events:none;position:fixed;top:8px;right:8px;z-index:2147483647;background:#132445;color:white;padding:10px 16px;font:14px system-ui;border-radius:8px'
 document.documentElement.append(notice)
 globalThis.__glidePick?.abort()
 const controller=globalThis.__glidePick=new AbortController()
 controller.signal.addEventListener('abort',()=>notice.remove(),{once:true})
 const opts={signal:controller.signal,capture:true}
 const docs=[document]
 for(const doc of docs)for(const frame of doc.querySelectorAll('iframe'))if(frame.contentDocument)docs.push(frame.contentDocument)
 const stop=e=>{e.stopImmediatePropagation();e.preventDefault()}
 for(const doc of docs){
   const targetWindow=doc.defaultView
   targetWindow.addEventListener('keydown',e=>{if(e.key==='Escape'){stop(e);controller.abort()}},opts)
   for(const name of ['pointerdown','mousedown','mouseup'])targetWindow.addEventListener(name,stop,opts)
   targetWindow.addEventListener('click',e=>{
     if(!e.isTrusted)return
     stop(e);controller.abort()
     const target=e.composedPath()[0]
     const el=target.closest('input,textarea,select,button,[role=combobox],[role=option],label')||target
     const field=el.control||el
     const list=field.getRootNode().getElementById?.(field.getAttribute('aria-controls')||field.getAttribute('aria-owns'))
     const choices=field.options||list?.querySelectorAll('[role=option]')||[]
     chrome.runtime.sendMessage({kind:'glide-field',structure:globalThis.__glideStructure(field),
       label:field.labels?.[0]?.innerText||field.getAttribute('aria-label')||'',section:globalThis.__glidePage?.section,
       platform:globalThis.__glideAdapter?.id,choices:[...choices].slice(0,100).map(o=>(o.text||o.innerText||'').slice(0,64))})
       .then(saved=>{
         notice.textContent=saved?'Glide · Field added to your local report.':'Glide · Report was not saved. Check Debug Mode.'
         document.documentElement.append(notice)
         setTimeout(()=>notice.remove(),2000)
       }).catch(()=>console.warn('Glide field report unavailable'))
   },opts)
 }
 setTimeout(()=>controller.abort(),30000)
 return {installed:true}
}
export const sectionName=words
export function failure(error){
 const message=String(error?.message||error)
 return /permission|access|cannot read contents/i.test(message)?'site access unavailable':
 /sign.in|login|verification|captcha/i.test(message)?'authentication or verification':
 /paused|changed|closed|removed|navigation/i.test(message)?'page changed or paused':
 /time/i.test(message)?'timeout':'operation rejected'
}
