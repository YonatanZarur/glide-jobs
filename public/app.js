import {sections,documents,mappingKeys,repeats} from '/profile.js'

const $=s=>document.querySelector(s), main=$('#main'), modal=$('#modal')
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const paths={
 search:'M20.5 20.5 16 16 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
 link:'M10 13a5 5 0 0 0 7 .5l4-4a5 5 0 0 0-7-7l-2.5 2.6M14 11a5 5 0 0 0-7-.5l-4 4a5 5 0 0 0 7 7l2.5-2.6',
 bag:'M4 7h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V9q0-2 2-2M8 7V5q0-2 2-2h4q2 0 2 2v2M2 12q10 4 20 0M12 13v3',
 bell:'M18 8a6 6 0 0 0-12 0c0 6-3 7-3 9h18c0-2-3-3-3-9M10 21q2 2 4 0',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 down:'m6 9 6 6 6-6',arrow:'M4 12h16m-6-6 6 6-6 6',go:'M6 18 18 6M6 6h12v12',
 save:'M5 5q0-2 2-2h10q2 0 2 2v16l-7-5-7 5Z', close:'M6 6l12 12M6 18 18 6',
 filter:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 sort:'M7 4v16m-4-4 4 4 4-4M17 20V4m-4 4 4-4 4 4',trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',check:'m4 12 5 5L20 6',
 user:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21c0-9 16-9 16 0'
}
const icon=(k,size=18,fill=false)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`
const logos={
 airbnb:['#ff5364','<path d="M22 30c-11-9-3-15 1-14 9 2 1 13-6 18-5 4-12 0-9-7L17 9q5-8 10 0l9 18c3 7-4 11-9 7q-2-1-5-4Z" fill="none" stroke="white" stroke-width="2.1"/>'],
 stripe:['#6657ff','<path fill="white" d="M30 10q-5-2-9-1c-11 1-12 13-3 16l5 2c3 3-3 4-10 0v7c10 4 19 0 18-8-1-7-12-7-10-10 1-1 5-1 9 1z"/>'],
 figma:['#16171b','<path fill="#f24e1e" d="M22 7h-5a5 5 0 0 0 0 10h5z"/><path fill="#ff7262" d="M22 7h5a5 5 0 0 1 0 10h-5z"/><path fill="#a259ff" d="M22 17h-5a5 5 0 0 0 0 10h5z"/><circle fill="#1abcfe" cx="27" cy="22" r="5"/><path fill="#0acf83" d="M22 27h-5a5 5 0 1 0 5 5z"/>'],
 pinterest:['#e60023','<path fill="#fff" d="M18 38c-1-2-1-5 0-9l2-8c-3-9 7-10 5-3l-2 8c4 6 11-7 6-13-8-7-18 4-13 10l-2 3C3 18 17 3 29 10c11 7 3 26-7 20z"/>'],
 robinhood:['#c6fa35','<path d="M8 37 26 14l-7 6 2-6Q27 7 36 7l-2 7-10 8h5l-7 6-6 1-6 9Z"/>'],
 notion:['#fff','<path d="m7 8 24-2 6 5v25l-24 2-6-6zM7 8l6 5 24-2M13 13v25" fill="none" stroke="#111" stroke-width="2"/><text x="15" y="33" font-size="21" font-family="Georgia" font-weight="bold">N</text>'],
 databricks:['#ff442a','<path d="m8 15 14-7 14 7-14 7zM8 20v3l14 7 14-7v-3M8 27v3l14 7 14-7v-3" stroke="white" stroke-width="2" fill="none"/>'],
 ramp:['#d6fc50','<path d="M9 31q18 1 19-19h7v20h-6V22Q24 35 9 35Z"/>'],
 coinbase:['#1354ff','<circle cx="22" cy="22" r="14" fill="white"/><rect x="16" y="16" width="12" height="12" rx="2" fill="#1354ff"/>']
}
function logo(j){
 const l=logos[j.slug]
 return `<div class="logo">${Array.isArray(l)?`<svg viewBox="0 0 44 44"><rect width="44" height="44" rx="10" fill="${l[0]}"/>${l[1]}</svg>`:esc(j.company.slice(0,2).toUpperCase())}</div>`
}
let user={},filters={},list=[],page='find',tab='',limit=12,serial=0,afterLogin,timer,detail,refreshTimer
const profile=()=>user.profile||{}
const authenticated=()=>!!user.email
const data=f=>Object.fromEntries(new FormData(f))
const record=id=>user.records?.find(r=>r.id===id)
async function api(path,body={}){
 if(user.email&&!['register','login','me'].includes(path))body={...body,expectedUser:user.email}
 const res=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const json=await res.json()
 if(!res.ok)throw Error(json.error)
 if(['profile','answer'].includes(path))window.dispatchEvent(new Event('glide:learned'))
 return json
}
function toast(msg){
 const t=$('#toast'); t.textContent=msg;t.hidden=false;clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,4200)
}
function error(e){
 const area=modal.open&&$('.error')
 if(area)area.textContent=e.message
 else toast(e.message)
}
const button=(label,action,cls='outline',v='')=>`<button type="button" class="${cls}" data-act="${action}" data-v="${esc(v)}">${label}</button>`
const ib=(name,action,label,v='',extra='')=>`<button type="button" class="icon ${extra}" title="${esc(label)}" aria-label="${esc(label)}" data-act="${action}" data-v="${esc(v)}">${icon(name,21,extra==='saved')}</button>`
const options=(arr,val)=>arr.map(o=>{const [v,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${v===val?'selected':''}>${esc(t)}</option>`}).join('')
const field=(label,name,value='',type='text',placeholder='',attrs='')=>`<label class="field">${esc(label)}<input name="${name}" type="${type}" placeholder="${esc(placeholder)}" value="${esc(value)}" ${attrs}></label>`
const select=(label,name,arr,value)=>`<label class="field">${esc(label)}<select name="${name}">${options(arr,value)}</select></label>`
const area=(label,name,value='',placeholder='',attrs='')=>`<label class="field">${esc(label)}<textarea name="${name}" placeholder="${esc(placeholder)}" ${attrs}>${esc(value)}</textarea></label>`
function show(title,body,submit='',callback=null,extra='',wide=false){
 modal.className=wide?'wide':''
 modal.innerHTML=`<form id="dialogForm"><div class="modalhead between"><h2>${esc(title)}</h2>${ib('close','close','Close')}</div><div class="inside stack">${body}</div><div class="error" role="alert"></div>${submit||extra?`<div class="actions row">${extra}${submit?`<button class="primary">${submit}</button>`:''}</div>`:''}</form>`
 $('#dialogForm').onsubmit=async e=>{
   e.preventDefault()
   if(!callback)return
   const b=e.submitter
   try{if(b)b.disabled=true;await callback(data(e.target),e.target)}catch(e){error(e)}finally{if(b)b.disabled=false}
 }
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function header(){
 $('#bar').innerHTML=`${button('<img alt="" src="/mark.svg">Glide','find','brand')}<nav>${[['find','search','Find jobs'],['suggested','bag','Suggested'],['apply','link','Apply by link'],['jobs','bag','My jobs'],['history','check','Applied']].map(([k,i,t])=>button(icon(i)+t,k,(page==='jobs'&&tab==='applied'?'history':page)===k?'active':'')).join('')}</nav>
 <div class="tools">${ib('bell','alerts','Notifications','',user.notices?.some(n=>n.time>user.seen)?'dot':'')}<span class="divider"></span>
 ${authenticated()?button(icon('user')+' My profile '+icon('down',15),'account',''):button('Continue with Google','google','primary')+button('Sign in','login','')}</div>`
}
function navigate(next){
 page=next;header();modal.close();window.scrollTo(0,0)
 clearTimeout(refreshTimer)
 if(['find','suggested'].includes(page))discover()
 if(page==='apply')applyPage()
 if(page==='jobs')myJobs()
}
const types=[['','Job type'],'Internship','Full-time']
const modes=[['','Any arrangement'],'Remote','Hybrid','In-person']
const levels=[['','Any level'],'Student','Entry level','Senior']
const sponsors=[['','Any policy'],'Sponsorship offered','No sponsorship']
const selectedJobs=new Map()
const selectionKey=()=>'glide-selection:'+user.email
function rememberSelection(){
 if(authenticated())sessionStorage.setItem(selectionKey(),JSON.stringify([...selectedJobs.keys()]))
}
function restoreSelection(){
 uploadSelection.clear()
 selectedJobs.clear()
 if(authenticated())for(const id of JSON.parse(sessionStorage.getItem(selectionKey())||'[]'))
   if(!record(id)?.queued&&record(id)?.kind!=='applied')selectedJobs.set(id,{id})
}
const uploadSelection=new Set()
let parallel=4
let attachResume=localStorage.getItem('glide-attach-resume')!=='off'
let learnBasics=localStorage.getItem('glide-learn-basics')!=='off'
function batchBar(){
 const bar=$('#batch')
 if(!bar)return
 if(profile().resume&&attachResume)uploadSelection.add('resume')
 else uploadSelection.delete('resume')
 const count=selectedJobs.size
 bar.hidden=!list.length&&!count
 if(!count){
   bar.innerHTML='<strong>0 selected</strong>'+button('Select All','pickall')
   return
 }
 bar.innerHTML='<div><strong>'+count+' selected</strong><div class="small">Auto-apply opens Apply for you. Both modes stop for review and move roles to My jobs. Sites can collect answers immediately.</div>'+
   '<label class="small">Concurrent jobs <select id="parallel">'+options(Array.from({length:10},(_,i)=>String(i+1)),String(parallel))+'</select></label> <label class="small"><input id="learnBasics" type="checkbox" '+(learnBasics?'checked':'')+'> Remember basic details I enter on forms</label> '+
   (count?documents.filter(k=>profile()[k]).map(k=>'<label class="small"><input type="checkbox" data-doc="'+k+'" '+(uploadSelection.has(k)?'checked':'')+'> Attach '+({resume:'résumé',coverLetter:'cover letter',transcript:'transcript'})[k]+' </label>').join(''):'')+'</div><div class="row">'+
   (count?button('Clear','unpick','link'):'')+(list.length?button('Select All','pickall'):'')+
   (count?button('Autofill '+count+(count===1?' role':' roles'),'batch','primary')+button('Auto-apply to '+count,'autoapply'):'')+'</div>'
}
document.addEventListener('change',e=>{
 if(e.target.id==='parallel')parallel=Number(e.target.value)
 if(e.target.id==='learnBasics'){
   learnBasics=e.target.checked
   localStorage.setItem('glide-learn-basics',learnBasics?'on':'off')
 }
 const doc=e.target.dataset.doc
 if(doc==='resume'){
   attachResume=e.target.checked
   localStorage.setItem('glide-attach-resume',attachResume?'on':'off')
 }
 if(doc)e.target.checked?uploadSelection.add(doc):uploadSelection.delete(doc)
})
function pick(id){
 if(selectedJobs.has(id))selectedJobs.delete(id)
 else{
   const j=list.find(j=>j.id===id)
   if(!j||record(id)?.kind==='applied')return
   selectedJobs.set(id,j)
 }
 updateSelection()
}
function updateSelection(){
 rememberSelection();batchBar()
 for(const b of document.querySelectorAll('[data-act="pick"]')){
   const on=selectedJobs.has(b.dataset.v)
   b.setAttribute('aria-pressed',String(on))
   b.textContent=on?'✓ Selected':'Select'
 }
}
function launchBatch(auto=false,resume=false,single=''){
 const ids=single?[single]:resume?user.lastBatch.filter(id=>record(id)?.kind!=='applied'):[...selectedJobs.keys()]
 if(!ids.length||ids.length>25&&!confirm('Open '+ids.length+' employer tabs?'))return
 const timer=setTimeout(()=>toast('Reload Glide Autofill in Chrome Extensions and refresh this page to connect.'),1500)
 const owner=user.email
 const opened=async()=>{
   clearTimeout(timer)
   if(resume||owner!==user.email)return
   try{
     const saved=await api('queue',{ids})
     if(owner!==user.email)return
     user.lastBatch=saved.lastBatch
     for(const id of ids)selectedJobs.delete(id)
     rememberSelection()
     if(['find','suggested'].includes(page)){
       updateSelection()
       await results()
     }
     toast('Moved to My jobs → In progress')
   }catch{toast('Queue opened. Could not save this batch for later.')}
 }
 window.addEventListener('glide:opened',opened,{once:true})
 setTimeout(()=>window.removeEventListener('glide:opened',opened),10000)
 window.dispatchEvent(new CustomEvent('glide:batch',{detail:JSON.stringify({ids,attach:resume?[]:[...uploadSelection],learnBasics:!resume&&learnBasics,parallel,manualApply:resume||!auto})}))
}
function discover(){
 const suggested=page==='suggested'
 main.innerHTML=`<section class="hero"><h1>${suggested?'Suggested for you':'Find your next role'}</h1><p>${suggested?'Your target companies come first in Best match. We also weigh your major, location, application history and posting date.':'Discover internships and full-time jobs across every field.'}</p>
 <form class="search" id="search">
 <label>${icon('search',22)}<input type="search" name="q" placeholder="Job title, keyword, or company" aria-label="Job title, keyword, or company" value="${esc(filters.q)}"></label>
 <label>${icon('pin',21)}<input type="search" name="location" placeholder="Location" aria-label="Location" value="${esc(filters.location)}"></label>
 <label>${icon('bag',21)}<select aria-label="Job type" name="type">${options(types,filters.type)}</select>${icon('down',17)}</label>
 <button class="primary">${icon('search',19)} Search jobs</button></form></section>
 <section class="between heading" hidden><div class="row"><h2 id="resultsTitle"></h2><span class="count" id="count">…</span></div>
 <div class="row mobile"><label class="sort"><select aria-label="Date posted" id="days">${options([['1','Past 24 hours'],['7','Past week'],['14','Past 2 weeks'],['30','Past month'],['0','Any time']],filters.days||(suggested?'0':'7'))}</select>${icon('down',15)}</label>${button(icon('filter')+' Filters','filters')}<label class="sort">${icon('sort',17)}<select id="sort" aria-label="Sort jobs">${options(['Newest','Best match','Highest salary'],filters.sort)}</select>${icon('down',15)}</label></div></section>
 <div id="targets"></div><div id="chips"></div><div class="between" id="batch" hidden></div><div id="results" class="grid" aria-live="polite"></div><div class="center" id="more"></div>`
 $('#search').onsubmit=e=>{e.preventDefault();Object.assign(filters,data(e.target));limit=12;results()}
 let typing
 $('#search input[name=q]').oninput=e=>{
   clearTimeout(typing);++serial
   if(!e.target.value.trim())return $('#search').requestSubmit()
   typing=setTimeout(()=>{if(e.target.isConnected)$('#search').requestSubmit()},300)
 }
 $('#days').onchange=e=>{filters.days=e.target.value;limit=12;results()}
 $('#sort').onchange=e=>{filters.sort=e.target.value;limit=12;results()}
 $('#search select').onchange=()=>$('#search').requestSubmit()
 results()
}
const money=j=>j.max>=15000?'$'+Math.round(j.min/1000)+'k – $'+Math.round(j.max/1000)+'k':''
const ago=d=>{const days=Math.max(0,Math.floor((Date.now()-Date.parse(d))/86400000));return days===0?'Today':days===1?'1 day ago':days+' days ago'}
function tags(j){
 const info=j.title.match(/(?:Summer |Fall |Spring |Winter )?20\d\d/i)?.[0]
 return `<div class="meta"><span class="tag ${j.type==='Internship'?'purple':'green'}">${j.type}</span>${[j.mode,info,j.graduate?'New grad':'',money(j)].filter(Boolean).slice(0,2).map(t=>`<span class="tag">${esc(t)}</span>`).join('')}</div>`
}
function bookmark(j){
 return ib('save','save',record(j.id)?'View in My jobs':'Save job',j.id,record(j.id)?'saved':'')
}
function fit(j){
 const m=j.match
 if(!m)return ''
 return `<details class="small"><summary>Match score ${m.score}/100${m.warnings.length?' · Check requirements':''}</summary><p>${m.reasons.map(esc).join(' · ')||'Limited profile overlap'}</p>${m.warnings.map(w=>'<p>'+esc(w)+' (−25)</p>').join('')}<p>Based on saved preferences and available listing text. Edit your profile to adjust matches.</p></details>`
}
function card(j){
 return `<article class="card" data-id="${esc(j.id)}"><div class="between"><div class="row company">${logo(j)}${esc(j.company)}</div>${bookmark(j)}</div>
 <h3>${button(esc(j.title.replace(/\s*\((?:Summer |Spring |Fall |Winter )?20\d\d(?: Start)?\)$/i,'')),'detail','',j.id)}</h3>
 <div class="line">${icon('pin',16)}<span title="${esc(j.location)}">${esc(j.location)}</span></div>
 ${j.target?'<span class="tag blue target-badge">Top company</span>':''}${tags(j)}${fit(j)}<div class="between foot"><span>${esc(ago(j.posted))}</span>${authenticated()?'<button class="pick" type="button" data-act="pick" aria-pressed="'+selectedJobs.has(j.id)+'" data-v="'+esc(j.id)+'">'+(selectedJobs.has(j.id)?'✓ Selected':'Select')+'</button>':''}${button('View job '+icon('arrow',16),'detail','link',j.id)}</div></article>`
}
const blank=(i,t,p,cta='')=>`<div class="blank">${icon(i,32)}<h3>${esc(t)}</h3><p>${esc(p)}</p>${cta}</div>`
async function results(){
 const n=++serial
 try{
 const empty=!filters.q?.trim()
 $('.heading').hidden=empty
 if(empty){clearTimeout(refreshTimer);list=[];batchBar();for(const id of ['#targets','#chips','#results','#more'])$(id).replaceChildren();return}
 const active=Object.entries(filters).filter(([k,v])=>v&&k!=='sort'&&k!=='days'&&k!=='target')
 $('#resultsTitle').textContent=active.length?'Search results':authenticated()?'Recommended jobs':'Explore jobs'
 $('#chips').innerHTML=active.length?`<div class="pills">${active.map(([k,v])=>button(esc((k==='min'?'$':k==='year'?'Class of ':'')+v)+icon('close',14),'chip','tag blue',k)).join('')}${button('Clear all','clear','link')}</div>`:''
 const res=await api('search',{sort:'Newest',days:page==='suggested'?'0':'7',related:page==='suggested',...filters,limit})
 if(n!==serial||!['find','suggested'].includes(page))return
 list=res.items
 const targets=res.targets||[]
 const count=targets.reduce((n,t)=>n+t.count,0)
 const chip=(name,value,n)=>button(esc(name)+' · '+n,'target','tag '+(filters.target===value?'blue':''),value)
 $('#targets').innerHTML=page==='suggested'&&targets.length?`<section class="targets"><div class="between"><strong>My top companies</strong>${button('Show all companies','target','link')}</div>
 <div class="pills">${chip('All targets','*',count)}${targets.map(t=>chip(t.name,t.key,t.count)).join('')}</div>
 <div class="small">Counts reflect your search and filters. Zero means Glide found no match in its feeds.
 ${targets.some(t=>t.key==='amd'&&!t.count)?'<a href="https://careers.amd.com/students/jobs" target="_blank" rel="noopener noreferrer">Check AMD student openings ↗</a>':''}</div></section>`:''

 if(authenticated())batchBar()
 $('#count').textContent=res.total.toLocaleString('en-US')
 $('#results').innerHTML=list.map(card).join('')||(res.refreshing?blank('search','Finding openings…','Checking employer job boards.'):!res.lastUpdate?blank('search','Could not reach job boards','Check your connection and try again.',button('Retry','find')):blank('search','No matching jobs','Try a longer date range or fewer filters.',button('Reset filters','clear')))
 $('#more').innerHTML=list.length<res.total?button('Show more jobs '+icon('down'),'more'):''
 clearTimeout(refreshTimer)
 refreshTimer=setTimeout(()=>['find','suggested'].includes(page)&&results(),res.refreshing?3500:60000)
 }catch(e){error(e)}
}
function refinements(v){
 return select('Work arrangement','mode',modes,v.mode)+select('Experience level','level',levels,v.level)+field('Minimum annual salary (USD)','min',v.min,'number','Any','min="0"')+field('Graduation year','year',v.year,'number','e.g. 2028','min="1950" max="2100"')+select('Employer sponsorship','sponsor',sponsors,v.sponsor)
}
function filterDialog(){
 Object.assign(filters,data($('#search')))
 show('Job filters',`<div class="two">${select('Job type','type',[['','All types'],...types.slice(1)],filters.type)}${refinements(filters)}</div>${user.records?.some(r=>r.kind!=='saved')||profile().companies?.length?`<label><input type="checkbox" name="similar" value="Similar roles" ${filters.similar?'checked':''}> Only show roles similar to my applications or target companies</label>`:''}<p class="small">Filters use the text and pay bands in employer listings. Choosing a salary, graduation year, work arrangement or sponsorship policy excludes jobs where that detail wasn’t identified.</p>`,'Apply filters',v=>{delete filters.similar;Object.assign(filters,v);limit=12;navigate(page)},button('Reset all','clear','link left'))
}
async function showJob(id){
 const j=await api('detail',{id});detail=j
 show('Job details',`<div class="row company">${logo(j)}${esc(j.company)}</div><div><h2>${esc(j.title)}</h2><p class="subtitle">${esc(j.location)} · ${ago(j.posted)}</p>${tags(j)}${j.deadline?`<p>Deadline ${esc(j.deadline)}</p>`:''}</div>
 <div class="desc">${j.description.split('\n').filter(t=>t.trim()).map(t=>`<p>${esc(t)}</p>`).join('')}</div>`,'',null,bookmark(j)+`<a class="outline button" href="${esc(j.url)}" rel="noopener noreferrer" target="_blank">Posting ${icon('go',16)}</a>`+button('Start application '+icon('arrow'),'start','primary'),true)
}


let firebase
async function setupGoogle(){
 const [{initializeApp},sdk]=await Promise.all([
   import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
   import('https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js')
 ])
 const app=initializeApp({apiKey:'AIzaSyC0WMveGy9Ec7G7brcQ1zVPU_EOOMVuFpc',authDomain:'glide-jobs.firebaseapp.com',projectId:'glide-jobs',appId:'1:12289947573:web:edb9b35550ca944f8ccbfc'})
 const auth=sdk.initializeAuth(app,{persistence:sdk.inMemoryPersistence,popupRedirectResolver:sdk.browserPopupRedirectResolver})
 return {sdk,auth}
}
async function finishLogin(result,next){
 user=result;header()
 if(!profile().first)editProfile(next)
 else{navigate(page);if(next)await next()}
}
async function google(next){
 const {sdk,auth}=await (firebase??=setupGoogle().catch(()=>{firebase=null;throw Error('Could not load Google sign-in. Check your connection.')}))
 const provider=new sdk.GoogleAuthProvider()
 provider.setCustomParameters({prompt:'select_account'})
 const credential=await sdk.signInWithPopup(auth,provider)
 const token=await credential.user.getIdToken()
 await sdk.signOut(auth)
 const result=await api('google',{token})
 if(!result.unlock)return finishLogin(result,next)
 show('Connect your existing profile','<p>Enter your current Glide password once to move this profile to Google sign-in. Afterward, use Google instead of your old password.</p>'+field('Glide password','password','','password','','required autocomplete="current-password"'),'Connect to Google',async b=>finishLogin(await api('google',{token,password:b.password}),next))
}
function auth(create=false,next){
 afterLogin=next
 show('Sign in to Glide',button('Continue with Google','google','primary')+
   '<p class="small">No separate password needed. Your résumé and answers stay on this device.</p><details><summary>Use an existing Glide password</summary><div class="stack">'+
   field('Email','email','','email','','required autocomplete="username"')+
   field('Password','password','','password','','required autocomplete="current-password"')+
   '<button class="outline">Sign in with password</button></div></details>','',async b=>finishLogin(await api('login',b),next))
}
async function requireUser(next){
 if(!authenticated())return auth(true,next)
 if(!profile().first)return editProfile(next)
 return next()
}
const readFile=file=>new Promise((ok,bad)=>{const r=new FileReader();r.onload=()=>ok({name:file.name,data:r.result.split(',')[1]});r.onerror=()=>bad(Error('Could not read the résumé.'));r.readAsDataURL(file)})
const kindLabel={education:'Previous schools',employment:'Employment and internships, most recent first',permits:'Additional work countries'}
function optional(label,k,v){
 return label.endsWith('?')?select(label,k,[['','Ask me'],'Yes','No'],v):/ date$/i.test(label)?field(label,k,v,'date'):
 /projects|coursework|duties|responsibilities|activities|leadership|referral|previous (applications|company)/i.test(label)?area(label,k,v):field(label,k,v)
}
function repeatRow(kind,row={}){
 return `<div class="record stack" data-group="${kind}"><div class="two">${Object.entries(repeats[kind]).map(([k,l])=>optional(l,kind+'_'+k,row[k])).join('')}</div>${button('Remove entry','dropRow','link')}</div>`
}
function editProfile(next){
 const p=profile()
 const input=(label,k,t='text',hint='',attrs='')=>field(label,k,p[k],t,hint,attrs)
 const yesNo=[['','Ask me when needed'],'Yes','No']
 show(p.first?'Edit profile':'Set up your profile',`<p class="small">Only starred fields are required. Leave anything else blank and Glide will ask when it’s needed.</p>
 <h3>What are you looking for?</h3>
 <div class="two">${select('Job type *','type',[['','Choose a path'],['Internship','Undergraduate internship'],['Full-time','Full-time (new graduate)'],['Both','Both']],p.type||filters.type)}
 ${field('Target role or field','q',p.q??filters.q,'text','e.g. Engineering, law, finance')}
 ${field('Preferred location','location',p.location??filters.location,'text','City, state or country')}${refinements({...filters,...p})}</div>
 ${area('Top 10 companies','companies',p.companies?.join('\n'),'One company per line, or separate with commas')}
 <div class="two">${input('Deprioritize titles containing','avoid','text','Comma-separated words or phrases')}${select('Personalize from saved and applied jobs','historyWeight',[['on','Use my job history'],['off','Ignore my job history']],p.historyWeight)}</div>
 <p class="small">We prioritize matches from your list and similar employers on the available boards. Your graduation year also helps rank openings.</p>
 <h3 class="section">Contact information</h3><div class="two">
 ${input('First name *','first','text','','required')}${input('Last name *','last','text','','required')}
 ${field('Application email *','email',p.email||user.email,'email','','required')}${input('Phone','phone','tel')}
 ${input('Current city','city')}${input('State or province','state')}${input('Postal code','zip')}${input('Country of residence','country')}
 ${input('LinkedIn URL','linkedin','url','https://linkedin.com/in/…')}${input('GitHub URL','github','url','https://github.com/…')}${input('Portfolio URL','portfolio','url','https://…')}</div>
 <h3 class="section">Résumé and education</h3>
 ${p.resume?`<label><input type="checkbox" name="removeResume"> Remove ${esc(p.resume)}</label>`:''}
 ${field(p.resume?'Replace résumé (PDF, 5 MB max)':'Upload résumé (PDF, 5 MB max)','resume','','file','','accept=".pdf,application/pdf"')}
 <div class="two">${input('School or university','school')}${input('Degree','degree')}${input('Major or field of study','major')}${input('GPA','gpa')}${input('Available start date','availability','date')}${select('Open to relocating?','relocation',yesNo,p.relocation)}</div>
 ${select('Are you legally authorized to work in the United States?','authorized',yesNo,p.authorized)}
 ${select('Will you now or in the future require sponsorship for employment visa status in the United States?','sponsorship',yesNo,p.sponsorship)}
 <p class="small">Add other work countries below. Leave uncertain eligibility questions blank.</p>
 <details><summary>Cover letter and transcript</summary>
 <div class="stack">${['coverLetter','transcript'].map(key=>{
   const label=key==='coverLetter'?'Cover letter':'Transcript'
   return (p[key]?`<label><input type="checkbox" name="remove${key[0].toUpperCase()+key.slice(1)}"> Remove ${esc(p[key])}</label>`:'')+field(label+' (PDF up to 5 MB)',key,'','file','','accept=".pdf,application/pdf"')
 }).join('')}</div></details>
 ${sections.map(([heading,rows])=>`<details><summary>${esc(heading)}</summary><div class="two">${rows.map(({key,label,type})=>type==='long'?area(label,key,p[key]):type==='yes'?select(label,key,yesNo,p[key]):input(label,key,type,'',type==='number'?'min="0" step="any"':'')).join('')}</div></details>`).join('')}
 ${Object.keys(repeats).map(kind=>`<details><summary>${kindLabel[kind]}</summary><div class="stack" id="rows-${kind}">${(p[kind]||[]).map(row=>repeatRow(kind,row)).join('')}</div>${button('Add entry','addRow','outline',kind)}</details>`).join('')}
 <details><summary>Custom question</summary>${field('Question','customLabel')}${area('Reusable answer','customValue')}<small>Edit custom questions in the answer library.</small></details>
 <h3 class="section">Autofill settings</h3>
 ${select('Which questions should Glide fill?','scope',[['known','Known fields, including optional questions'],['required','Required questions only'],['links','Required plus professional links'],['all','All supported questions, including optional fields']],p.scope)}
 <div class="tip">Click Glide on a trusted application to fill saved answers immediately. Unanswered questions stay blank. Both batch modes stop for review. Check every answer before sending.</div>`,
 'Save profile',async (b,form)=>{
   if(!b.type){form.elements.type.focus();throw Error('Choose a job type.')}
   b.companies=b.companies.split(/[\n,]/).map(s=>s.trim()).filter(Boolean)
   if(!!b.customLabel.trim()!==!!b.customValue.trim())throw Error('Complete both custom fields or leave them empty.')
   for(const k of documents){
     if(b[k].size>5242880)throw Error('Each PDF must be 5 MB or smaller.')
     b[k]=b[k].size?await readFile(b[k]):null
   }
   for(const kind of Object.keys(repeats)){
     b[kind]=[...form.querySelectorAll('[data-group='+kind+']')].map(row=>Object.fromEntries(Object.keys(repeats[kind]).map(k=>[k,row.querySelector('[name='+kind+'_'+k+']').value])))
   }
   user=await api('profile',b)
   navigate(page);toast('Profile saved')
   if(next)await next()
 },'',true)
}
function account(){
 show('My profile',`<div class="row"><div class="avatar row">${esc(profile().first?.[0]||'G')}</div><div><h3>${esc(profile().first)} ${esc(profile().last)}</h3><p class="small">${esc(user.email)}</p></div></div>
 ${button('Edit profile & autofill settings','edit')}
 ${button('Answer library ('+user.answers.length+')','library')}
 ${button('Sign out','logout')}
 ${button('Delete account and data','delete','danger')}`)
}
function library(){
 show('Answer library',`<p class="small">Glide matches exact questions and common wording variations locally. Profile information takes priority. For sensitive or employer-specific questions, save an answer for just that job.</p>
 ${user.answers.map(a=>`<div class="record stack"><div><strong>${esc(a.label)}</strong><p>${esc(a.mapping?profile()[a.mapping]||'Profile field empty':a.value)}</p><small>${a.mapping?'Linked to '+esc(a.mapping)+' · ':''}${a.scope?esc(record(a.scope)?.title):'All jobs'}</small></div><div class="row">${button('Edit','answer','link',a.uid)}${ib('trash','forget','Delete answer',a.uid)}</div></div>`).join('')}`,'',null,button('Add answer','answer','primary'))
}
function editAnswer(uid){
 const a=user.answers.find(i=>i.uid===uid)
 show(a?'Edit answer':'New answer',area('Exact question','label',a?.label,'','required maxlength="1000"')+select('Use a profile field or a fixed answer','mapping',[['','Fixed answer'],...mappingKeys],a?.mapping)+area('Your answer','value',a?.value,'','maxlength="12000"'),'Save answer',async v=>{if(v.mapping)v.value=profile()[v.mapping]||'';user=await api('answer',{...v,uid});library()})
}
async function alerts(){
 user=await api('me');header()
 if(!user.email)return auth(true,alerts)
 show('Notifications',user.notices.length?user.notices.map(n=>`<div class="record"><h3>${esc(n.title)}</h3><p>${esc(n.text)}</p>${button(n.id?'Review application':'View matches',n.id?'review':'matches','link',n.id)}</div>`).join(''):blank('bell','You’re all caught up','New matches, deadlines within seven days and missing answers will appear here.'),
 '',null,button('Done','seen','primary'))
}
function guide(){
 return `<details><summary>How to enable autofill in Chrome</summary><ol><li>Open chrome://extensions, enable Developer mode, and click Load unpacked.</li><li>Choose the <strong>extension</strong> folder inside the Glide project. Pin Glide Autofill.</li><li>Keep this tab open and signed in. Open the employer’s application in Chrome and click Glide Autofill. Known answers fill immediately. Review the result and complete any missing answers.</li><li>Submit on the employer site, then mark the role as applied here to prevent repeat fills.</li></ol></details>`
}
function applyPage(){
 main.innerHTML=`<section class="focus"><h1>Apply by link</h1><p class="subtitle">Paste a job posting to prepare your application. Each role helps shape your recommendations.</p>
 <form class="panel stack" id="link"><h3>Job posting URL</h3><div class="row mobile"><input class="url" type="url" required aria-label="Job posting URL" placeholder="https://company.com/careers/job…" name="url"><button class="primary">Continue ${icon('arrow')}</button></div>
 <p class="small">Use a public HTTPS job link. Never paste a private invitation or sign-in link.</p>${guide()}</form>
 <h3 class="heading">Recent applications</h3><div class="stack">${user.records?.filter(r=>r.kind!=='saved').slice(0,4).map(recordCard).join('')||'<p class="small">Applications you start will appear here.</p>'}</div></section>`
 $('#link').onsubmit=e=>{e.preventDefault();const url=data(e.target).url;requireUser(()=>lookup(url)).catch(error)}
}
async function lookup(url){
 show('Prepare application','<p>Checking the posting for application questions…</p>')
 const j=await api('lookup',{url})
 if(!modal.open)return
 show('Prepare application',`<p class="small">${esc(new URL(j.url).hostname)}</p>
 ${field('Job title','title',j.title,'text','Enter the exact title','required')}
 ${field('Company','company',j.company,'text','Employer name','required')}
 ${field('Deadline (optional)','deadline',j.deadline,'date')}
 <p class="tip">${j.fields?.length?'Review available questions here. The extension checks for additional fields on the live form.':'Use Glide Autofill on the employer’s application page to check the live questions and fill your answers.'}</p>${guide()}`,
 'Prepare answers',async v=>{
   const request={...v,url:j.url,fields:j.fields||[]}
   if(!request.fields.length){
     user=await api('job',{...request,kind:'draft'});return ready(user.records.find(r=>r.url===j.url)||user.records[0])
   }
   await prepare(request)
 })
}
async function prepare(request){
 let {plan,record:r}=await api('prepare',request)
 user=await api('me');header()
 const missing=plan.filter(f=>!f.value&&!f.manual&&!f.resume)
 if(!missing.length)return ready(r,plan)
 show('A few questions for you',`<p class="small">${esc(r.company)} · ${esc(r.title)}<br>Glide won’t guess. Saved answers can be changed in your library.</p>
 ${missing.map(f=>`<div class="stack">${f.choices.length?select(f.label,'a'+f.index,[['','Choose an answer'],...f.choices]):area(f.label,'a'+f.index,'','Your answer')}<label class="small"><input type="checkbox" name="local${f.index}" ${f.localOnly?'checked disabled':''}> Only use this answer for this job</label></div>`).join('')}`,
 'Save answers',async b=>{
 const answers=missing.map(f=>({label:f.label,value:b['a'+f.index].trim(),local:f.localOnly||!!b['local'+f.index]})).filter(a=>a.value)
 if(!answers.length)throw Error('Enter an answer or return to this job later.')
 await prepare({...request,answers})
 },button('Finish later','jobs','link left'))
}
function ready(r,plan=[]){
 header()
 show('Application review',`<div><h2>${esc(r.title)}</h2><p>${esc(r.company)}</p></div>
 ${plan.map(f=>`<div class="record"><strong>${esc(f.label)}</strong><p>${esc(f.value||'Complete on the employer site')}</p></div>`).join('')}
 <small>${usageLine(r.usage)}. Matching runs locally.</small><div class="tip">Open the application form in Chrome. Click Glide Autofill to fill known answers immediately. Review before submitting. Mark the job applied once you’re done.</div>
 ${guide()}`,'',null,button('Mark applied','applied','outline',r.id)+`<a class="primary button" href="${esc(r.url)}" rel="noopener noreferrer" target="_blank">Open posting ${icon('go',16)}</a>`)
}


const labels={saved:'Saved',draft:'In progress',applied:'Applied'}
function usageLine(u={}){
 const cost=u.missing||u.unpriced?'cost unavailable':'$'+(u.cost||0).toFixed(6)+' estimated'
 const local='Local AI · '+(u.localCalls||0)+' runs · '+(u.localInput||0)+' input tokens · $0 API cost'
 if(!u.calls)return local
 return local+' · API · '+(u.calls||0)+' calls · '+(u.input||0)+' in / '+(u.output||0)+' out tokens · '+cost+(u.missing?' · incomplete usage':'')
}
function recordCard(r){
 const applied=r.kind==='applied'
 return `<div class="between record"><div><div class="tag ${applied?'green':'blue'}">${esc(labels[r.kind])}</div><h3>${esc(r.title)}</h3>
 <div class="small">${esc(r.company)}${applied&&r.updated?' · Marked applied '+new Date(r.updated).toLocaleDateString():''}${!applied&&r.deadline?' · Due '+esc(r.deadline):''}${!applied&&r.missing?.length?' · '+r.missing.length+' need input':''}</div>${r.kind==='saved'?'':'<small>'+usageLine(r.usage)+'</small>'}</div>
 <div class="row">${button(applied?'Correct status':'Continue application','continueJob','outline',r.id)}${applied?`<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Posting ${icon('go',15)}</a>`:button('Review','review','outline',r.id)+button('Mark applied','applied','subtle',r.id)}${ib('trash','remove','Remove job',r.id)}</div></div>`
}
function myJobs(){
 const rows=(user.records||[]).filter(r=>!tab||tab===r.kind)
 if(tab==='applied')rows.sort((a,b)=>b.updated-a.updated)
 main.innerHTML=`<section class="focus"><div class="between"><h1>${tab==='applied'?'Applied':'My jobs'}</h1>${button(icon('link')+' Apply by link','apply','primary')}</div>
 <div class="switch">${Object.entries({'':'All jobs',...labels}).map(([k,v])=>button(v,'tab',tab===k?'active':'',k)).join('')}</div>
 ${tab!=='applied'&&user.lastBatch?.some(id=>record(id)?.kind!=='applied')?button('Reopen last batch','reopen')+' <small>Review mode · No new attachments</small>':''}
 <div class="stack">${rows.map(recordCard).join('')||blank('bag','No jobs here yet','Save a role or start an application to track it here.',button('Find jobs','find','primary'))}</div></section>`
}
async function save(id){
 const j=list.find(x=>x.id===id)||detail
 if(record(id))return navigate('jobs')
 user=await api('job',{url:j.url,kind:'saved'})
 header();if(page==='find')results()
 if(modal.open)modal.close()
 toast('Saved to My jobs')
}
async function action(k,v){
 switch(k){
 case 'suggested':return requireUser(()=>{
   filters.q=filters.q||profile().q||''
   filters.sort='Best match'
   limit=12
   if(!filters.type&&profile().type!=='Both')filters.type=profile().type||''
   navigate('suggested')
 })
 case 'addRow':return $('#rows-'+v).insertAdjacentHTML('beforeend',repeatRow(v))
 case 'pick':return pick(v)
 case 'pickall':{
   const key=serial
   const res=await api('search',{sort:'Newest',days:page==='suggested'?'0':'7',related:page==='suggested',...filters,limit:20000})
   if(key!==serial)return toast('Search changed. Select again.')
   for(const j of res.items)if(record(j.id)?.kind!=='applied')selectedJobs.set(j.id,{id:j.id})
   if(res.items.length<res.total)toast('Selected the first '+res.items.length+' results. Narrow your search for more.')
   return updateSelection()
 }
 case 'unpick':selectedJobs.clear();return updateSelection()
 case 'batch':return requireUser(()=>launchBatch())
 case 'autoapply':return requireUser(()=>launchBatch(true))
 case 'target':filters.target=filters.target===v?'':v;limit=12;return results()
 case 'find':delete filters.target;return navigate(k)
 case 'apply':return navigate(k)
 case 'history':return requireUser(async()=>{user=await api('me');tab='applied';navigate('jobs')})
 case 'jobs':return requireUser(async()=>{user=await api('me');tab='';navigate('jobs')})
 case 'continueJob':return requireUser(()=>launchBatch(false,true,v))
 case 'reopen':return requireUser(()=>launchBatch(false,true))
 case 'tab':tab=v;header();return myJobs()
 case 'close':return modal.close()
 case 'google':return google(modal.open?afterLogin:undefined)
 case 'login':return auth()
 case 'toggle':return auth(v==='register',afterLogin)
 case 'edit':return editProfile()
 case 'account':return account()
 case 'library':return library()
 case 'answer':return editAnswer(v)
 case 'forget':user=await api('forget',{uid:v});return library()
 case 'logout':uploadSelection.clear();sessionStorage.removeItem(selectionKey());selectedJobs.clear();user=await api('logout');filters={};return navigate('find')
 case 'delete':return show('Delete your account?','<p>This permanently removes your profile, résumé, answers, saved jobs and application history from Glide.</p>','Delete all my data',async()=>{sessionStorage.removeItem(selectionKey());user=await api('delete');selectedJobs.clear();filters={};navigate('find')})
 case 'filters':return filterDialog()
 case 'clear':filters={};limit=12;return navigate(page)
 case 'chip':delete filters[v];return navigate(page)
 case 'more':limit+=12;return results()
 case 'detail':return showJob(v)
 case 'start':return requireUser(()=>lookup(detail.url))
 case 'save':return requireUser(()=>save(v))
 case 'review':return lookup(record(v).url)
 case 'applied':return show('Mark as applied?',`<p>Confirm you submitted <b>${esc(record(v).title)}</b> on the employer’s site. Glide will block another fill for this posting.</p>`,'Yes, I submitted',async()=>{user=await api('job',{url:record(v).url,kind:'applied'});selectedJobs.delete(v);rememberSelection();tab='applied';navigate('jobs')})
 case 'remove':return show('Remove this job?',`<p>This also removes job-specific answers${record(v).kind==='applied'?' and the duplicate protection for this position':''}.</p>`,'Remove job',async()=>{user=await api('remove',{id:v});navigate(page)})
 case 'alerts':return alerts()
 case 'seen':user=await api('seen');header();return modal.close()
 case 'matches':{
   const {q,type,location,mode,min,sponsor,level}=profile()
   filters={q,type:type==='Both'?'':type,location,mode,min,sponsor,level,sort:'Newest'}
   return navigate('find')
 }
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]'),card=e.target.closest('[data-id]')
 if(b?.dataset.act==='dropRow')return b.closest('[data-group]').remove()
 if(b)action(b.dataset.act,b.dataset.v).catch(error)
 else if(card&&!e.target.closest('details'))showJob(card.dataset.id).catch(error)
})
modal.addEventListener('close',()=>{if(!modal.open){modal.innerHTML='';if(page==='apply')applyPage();if(page==='jobs')myJobs()}})
async function sync(){
 const previous=user
 user=await api('me')
 if(previous.email!==user.email){restoreSelection();filters={};navigate('find');return}
 header()
 let changed=false
 for(const [id] of selectedJobs)if(record(id)?.queued||record(id)?.kind==='applied'){selectedJobs.delete(id);changed=true}
 if(changed)updateSelection()
 if(!modal.open&&['find','suggested'].includes(page)&&user.records?.some(r=>(r.queued||r.kind==='applied')&&!previous.records?.some(p=>p.id===r.id&&(p.queued||p.kind==='applied'))))await results()
 if(user.notices?.some(n=>n.time>user.seen&&!previous.notices?.some(m=>m.id===n.id&&m.text===n.text)))toast('New notification · Check the bell for details')
 if(!modal.open&&page==='jobs')myJobs()
}
user=await api('me')
restoreSelection()
navigate('find')
window.addEventListener('focus',()=>sync().catch(error))
setInterval(()=>sync().catch(error),60000)

