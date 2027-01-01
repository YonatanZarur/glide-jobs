import regions from './regions.js'
// Only equivalent terms within a field are interchangeable. Never rank by substring.
const normalize=s=>s.normalize('NFKC').toLowerCase().trim().replace(/[’'.]/g,'').replace(/[^\p{L}\p{N}+#]+/gu,' ').trim()
export const states='AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming|PR Puerto Rico|VI US Virgin Islands|GU Guam|AS American Samoa|MP Northern Mariana Islands'.split('|').map(s=>[s.slice(0,2),s.slice(3),s,s.slice(3)+' '+s.slice(0,2)])
states.push(['UM','United States Minor Outlying Islands'])
states.find(r=>r[0]==='DC').push('Washington DC','Washington, D.C.','Washington District of Columbia')
states.find(r=>r[0]==='VI').push('Virgin Islands','Virgin Islands of the United States')
for(const row of states)row.push(row[1]+', United States',row[1]+', USA',row[0]+', US','US-'+row[0],row[1]+' ('+row[0]+')')
for(const [country,list] of Object.entries({
 CA:'AB Alberta|BC British Columbia|MB Manitoba|NB New Brunswick|NL Newfoundland and Labrador|NS Nova Scotia|NT Northwest Territories|NU Nunavut|ON Ontario|PE Prince Edward Island|QC Quebec|SK Saskatchewan|YT Yukon',
 AU:'ACT Australian Capital Territory|NSW New South Wales|NT Northern Territory|QLD Queensland|SA South Australia|TAS Tasmania|VIC Victoria|WA Western Australia'
}))for(const item of list.split('|')){
 const [code,...words]=item.split(' '),name=words.join(' ')
 states.push([code,name,country+'-'+code,name+' ('+code+')',code+' '+name])
}
const display=new Intl.DisplayNames(['en'],{type:'region',fallback:'none'})
const countries=[]
for(let i=0;i<676;i++){
 const code=String.fromCharCode(65+Math.floor(i/26),65+i%26)
 const name=display.of(code)
 if(name&&!['US','GB','CA','ZZ'].includes(code))countries.push([code,name,name+' '+code])
}
const groups={
 state:states,
 phoneCountry:[['US','USA','United States','United States of America','United States +1','United States of America +1','United States of America (+1)','United States (+1)','+1 United States','United States (US) +1'],['Canada','Canada (+1)','+1 Canada']],
 gradMonth:'January February March April May June July August September October November December'.split(' ').map((m,i)=>[m,m.slice(0,3),String(i+1),String(i+1).padStart(2,'0')]),
 country:[['US','USA','United States','United States of America','United States US','United States USA'],['UK','GBR','GB','United Kingdom','United Kingdom GB'],['CA','CAN','Canada','Canada CA'],...countries],
 phoneType:[['Mobile','Cell','Cellular','Cell phone','Mobile phone','Mobile telephone'],['Home','Home phone'],['Business','Work','Work phone']],
 degree:[['Bachelors','Undergraduate Bachelor’s Degree','Bachelor','Bachelor’s degree','Baccalaureate','Bachelor Degree','Bachelors Degree BA BS','Bachelors Degree BS BA','Bachelors or Equivalent'],['Masters','Master','Master’s degree','Master Degree','Masters Degree MA MS'],['Associate','Associates','Associate degree','Associates degree'],['PhD','Doctor of Philosophy'],['BS','BSc','Bachelor of Science','Bachelor of Science BS'],['BA','Bachelor of Arts','Bachelor of Arts BA'],['MS','MSc','Master of Science','Master of Science MS']],
 year:[],school:[],major:[['Engineering Science','Engineering Sciences']], authorized:[['yes','y'],['no','n']], sponsorship:[['yes','y'],['no','n']], relocation:[['yes','y'],['no','n']]
}
export function countryCode(country){
 const group=country&&groups.country.find(g=>g.some(v=>normalize(v)===normalize(country)))
 return group?.includes('GB')?'GB':group?.[0]
}
export function subdivision(value,country){
 if(!value)return
 return groupFor('state',normalize(value),country)
}
function groupFor(name,key,country){
 if(name==='state'&&country){
   const code=countryCode(country)
   if(!code)return
   if(Object.hasOwn(regions,code)){
     const found=regions[code].map(([abbr,label])=>[abbr,label,code+'-'+abbr,label+' ('+abbr+')',label+', '+display.of(code)])
       .filter(row=>row.some(s=>normalize(s)===key))
     return found.length===1?found[0]:undefined
   }
 }
 const matches=groups[name].filter(group=>group.some(label=>normalize(label)===key))
 if(name==='state'&&country){
   const code=countryCode(country)
   if(code)return matches.find(g=>g.some(s=>s.startsWith(code+'-')))
 }
 return matches.length===1?matches[0]:undefined
}
export function variants(value,name,country){
 if(!value||!Object.hasOwn(groups,name))return []
 const key=normalize(value)
 const alternatives=groupFor(name,key,country)||[]
 return alternatives.filter(v=>v!==value)
}
// Only grouped calendar windows, never a guessed academic term. Use an
// explicit term first. Without one, require a US school and an interior
// month so term boundaries and winter's year remain unresolved.
export function graduationWindows(value,p,label=''){
 const supplied=/^(spring|summer|fall|autumn|winter) (20\d\d)$/i.exec(value)
 const date=/^(20\d\d)-(0[1-9]|1[0-2])-\d\d$/.exec(value)
 if(!date&&!supplied)return []
 const year=supplied?.[2]||date[1]
 const term=(supplied?.[1]||p.term||'').trim().toLowerCase()
 const spring=['Spring/Summer '+year]
 const fall=['Fall/Winter '+year,'Autumn/Winter '+year]
 if(term)return ['spring','summer'].includes(term)?spring:['fall','autumn','winter'].includes(term)?fall:[]
 if(!/graduation date|date of graduation/i.test(label)||/term|semester/i.test(label))return []
 const schoolRegion=p.schoolState||p.schoolLocation?.split(',').at(-1)?.trim()
 const us=p.schoolCountry?countryCode(p.schoolCountry)==='US':
   countryCode(p.country)==='US'&&states.some(([code,state])=>schoolRegion===code||schoolRegion===state)
 if(!us)return []
 const month=Number(date[2])
 return month>=4&&month<=8?spring:month===10||month===11?fall:[]
}
export function lookupOptions(value,name,p,label=''){
 const alternatives=variants(value,name,p.country)
 // Match the precision offered by an education selector. A date alone
 // cannot identify a school's graduation term or academic cohort.
 if(['schoolStart','gradDate'].includes(name)){
   const date=/^(\d{4})-(0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/.exec(value)
   if(date){
     const [,year,month]=date
     const [long,short]=groups.gradMonth[Number(month)-1]
     alternatives.push(long+' '+year,short+' '+year,month+'/'+year,year+'-'+month)
   }else if(groups.gradMonth.some(([long])=>long===value)){
     alternatives.push(...variants(value,'gradMonth'))
   }
 }
 if(name==='gradDate')alternatives.push(...graduationWindows(value,p,label))
 if(name==='school'&&/^.{5,} University$/i.test(value))alternatives.push(value.replace(/ University$/i,''))
 if(name==='school'&&p.schoolLocation&&value===p.school)alternatives.push(value+', '+p.schoolLocation)
 if(name==='degree'){
   const tier=groups.degree.find(g=>g.some(s=>normalize(s)===normalize(value)))?.[0]
   if(['BS','BA','MS'].includes(tier))alternatives.push(...groups.degree[tier==='MS'?1:0])
 }
 if(['currentLocation','city'].includes(name)&&p.city&&p.state&&(value===p.city||value===p.city+', '+p.state)){
   const country=p.country?[p.country,...variants(p.country,'country')]:[]
   for(const state of [p.state,...variants(p.state,'state',p.country)]){
     const loc=p.city+', '+state
     alternatives.push(loc,...country.map(c=>loc+', '+c))
   }
 }
 return [...new Set(alternatives)]
}
export function choice(value,choices,name,country){
 if(!choices?.length||!value)return value||''
 const unique=list=>list.length===1?list[0]:''
 const exact=choices.filter(c=>c.trim().toLowerCase()===value.trim().toLowerCase())
 if(exact.length)return unique(exact)
 if(!Object.hasOwn(groups,name))return ''
 const v=normalize(value)
 if(!v)return ''
 const aliases=groupFor(name,v,country)||[v]
 const keys=new Set(aliases.map(normalize))
 const equivalent=choices.filter(c=>keys.has(normalize(c)))
 if(equivalent.length)return unique(equivalent)
 if(name==='degree'){
   const tier=/^(bs|bsc|ba)$|^bachelor of /.test(v)?'bachelors':/^(ms|msc)$|^master of /.test(v)?'masters':''
   if(tier&&groups.degree.some(g=>g.some(s=>normalize(s)===v)))return choice(tier,choices,name)
 }
 if(name==='school'&&/^.{5,} University$/i.test(value)){
   const short=v.replace(/ university$/,'')
   const matches=choices.filter(c=>normalize(c)===short||normalize(c).startsWith(v+' '))
   return matches.length===1&&normalize(matches[0])===short?matches[0]:''
 }
 if(name==='year'&&/^20\d\d$/.test(v))return unique(choices.filter(c=>normalize(c)==='class of '+v))
 return ''
}
