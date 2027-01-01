import {locationFor,inference} from './evidence.js'
import {intent,sensitive} from './intent.js'
import {equivalent} from './options.js'
import {extraFields,perEmployer,documents,mappingKeys} from './profile.js'
import {meaning,near,dateValue} from './meaning.js'
import {choice} from './choices.js'
export {choice}
// Only whole, unambiguous labels can use a profile value.
const mappings={
  first:['first name','given name'],last:['last name','surname','family name'],
  full:['full name','first and last name'],email:['email','email address','e-mail','e-mail address'],
  phone:['phone','phone number','mobile phone','mobile number'],city:['city','current city'],
  country:['country of residence'],state:['state of residence'],zip:['zip code','postal code'],
  school:['school','university','college / university','school name'],degree:['degree','degree type'],
  availability:['available start date'],relocation:['open to relocating?'],major:['major','field of study'],year:['graduation year','expected graduation year'],
  linkedin:['linkedin','linkedin profile','linkedin url','linkedin profile url'],
  github:['github','github profile','github url','github profile url'],
  portfolio:['portfolio','portfolio url','personal website'],
  authorized:['are you legally authorized to work in the united states?'],
  sponsorship:['will you now or in the future require sponsorship for employment visa status in the united states?'],
  gpa:['gpa','cumulative gpa'],resume:['resume','résumé','resume/cv','resume / cv','cv','upload resume','upload your resume']
}
Object.assign(mappings,{
  employer:['current employer','current company','name of current employer'],
  recentEmployer:['who is your current or most recent employer','current or most recent employer'],
  recentTitle:['what is your current or most recent job title','current or most recent job title'],
  preferred:['preferred first name','what is your preferred first name'],
  notice:['notice period','what is your notice period'],
  title:['current job title','current position title'],
})
mappings.city.push('location (city)','city of residence')
mappings.relocation.push('are you willing to relocate','willing to relocate','are you open to relocation')
mappings.linkedin.push('linkedin profile link','link to your linkedin profile')
mappings.github.push('github profile link','link to your github profile')
mappings.phone.push('mobile phone number','contact phone number','telephone number')
mappings.authorized.push('are you legally authorized to work in the us','are you legally authorized to work in the u.s.')
mappings.year.push('what year do you expect to graduate','what year will you graduate')
mappings.resume.push('attach resume','upload cv','cv/resume','resume or cv')
export const clean=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim()
 .replace(/[✱✳＊]/g,'*').replace(/^[*\s]+|[?:*\s]+$/g,'').replace(/\s*(?:\((required|optional|mm\/yyyy|mm\/dd\/yyyy|yyyy-mm-dd)\)|\[(required|optional)\])$/,'').replace(/[?:*\s]+$/g,'').trim()
