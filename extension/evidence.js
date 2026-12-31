import {countryCode,subdivision} from './choices.js'

// Parse components only. An institution name alone supplies no location.
export function addressFacts({state='',country='',address='',city=''}) {
 const parts=address.split(/[,\n]/).map(s=>s.trim()).filter(Boolean)
 const last=parts.at(-1)||''
 if(parts.length>1&&(/^(US|USA|UK|CAN|GB|AU)$/i.test(last)||last.length>3)&&countryCode(last)&&!subdivision(last,country)){
   if(country&&countryCode(country)!==countryCode(last))return {}
   country=country||parts.at(-1)
   parts.pop()
 }
 const tail=(parts.at(-1)||'').replace(/\s+\d{4,6}(-\d{4})?$/,'')
 const code=tail.match(/\s([A-Z]{2})$/)?.[1]
 const parsed=subdivision(tail,country)||code&&subdivision(code,country)
 if(parsed&&state&&subdivision(state,country)?.[1]!==parsed[1])return {}
 if(!state&&parsed&&(parts.length>1||tail.length>2||code))state=parsed[1]
 const row=subdivision(state,country)
 if(!country&&row){
   const iso=row.find(s=>/^[A-Z]{2}-[A-Z]{2,3}$/.test(s))?.slice(0,2)
   if((parts.length>1||!['Georgia','CA','IN','DE','MA','GA'].includes(state))&&iso)
     country={US:'United States',CA:'Canada',AU:'Australia'}[iso]||''
 }
 if(!city&&parsed&&parts.length>=2&&!/university|college|school|institute|[0-9]/i.test(parts.at(-2)))city=parts.at(-2)
 return {state,country,city}
}
function singlePreference(address=''){
 // Oregon's postal code is a valid trailing component in "Portland, OR".
 if(/[;|/\n]|\s(?:or|and|&)\s/i.test(address))return false
 const parts=address.split(',').map(s=>s.trim()).filter(Boolean)
 if(parts.length>1&&countryCode(parts.at(-1))&&!subdivision(parts.at(-1)))parts.pop()
 if(parts.length>2)return false
 if(parts.length===2){
   const first=subdivision(parts[0]),last=subdivision(parts[1])
   if(first&&last&&first!==last)return false
 }
 return true
}
export function locationFor(f,p,label,name){
 const text=label.replace(/\s*\/\s*/g,'/').replace(/^(?:in )?(?:what|which) (?:is )?(?:your |the )?/,'')
   .replace(/ \(if applicable\)$/,'')
   .replace(/^(state|province|country|city) (?:of|for) (?:your |the )?(university|school|college|employer|current residence|home address)$/,'$2 $1')
   .replace(/^(state|province|country|city) is (?:your |the )?(university|school|college|employer) located(?: in)?$/,'$2 $1')
 const literal=text.match(/^(?:(?:my |your )?(?:current residence|current|home address|home|school|university|college|employer|employment|permanent|preferred work|preferred job|preferred) )?(state|province|state\/province|state or province|country|city)(?: is (?:your |the )?(?:university|school|college|employer) in)?$/)
 const key=literal?literal[1].replace(/^(state.*|province)$/,'state'):name
 if(!['state','city','country'].includes(key)||name==='phoneCountry'||/phone|calling code/i.test(f.context||''))return
 const qualified=literal&&/\b(home|current residence|school|university|college|employer|employment|permanent|preferred)\b/.test(text)
 const section=qualified?text:label+' '+(f.context||'')
 const index=f.ordinal||0
 let scope='home',row=p,source=key
 if(/school|university|college|education|academic|institution/i.test(section)){
   scope='education'
   const school=index?p.education?.[index-1]||{}:p
   row={state:school.schoolState,country:school.schoolCountry,address:school.schoolLocation||school.schoolAddress}
   if(school.schoolAddress&&school.schoolLocation){
     const street=addressFacts({...row,address:school.schoolAddress}),place=addressFacts(row)
     if(street.country&&place.country&&countryCode(street.country)!==countryCode(place.country)||
       street.state&&place.state&&subdivision(street.state,street.country)?.[1]!==subdivision(place.state,place.country)?.[1])
       return {key,scope}
     row={...row,state:street.state||place.state,country:street.country||place.country,city:place.city||street.city}
   }
   source=school.schoolState?'schoolState':'schoolLocation'
 }else if(/preferred|desired|job location|work location/i.test(section)){
   scope='preferred';source='preferredJobLocation'
   if(!singlePreference(p[source]))return {key,scope,source}
   row={address:p[source]}
 }else if(/employment|employer|work experience|work history/i.test(section)){
   scope='employment';source='employment.'+index+'.'+key;row=p.employment?.[index]||{}
 }else if(/permanent/i.test(section)){
   scope='permanent';source='permanentAddress';row={address:p[source]}
 }else if(/current|resid|live in/i.test(section)&&p.currentLocation){
   scope='residence';source='currentLocation';row={address:p[source]}
 }
 return {key,scope,source,...addressFacts(row)}
}
export function inference(label,p,f){
 const q=label.replace(/['’]/g,'')
 if(/^are you currently (?:enrolled (?:in|at) (?:a |an )?(?:college|university)|attending university)$/.test(q))
   return {key:'enrolled',value:p.enrolled||(/^currently (attending|enrolled)( at .+)?$/i.test(p.enrollment)?'Yes':'')}
 const studying=p.enrolled==='Yes'||p.enrolled!=='No'&&/^pursuing /i.test(p.degree)
 if(/^(what is your )?current (?:education|academic) level$/.test(q))
   return {key:'academicLevel',value:studying&&/^(pursuing (a )?)?(bachelor|b\.?s\.?$|b\.?a\.?$|bsc$)/i.test(p.degree)?'Undergraduate':''}
 if(/^are you (?:currently )?pursuing a (?:stem degree|degree in stem)$/.test(q))
   return {key:'stem',value:studying&&/^(engineering sciences?|(?:software |electrical |mechanical )?engineering|computer science|physics|mathematics)$/i.test(p.major)?'Yes':''}
 const skill=q.match(/^do you have experience (?:using|with|in) ([a-z0-9+#. ]{1,35})$/)?.[1]
 if(skill)return {key:'skillExperience',value:[p.skills,p.programming].join(',').split(/[,;\n]/).some(s=>s.trim().toLowerCase()===skill)?'Yes':''}
 if(/^have you (?:previously )?completed a software engineering internship$/.test(q)){
   const completed=p.employment?.some(r=>/^software engineering intern(ship)?$/i.test(r.title)&&/^\d{4}-\d\d-\d\d$/.test(r.end)&&Date.parse(r.end)<Date.now())
   return {key:'softwareInternship',value:completed||f.resumeEvidence===true?'Yes':''}
 }
}
