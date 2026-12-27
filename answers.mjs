// Only whole, unambiguous labels can use a profile value.
const mappings={
  first:['first name','firstname','given name'],last:['last name','lastname','surname','family name'],
  full:['full name','first and last name'],email:['email','email address','e-mail','e-mail address'],
  phone:['phone','phone number','mobile phone','mobile number','telephone number','mobile phone number','cell phone number'],city:['city','current city'],
  country:['country of residence'],state:['state of residence'],zip:['zip code','postal code'],
  school:['school','university','college / university','school name'],degree:['degree','degree type'],
  availability:['available start date','earliest start date','when can you start','when are you available to start'],relocation:['open to relocating','are you willing to relocate','are you open to relocation'],major:['major','field of study'],year:['graduation year','expected graduation year','what year do you expect to graduate','what year will you graduate'],
  linkedin:['linkedin','linkedin profile','linkedin url','linkedin profile url'],
  github:['github','github profile','github url','github profile url'],
  portfolio:['portfolio','portfolio url','personal website'],
  authorized:['are you legally authorized to work in the united states?'],
  sponsorship:['will you now or in the future require sponsorship for employment visa status in the united states?'],
  gpa:['gpa','cumulative gpa'],resume:['resume','résumé','resume/cv','resume / cv','cv','upload resume','upload your resume','upload cv','attach resume','upload resume/cv','resume (pdf)','resume/cv (pdf)']
}
export const clean=s=>s.normalize('NFKC').trim().toLowerCase()
  .replace(/^[*\s]+|[*\s?:]+$/g,'').replace(/\s*\(required\)$/,'').replace(/[*\s?:]+$/,'')
  .replace(/\s+/g,' ')

const aliases=new Map()
for(const [key,labels] of Object.entries({...mappings,
  preferred:['preferred name','preferred first name','what should we call you','what name do you go by'],
  notice:['notice period','how much notice do you need to give','how long is your notice period'],
  occupation:['current job title','current position title','current role title'],
  experience:['years of professional experience','how many years of professional experience do you have','total years of professional experience'],
  languages:['which languages do you speak','what languages do you speak']
}))for(const label of labels)aliases.set(normalizeAlias(label),key)
function alias(label){return aliases.get(normalizeAlias(label))}
function normalizeAlias(label){
  return clean(label).replace(/^(?:(?:please )?(?:enter|provide) |what is |what’s |what's )?(?:your )?/,'')
    .replace(/résumé/g,'resume').replace(/\s*\/\s*/g,'/').replace(/\bu\.?s\.?(?:a\.?)?$/,'united states')
}
export const jobOnly=label=>/\b(why|our|us here|join us|this (job|role|position|company|employer|organization|opportunity|team|opening)|company|employer|referr\w*|previously|worked (for|at)|conflict|how did you hear|salary|compensation|cover letter|interested in|apply(?:ing)? (to|for)|know anyone|relative|here)\b/i.test(label)

export function fieldInfo(f,p){
  const label=clean(f.label)
  const key=alias(label)
  const name=Object.hasOwn(mappings,key)?key:undefined
  const manual=f.manual||!label||/password|secret|social security|\bssn\b|credit card|passport|tax id|bank account|verification code|captcha|signature|attestation|privacy policy|consent|terms of use|i (consent|certify|agree|acknowledge)/i.test(label)||['checkbox','manual','multi_value_multi_select'].includes(f.type)
  const include=!!f.required||p.scope==='links'&&['linkedin','github','portfolio'].includes(name)
  return {name,manual,include,label,key}
}
export function option(value,choices){
  if(!value||!choices?.length)return value||''
  const norm=s=>s.trim().toLowerCase().replace(/\s+/g,' ')
  const matches=choices.filter(c=>norm(c)===norm(value))
  return matches.length===1?matches[0]:''
}
function lookup(answers,label,key,id,restricted){
  for(const scope of restricted?[id]:[id,'']){
    const bank=answers.filter(a=>(a.scope||'')===scope)
    const exact=bank.filter(a=>clean(a.label)===label)
    const candidates=exact.length?exact:key?bank.filter(a=>alias(a.label)===key):[]
    if(candidates.length)return new Set(candidates.map(a=>a.value)).size===1?candidates[0]:{conflict:true}
  }
}
export function resolve(f,p,answers,id){
  const {name,manual,include,label,key}=fieldInfo(f,p)
  if(!include)return null
  const file=['file','input_file'].includes(f.type)
  const resume=name==='resume'&&file
  if(manual||file&&!resume)return {...f,manual:true,value:'',source:'Manual'}
  const restricted=jobOnly(label)
  const stored=lookup(answers,label,key,id,restricted)
  const profile=resume?p.resume?.name:name==='full'?(p.first&&p.last?p.first+' '+p.last:''):name&&name!=='resume'?p[name]:''
  const known=option(profile,f.choices)
  const value=known||(!file&&option(stored?.value,f.choices))||''
  const source=known?'Profile':value?(stored.scope?'This job':'Answer library'):'Needs your input'
  return {...f,value,resume,source,restricted,local:restricted||!key||/authorized|sponsor/i.test(label),
    unmatched:!key&&!stored&&!restricted&&!file}
}
