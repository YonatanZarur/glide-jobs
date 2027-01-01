const mappings={
 first:['first name','firstname','given name','legal first name','given name(s)'],last:['last name','lastname','surname','family name','legal last name'],
 full:['full name','first and last name','full legal name','legal name','name (first and last)'],
 email:['email','email address','e-mail','e-mail address','personal email','contact email','primary email address','confirm email address'],
 phone:['phone','phone number','mobile phone','mobile number','telephone number','mobile phone number','cell phone number','contact number','telephone','mobile'],
 city:['location (city)','city','current city','city of residence','what city do you live in','city/town'],state:['which state or province do you currently live in','which state do you live in','state','state of residence','state/province','state or province','province'],
 country:['the country where you currently reside.','country where you currently reside','country of residence','current country','country/region of residence','in which country do you currently reside'],
 zip:['zip','zip code','postal code','zip/postal code','postcode'],address:['address line 1','street address','address 1'],address2:['address line 2','address 2','apartment or suite'],
 school:['school','college or university','what college/university do you attend','what university or college do you attend','university','college/university','university/college','college','academic institution','school name','educational institution','university name','name of institution','name of university','current school','current university','school/university','where are you currently enrolled','which institution are you pursuing your degree at','what school do you attend','name of school','school or university','where are you studying','current institution'],
 degree:['what degree are you currently pursuing','what degree are you pursuing','degree','degree type','degree level','type of degree','degree sought','degree program'],
 availability:['available start date','earliest start date','when can you start','when are you available to start','earliest available start date','date available to start'],
 relocation:['open to relocating','are you willing to relocate','are you open to relocation','willing to relocate','would you be willing to relocate'],
 major:['major','field of study','discipline','academic major','primary major','area of study','what are you majoring in','major/field of study'],
 year:['graduation year','expected graduation year','anticipated graduation year','what year do you expect to graduate','what year will you graduate','year of graduation'],
 graduation:['when do you graduate','graduation date','expected graduation date','anticipated graduation','anticipated graduation date','when are you graduating','when will you graduate','expected graduation','date of graduation','when will you complete your degree','expected completion of undergraduate studies','when do you expect to graduate','expected date of graduation','projected graduation date','expected degree completion date'],
 enrollment:['enrollment date','date of enrollment','enrolment date','when did you enroll','enrollment start date'],
 linkedin:['linkedin or personal website','linkedin','linkedin profile','linkedin url','linkedin profile url','linkedin profile link'],
 github:['github','github profile','github url','github profile url','github link'],portfolio:['website/portfolio','portfolio/website','portfolio','portfolio url','portfolio link','online portfolio'],
 phoneCode:['country calling code','phone country code','dialing code'],website:['website(s)','other website','personal website','website url','website'],
 preferred:['chosen name','preferred name','preferred first name','what should we call you','what name do you go by'],
 notice:['notice period','how much notice do you need to give','how long is your notice period'],
 occupation:['current job title','current position title','current role title','current title'],
 experience:['years of professional experience','how many years of professional experience do you have','total years of professional experience'],
 languages:['which languages do you speak','what languages do you speak','spoken languages','languages spoken'],
 scale:['gpa scale','grading scale'],standing:['academic standing','class standing','current academic year'],
 skills:['technical skills','skills'],programming:['programming languages','coding languages'],coursework:['relevant coursework','relevant courses'],
 hours:['hours available per week','weekly availability in hours','how many hours per week can you work'],
 returning:['are you returning to school after the internship','will you return to school after this internship'],
 enrolled:['are you currently enrolled','are you currently enrolled as a student'],adult:['are you at least 18 years of age','are you at least 18 years old','are you 18 years of age or older'],
 cpt:['are you eligible for cpt'],opt:['are you eligible for opt'],citizenship:['country of citizenship'],visa:['us visa status'],
 authorized:['are you currently eligible to work in the united states','are you currently authorized to work in the united states','are you legally work authorized to work in the united states','are you legally authorized to work in the united states','are you authorized to work in the united states','are you currently legally authorized to work in the united states','are you legally eligible to work in the united states'],
 sponsorship:['will you now or in the future require sponsorship for employment visa status in the united states','will you now or in the future require visa sponsorship in the united states'],
 sponsorNow:['do you currently require visa sponsorship in the united states','do you require visa sponsorship now in the united states'],
 sponsorFuture:['will you require visa sponsorship in the united states in the future','will you require visa sponsorship in the future in the united states'],
 gpa:['gpa','cumulative gpa','grade point average','overall gpa','current gpa'],
 resume:['resume','resume/cv','cv','upload resume','upload your resume','upload cv','attach resume','attach your resume','upload resume/cv','resume (pdf)','resume/cv (pdf)'],
 transcript:['transcript','academic transcript','upload transcript','unofficial transcript'],supporting:['supporting document','upload supporting document']
}
const clean=s=>String(s||'').normalize('NFKC').trim().toLowerCase()
 .replace(/^[*\s]+|[*\s?:]+$/g,'').replace(/\s*\((?:required|optional)\)$/,'').replace(/[*\s?:]+$/,'').replace(/\s+/g,' ')
