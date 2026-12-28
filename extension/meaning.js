// Narrow rules for equivalence and polarity. Never invert free-form responses.
export function meaning(key,context=''){
 const q=key.replace(/\bu\.s\.(?:a\.?)?/g,'us').replace(/[^a-z0-9]+/g,' ').trim()
 if(/\b(reference|manager s|parent|supervisor|emergency|referrer|spouse)\b/i.test(context+' '+q))return {}
 if(/^(?:what (?:is|s) your |your )?(?:expected |anticipated |estimated |projected )?(?:date of (?:degree completion|graduation)|graduation date|graduation month and year|month and year (?:you expect to graduate|of graduation))$/.test(q))return {name:'gradDate'}
 if(/^(?:what year (?:do you (?:plan|expect) to graduate|are you graduating)|(?:anticipated |expected )?year of (?:degree completion|graduation))$/.test(q))return {name:'year'}
 if(/^(?:are you |do you have )(?:currently )?(?:legally )?(?:authorized|eligible|permitted|authorization|the legal right|legally allowed) to work in (?:the )?(?:us|usa|united states)(?: of america)?(?: for any employer)?$/.test(q))return {name:'authorized'}
 if(/^will you (?:now or in the future )?(?:need|require) [a-z0-9 ]{1,50} to sponsor you for (?:a work permit|an employment visa|a visa) (?:now or in the future )?in (?:the )?(?:us|usa|united states)(?: of america)?$/.test(q)&&q.includes('now or in the future')&&!/\b(?:never|not|without)\b/.test(q))return {name:'sponsorship'}
 if(/^(?:do|will) you (?:now or in the future |currently or in the future )?(?:require|need) (?:an? )?(?:(?:us|employment|employer|work|visa) )*(?:sponsorship|visa sponsorship)(?: for employment visa status| to work)?(?: in (?:the )?(?:us|usa|united states)(?: of america)?)?(?: now or in the future| in the future| now)?$/.test(q)&&/\b(us|usa|united states)\b/.test(q)){
   if(/(?:now|currently) or in the future/.test(q))return {name:'sponsorship'}
   if(q.endsWith('in the future'))return {name:'sponsorFuture'}
   if(q.endsWith(' now'))return {name:'sponsorNow'}
 }
 if(/^(?:what |which )(?:university|school|college|college or university|school or university|university or college) (?:are you (?:currently )?(?:attending|enrolled (?:at|in))|do you (?:currently )?attend)$/.test(q))return {name:'school'}
 if(/^what (?:degree|major) are you (?:currently )?pursuing$/.test(q))return {name:q.includes('major')?'major':'degree'}
 if(/^(when (do you expect to|will you|will you be|do you plan to) (complete your degree|finish university|graduate|finish college|graduating)|((expected|anticipated|projected|estimated) )?(month and year of graduation|graduation date|date of graduation|graduation month and year|degree completion date))$/.test(q))return {name:'gradDate'}
 if(/^((expected|anticipated) )?graduation month$/.test(q))return {name:'gradMonth'}
 if(/^(are you |i am )?(not |un)(legally )?(authorized|eligible) to work in (the )?(us|usa|united states)$/.test(q))return {name:'authorized',reverse:true}
 if(/^(are you |i am )?(legally )?(authorized|eligible) to work in (the )?(us|usa|united states)( of america)?$/.test(q))return {name:'authorized'}
 if(/^(can you|are you (legally )?(authorized|able) to) work in (the )?(us|united states) without (visa )?sponsorship (now (or|and) in the future)$/.test(q))return {name:'independentAuthorization'}
 if(/^(will you|do you) (now or in the future |currently or in the future )?(need|require) (employer |visa )?sponsorship (to work in (the )?(us|usa|united states)|for employment visa status in the united states)( now or in the future)?$/.test(q)&&q.includes('in the future'))return {name:'sponsorship'}
 if(/^(are you unwilling to relocate|are you unable to relocate|i am not willing to relocate)$/.test(q))return {name:'relocation',reverse:true}
 if(/^i (am|m) (currently )?enrolled$/.test(q))return {name:'enrolled'}
 if(/^(what is your |your )?(current |primary )?(university|college|school) (name|you attend)$/.test(q)||/^what (school|college|university) (are you (currently )?attending|do you attend)$/.test(q))return {name:'school'}
 if(/^(are you|will you be) (currently )?enrolled (in|at) (a |an )?(college|university|college or university)$/.test(q))return {name:'enrolled'}
 if(/^(when|what date) (are you available to|can you) (begin|start)( work| your internship)?$/.test(q))return {name:'availability'}
 if(/^(are you|would you be) (willing|able|available) to (relocate|travel)$/.test(q)&&q.includes('willing'))return {name:q.endsWith('travel')?'travel':'relocation'}
 if(/^(which |what )?(technical skills|programming languages)( do you (know|use))?( select all that apply)?$/.test(q))return {name:q.includes('languages')?'programming':'skills'}
 return {}
}
export function near(key,aliases){
 if(!/^[a-z ]{7,55}$/.test(key))return
 const matches=new Set()
 for(const [label,name] of aliases){
   if(!['linkedin','github','portfolio','school','major','degree','city','phone','email','zip','gradDate'].includes(name))continue
   if(Math.abs(label.length-key.length)>1||label[0]!==key[0]||label.split(' ').length!==key.split(' ').length)continue
   let i=0
   while(i<key.length&&key[i]===label[i])i++
   if(key.slice(i+Number(key.length>=label.length))===label.slice(i+Number(label.length>=key.length)))matches.add(name)
 }
 return matches.size===1?[...matches][0]:undefined
}
export function dateValue(value,field,name){
 if(!/^\d{4}-\d\d-\d\d$/.test(value))return value
 const [y,m,d]=value.split('-'),fmt=field.format||''
 if(field.part&&['availability','gradDate','schoolStart','endDate'].includes(name)){
   const parts={month:m,day:d,year:y}
   return parts[field.part]||''
 }
 if(name==='gradMonth')return new Date(value+'T12:00:00Z').toLocaleString('en-US',{month:'long',timeZone:'UTC'})
 if(field.type==='month')return y+'-'+m
 if(field.type==='date')return value
 if(/^mm\/dd\/yyyy$/i.test(fmt))return m+'/'+d+'/'+y
 if(/^dd\/mm\/yyyy$/i.test(fmt))return d+'/'+m+'/'+y
 if(/^mm\/yyyy$/i.test(fmt)||/month and year/i.test(field.label))return m+'/'+y
 return value
}
