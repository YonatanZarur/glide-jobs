import {Worker} from 'node:worker_threads'
import {similarity} from './match.mjs'

const cached=new WeakMap()
export function resumeText(session,resume){
 if(!session||!resume?.data){if(session)cached.delete(session);return ''}
 if(cached.get(session)?.data===resume.data)return cached.get(session).result
 const result=new Promise(resolve=>{
   const worker=new Worker(new URL('./resume-worker.mjs',import.meta.url),{
     workerData:Buffer.from(resume.data,'base64'),resourceLimits:{maxOldGenerationSizeMb:160},stdout:true,stderr:true
   })
   worker.stdout.resume();worker.stderr.resume()
   const timeout=setTimeout(()=>finish(''),5000)
   function finish(text){clearTimeout(timeout);resolve(text);worker.terminate()}
   worker.once('message',finish);worker.once('error',()=>finish(''))
   worker.once('exit',()=>{clearTimeout(timeout);resolve('')})
 }).catch(()=>'')
 cached.set(session,{data:resume.data,result})
 return result
}
const groups=[
 /\b(electrical|electronics|hardware|embedded|firmware|microcontrollers?|fpga|asic|pcb|rtos|verilog|vlsi|semiconductor)\b/,
 /\b(mechanical|cad|solidworks|manufacturing|mechatronics|robotics|catia)\b/,
 /\b(software|backend|frontend|full.stack|devops|web development|swe)\b/,
 /\b(data science|machine learning|deep learning|nlp|artificial intelligence|pytorch)\b/,
 /\b(accounting|finance|investment|banking|equities|valuation|financial)\b/,
 /\b(legal|law|litigation|paralegal|attorney|juris doctor)\b/,
 /\b(marketing|communications|public relations|social media)\b/
]
// Broadening is limited to Suggested and a single identified discipline.
// Do not relax employer-name searches, location filters or explicit exclusions.
export function relatedTitles(query,profile,history){
 const q=lower(query)
 const fields=groups.filter(re=>re.test(q))
 if(fields.length!==1||/\b(?:no|not|exclude|except|without)\b/.test(q))return ()=>false
 const field=fields[0]
 const signals=field.test(lower([profile.q,profile.roles,profile.major,profile.skills].join(' ')))||
   history.filter(j=>field.test(lower(j.title))).length>=2
 return j=>signals&&field.test(lower(j.title))&&(!/\bintern/.test(q)||j.type==='Internship')
}
const lower=v=>String(v||'').toLowerCase()
const words=text=>new Set((lower(text).match(/[\p{L}][\p{L}\d+#.\-]*/gu)||[]).map(w=>w.replace(/\.$/,'')).filter(w=>w.length>=3&&!/^(?:the|and|for|our|from|work|with|intern|internship|university|engineering|engineer|science|student|your|job|team|have|this|that|are|you|will|skills|experience|technical|bachelor|degree|years|summer|fall|spring|current|other|project|projects)$/.test(w)))
const terms=s=>lower(s).split(/[,;\n]/).map(x=>x.trim()).filter(Boolean)
export function recommendation(profile,records,resume=''){
 const experience=(profile.employment||[]).flatMap(r=>[r.title,r.duties])
 const interests=[profile.q,profile.roles,profile.industries,profile.major].filter(Boolean).join(' ')
 const training=[profile.skills,profile.programming,profile.certifications,profile.projects,profile.history,profile.coursework,...experience].join(' ')
 const skills=words(training),cv=words(resume),titles=records.map(r=>lower(r.title)),preferred=words(interests)
 const weights=groups.map(re=>(re.test(lower(interests))?2:0)+(re.test(lower(training))?1:0)+Math.min(4,titles.filter(t=>re.test(t)).length))
 const excluded=terms(profile.avoid),locations=terms(profile.cities)
 const year=Number(profile.year||profile.gradDate?.slice(0,4))
 return (j,flags={})=>{
   const title=lower(j.title),body=lower(j.description).slice(0,16000)
   const reasons=[],warnings=[]
   let score=0
   const points=(n,label)=>{score+=n;reasons.push(label+' +'+n)}
   if(flags.target)points(15,'Top company')
   if(flags.location||locations.some(city=>lower(j.location).includes(city)))points(10,'Location preference')
   if(profile.type===j.type)points(10,j.type)
   if(profile.level&&profile.level===j.level)points(6,'Experience level')
   if(year&&j.years?.includes(String(year)))points(8,'Graduation year listed')
   const roleTerms=[...words(title+' '+(j.sector||''))]
   if(roleTerms.some(w=>preferred.has(w)))points(16,'Role, major or industry')
   const affinity=Math.max(0,...groups.map((re,i)=>re.test(title)?weights[i]:0))
   if(affinity)points(Math.min(20,affinity*5),'Related interests and job history')
   const tokens=words(title+' '+body)
   const common=[...tokens].filter(t=>skills.has(t))
   if(common.length)points(Math.min(18,common.length*6),'Skills or experience ('+common.slice(0,3).join(', ')+')')
   if([...tokens].some(t=>cv.has(t)&&!skills.has(t)))points(6,'Résumé keywords')
   const mandatory=body.split(/[\n.!?;]+/).filter(s=>/\b(must|required|minimum|at least)\b/.test(s)&&!/preferred|optional|nice to have|not required|not necessary|or equivalent/.test(s))
   for(const line of mandatory){
     const range=line.match(/graduat\w* (?:date )?(?:is )?(?:between |from |in )?(?:[a-z]+ )?(20\d\d)(?:\s*(?:-|–|and|to)\s*(?:[a-z]+ )?(20\d\d))?\b/)
     if(year&&range&&(year<+range[1]||year>+(range[2]||range[1])))warnings.push('Check required graduation year '+range[1]+(range[2]?'–'+range[2]:''))
     if(/\b(ph\.?d|doctoral|master.s|masters)\b/.test(line)&&!/bachelor|undergrad/.test(line)&&/^(bachelor|b\.?s|b\.?a)/i.test(profile.degree||''))warnings.push('Check graduate degree requirement')
     const years=line.match(/(\d{1,2})\+? years? (?:of )?(?:professional )?experience/)
     if(years&&String(profile.experience||'').trim()&&Number(profile.experience)<+years[1])warnings.push('Check minimum experience of '+years[1]+' years')
   }
   if((profile.sponsorship==='Yes'||profile.sponsorNow==='Yes')&&/cannot sponsor|no visa sponsorship|unable to (?:provide )?sponsor/.test(body))warnings.push('Check sponsorship availability')
   if(excluded.some(term=>title.includes(term)))warnings.push('Deprioritized by your title preferences')
   const unique=[...new Set(warnings)]
   return {score:Math.max(0,Math.min(100,score)-25*unique.length),reasons,warnings:unique}
 }
}
// Use local sentence similarity only for a small shortlist with no role signal.
// Preserve top-company ordering and never exclude an opening on a model score.
export async function semanticShortlist(items,p){
 const query=[p.roles,p.q,p.industries].filter(Boolean).join(' ').slice(0,180)
 if(!query)return
 const shortlist=items.slice(0,24)
 for(const j of shortlist){
   const m=j.match
   if(!m||m.warnings.length||m.reasons.some(r=>/Role|Related/.test(r)))continue
   const score=await similarity(query,(j.title+' '+(j.description||'')).slice(0,220))
   if(score>=.6){
     m.score=Math.min(100,m.score+6)
     m.reasons.push('Related description (local model) +6')
     // Let semantic evidence break close calls, preserving employer diversity.
     const i=items.indexOf(j)
     if(i>0&&items[i-1].match?.score<m.score&&![j,items[i-1]].some(x=>x.match?.reasons.some(r=>r.startsWith('Top company')))){
       items[i]=items[i-1];items[i-1]=j
     }
   }
 }
}