function normalize(s){
 return clean(s).replace(/^(?:(?:please )?(?:enter|provide|select|choose|list) |what is |what’s |what's )?(?:your )?/,'')
   .replace(/résumé/g,'resume').replace(/\s*\/\s*/g,'/').replace(/\bu\.?s\.?(?:a\.?)?(?= in the future|$)/g,'united states')
}
const aliases=new Map()

for(const [key,labels] of Object.entries(mappings))for(const label of labels)aliases.set(normalize(label),key)
const alias=s=>aliases.get(normalize(s))
const jobOnly=label=>/\b(why|our|us here|join us|this (job|role|position|company|employer|organization|opportunity|team|opening)|company|employer|referr\w*|previously|worked (for|at)|conflict|how did you hear|salary|compensation|cover letter|interested in|apply(?:ing)? (to|for)|know anyone|relative|here|referred|source of application|pay expectations)\b/i.test(label)
export const sensitive=/authori[sz]|eligible|eligibility|sponsor|visa|citizen|resident|residency|immigration|veteran|military|disability|clearance|nationality|gender|ethnic|race|demographic|\b(age|18|cpt|opt|legal|permit|export|disab\w*|pronouns)\b/i
const danger=/select and confirm|password|secret|social security|\bssn\b|credit card|passport|tax id|bank account|verification code|captcha|signature|attest|declaration|declare|privacy|consent|terms (of|and)|agree|certif(y|ies)|acknowledge|i confirm|truthful|accurate and complete|understand that|background check|electronic sign|accept the|penalty of perjury/i
const conflict=/\b(no|not|never|without|except|other than|former|previous|prior|past|reference|emergency|guardian|parent|alternate|supervisor|manager|referrer|high school|spouse|recruiter|preferred location)\b|n['’]t\b/i
export const prototypes=Object.fromEntries(['school','major','graduation','year','degree','enrollment','availability','email','phone','linkedin','github','skills','languages','experience','city','preferred','gpa','portfolio'].map(k=>[k,mappings[k].slice(0,10)]))
// Include questions and attendance phrases as well as short noun labels.
prototypes.school.push('name of the university you attend','college currently attended','where are you attending college',
 'which university are you studying at','university you currently attend','where do you go to university')
// Restrict embedding-based school recommendations to requests for the institution itself.
const attendance=/^(?:where are you (?:currently )?(?:studying|attending) (?:college|university|school)|(?:name of (?:the |your )?)?(?:academic |educational )?(?:college|university|school|institution) (?:you (?:currently )?attend|currently attended)|(?:which|what) (?:academic |educational )?(?:college|university|school|institution) do you (?:study at|attend))$/
const anchors={school:/^(?:name of |the |current |which |what )?(?:academic |educational )?(?:school|university|college|institution)(?: name| you (?:currently )?attend| of attendance)?$/,graduation:/graduat|(?:complet|finish).*(degree|studies)|degree.*complet/,major:/major|field of study|discipline/,gpa:/gpa|grade point/,linkedin:/linkedin/,github:/github/,email:/e-?mail/,phone:/mobile|telephone|phone/}
function contextual(f){
 const l=normalize(f.label), section=clean(f.section)
 if(/^(?:your )?primary (?:area of academic (?:focus|study)|academic (?:focus|field of study))$/.test(l))return ['', 'major']
 if(/^(?:the )?best (?:telephone|phone) number (?:to|at which (?:we can|to)) (?:reach|contact) you$/.test(l))return ['', 'phone']
 if(/^(?:city|town) (?:where|in which) you (?:currently )?(?:live|reside)$/.test(l))return ['', 'city']
 if(/^what (?:u\.?s\.? )?state do you (?:currently )?(?:reside|live) in$/.test(l))return ['', 'state']
 if(/^(?:this role applies only to students currently enrolled in a school or education program\. )?are you currently enrolled in (?:a school or education program|a university|a college|a degree program)$/.test(l))return ['', 'enrolled']
 if(/^(?:website\/portfolio|portfolio(?: url)?) \(your application will not be considered without a portfolio link(?:ed)?[^)]*\)$/.test(l))return ['', 'portfolio']
 if(/^if you are (?:currently )?enrolled in (?:a )?(?:university|college|school)(?: or (?:a )?program)?, what degree are you (?:currently )?pursuing$/.test(l))return ['', 'conditionalDegree']
 if(/^if you are (?:currently )?enrolled in (?:a )?(?:university|college|school)(?: or (?:a )?program)?, when do you expect to graduate(?: or complete your program)?\? \(select the closest date\.\)$/.test(l))return ['', 'conditionalGraduation']
 if(/^(?:please )?(?:indicate|share|provide|enter) (?:your )?(?:most recent |current )?gpa$/.test(l))return ['', 'gpa']
 if(/\binvite you to share your gpa if you feel comfortable\./.test(l)&&!/(?:minimum|scale|graduate|percentage)/.test(l))return ['', 'gpa']
 if(/^are you currently enrolled in a degree program(?:me)?, or did you complete a degree within the last \d+ months$/.test(l))return ['', 'enrolledOrRecent']
 const simple=l.replace(/\((?:i\.e\.|e\.g\.)[^)]{0,60}\)/g,'').replace(/[(),]/g,'').replace(/\s+/g,' ')
 if(/^please confirm the (month|year) (?:that )?you will graduate(?:\s*\(year of completion\))?$/.test(l))return ['',l.includes('month')?'graduationMonth':'year']
 if(/^if you are currently enrolled (?:in university or a program|as a student), what is your (?:expected |anticipated )?graduation date$/.test(l))return ['', 'conditionalGraduation']
 if(/^(?:please )?upload (?:a copy of )?(?:your )?(?:most up-to-date |current )?(?:college |university |academic )?transcripts?\.?$/.test(l))return ['', 'transcript']
 if(/^(?:will|do) you (?:now or in the future )?(?:require|need) (?:immigration |visa )?sponsorship (?:now or in the future )?(?:(?:in order )?to (?:legally |continue )?work(?:ing)? )?in the united states$/.test(simple)&&simple.includes('now or in the future'))return ['', 'sponsorship']
 if(/^(?:expected|anticipated|projected) graduation (?:month and year|timeline)$/.test(l))return ['', 'graduation']
 if(/^(?:expected |anticipated )?graduation month$/.test(l))return ['', 'graduationMonth']
 if(/^country of residence from (?:the|this) list below[.]/.test(l))return ['', 'country']
 if(/^(?:please )?upload (?:your )?academic record(?: document)?(?: \(e\.g\.[^)]*\))?\.?$/.test(l))return ['', 'transcript']
 if(/^(?:a |your )?(?:recent )?transcript of (?:your )?undergraduate studies\.?$/.test(l))return ['', 'undergraduateTranscript']
 if(/^(?:similarly, )?(?:we (?:also )?invite you to |please )?(?:provide|enter) your (?:cumulative )?gpa(?:, this can help us [^?]*\.)?$/.test(l))return ['', 'gpa']
 if(/^(?:(?:at )?(?:which|what) (?:academic |educational )?(?:college|university|school|institution) (?:are you (?:currently )?(?:enrolled(?: (?:in|at))?|attending|pursuing (?:a|your) degree (?:at|from))|do you (?:currently )?attend)|where (?:do you (?:currently )?(?:attend|go to) (?:school|college|university)|are you (?:currently )?(?:studying|pursuing your degree)))$/.test(l))return ['', 'school']
 if(/^(?:(?:expected|anticipated|projected) )?(?:date of (?:degree completion|graduation)|graduation date)(?: \(mm\/yyyy\))?$/.test(l))return ['', 'graduation']
 const edu=/education|academic|school|college|university/.test(section),job=/employment|work experience|work history|internship history/.test(section)
 if(job){
   const key=({'job title':'title','position':'title','title':'title','employer':'employer','company':'employer','employer name':'employer','company name':'employer','start date':'start','end date':'end','responsibilities':'duties','description':'duties','city':'city'})[l]
   if(typeof key==='string')return ['employment',key]
 }
 if(edu){
   const key=({'school location':'schoolLocation','university location':'schoolLocation','institution location':'schoolLocation','school address':'schoolAddress','university address':'schoolAddress','degree completed':'degreeCompleted','have you completed your degree':'degreeCompleted','start date':'enrollment','end date':'graduation','institution':'school','name':'school','start date year':'enrollment','end date year':'graduation','start date month':'enrollment','end date month':'graduation'})[l]||alias(l)
   if(['enrollment','school','graduation','major','degree','gpa','minor','degreeCompleted','schoolLocation','schoolAddress'].includes(key))return ['education',key]
 }
 if(l==='country'&&/address|residence|contact information/.test(section))return ['', 'country']
 if(l==='country'&&/phone/.test(section))return ['', 'phoneCode']
 if(l==='name'&&/personal information|contact information/.test(section))return ['', 'full']
 if(/^(?:answer|select one|response|select|enter text)$/.test(l)&&!sensitive.test(f.hint))return ['',alias(f.hint)]
 return []
}
function typo(a,b){
 if(Math.abs(a.length-b.length)>1||a.length<7||a.length>45)return false
 if(a.length<b.length)return typo(b,a)
 let i=0
 while(i<b.length&&a[i]===b[i])i++
 return a.slice(i+1)===b.slice(i+(a.length===b.length?1:0))
}
function guarded(f){
 return !f.label||f.manual||jobOnly(f.label)||sensitive.test(f.label)||danger.test(f.label)||conflict.test(f.label)
}
export function eligibleForEmbedding(f){return !guarded(f)}
export function spelling(f){
 if(guarded(f)||alias(f.label)||contextual(f)[1])return
 const l=normalize(f.label)
 const close=new Set([...aliases].filter(([s,k])=>anchors[k]&&typo(l,s)).map(([,k])=>k))
 if(close.size===1)return {key:[...close][0],score:.96,margin:1,method:'Spelling'}

}
export function intent(f,p,reverse){
 const label=clean(f.label),ctx=[f.section,f.hint,f.attributes].filter(Boolean).join(' ')
 const [group,context]=contextual(f)
 let key=context||alias(label)
 const personal=sensitive.test(label)&&!['legal first name','legal last name','legal name','full legal name'].includes(normalize(label))
 const prediction=f.prediction
 let confidence=key?1:0
 if(!key&&prediction&&!guarded(f)){
   const {score,margin,key:candidate,method}=prediction
   const corroborated=alias(f.hint)===candidate||alias(f.attributes)===candidate||f.choices?.length&&f.choices.some(c=>clean(c)===clean(p[candidate]))
   const unsafe=/\b(and|or|when did|year|month|location|code|type|number of|id|whether|did you|do you|are you|can you|have you|is your|does|was|before|after|by|work email|school email|personal phone or|link to a|minimum|scale|on a|major gpa)\b/.test(label)
   if(candidate==='school'&&attendance.test(label)&&margin>=.10&&score>=.70){
     key=candidate;confidence=score
   }else if(!unsafe&&margin>=.10&&(method==='Spelling'||anchors[candidate]?.test(label)&&
     (score>=.77||score>=.68&&corroborated))){
     key=candidate;confidence=score
   }
 }
 let manual=danger.test(label+' '+ctx)
   ||/\b(reference|references|emergency|guardian|referrer|supervisor|recruiter|dependent|spouse|parent)\b/i.test(ctx)
   ||!!(personal&&(!reverse&&conflict.test(label+' '+ctx)||/without|negat|reverse|if no|future only|except|not |never|other countries/i.test(f.hint)))
   ||!!(conflict.test(f.section)&&!group)
   ||!!(key&&/emergency|reference|guardian|parent|spouse|supervisor|previous employer|manager/i.test(f.hint+' '+f.attributes))
   ||!!(personal&&/sponsor|authori[sz]|citizen|resident/i.test(label)&&/canada|mexico|france|germany|india|singapore|australia|united kingdom|\buk\b/i.test(ctx)&&!/in (?:canada|mexico|france|germany|india|singapore|australia|united kingdom)/i.test(label))
   ||!!(personal&&/^(?:are you|will you|do you) /.test(label)&&/(?:cannot|unable|do not|must not|answer (?:yes|no) if|outside of)/i.test(ctx))
   ||!!(personal&&key==='authorized'&&/sponsorship|visa/i.test(ctx))
   ||!!(personal&&key==='sponsorNow'&&/future/i.test(ctx))
   ||!!(personal&&key==='sponsorFuture'&&/currently|now/i.test(ctx))||!!(alias(f.hint)&&key&&alias(f.hint)!==key&&!group)
 if(personal&&key&&!['authorized','sponsorship','sponsorNow','sponsorFuture','adult','citizenship','visa','opt','cpt','proof','credit','pronouns'].includes(key))key=undefined
 const names={graduation:'gradDate',graduationMonth:'gradMonth',enrollment:'schoolStart',occupation:'title',currentEmployer:'employer',adult:'age18'}
 return {key:names[key]||key,group,confidence,manual,personal}
}
