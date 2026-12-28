// Compare a tiny character n-gram classifier with the cached quantized encoder.
// Use the frozen labels and the same deterministic safety gates for both.
import assert from 'node:assert/strict'
import {fixtures,profile} from './unfamiliar.mjs'
import {prototypes,eligibleForEmbedding} from '../extension/intent.js'
import {resolve,fieldInfo,interpret} from '../answers.mjs'
import {metrics} from '../match.mjs'
import {describe,suggestChoice} from '../advice.mjs'
const grams=s=>{
 const text=' '+s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()+' '
 return new Set([...text].slice(2).map((_,i)=>text.slice(i,i+3)))
}
const examples=Object.entries(prototypes).map(([key,labels])=>[key,labels.map(grams)])
function sparse(f){
 if(!eligibleForEmbedding(f)||fieldInfo(f,{}).name)return
 const v=grams(f.label)
 const scores=examples.map(([key,sets])=>({key,score:Math.max(...sets.map(set=>
   [...v].filter(g=>set.has(g)).length/Math.sqrt(set.size*v.size)))})).sort((a,b)=>b.score-a.score)
 return {...scores[0],margin:scores[0].score-scores[1].score}
}
for(const [model,predict] of [['trigrams',sparse],['cached MiniLM',interpret]]){
 const start=performance.now(),before=metrics.embeddings
 let correct=0,wrong=0
 for(const form of fixtures)for(const [key,label] of Object.entries(form)){
   const f={label,type:'text',choices:[],required:true}
   f.prediction=await predict(f)
   const answer=resolve(f,profile,[],'simulated')
   if(answer?.value){
     if(key!=='blank'&&profile[key]===answer.value&&fieldInfo(f,profile).name===key)correct++
     else wrong++
   }
 }
 console.log({model,correct,wrong,ms:Math.round(performance.now()-start),newEmbeddings:metrics.embeddings-before})
 if(model==='cached MiniLM'){assert.equal(wrong,0);assert.equal(metrics.embeddings,before)}
}
console.log('Action hint',await describe('Professional background',['Move on to the following section']))
console.log('Option hint',await suggestChoice({label:'Major',choices:['Engineering Sciences','Business Administration']},profile))
console.log('Shared encoder',metrics)
