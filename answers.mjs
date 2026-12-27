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
export const clean=s=>s.trim().replace(/^[*\s]+|[*\s]+$/g,'').replace(/\s+/g,' ').toLowerCase()
export function fieldInfo(f,p){
  const label=clean(f.label)
  const name=Object.keys(mappings).find(k=>mappings[k].includes(label))
  const manual=f.manual||!label||/password|secret|social security|\bssn\b|credit card|passport|tax id|bank account|verification code|captcha|signature|attestation|privacy policy|consent|terms of use|i (consent|certify|agree|acknowledge)/i.test(label)||['checkbox','manual','multi_value_multi_select'].includes(f.type)
  const include=!!f.required||p.scope==='links'&&['linkedin','github','portfolio'].includes(name)
  return {name,manual,include,label}
}
export function resolve(f,p,answers,id){
  const {name,manual,include,label}=fieldInfo(f,p)
  if(!include)return null
  const file=['file','input_file'].includes(f.type)
  const resume=name==='resume'&&file
  if(manual||file&&!resume)return {...f,manual:true,value:''}
  const stored=answers.find(a=>clean(a.label)===label&&a.scope===id)||answers.find(a=>clean(a.label)===label&&!a.scope)
  let value=resume?p.resume?.name:name==='full'?(p.first&&p.last?p.first+' '+p.last:''):name&&name!=='resume'?p[name]:''
  value=value||(!file&&stored?.value)||''
  if(f.choices?.length)value=f.choices.find(c=>c===value)||f.choices.find(c=>c===stored?.value)||''
  return {...f,value:value||'',resume}
}
