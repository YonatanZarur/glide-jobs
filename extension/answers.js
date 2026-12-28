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
 .replace(/^[*\s]+|[?:*\s]+$/g,'').replace(/\s*\((required|optional)\)$/,'').trim()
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
const aliases=new Map(Object.entries(mappings).flatMap(([name,labels])=>labels.map(label=>[clean(label),name])))
function alias(label){
 const key=clean(label)
 return aliases.get(key)||aliases.get(key.replace(/^(?:please )?(?:enter|provide|share|what is|what's) (?:your )?/,'').replace(/^your /,''))
}
export const bankKey=s=>alias(s)?'field:'+alias(s):'question:'+clean(s)
export const specific=s=>/\b(our|us here|this|here|your interest|our company|interested in working|motivates you|recruiter|at our|relationship with|employed by|your connection|about us|why|previously|conflict|referral|referred|sponsor\w*|worked (at|for)|apply|applying|applied|position|opportunity|this country|the country|the role|relocate to|join|agreement\w*|non-compete)\b/i.test(s)&&!alias(s)
export function fieldInfo(f,p){
 const label=clean(f.label),name=alias(label)
 const manual=f.manual||!label||/password|secret|social security|\bssn\b|credit card|passport|tax id|bank account|verification code|captcha|signature|attestation|privacy policy|consent|terms of use|i (consent|certify|agree|acknowledge)/i.test(label)||['checkbox','manual','multi_value_multi_select'].includes(f.type)
 const include=p.scope==='all'||!!f.required||p.scope==='links'&&['linkedin','github','portfolio'].includes(name)
 return {name,manual,include,label}
}
export function resolve(f,p,answers,id,company=''){
 const {name,manual,include,label}=fieldInfo(f,p)
 if(!include)return null
 const file=['file','input_file'].includes(f.type),resume=name==='resume'&&file
 if(manual||file&&!resume)return {...f,manual:true,value:'',source:'Manual'}
 const key=bankKey(label),localOnly=specific(label)||(!name&&company.length>2&&label.includes(company.toLowerCase()))
 const candidates=answers.filter(a=>bankKey(a.label)===key)
 const scoped=candidates.filter(a=>a.scope===id)
 const pool=scoped.length?scoped:candidates.filter(a=>!a.scope&&!localOnly)
 const exact=pool.filter(a=>clean(a.label)===label)
 const values=new Set((exact.length?exact:pool).map(a=>a.value))
 const stored=values.size===1?[...values][0]:''
 const profile=resume?p.resume?.name:name==='full'?(p.first&&p.last?p.first+' '+p.last:''):name&&name!=='resume'?p[name]:''
 let value=choice(profile,f.choices,name),source='Profile'
 if(!value&&!file&&(!profile||exact.length)){
   value=choice(stored,f.choices,name)
   source=scoped.length?'This job':'Answer library'
 }
 return {...f,value,resume,localOnly,source:value?source:'Needs your answer',unrecognized:!name&&!file&&!localOnly&&!pool.length}
}
