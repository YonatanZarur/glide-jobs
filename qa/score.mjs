// Offline scoring of public question metadata against a synthetic US undergraduate.
// Blank targets include company-specific answers and intentionally ambiguous questions.
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {profile} from './fixtures.mjs'
import {interpret,resolve} from '../answers.mjs'
const raw=fs.readFileSync('.data/qa-public.json')
if(createHash('sha256').update(raw).digest('hex')!=='d5d34688a4107870f0bc69e47b8a84342e0964496fb44972b77b48822560d452')throw Error('Public sample changed. Label the new sample before measuring.')
let data=JSON.parse(raw)
const p={...profile,scope:'all',linkedin:'https://example.test/linkedin',website:'https://example.test/site',portfolio:'https://example.test/site',
 term:'Spring',transcriptLevel:'Undergraduate',gpa:'3.8',scale:'4.0',state:'Massachusetts',preferred:'Jay',sponsorship:'Yes',zip:'02111',age18:'Yes',transcript:{name:'grades.pdf'}}
let expected={
 0:p.first,1:p.last,2:p.email,3:p.phone,4:p.resume.name,5:p.linkedin,6:'Yes',7:'Yes',13:p.preferred,
 26:p.school,27:'Spring/Summer 2028',34:p.zip,40:'Spring/Summer 2028',41:p.gpa,52:p.website,54:'Yes',
 70:'USA',79:p.website,80:p.linkedin,82:'Yes',94:p.transcript.name,96:p.gpa,97:p.preferred,
 101:data[101].choices[0],102:data[102].choices[0],108:p.first,113:'Spring 2028',118:p.transcript.name,
 122:'Spring 2028',123:'3.6 or above (out of 4.0)',131:p.linkedin,132:'Yes',133:'(US) Massachusetts',136:p.gradDate,
 145:'2028',146:'May',169:'Yes',175:'December 2027 - August 2028'
}
const audit=process.argv.includes('--audit')
const earlier=data,initial=expected
if(audit||process.argv.includes('--holdout')||process.argv.includes('--final')){
 const previous=data
 const snapshot=fs.readFileSync('.data/qa-holdout.json')
 if(createHash('sha256').update(snapshot).digest('hex')!=='12ae93ce9253aa8026459bb33e18a58f914388bf7810952e516475e20b36f32a')throw Error('Holdout changed')
 data=JSON.parse(snapshot)
 // This cohort adds explicit current enrollment, including the shared prompt at 73.
 p.enrolled='Yes'
 const targets={}
 data.forEach((f,i)=>{
   const j=previous.findIndex(x=>x.label===f.label)
   if(expected[j])targets[i]=expected[j]
 })
 expected={...targets,15:p.website,18:'Spring 2028',24:'Other',38:p.transcript.name,73:p.enrolled,97:'May',98:'2028',108:'US',111:p.linkedin,115:'Later than Summer 2027',120:'Yes',124:p.website,129:p.preferred,131:p.school,132:'May/June 2028',149:'Bachelor’s',163:'2028',170:p.website}
}
const secondExpected=expected
if(audit||process.argv.includes('--final')){
 const second=data,targets=expected
 const snapshot=fs.readFileSync('.data/qa-final.json')
 if(createHash('sha256').update(snapshot).digest('hex')!=='2eab0bbd6b4b12a3fa4ee4ae611479d71642f526d7466de24a30360b175cd7d5')throw Error('Final set changed')
 data=JSON.parse(snapshot)
 expected={54:'Other',72:p.state,76:'Yes',100:p.portfolio,101:p.linkedin,107:data[107].choices[0],113:p.transcript.name,
   122:'Yes',129:'May/June 2028',152:p.linkedin,156:'June 2028',157:"Bachelor's",167:p.portfolio,178:'December 2027 - August 2028'}
 data.forEach((f,i)=>{
   const match=x=>x.label===f.label&&JSON.stringify(x.choices)===JSON.stringify(f.choices)
   expected[i]||=initial[earlier.findIndex(match)]||targets[second.findIndex(match)]
 })
}
const novel=new Set()
if(audit){
 const sets=[data,JSON.parse(fs.readFileSync('.data/qa-holdout.json')),earlier]
 const targets=expected
 const snapshot=fs.readFileSync('.data/qa-audit.json')
 if(createHash('sha256').update(snapshot).digest('hex')!=='c39355cfc84817d98934b1b710a61121e17bc204ac4e1b68c602e2baa040c8d8')throw Error('Audit sample changed')
 data=JSON.parse(snapshot)
 p.github='https://example.test/code'
 expected={90:p.gpa,98:data[98].choices[0],101:p.country,108:p.transcript.name,137:p.github,161:'December 2027 - August 2028',166:'3.75+'}
 data.forEach((f,i)=>{
   const match=x=>x.label===f.label&&JSON.stringify(x.choices)===JSON.stringify(f.choices)
   if(!sets.some(s=>s.some(match)))novel.add(i)
   expected[i]||=targets[sets[0].findIndex(match)]||secondExpected[sets[1].findIndex(match)]||initial[earlier.findIndex(match)]
 })
}
const start=performance.now(),cpu=process.cpuUsage()
const labels=[]
for(const [i,f] of data.entries()){
 const result=resolve({...f,required:true,prediction:await interpret(f)},p,[],'sample')
 const answer=result.value, target=expected[i]||''
 if(answer!==target)console.log(i,answer?'wrong':'skipped',f.label.slice(0,52))
 labels.push({answer,target,i,count:f.sources.length})
}
for(const distinct of audit?[true,false,'new prompts/options']:[true,false]){
 const cases=labels.filter(row=>typeof distinct==='boolean'||novel.has(row.i)).flatMap(row=>Array(distinct?1:row.count).fill(row))
 const known=cases.filter(c=>c.target).length,filled=cases.filter(c=>c.answer).length
 const correct=cases.filter(c=>c.answer&&c.answer===c.target).length
 console.log({distinct,total:cases.length,known,filled,correct,accuracy:correct/filled,coverage:correct/known})
}
console.log({ms:Math.round(performance.now()-start),cpuMicroseconds:process.cpuUsage(cpu),peakRSSKiB:process.resourceUsage().maxRSS})
