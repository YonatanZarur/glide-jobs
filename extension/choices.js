// Only equivalent terms within a field are interchangeable. Never rank by substring.
const normalize=s=>s.normalize('NFKC').toLowerCase().trim().replace(/[’'.]/g,'').replace(/[^\p{L}\p{N}+#]+/gu,' ').trim()
const states='AL Alabama|AK Alaska|AZ Arizona|AR Arkansas|CA California|CO Colorado|CT Connecticut|DE Delaware|DC District of Columbia|FL Florida|GA Georgia|HI Hawaii|ID Idaho|IL Illinois|IN Indiana|IA Iowa|KS Kansas|KY Kentucky|LA Louisiana|ME Maine|MD Maryland|MA Massachusetts|MI Michigan|MN Minnesota|MS Mississippi|MO Missouri|MT Montana|NE Nebraska|NV Nevada|NH New Hampshire|NJ New Jersey|NM New Mexico|NY New York|NC North Carolina|ND North Dakota|OH Ohio|OK Oklahoma|OR Oregon|PA Pennsylvania|RI Rhode Island|SC South Carolina|SD South Dakota|TN Tennessee|TX Texas|UT Utah|VT Vermont|VA Virginia|WA Washington|WV West Virginia|WI Wisconsin|WY Wyoming'.split('|').map(s=>[s.slice(0,2),s.slice(3),s,s.slice(3)+' '+s.slice(0,2)])
const groups={
 state:states,
 country:[['US','USA','United States','United States of America','United States US','United States USA'],['UK','GB','United Kingdom','United Kingdom GB'],['CA','Canada','Canada CA']],
 phoneType:[['Mobile','Cell','Cellular','Cell phone','Mobile phone','Mobile telephone'],['Home','Home phone'],['Business','Work','Work phone']],
 degree:[['Bachelors','Bachelor','Bachelor’s degree','Baccalaureate','Bachelor Degree','Bachelors Degree BA BS','Bachelors Degree BS BA','Bachelors or Equivalent'],['Masters','Master','Master’s degree','Master Degree','Masters Degree MA MS'],['Associate','Associates','Associate degree','Associates degree'],['PhD','Doctor of Philosophy'],['BS','BSc','Bachelor of Science','Bachelor of Science BS'],['BA','Bachelor of Arts','Bachelor of Arts BA'],['MS','MSc','Master of Science','Master of Science MS']],
 year:[],school:[],major:[], authorized:[['yes','y'],['no','n']], sponsorship:[['yes','y'],['no','n']], relocation:[['yes','y'],['no','n']]
}
export function choice(value,choices,name){
 if(!choices?.length||!value)return value||''
 const unique=list=>list.length===1?list[0]:''
 const exact=choices.filter(c=>c.trim().toLowerCase()===value.trim().toLowerCase())
 if(exact.length)return unique(exact)
 if(!Object.hasOwn(groups,name))return ''
 const v=normalize(value)
 if(!v)return ''
 const aliases=groups[name].find(g=>g.some(s=>normalize(s)===v))||[v]
 const keys=new Set(aliases.map(normalize))
 const equivalent=choices.filter(c=>keys.has(normalize(c)))
 if(equivalent.length)return unique(equivalent)
 if(name==='degree'){
   const tier=/^(bs|bsc|ba)$|^bachelor of /.test(v)?'bachelors':/^(ms|msc)$|^master of /.test(v)?'masters':''
   if(tier&&groups.degree.some(g=>g.some(s=>normalize(s)===v)))return choice(tier,choices,name)
 }
 if(name==='year'&&/^20\d\d$/.test(v))return unique(choices.filter(c=>normalize(c)==='class of '+v))
 return ''
}
