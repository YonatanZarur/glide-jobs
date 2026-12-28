export const profile={type:'Internship',first:'Jamie',last:'Sample',email:'jamie@example.test',school:'Example University',
 gradDate:'2028-05-17',schoolStart:'2024-09-03',major:'Computing',degree:'BSc',city:'Boston',country:'United States',
 relocation:'Yes',authorized:'Yes',sponsorNow:'No',sponsorFuture:'Yes',languages:'English, French',phone:'5551234567',
 education:[{school:'Previous College'}],employment:[{employer:'Example Labs',title:'Developer'},{employer:'Synthetic Inc',title:'Intern'}],
 resume:{name:'example.pdf',data:Buffer.from('%PDF-1.7 sample resume').toString('base64')}}
const input=(label,attrs='',id='answer')=>`<label>${label}<input id="${id}" required ${attrs}></label>`
const button='<button id="final" type="submit">Submit Application</button>'
const school=input('University'),email=input('Email','type=email')
const combo=(fail=false)=>`<div class="field"><label for="answer">Academic institution</label>
<input id="answer" required role=combobox aria-controls="list"><input type="hidden" id="schoolId"><div id="list" role="listbox"></div></div>
<script>
answer.oninput=()=>setTimeout(()=>{
 if(!answer.value)return
 list.innerHTML='<div role="option" data-value="bad">Example University Extension</div><div role="option" data-value="U42">Example University</div>'
 list.onclick=event=>{${fail?'':'schoolId.value=event.target.dataset.value;'}list.innerHTML=''}
},140)
</script>`
const radio=`<fieldset><legend>Are you willing to relocate?</legend>
<label><input type=radio name=move required value=1>Yes</label><label><input type=radio name=move required value=0>No</label></fieldset>`
const script=body=>'<script>'+body+'</script>'
const apply=html=>'<h1>Apply for internship</h1><form id="app">'+html+button+'</form>'
const step=(text,next)=>`<form id="app">${text}<button type="button" id="more">Save and Continue</button></form>`+script('more.onclick=()=>setTimeout(()=>app.innerHTML='+JSON.stringify(next+button)+',170)')
const entry='<h1>Internship</h1>'
export const fixtures=[
 apply(input('Given name')),apply(input('Family name')),apply(combo()),apply(radio),
 apply('<label>Degree<select id="answer" required><option value="">Choose</option><option value="b">BSc</option></select></label>'),
 apply(input('When will you complete your degree?','type=date')),apply(input('Résumé / CV','type=file accept=".pdf"')),
 apply('<input required placeholder="Where are you currently enrolled?" id="answer">'),
 apply('<label>Languages spoken<select multiple required id="answer"><option value="en">English</option><option value="de">German</option><option value="fr">French</option></select></label>'),
 apply('<label><input type=checkbox id=answer required>Willing to relocate</label>'),
 apply('<section><h2>Education 1</h2>'+school+'</section><section><h2>Education 2</h2>'+input('University','','prior')+'</section>'),
 apply('<div id="shadow"></div>'+script('shadow.attachShadow({mode:"open"}).innerHTML='+JSON.stringify(email))),
 apply('<iframe srcdoc="'+school.replaceAll('"','&quot;')+'"></iframe>'),
 step(input('Email'),input('Field of study')),
 entry+'<a target="_blank" rel="noopener" href="https://other.test/apply/15">Apply Now</a>',
 entry+'<a href="/redirect">Apply</a>',
 entry+'<button id=start>Start Application</button>'+script('start.onclick=()=>setTimeout(()=>document.body.innerHTML='+JSON.stringify(apply(school))+',480)'),
 apply(radio+script('document.onchange=()=>{if(!document.getElementById("answer"))app.insertAdjacentHTML("afterbegin",'+JSON.stringify(input('City'))+')}')),
 apply(input('Email')+script('answer.onchange=()=>{let old=answer;setTimeout(()=>{let n=old.cloneNode();n.value=old.value;old.replaceWith(n)},100)}')),
 apply(input('Are you legally authorized to work in the United States?')),
 apply(input('Will you require visa sponsorship in the United States in the future?')),
 apply(input('Do you currently require visa sponsorship in the United States?')),
 apply(input('Are you NOT authorized to work in the United States?')),
 apply(input('Which campus is home base?')),apply(input('Which campus is home base?')),
 apply(input('I certify that the information is true','type=checkbox')),
 apply(email+'<div role="alert">Please correct your email</div>'),
 apply(combo(true)),apply('<input type=password required>'),entry+'<button>Apply</button>',
 apply('<section><h2>Employment 1</h2>'+input('Job title')+'</section><section><h2>Employment 2</h2>'+input('Job title','','prior')+'</section>'),
 apply('<input aria-label="Phone number" required id="answer">'+script('answer.addEventListener("input",()=>window.saved=answer.value)')),
 apply('<label>Technical focus<textarea required id="answer"></textarea></label>'),
 apply('<div data-sitekey="fake">Verify you are human</div>'+email),
 apply('<button type="button" id="answer" role="combobox" aria-label="Degree" aria-required="true" aria-controls="items">Select</button><div id="items" hidden><div role="option">BSc</div></div>'+script('answer.onclick=()=>items.hidden=false;items.onclick=()=>{answer.textContent="BSc";items.hidden=true}')),
 apply('<input aria-labelledby="title" id="answer" required><span id=title>University</span>'),
 apply(input('First name')+'<button type="button" aria-label="Submit application" onclick="window.sent=true">Continue</button>'),
 apply('<input type="date" required id="answer" aria-label="Enrollment date">'),
 ...['react','vue','angular'].map(framework=>apply('<app-root id="target" data-framework="'+framework+'"></app-root><script src="/components.js"></script>'))
]
export function html(path){
 const i=Number(path.split('/').pop())
 const content=path.startsWith('/apply/')?apply(email):fixtures[i-1]
 return '<!doctype html><title>Application '+i+'</title>'+script('document.addEventListener("submit",event=>{event.preventDefault();window.sent=true})')+content
}
