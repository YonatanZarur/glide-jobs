// No provider or network fallback. Only short text is embedded locally, never entire pages, profiles or documents.
import fs from 'node:fs'
const root='.data/minilm/'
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
 async function encode(text){
   metrics.embeddings++
   const ids=tokenizer.encode(text).ids.slice(0,80)
   const tensor=a=>new ort.Tensor('int64',BigInt64Array.from(a,BigInt),[1,ids.length])
   const out=await session.run({input_ids:tensor(ids),attention_mask:tensor(ids.map(()=>1)),token_type_ids:tensor(ids.map(()=>0))})
   const hidden=out.last_hidden_state.data, v=new Float32Array(hidden.length/ids.length)
   for(let i=0;i<hidden.length;i++)v[i%v.length]+=hidden[i]
   const length=Math.hypot(...v)
   return cache(vectors,text,v.map(x=>x/length))
 }
 return text=>{
   if(vectors.has(text)){metrics.hits++;return vectors.get(text)}
   if(!pending.has(text))pending.set(text,encode(text).finally(()=>pending.delete(text)))
   return pending.get(text)
 }
}
export async function similarity(a,b){
 if(encoder===false||!a||!b||a.length>240||b.length>240||!fs.existsSync(root+'onnx/model_quantized.onnx'))return
 try{
   const embed=await (encoder??=load())
   return dot(await embed(a),await embed(b))
 }catch{encoder=false}
}
export async function classify(text,examples,trace=false){
 if(encoder===false||!text||text.length>240||!fs.existsSync(root+'onnx/model_quantized.onnx'))return
 if(!predictions.has(examples))predictions.set(examples,new Map())
 const bucket=predictions.get(examples)
 if(bucket.has(text)){
   metrics.hits++
   const result=await bucket.get(text)
   return trace&&result?{...result,model:'cache'}:result
 }
 return cache(bucket,text,predict(text,examples))
}
async function predict(text,examples){
 try{
   const embed=await (encoder??=load())
   const vector=await embed(text),scores=[]
   for(const [key,labels] of Object.entries(examples)){
     let score=0
     for(const label of labels){
       const other=await embed(label)
       score=Math.max(score,dot(vector,other))
     }
     scores.push({key,score})
   }
   scores.sort((a,b)=>b.score-a.score)
   return {...scores[0],model:'MiniLM',margin:scores[0].score-scores[1].score}
 }catch{
   if(encoder)console.warn('Local encoder unavailable. Using deterministic rules.')
   encoder=false
 }
}
