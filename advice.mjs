// Optional annotations only. No prediction from this module can authorize
// an action, populate a value, or change the submission state machine.
import {classify,similarity} from './match.mjs'
import {fieldInfo} from './extension/answers.js'
import {eligibleForEmbedding} from './extension/intent.js'
const sections={
 education:['academic background','university and degree','studies and qualifications'],
 employment:['work experience','professional history','previous employment'],
 contact:['personal and contact information','address and phone number'],
 review:['check your application','review details before submitting']
}
const buttons={
 advance:['move on to the following section','continue to next page','go forward'],
 review:['review your application','check your details'],
 final:['submit my application','send to employer','finish and apply'],
 other:['cancel','go back','save for later','sign in','add another item']
}
export async function describe(section,actions){
 const notes=[]
 const heading=section?.trim()
 if(heading&&!/education|experience|contact|information|questions|review|disclosures|identification|application|skills/i.test(heading)){
   const guess=await classify(heading,sections)
   if(guess?.score>.64&&guess.margin>.12)notes.push('Possible '+guess.key+' section.')
 }
 for(const label of actions.slice(0,3)){
   if(!label||/submit|certify|agree|accept|consent|attest|sign|apply|cancel|finish|send|final/i.test(label))continue
   const guess=await classify(label,buttons)
   if(guess?.score>.68&&guess.margin>.12&&['advance','review'].includes(guess.key)){
     notes.push('“'+label+'” may open the next step. Check on site.')
     break
   }
 }
 return notes.join(' ')
}
export async function suggestChoice(f,p){
 if(f.value||f.manual||f.ordinal||!eligibleForEmbedding(f)||!f.choices?.length||f.choices.length>16)return
 const {name}=fieldInfo(f,p)
 if(!['degree','major','minor','skills','languages'].includes(name)||!p[name])return
 const scores=[]
 for(const c of f.choices){
   if(c.length>100||/\b(other|none|not|no|except|decline|all|above)\b/i.test(c))continue
   const score=await similarity(p[name],c)
   if(score)scores.push({c,score})
 }
 scores.sort((a,b)=>b.score-a.score)
 if(scores[0]?.score>.74&&scores[0].score-(scores[1]?.score||0)>.12)return scores[0].c
}
