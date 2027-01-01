import {recommendation,relatedTitles} from './recommend.mjs'
import {states} from './extension/choices.js'
import fs from 'node:fs'
import { gzipSync, gunzipSync } from 'node:zlib'

const boards = {
  'Software': 'stripe figma notion:r ramp:r robinhood airbnb lyft duolingo coinbase pinterest databricks cloudflare mongodb dropbox discord instacart scaleai reddit linear:r replit:r 1password:r perplexity:r',
  'Finance': 'point72 janestreet sofi',
  'Legal': 'aclu harvey:r',
  'Engineering': 'formlabs redwoodmaterials flexport doordashusa'
}
const names = {doordashusa:'DoorDash',janestreet:'Jane Street',scaleai:'Scale AI',point72:'Point72',redwoodmaterials:'Redwood Materials', '1password':'1Password'}
const sources = Object.entries(boards).flatMap(([sector,slugs])=>slugs.split(' ').map(s=>({slug:s.split(':')[0],ash:s.endsWith(':r'),sector})))
for(const s of sources) if(['stripe','ramp','robinhood','coinbase'].includes(s.slug)) s.sector='Finance'
// Fetch lightweight official listings separately from full-description feeds.
const engineeringBoards='spacex andurilindustries rocketlab astranis figureai lucidmotors neuralink verkada waymo'.split(' ')
for(const slug of engineeringBoards)sources.push({slug,sector:'Engineering',compact:true})
sources.push({slug:'palantir',sector:'Software',lever:true},{slug:'amd',sector:'Engineering',amd:true})
export const key = str => str.toLowerCase().replace(/[^a-z0-9]+/g,'')
export function jobURL(input){
  let u = new URL(input)
  if(u.protocol!=='https:'||u.username||u.password||u.href.length>2048) throw Error('Use a public HTTPS posting link.')
  for(const k of [...u.searchParams.keys()]) if(/^(utm_.+|ref|source|gh_src|trk|trackingId|refId|lever-source|fbclid|gclid)$/i.test(k)) u.searchParams.delete(k)
  u.searchParams.sort()
  return u
}
export function identity(input){
  const u=jobURL(input)
  const path=u.pathname.replace(/\/+$/,'')
  const gh=u.searchParams.get('gh_jid')||(/^(?:job-)?boards(?:\.eu)?\.greenhouse\.io$/.test(u.hostname)&&path.match(/\/jobs\/(\d+)/)?.[1])
  if(gh&&/^\d+$/.test(gh))return 'gh:'+gh
  if(u.hostname==='jobs.ashbyhq.com'||u.hostname==='jobs.lever.co')return u.host+path.replace(/\/(application|apply)$/,'').toLowerCase()
  if(u.hostname.endsWith('.linkedin.com')){
    const id=u.searchParams.get('currentJobId')||path.match(/\/jobs\/view\/(?:.*-)?(\d+)$/)?.[1]
    if(id)return 'li:'+id
  }
  return u.host.replace(/^www\./,'')+path+u.search+(/^#\/?(job|position|opening)/i.test(u.hash)?u.hash:'')
}
function decode(s){
  return s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi,(m,n)=>n[0]==='#'?String.fromCodePoint(Math.min(0x10ffff,parseInt(n.slice(1).replace(/^x/i,'0x')))):({amp:'&',quot:'"',lt:'<',gt:'>',apos:"'",nbsp:' ',ndash:'–',rsquo:'’',mdash:'—',bull:'•'})[n]||m)
}
function plain(html){
  return decode(decode(html).replace(/<li\b[^>]*>/gi,'\n• ').replace(/<\/?(p|div|br|h[1-6]|ul|ol)\b[^>]*>/gi,'\n').replace(/<[^>]*>/g,'')).split('\n').map(t=>t.replace(/\s+/g,' ').trim()).filter(Boolean).join('\n').slice(0,30000)
}
const ghAPI='https://boards-api.greenhouse.io/v1/boards/'
async function internships(s){
  if(s.lever){
    const rows=await get('https://api.lever.co/v0/postings/'+s.slug+'?mode=json')
    return rows.map(r=>({company_name:'Palantir',jobUrl:r.hostedUrl,title:r.text,location:r.categories?.location,publishedAt:new Date(r.createdAt).toISOString(),descriptionPlain:r.descriptionPlain,employmentType:/intern/i.test(r.categories?.commitment)?'Intern':''}))
  }
  if(s.amd){
    const data=await get('https://careers.amd.com/api/jobs?keywords=intern&limit=100')
    return data.jobs.map(x=>x.data).filter(r=>r?.apply_url&&r.title&&r.posted_date).map(r=>({company_name:'AMD',title:r.title,jobUrl:r.canonical_url||r.apply_url,location:r.full_location||r.city,publishedAt:r.posted_date,content:r.description}))
  }
  return (await get(ghAPI+s.slug+'/jobs')).jobs
}
async function get(url){
  let res=await fetch(url,{signal:AbortSignal.timeout(22000),redirect:'error'})
  if(!res.ok)throw Error('Board unavailable')
  return res.json()
}
export async function questions(url){
  let u=jobURL(url), id=identity(url)
  let slug=jobs.get(id)?.feed?null:jobs.get(id)?.slug
  if(!slug&&u.hostname.endsWith('.greenhouse.io'))slug=u.pathname.split('/')[1]
  if(!id.startsWith('gh:')||!slug||!/^[-\w]+$/.test(slug))return null
  const res=await get(ghAPI+slug+'/jobs/'+id.slice(3)+'?questions=true')
  return {title:res.title,company:res.company_name||slug,deadline:res.application_deadline?.slice(0,10),fields:(res.questions||[]).map(q=>({
    label:q.label,required:q.required,type:q.fields?.[0]?.type,choices:q.fields?.[0]?.values?.map(v=>v.label)||[]
  }))}
}
function deadlineFromText(text){
  const match=text.match(/(?:application (?:window )?(?:deadline|closes?)|apply by|applications (?:are )?due)[: ]+(?:on )?((?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, 20\d\d)/i)
  return match?new Date(match[1]+' UTC').toISOString().slice(0,10):''
}
export function normalize(j,s){
  const url=jobURL(j.absolute_url||j.jobUrl).href, title=decode(j.title.trim())
  const location=(j.location?.name||j.location||'Location unspecified').replace(/\s*[•;]\s*/g,' · ')
  const description=j.descriptionPlain?.trim().slice(0,30000)||plain(j.content||'')
  const text=title+' '+description
  const intern=/\b(interns?|internships?|co[- ]?op|summer (analyst|associate|student|program|clerk))\b/i.test(title)||j.employmentType==='Intern'
  const graduate=/new grad|early career|university grad|entry.level|recent grad|graduate (program|engineer)|campus hire/i.test(title)
  const senior=/\b(senior|sr|staff|lead|manager|director|principal|vp|head|chief)\b/i.test(title)
  const type=intern?'Internship':/part.time|contract(or)?\b|temporary|freelance/i.test(title+' '+j.employmentType)?'Other':'Full-time'
  const mode=({Remote:'Remote',Hybrid:'Hybrid',OnSite:'In-person'})[j.workplaceType]||(/hybrid/i.test(location+' '+title)?'Hybrid':/remote/i.test(location+' '+title)||j.isRemote?'Remote':/on.site|in.person/i.test(location+' '+title)?'In-person':/\bhybrid (role|schedule|work|position|model|office)/i.test(description)?'Hybrid':/\b(fully remote|remote.first|100% remote)\b/i.test(description)?'Remote':/\b(on.site (role|position)|5 days (a |per )?week in (the )?office|fully in.office)\b/i.test(description)?'In-person':'')
  const salary=j.compensation?.summaryComponents?.find(c=>c.currencyCode==='USD'&&c.interval==='1 YEAR'&&c.compensationType==='Salary')
  const band=description.match(/\$([\d,]{5,7})\s*(?:USD)?\s*(?:-|to|–|—)\s*\$([\d,]{5,7})\b/i)
  const min=salary?.minValue||Number(band?.[1].replaceAll(',',''))||0,max=salary?.maxValue||Number(band?.[2].replaceAll(',',''))||0
  const annual=!!salary||min>=15000&&max>=min&&!/CAD|AUD|SGD|HKD|per month|monthly|per week/i.test(description.slice(Math.max(0,band?.index-35),band?.index+70))
  const noSponsor=/no (immigration |visa )?sponsorship|without (requiring )?(visa )?sponsorship|(?:cannot|unable to|do not|not able to|not eligible for|will not) (?:provide |offer )?(?:visa |immigration )?sponsor/i.test(description)
  const sponsor=noSponsor?'No sponsorship':/we (can |do |will )?(provide |offer )?(visa |immigration )?sponsor|visa sponsorship (is )?available/i.test(description)?'Sponsorship offered':''
  const years=[...new Set([...text.matchAll(/(?:graduat\w*|class of|degree)[^.\n]{0,90}?\b(20[2-4]\d)\b(?:[^.\n]{0,35}?\b(20[2-4]\d)\b)?/gi)].flatMap(m=>m.slice(1)).filter(Boolean))]
  return {id:identity(url),url,title,slug:s.slug,sector:s.sector,company:names[s.slug]||j.company_name||s.slug[0].toUpperCase()+s.slug.slice(1),location,description,type,mode,min:annual?min:0,max:annual?max:0,sponsor,years,level:intern?'Student':graduate||/\b(junior|jr|associate|analyst i)\b/i.test(title)?'Entry level':senior?'Senior':'Other',graduate,posted:j.first_published||j.publishedAt||j.updated_at,deadline:j.application_deadline?.slice(0,10)||deadlineFromText(description)}
}
export let jobs=new Map(), refreshing=false, lastUpdate=0
const cache=process.env.GLIDE_CACHE||'.data/listings.gz'
export function loadCache(){
  if(fs.existsSync(cache))try{
    const data=JSON.parse(gunzipSync(fs.readFileSync(cache)))
    jobs=new Map(data.listings.map(j=>[j.id,j]))
    lastUpdate=data.boardVersion===2?data.time:0
  }catch{console.warn('Refreshing unreadable job cache')}
}
export async function refresh(){
  if(refreshing||Date.now()-lastUpdate<15*60000)return
  refreshing=true
  let remaining=[{repo:'Summer2027-Internships',intern:true},{repo:'New-Grad-Positions'},...sources], count=0
  async function next(){
    while(remaining.length){
      const s=remaining.shift()
      try{
        if(s.repo){
          const rows=await get('https://raw.githubusercontent.com/SimplifyJobs/'+s.repo+'/dev/.github/scripts/listings.json')
          const batch=[]
          for(const row of rows){
            if(!row.active||row.is_visible===false||!row.date_posted||!row.company_name||!row.title)continue
            try{
              const slug=key(row.company_name)||'employer'
              const item=normalize({title:row.title,company_name:row.company_name,jobUrl:row.url,location:row.locations?.join(' · '),publishedAt:new Date(row.date_posted*1000).toISOString(),employmentType:s.intern?'Intern':'FullTime'},{slug,sector:row.category})
              batch.push({...item,feed:s.repo,graduate:!s.intern,level:s.intern?'Student':'Entry level',description:'Listed by Simplify. Open the employer posting for responsibilities, eligibility and compensation.'})
            }catch{continue}
          }
          if(!batch.length)throw Error('No valid listings')
          for(const [id,j] of jobs)if(j.feed===s.repo)jobs.delete(id)
          for(const item of batch)if(!jobs.has(item.id))jobs.set(item.id,item)
          count++
          continue
        }
        if(s.compact||s.lever||s.amd){
          const rows=await internships(s)
          const batch=[]
          for(const r of rows){
            if(!r.title||!/(?:\bintern(?:ship)?s?\b|co[- ]?op\b|new grad)/i.test(r.title)&&r.employmentType!=='Intern')continue
            try{
              const item=normalize(r,s)
              if(!Number.isFinite(Date.parse(item.posted)))continue
              if(!item.description)item.description='Open the employer posting for requirements, location details and compensation.'
              batch.push(item)
            }catch{}
          }
          if(!rows.length)throw Error('No listings returned')
          for(const [id,j] of jobs)if(!j.feed&&j.slug===s.slug)jobs.delete(id)
          for(const j of batch)jobs.set(j.id,j)
          count++
          continue
        }
        const json=await get(s.ash?'https://api.ashbyhq.com/posting-api/job-board/'+s.slug+'?includeCompensation=true':ghAPI+s.slug+'/jobs?content=true')
        const listings=json.jobs.filter(j=>j.isListed!==false&&j.title).map(j=>normalize(j,s))
        for(const [id,j] of jobs)if(!j.feed&&j.slug===s.slug)jobs.delete(id)
        for(const j of listings)jobs.set(j.id,j)
        count++
      }catch(e){console.warn(s.repo||s.slug,e.message)}
    }
  }
  try{
    await Promise.all(Array.from({length:5},next))
    if(count){
      lastUpdate=Date.now()
      fs.mkdirSync('.data',{recursive:true,mode:0o700})
      fs.writeFileSync(cache,gzipSync(JSON.stringify({boardVersion:2,time:lastUpdate,listings:[...jobs.values()]}),{level:2}))
      console.log(jobs.size,'jobs from',count,'updated boards')
    }
  }finally{refreshing=false}
}

const families=[
  /law|legal|litigation|counsel|attorney|paralegal|compliance/i,
  /financ|banking|investment|accounting|capital markets|treasury|equity|trading|audit/i,
  /engineer|developer|software|programmer/i,
  /design|ux|ui\/ux/i, /marketing|brand|communications/i
]
function words(title){
  return title.toLowerCase().split(/[^\p{L}\d+#]+/u).filter(w=>w.length>2&&!/^(intern(ship)?|new|grad(uate)?|summer|spring|fall|the|and|20\d\d)$/.test(w))
}
const aliases={microntechnology:'micron',advancedmicrodevices:'amd',advancedmicrodevicesamd:'amd',metaplatforms:'meta',palantirtechnologies:'palantir',googlellc:'google',alphabetgoogle:'google',amazonwebservices:'amazon',aws:'amazon',spacextechnologies:'spacex',andurilindustries:'anduril'}
export function employer(name){
 const k=key(String(name||'')).replace(/(?:incorporated|corporation|limited|inc|corp|llc|ltd)$/,'')
 return Object.hasOwn(aliases,k)?aliases[k]:k
}
const peerGroups=[
 'nvidia amd intel micron broadcom qualcomm marvell analogdevices texasInstruments asml tsmc arm samsung appliedmaterials lamresearch synopsys cadencedesignSystems',
 'google microsoft meta apple oracle amazon netflix adobe stripe databricks palantir cloudflare snowflake salesforce',
 'waymo spacex rocketlab lucidmotors tesla rivian zipline anduril boeing northropgrumman lockheedmartin neuralink figure astranis',
 'jpmorgan goldmansachs morganstanley citigroup blackrock bankofamerica capitalone barclays'
].map(s=>s.toLowerCase().split(' '))
const codes=new RegExp('(?:^|, | · |US-)(?:'+states.map(([code])=>code).join('|')+')(?:$|[ ,·-])')
const stateWords=new RegExp('\\b(?:'+states.map(([,name])=>name).join('|')+')\\b','i')
function locationMatch(filter,location){
 const q=filter.trim().toLowerCase().replace(/\./g,'')
 const parts=location.split(/\s*[·;|]\s*/)
 if(/^(usa?|united states( of america)?)$/.test(q))return parts.some(part=>/\b(?:USA?|United States)\b/i.test(part.replace(/\./g,''))||!/(canada|australia|united kingdom|india|georgia,? country)/i.test(part)&&(codes.test(part)||stateWords.test(part)))
 const state=states.find(([code,name])=>[code,name].some(v=>q===v.toLowerCase()||q.endsWith(', '+v.toLowerCase())))
 if(!state)return location.toLowerCase().includes(q)
 const city=q.includes(', ')?q.split(', ')[0]:''
 return parts.some(part=>part.toLowerCase().includes(city)&&(new RegExp('(?:^|[, -])'+state[0]+'(?:$|[, -])').test(part)||part.toLowerCase().includes(state[1].toLowerCase())))
}
const technical=/\b(?:mechanical|electrical|aerospace|robotics|mechatronics|hardware|firmware|semiconductor|embedded|avionics|manufacturing|silicon|fpga|systems design|machine learning|computer vision|cad|vlsi|swe|sde|devops|asic|chip design)\b/i
function matches(query,j){
 if(!query)return true
 const q=query.toLowerCase().trim()
 if(employer(q)===employer(j.company))return true
 const target=(j.title+' '+j.company).toLowerCase()
 return q.split(/\s+/).every(term=>{
   if(/^(engineers?|engineering)$/.test(term))return families[2].test(j.title)||technical.test(j.title)||/^(software engineering|hardware)$/i.test(j.sector)
   if(/^intern(ship)?s?$/.test(term))return j.type==='Internship'
   const pattern={law:families[0],legal:families[0],finance:families[1]}[term]
   return pattern instanceof RegExp?pattern.test(j.title):target.includes(term)
 })
}
export function search(f={},state={}){
  const {profile={},records=[]}=state
  const favorites=new Set((profile.companies||[]).map(employer).filter(Boolean))
  const peers=new Set(peerGroups.filter(g=>g.some(c=>favorites.has(c))).flat())
  const major=words(profile.major||'').filter(w=>!/^engineering$/.test(w))
  const today=new Date().toISOString().slice(0,10),now=Date.now()
  const examples=profile.historyWeight==='off'?[]:records
  const related=f.related&&profile.first?relatedTitles(f.q,profile,examples):null
  const evaluate=f.personalize&&profile.first?recommendation(profile,examples,state.resumeText):null
  const companies=new Set([...(profile.companies||[]),...examples.map(r=>r.company)].map(key).filter(Boolean))
  const sectors=new Set(sources.filter(s=>companies.has(s.slug)||companies.has(key(names[s.slug]||''))).map(s=>s.sector))
  for(const company of companies){
    if(/google|apple|amazon|meta|microsoft|adobe|netflix|oracle|salesforce|nvidia/.test(company))sectors.add('Software')
    if(/goldmansachs|morganstanley|bankofamerica|jpmorgan|wellsfargo|blackrock|capitalone|barclays/.test(company))sectors.add('Finance')
    if(/law|legal|kirkland|latham|davispolk|skadden|attorney/.test(company))sectors.add('Legal')
  }
  const terms=new Set(examples.flatMap(r=>words(r.title)))
  const themes=families.filter(p=>examples.some(r=>p.test(r.title)))
  const applied=new Set(records.filter(r=>r.kind==='applied'||r.queued).map(r=>r.id))
  const candidates=[]
  // Canonical requisitions deduplicate Workday locale/apply URLs without
  // merging distinct positions with the same title.
  const posting=j=>{
    if(!j.url||!j.url.includes('.myworkdayjobs.com'))return j.id
    const u=new URL(j.url)
    const parts=u.pathname.replace(/^\/[a-z]{2}-[A-Z]{2}\//,'/').match(/^\/([^/]+)\/job\/(?:[^/]+\/)*[^/]*_([a-z0-9-]+)(?:\/apply(?:\/applyManually)?)?\/?$/i)
    return parts?u.host+'/'+parts[1]+'/'+parts[2]:j.id
  }
  const seenJobs=new Set(records.filter(r=>applied.has(r.id)).map(posting))
  for(const j of jobs.values()){
    if(Number(f.days)>0&&!(Date.parse(j.posted)>=Date.now()-86400000*Number(f.days)))continue
    if(applied.has(j.id)||j.deadline&&j.deadline<today)continue
    if(!matches(f.q,j)&&!related?.(j)||f.location&&!locationMatch(f.location,j.location))continue
    if(f.type&&f.type!=='Both'&&f.type!==j.type||f.mode&&f.mode!==j.mode||f.level&&f.level!==j.level||f.min&&j.max<Number(f.min)||f.year&&!j.years.includes(f.year)||f.sponsor&&j.sponsor!==f.sponsor)continue
    const company=employer(j.company),target=favorites.has(company)
    if(f.target&&(f.target==='*'?!target:company!==employer(f.target)))continue
    let score=(j.graduate||j.type==='Internship'?60:j.level==='Entry level'?35:0)+(/phd|master.s|high school|mba/i.test(j.title)?-14:0)
    if(/\b(san francisco|new york|boston|chicago|seattle|austin|united states|remote)\b/i.test(j.location))score+=3
    if(/^(software engineer(,|ing)? (new grad|intern)|product design intern|finance & strategy intern|legal intern|financial analyst intern)/i.test(j.title))score+=8
    if(f.similar&&!target&&!companies.has(key(j.company))&&!sectors.has(j.sector)&&!themes.some(p=>p.test(j.title))&&!words(j.title).some(w=>terms.has(w)))continue
    if(profile.q&&matches(profile.q,j))score+=80
    if(profile.type===j.type)score+=75
    if(profile.type==='Full-time'&&j.graduate)score+=65
    if(profile.type==='Internship'&&/phd|master.s|mba|high school/i.test(j.title))score-=50
    if(profile.level===j.level)score+=15
    if(profile.mode===j.mode&&j.mode)score+=10
    if(profile.location&&locationMatch(profile.location,j.location))score+=15
    if(profile.year&&j.years.includes(profile.year))score+=10
    if(profile.min&&j.max>=Number(profile.min))score+=10
    if(profile.sponsor&&j.sponsor===profile.sponsor)score+=12
    const age=Math.max(0,(now-Date.parse(j.posted))/86400000)
    score+=age<=3?45:age<=7?36:age<=14?26:age<=30?14:age>90?-30:0
    const unsuitable=/bachelor|undergrad|^b\.?s/i.test(profile.degree||'')&&/\b(ph\.?d|doctoral|mba|masters?|graduate students?)\b/i.test(j.title)&&!/bachelor|undergrad/i.test(j.title)
    if(unsuitable)score-=150
    if(!j.feed)score+=12
    if(peers.has(company))score+=28
    if(profile.major){
      if(major.length&&major.every(w=>j.title.toLowerCase().includes(w)))score+=55
    }
    if(target)score+=100
    else if(companies.has(key(j.company))||companies.has(j.slug))score+=45
    else if(sectors.has(j.sector))score+=10
    if(themes.some(p=>p.test(j.title)))score+=22
    score+=words(j.title).filter(w=>terms.has(w)).length*12
    const canonical=posting(j)
    if(seenJobs.has(canonical))continue
    seenJobs.add(canonical)
    const match=evaluate?.(j,{target,location:profile.location&&locationMatch(profile.location,j.location)})
    if(match)score+=match.score-60*match.warnings.length
    candidates.push({j:match?{...j,match}:j,score,target:target&&!unsuitable,company})
  }
  const recent=(a,b)=>Date.parse(b.j.posted)-Date.parse(a.j.posted)||a.j.id.localeCompare(b.j.id)
  if(f.sort==='Newest') candidates.sort(recent)
  else if(f.sort==='Highest salary') candidates.sort((a,b)=>b.j.max-a.j.max||recent(a,b))
  else{
    candidates.sort((a,b)=>b.score-a.score||recent(a,b))
    const seen=new Map()
    for(const item of candidates){
      const count=seen.get(item.company)||0
      seen.set(item.company,count+1)
      item.firstTarget=item.target&&count===0
      item.score-=Math.min(135,count*38)
    }
    candidates.sort((a,b)=>Number(b.firstTarget)-Number(a.firstTarget)||b.score-a.score||recent(a,b))
  }
  return candidates.map(c=>c.j)
}
