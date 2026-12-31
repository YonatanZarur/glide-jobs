import {graduationWindows} from './choices.js'

// Convert only explicit dates, grades and country codes to equivalent option labels.
// Require one result. Never fall back to an arbitrary "Other" option.
const months='january february march april may june july august september october november december'.split(' ')
const regions={'united states':['us','u.s.','u.s.a.','usa','united states of america'],canada:['ca'],'united kingdom':['uk','gb']}
const unique=(choices,test)=>{
 const matches=choices.filter(c=>test(c.toLowerCase().trim()))
 return matches.length===1?matches[0]:''
}
function termChoice(value,term,choices){
 const [year,month]=value.split('-').map(Number)
 if(!year||!month)return ''
 const stamp=year*12+month-1
 const season=term?.trim().toLowerCase()
 return unique(choices,c=>{
   if(c===String(year))return true
   const later=c.match(/^(later|earlier) than (spring|summer|winter|fall) (20\d\d)$/)
   if(later&&year!==Number(later[3]))return later[1]==='later'?year>Number(later[3]):year<Number(later[3])
   if(c.endsWith(' '+year)&&c.slice(0,-5).split('/').includes(months[month-1]))return true
   if(c===months[month-1]+' '+year||c===value.slice(0,7)||c===value.slice(5,7)+'/'+year)return true
   const dates=[...c.matchAll(/([a-z]+) (20\d\d)/g)]
   if(dates.length===2&&/^[a-z]+ 20\d\d\s*(?:to|[-–])\s*[a-z]+ 20\d\d$/.test(c)&&dates.every(d=>months.includes(d[1]))){
     const [a,b]=dates.map(d=>Number(d[2])*12+months.indexOf(d[1]))
     return stamp>=a&&stamp<=b
   }
   return !!season&&c.endsWith(' '+year)&&c.slice(0,-5).split('/').includes(season)
 })
}
function gradeChoice(value,scale,choices){
 if(!scale||!/^\d+(?:\.\d+)?$/.test(value)||Number(value)>Number(scale))return ''
 return unique(choices,c=>{
   if(/^\d(?:\.\d+)?\+$/.test(c)&&Number(scale)===4)return Number(value)>=Number(c.slice(0,-1))
   const range=c.match(/^(\d+(?:\.\d+)?)\s*(?:([-–]|to)\s*(\d+(?:\.\d+)?)|or (above|below|higher|lower))\s*\(out of (\d+(?:\.\d+)?)\)$/)
   if(!range||Number(range[5])!==Number(scale))return false
   const n=Number(value),min=Number(range[1])
   return range[3]?min<=n&&n<=Number(range[3]):/above|higher/.test(range[4])?n>=min:n<=min
 })
}
export function equivalent(key,value,choices,p,label=''){
 if(!value||!choices?.length)return ''
 if(key==='degree'||key==='conditionalDegree'){
   const type=/^(?:bsc|bs|ba|bachelor['’]?s?)$/i.test(value)?'bachelor':/^(?:msc|ms|ma|master['’]?s?)$/i.test(value)?'master':''
   if(type)return unique(choices,c=>c.replace(/['’]s( degree)?$/,'')===type)
 }
 if(key==='graduation'||key==='conditionalGraduation'){
   if(label.includes('select the closest date')&&/^\d{4}-\d\d-\d\d$/.test(value)){
     const target=Number(value.slice(0,4))*12+Number(value.slice(5,7))-1
     const distances=choices.map(c=>{
       const [month,year]=c.toLowerCase().split(' ')
       return months.includes(month)&&/^20\d\d$/.test(year)?Math.abs(Number(year)*12+months.indexOf(month)-target):Infinity
     })
     const closest=Math.min(...distances)
     if(closest<=2&&distances.filter(n=>n===closest).length===1)return choices[distances.indexOf(closest)]
     return ''
   }
   const match=termChoice(value,p.term,choices)
   if(match)return match
   const windows=graduationWindows(value,p,label).map(s=>s.toLowerCase())
   return unique(choices,c=>windows.includes(c.replace(/\s*\/\s*/g,'/')))
 }
 if(key==='gpa')return gradeChoice(value,p.scale,choices)
 const country=String(p.country||'').toLowerCase()
 const codes=regions[country]||[]
 if(key==='country')return unique(choices,c=>codes.includes(c))
 if(key==='state')return unique(choices,c=>codes.some(code=>c==='('+code+') '+value.toLowerCase()))
 if(key==='phoneCode')return unique(choices,c=>c.endsWith(' ('+value+')')&&c.startsWith(country+' ')&&!!country)
 if(['authorized','sponsorship'].includes(key)&&/^(yes|no)$/i.test(value)&&choices.length===2){
   if(/\b(not|unauthorized|ineligible|without)\b/.test(label))return ''
   const positive=key==='authorized'
     ?/^yes, i am (?:currently )?(?:legally )?(?:eligible|authorized) to work in the (?:united states|(?:country|location) where this role is based)\.?$/
     :/^yes, i will require visa sponsorship now or in the future to continue working in the (?:united states|country where this role is based)\.?$/
   const yes=unique(choices,c=>positive.test(c))
   if(!yes)return ''
   const opposite=yes.toLowerCase().trim().replace(/^yes, i am /,'no, i am not ').replace(/^yes, i will /,'no, i do not ')
   const no=unique(choices,c=>c===opposite)
   if(no)return /^yes$/i.test(value)?yes:no
 }
 return ''
}