Object.assign(mappings,{
 address:['address 1','address line 1','street address','street address 1','address line one','home street address'],
 address2:['address 2','street address 2','address line 2','apartment suite unit'],
 phoneType:['phone type','phone device type','type of phone','telephone type'],
 middle:['middle name','legal middle name']
})
mappings.first.push('legal first name','first name (legal)','first name (given name)','given name(s)')
mappings.last.push('legal last name','surname','family name','last name (family name)','last name (legal)')
mappings.full.push('full name (first and last)')
mappings.email.push('email address','e-mail','e-mail address','confirm email address','confirm email')
mappings.phone.push('phone number','mobile','mobile number','cell phone','cell phone number','telephone','primary phone')
mappings.zip.push('zip','zip code','zipcode','postal code','zip/postal code','zip / postal code','postal / zip code','postcode')
mappings.state.push('state','state/province','state / province','state or province','state/province/region','current state')
mappings.country.push('country','country/region','country / region','current country','country of residence (current)')
mappings.city.push('current city','town/city','city/town','city of current residence')
mappings.school.push('school or university','school / university','school or university name','university','college','college or university','university name','school name','school/university','name of institution')
mappings.degree.push('degree type','degree level','type of degree')
mappings.major.push('field of study','major / field of study','area of study')
mappings.year.push('expected graduation year','graduation year','anticipated graduation year','year of graduation')
mappings.authorized.push('are you authorized to work in the united states','are you legally eligible to work in the united states','are you legally authorized to work in the united states of america','are you authorized to work in the us','are you legally authorized to work in the u.s')
mappings.sponsorship.push('will you now or in the future require visa sponsorship to work in the united states','will you now or in the future require sponsorship to work in the us')
mappings.linkedin.push('linkedin url','linkedin profile url','linkedin profile','linkedin link')
mappings.github.push('github profile url','github url','github profile')
mappings.resume.push('attach your resume','upload resume/cv','resume / curriculum vitae','curriculum vitae','resume/cv upload')
for(const {key,label,aliases} of extraFields){
 if(key!=='forCompany')(mappings[key]??=[]).push(label,...aliases)
}
mappings.website.push('website','personal site')
mappings.coverLetter=['cover letter','attach cover letter','upload cover letter','upload your cover letter']
mappings.transcript=['transcript','upload transcript','academic transcript','unofficial transcript','school transcript']
mappings.first.push('given name(s) - latin script','legal given name','first (given) name','first name as it appears on your legal documents')
mappings.last.push('family name - latin script','legal family name','last (family) name','family name(s)')
mappings.phone.push('primary phone number','phone (mobile)','mobile telephone number','contact number','telephone (mobile)')
mappings.phoneCountry.push('country phone code','phone country code','country calling code','dial code')
mappings.address.push('address line 1 (street address)','street address line 1','address line 1 (street name and number)')
mappings.city.push('city or town','current location (city)','city name')
mappings.school.push('college/university','school / college / university','college or university name','name of your university','name of school','educational institution','university / college','current school','current university')
mappings.major.push('major/field of study','primary major','current major','major or field of study','what is your major','area of concentration')
mappings.degree.push('degree you are pursuing','degree currently pursuing','degree pursued','current degree program')
mappings.linkedin.push('linkedin profile (url)','linkedin (url)','linkedin page','your linkedin url','linkedin profile address')
mappings.gpa.push('current gpa','overall gpa','current cumulative gpa')
mappings.availability.push('earliest start date','earliest available start date','date available to start','available to start')
mappings.age18.push('are you 18 years or older','are you at least 18 years of age','are you 18 or older')
mappings.resume.push('resume / cv upload','upload your resume/cv','resume attachment','attach resume/cv')
mappings.state.push('state / territory','state/territory','state or territory','state / province / region')
mappings.availability.push('when can you start','when would you be able to start','what is your earliest available start date')
mappings.sponsorship.push('will you now or in the future require employer sponsorship for employment authorization in the united states')
mappings.referred.push('were you referred by a current employee')
mappings.source.push('how did you hear about this opportunity')
mappings.address.push('address','current address')
mappings.school.push('institution','where are you pursuing your undergraduate education')
mappings.degree.push('degree pursuing or received','degree received or pursuing')
mappings.enrolled.push('currently attending','currently enrolled')
mappings.gpa.push('overall cumulative gpa')
mappings.skills.push('relevant skills')
mappings.certifications.push('certifications')
const aliases=new Map(Object.entries(mappings).flatMap(([name,labels])=>labels.map(label=>[clean(label),name])))
function alias(label){
 const key=clean(label).replace(/ is required$/,'').replace(/^please (?:enter|provide|select|indicate|list) (?:your )?/,'').replace(/^(what is|what.s) your /,'')
 return aliases.get(key)||aliases.get(key.replace(/^(?:please )?(?:enter|provide|share|what is|what's) (?:your )?/,'').replace(/^your /,''))
}
export const bankKey=s=>alias(s)?'field:'+alias(s):'question:'+clean(s)
export const specific=s=>/\b(our|us here|this|here|your interest|our company|interested in working|motivates you|recruiter|at our|relationship with|employed by|your connection|about us|why|previously|conflict|referral|referred|sponsor\w*|worked (at|for)|apply|applying|applied|position|opportunity|this country|the country|the role|relocate to|join|agreement\w*|non-compete)\b/i.test(s)&&!alias(s)
// Sponsorship timing is separate from authorization and residency. Require a US question
// or a single US listing location, and never treat a profile address as a work country.
function sponsorshipField(label,location=''){
 const q=label.replace(/\bu\.?s\.?(?:a\.?)?(?=\s|$)/g,'united states').replace(/[,()]/g,' ').replace(/\s+/g,' ').trim()
 if(!/sponsor/.test(q))return
 const explicit=/\bunited states\b/.test(q)
 if(!explicit&&!/^(?:[\w .'-]+,\s*){0,2}(?:united states(?: of america)?|u\.?s\.?(?:a\.?)?)$/i.test(location.trim()))return
 const prompt=q.replace(/ (?:to (?:continue )?work(?:ing)? )?in (?:the )?united states(?: of america)?(?= |$)/,'').replace('united states visa','visa')
 if(/^will you need the company to sponsor a work visa$/.test(prompt))return 'sponsorship'
 const m=prompt.match(/^(?:will|do|would) you (now or in the future |currently or in the future |in the future |currently |ever )?(?:need|require) (?:an? )?(?:(?:work|employment|immigration|employer|visa) )*sponsorship(?: for (?:an? )?(?:employment |work )?visa(?: status)?)?(?: (now or in the future|in the future|now|currently|at any point in the future))?$/)
 if(!m||m[1]&&m[2])return
 const timing=(m[1]||m[2]||'').trim()
 if(/or in the future|ever/.test(timing))return 'sponsorship'
 if(/in the future/.test(timing))return 'sponsorFuture'
 if(/^(now|currently)$/.test(timing))return 'sponsorNow'
 return 'sponsorship'
}
export function fieldInfo(f,p){
 const label=clean(f.label)
 const semantic=meaning(label,f.context)
 const detail=intent({...f,section:f.section||f.context},p,semantic.reverse)
 const blocked=/\b(reference|referee|emergency contact|parent|guardian|supervisor|referrer)\b/i.test(f.context||'')
 let name=blocked?undefined:detail.group?detail.key:alias(label)||semantic.name||sponsorshipField(label,f.jobLocation)||detail.key||near(label,aliases)
 if(detail.key==='conditionalGraduation'||detail.key==='conditionalDegree')name=detail.key
 if(name==='undergraduateTranscript')name=p.transcriptLevel==='Undergraduate'?'transcript':undefined
 if(name==='degreeCompleted'&&f.type!=='checkbox'&&!f.choices?.some(v=>/^yes$/i.test(v))&&label==='degree completed')name=undefined
 if(name==='country'&&/phone/i.test(f.context||''))name='phoneCountry'
 const geo=!blocked&&locationFor(f,p,label,name)
 const fact=!blocked&&inference(label,p,f)
 if(geo)name=geo.key
 if(fact)name=fact.key
 const otherAddress=!geo&&['city','country','state','zip','address','address2'].includes(name)&&!detail.group&&/permanent|preferred|job location|work location|university|school|college|education|employer|employment/i.test(f.context||'')
 const manual=otherAddress||detail.manual||blocked||f.manual||!label||/password|secret|social security|\bssn\b|credit card|passport|tax id|bank account|verification code|captcha|signature|attestation|privacy policy|consent|terms of use|i (consent|certify|agree|acknowledge)/i.test(label)||(f.type==='checkbox'&&!['degreeCompleted','enrolled','fullStudent','age18','relocation','travel','returning','remote'].includes(name))||f.type==='manual'||f.type==='multi_value_multi_select'&&name!=='gpa'
 const include=p.scope==='known'||p.scope==='all'||!!f.required||p.scope==='links'&&['linkedin','github','portfolio','website'].includes(name)
 return {name,permit:sponsorshipField(label,f.jobLocation),geo,fact,manual,include,label,reverse:semantic.reverse,group:geo&&geo.scope!=='home'?geo.scope:detail.group,confidence:name?(detail.key===name?detail.confidence:1):0}
}
export function resolve(f,p,answers,id,company=''){
 const {name,geo,fact,manual,include,label,reverse,group,confidence}=fieldInfo(f,p)
 if(!include)return null
 const file=['file','input_file'].includes(f.type),resume=name==='resume'&&file
 const document=file&&documents.includes(name)?name:null
 if(manual||file&&!document)return {...f,manual:true,value:'',source:'Manual'}
 const permit=['sponsorship','sponsorNow','sponsorFuture'].includes(name)&&sponsorshipField(label,f.jobLocation)
 const key=name&&!reverse?'field:'+name:bankKey(label),localOnly=!!group||perEmployer.has(name)||!permit&&specific(label)||(!name&&company.length>2&&label.includes(company.toLowerCase()))
 const recordKey=group?group+':'+(f.ordinal||0)+':'+(name||bankKey(label)):''
 const candidates=answers.filter(a=>{
   if(a.recordKey||recordKey)return !!recordKey&&a.recordKey===recordKey&&a.scope===id
   if(a.intent?.startsWith('US:'))return !!permit&&(a.intent==='US:'+name||a.intent==='US:sponsorship'&&a.value==='No'&&['sponsorNow','sponsorFuture'].includes(name))
   if(clean(a.label)===label||bankKey(a.label)===key)return true
   if(name&&!reverse&&mappingKeys.includes(name)&&!a.mapping&&fieldInfo({label:a.label},p).name===name)return true
   const candidate=meaning(clean(a.label))
   return name&&candidate.name===name&&!!candidate.reverse===!!reverse
 })
 const scoped=candidates.filter(a=>a.scope===id)
 const pool=scoped.length?scoped:candidates.filter(a=>!a.scope&&!localOnly)
 const exact=pool.filter(a=>clean(a.label)===label)
 const values=new Set((exact.length?exact:pool).map(a=>a.value))
 const stored=values.size===1?[...values][0]:''
 let profile=document?p[document]?.name:name==='full'?(p.first&&p.last?p.first+' '+p.last:''):name&&!documents.includes(name)?p[name]:''
 if(group==='employment')profile=p.employment?.[f.ordinal||0]?.[name]||''
 if(group==='education'&&f.ordinal)profile=p.education?.[f.ordinal-1]?.[name]||''
 if(geo)profile=geo[name]||''
 if(fact)profile=fact.value
 if(name==='degreeCompleted'&&!/^(yes|no)$/i.test(profile))profile=''
 if(name==='enrolledOrRecent')profile=p.enrolled==='Yes'&&f.choices?.filter(c=>/^yes [—–-] i am currently enrolled in a degree program(?:me)?$/i.test(c)).length===1?f.choices.find(c=>/^yes [—–-] i am currently enrolled/i.test(c)):''
 if(name==='conditionalDegree')profile=p.enrolled==='Yes'?p.degree:''
 if(name==='conditionalGraduation')profile=p.enrolled==='Yes'?p.gradDate:''
 if(name==='state'&&/u\.?s\.? state/.test(label)&&!['us','usa','united states'].includes(clean(p.country||'')))profile=''
 if(group==='education'&&/^\d{4}-\d\d-\d\d$/.test(profile)){
   if(/date year/.test(label))profile=profile.slice(0,4)
   if(/date month/.test(label))profile=dateValue(profile,f,'gradMonth')
 }
 if(!name&&p.permits?.length){
   const match=label.match(/^(are you (?:legally )?authorized to work|do you currently require visa sponsorship|will you require visa sponsorship) in ([a-z ]+)$/)
   const rows=match&&p.permits.filter(r=>clean(r.country||'')===match[2])
   if(rows?.length===1)profile=rows[0][match[1].startsWith('are')?'authorized':match[1].startsWith('do')?'sponsorNow':'sponsorFuture']
 }
 if(name==='gradMonth')profile=p.gradDate
 if(name==='gradDate'&&f.type==='lookup'&&!f.choices?.length&&!f.ordinal&&p.term&&profile)profile=p.term+' '+profile.slice(0,4)
 if(name==='gpa'&&/undergraduate/i.test(label)&&!/^(?:ba|bs|bsc|bachelor)/i.test((p.degree||'').replaceAll('.','')))profile=''

 let derived=''
 if(!profile&&!stored&&['sponsorship','sponsorNow','sponsorFuture'].includes(name)){
   const yes=[p.sponsorship,p.sponsorNow,p.sponsorFuture].includes('Yes')
   if(name==='sponsorship'&&[p.sponsorNow,p.sponsorFuture].includes('Yes'))profile='Yes'
   else if(!yes&&(p.sponsorship==='No'||p.sponsorNow==='No'&&p.sponsorFuture==='No'))profile='No'
   if(profile)derived='Saved US sponsorship answers'

 }
 if(name==='currentLocation'&&!profile&&p.city&&p.state)profile=p.city+', '+p.state
 if(name==='full'&&p.legalName)profile=p.legalName
 if(name==='year'&&!profile)profile=p.gradDate?.slice(0,4)
 if((perEmployer.has(name)||name==='coverLetter'&&p.forCompany)&&(!company||clean(company)!==clean(p.forCompany||'')))profile=''
 if(reverse)profile=profile==='Yes'?'No':profile==='No'?'Yes':''
 const mapped=pool.find(a=>a.mapping&&clean(a.label)===label)
 if(mapped&&sensitive.test(label))return {...f,manual:true,value:'',source:'Confirm the answer on site'}
 if(mapped&&!document&&!reverse&&!group)profile=Object.hasOwn(p,mapped.mapping)&&typeof p[mapped.mapping]==='string'?p[mapped.mapping]:''
 const select=value=>{
   if(!value)return ''
   if(f.type==='select-multiple'){
     const options=value.split(/[,;\n]/).map(s=>choice(s.trim(),f.choices,name))
     return options.every(Boolean)?[...new Set(options)].join('\n'):''
   }
   const formatted=dateValue(value,f,name)
   const record=geo||p
   const match=choice(formatted,f.choices,name,record.country)||equivalent(name==='gradDate'?'graduation':name,value,f.choices,record,label)
   if(match)return match
   if(name==='major'&&/^engineering sciences?$/i.test(value)&&/field of study|broad category/.test(label)){
     const broad=f.choices.filter(c=>/^(general )?engineering$/i.test(c))
     if(broad.length===1&&!f.choices.some(c=>/engineering/i.test(c)&&c!==broad[0]))return broad[0]
   }
   if(name==='degree'&&/^bachelor/i.test(value)&&f.choices?.includes('Undergraduate')&&!f.choices.some(c=>/bachelor/i.test(c)))return 'Undergraduate'
   return ''
 }
 if(!profile&&name==='gradDate'&&stored&&!/^\d{4}-\d\d-\d\d$/.test(stored)&&!exact.length)return {...f,value:'',source:'Needs your answer'}
 let value=select(profile),source=mapped?'Learned mapping':derived||'Profile'
 if(!file&&!mapped&&(!group||scoped.length)&&(!value||scoped.length||exact.some(a=>a.correct))&&(scoped.length||!profile||exact.length)){
   value=select(stored)
   source=scoped.length?'This job':'Answer library'
 }
 if(f.type==='checkbox'&&value!=='Yes')return {...f,value:'',manual:true,source:'Manual'}
 return {...f,value,recordKey,document,resume,regionCountry:geo?.country,locationScope:geo?.scope,localOnly,confidence:value?confidence||1:0,source:value?source:'Needs your answer',unrecognized:!name&&!file&&!localOnly&&!pool.length}
}
