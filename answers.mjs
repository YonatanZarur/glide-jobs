export * from './extension/answers.js'
import {fieldInfo} from './extension/answers.js'
import {spelling,prototypes,eligibleForEmbedding} from './extension/intent.js'
import {classify} from './match.mjs'

export async function interpret(f,trace=false){
 const {name,manual}=fieldInfo(f,{})
 if(manual||name||!eligibleForEmbedding(f)||!f.label||f.label.length>240)return
 return spelling(f)||await classify(f.label.toLowerCase().trim().replace(/[?*:]+$/,''),prototypes,trace)||{model:'unavailable'}
}
