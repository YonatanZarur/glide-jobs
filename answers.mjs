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
 const include=!!f.required||p.scope==='links'&&['linkedin','github','portfolio'].includes(name)
 return {name,manual,include,label}
}
export function choice(value,choices){
 if(!choices?.length||!value)return value||''
 const options=choices.filter(c=>c.trim().toLowerCase()===value.trim().toLowerCase())
 return options.length===1?options[0]:''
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
 let value=choice(profile,f.choices),source='Profile'
 if(!value&&!file){
   value=choice(stored,f.choices)
   source=scoped.length?'This job':'Answer library'
 }
 return {...f,value,resume,localOnly,source:value?source:'Needs your answer',unrecognized:!name&&!file&&!localOnly&&!pool.length}
}
