// No provider or network fallback. Only short text is embedded locally, never entire pages, profiles or documents.
import fs from 'node:fs'
import {currentUsage} from './usage.mjs'
function hit(){metrics.hits++;if(currentUsage())currentUsage().hits++}
const stronger=import.meta.url.endsWith('?second')
const root=(stronger?process.env.GLIDE_SECOND_MODEL_DIR:process.env.GLIDE_MODEL_DIR||'.data/minilm')+'/'
const disabled=()=>process.env.GLIDE_AI==='off'

const vectors=new Map(),predictions=new WeakMap(),pending=new Map()
export const metrics={modelLoads:0,embeddings:0,hits:0}
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
let encoder
function cache(map,k,v){
 if(map.size>=1024)map.delete(map.keys().next().value)
 map.set(k,v)
 return v
}
async function load(){
 const ort=await import('onnxruntime-node')
 const {Tokenizer}=await import('@huggingface/tokenizers')
 const read=name=>JSON.parse(fs.readFileSync(root+name))
 const tokenizer=new Tokenizer(read('tokenizer.json'),read('tokenizer_config.json'))
 const session=await ort.InferenceSession.create(root+'onnx/model_quantized.onnx',{intraOpNumThreads:2,interOpNumThreads:1})
 metrics.modelLoads++
 // Coalesce requests issued together, including the prototype vectors on cold start.
 // Never batch across requests. Account for actual (unpadded) input IDs once.
 const queues=new Map()
 async function flush(account){
   const queue=queues.get(account)
   queues.delete(account)
   for(let i=0;i<queue.length;i+=24){
     const batch=queue.slice(i,i+24)
     try{
       const rows=batch.map(r=>tokenizer.encode(r.text).ids.slice(0,80))
       const width=Math.max(...rows.map(r=>r.length))
       const tensor=fn=>new ort.Tensor('int64',BigInt64Array.from(rows.flatMap(row=>
         Array.from({length:width},(_,i)=>fn(row,i))),BigInt),[rows.length,width])
       metrics.embeddings+=batch.length
       if(account){account.calls++;account.input+=rows.reduce((s,row)=>s+row.length,0)}
       const inputs={input_ids:tensor((r,i)=>r[i]??0),attention_mask:tensor((r,i)=>Number(i<r.length))}
       if(session.inputNames.includes('token_type_ids'))inputs.token_type_ids=tensor(()=>0)
       const hidden=(await session.run(inputs)).last_hidden_state.data
       const size=hidden.length/(width*rows.length)
       for(const [j,{text,resolve}] of batch.entries()){
         const v=new Float32Array(size)
         for(let k=0;k<rows[j].length*size;k++)v[k%size]+=hidden[j*width*size+k]
         const length=Math.hypot(...v)
         if(!Number.isFinite(length)||!length)throw Error('Invalid encoder output')
         resolve(cache(vectors,text,v.map(x=>x/length)))
       }
     }catch(error){for(const r of batch)r.reject(error)}
   }
 }
 const encode=text=>new Promise((resolve,reject)=>{
   const account=currentUsage()
   if(!queues.has(account)){queues.set(account,[]);queueMicrotask(()=>flush(account))}
   queues.get(account).push({text,resolve,reject})
 })
 return text=>{
   if(vectors.has(text)){hit();return vectors.get(text)}
   if(!pending.has(text))pending.set(text,encode(text).finally(()=>pending.delete(text)))
   return pending.get(text)
 }
}
export async function similarity(a,b){
 if(disabled()||encoder===false||!a||!b||a.length>240||b.length>240||!fs.existsSync(root+'onnx/model_quantized.onnx'))return
 try{
   const embed=await (encoder??=load())
   return dot(await embed(a),await embed(b))
 }catch{encoder=false}
}
export async function classify(text,examples,trace=false){
 if(disabled()||encoder===false||!text||text.length>240||!fs.existsSync(root+'onnx/model_quantized.onnx'))return
 if(!predictions.has(examples))predictions.set(examples,new Map())
 const bucket=predictions.get(examples)
 if(bucket.has(text)){
   hit()
   const result=await bucket.get(text)
   return trace&&result?{...result,model:'cache'}:result
 }
 return cache(bucket,text,predict(text,examples))
}
async function predict(text,examples){
 try{
   const embed=await (encoder??=load())
   const query=embed(text)
   const scores=await Promise.all(Object.entries(examples).map(async([key,labels])=>{
     const vectors=await Promise.all([query,...labels.map(embed)])
     return {key,score:Math.max(0,...vectors.slice(1).map(v=>dot(vectors[0],v)))}
   }))
   scores.sort((a,b)=>b.score-a.score)
   return {...scores[0],model:stronger?'Second encoder':'MiniLM',margin:scores[0].score-scores[1].score}
 }catch{
   if(encoder)console.warn('Local encoder unavailable. Using deterministic rules.')
   encoder=false
 }
}
