// Only structural keys and outcomes. Personal answers and corrected mappings
// live in the account vault. A strategy changes interaction order, never intent.
const prefix='interaction:v1:'
const lifetime=45*86400000
const lock=fn=>globalThis.navigator?.locks?navigator.locks.request(prefix,fn):fn()
export function chooseMethod(rows,now=Date.now()){
 const valid=rows.filter(r=>r&&now-r.updated<lifetime&&r.streak<2)
 const score=m=>valid.reduce((n,r,i)=>{
   const stats=r.methods[m]
   return n+(stats?(stats.ok-stats.fail)/(2+stats.ok+stats.fail)/(i+1):0)
 },0)
 return score('open-first')>score('type-first')?'open-first':'type-first'
}
export function memoryKeys(host,component,kind){
 const platform=component.split('/')[0]
 return [prefix+host+':'+component+':'+kind,...(platform==='universal'?[]:[prefix+'*:'+component+':'+kind])]
}
export async function strategy(store,keys){
 try{
   const rows=await store.get(keys)
   return chooseMethod(keys.map(k=>rows[k]))
 }catch{return 'type-first'}
}
export async function record(store,keys,method,success){
 if(!store||!method)return
 await lock(async()=>{
   const changes={},rows=await store.get(keys),now=Date.now()
   for(const key of keys){
     let row=rows[key]
     if(!row||now-row.updated>=lifetime||row.streak>=2)row={methods:{},streak:0}
     const stat=row.methods[method]??={ok:0,fail:0}
     stat[success?'ok':'fail']++
     row.updated=now
     row.streak=success?0:row.streak+1
     changes[key]=row
   }
   await store.set(changes)
 }).catch(()=>{})
}
export function memoryPanel(parent,add){
 const store=globalThis.chrome?.storage?.local
 if(!store||!parent)return
 const panel=add(parent,'details')
 add(panel,'summary','Local interaction history')
 const content=add(panel,'div')
 panel.ontoggle=async()=>{
   if(!panel.open)return
   content.replaceChildren()
   add(content,'small','Only interaction methods are stored here. Edit or forget saved answers in your Glide profile.')
   const records=Object.entries(await store.get(null)).filter(([k])=>k.startsWith(prefix))
   for(const [key,row] of records.sort((a,b)=>b[1].updated-a[1].updated).slice(0,80)){
     const line=add(content,'p',key.slice(prefix.length)+' · '+Object.entries(row.methods).map(([name,s])=>name+' '+s.ok+'/'+(s.ok+s.fail)).join(', '))
     const forget=add(line,'button','Forget')
     forget.onclick=async()=>{await store.remove(key);line.remove()}
   }
   const clear=add(content,'button','Clear interaction history')
   clear.onclick=async()=>{
     const keys=Object.keys(await store.get(null)).filter(k=>k.startsWith(prefix)||k.startsWith('lookup:'))
     await store.remove(keys);panel.open=false
   }
 }
}
// Timing advice is deliberately independent of action authorization.
// Even on a familiar page navigation must revalidate the current signature.
export async function recheckDelay(store,keys){
 if(!store)return 1800
 try{
   const rows=await store.get(keys)
   for(const k of keys){
     const row=rows[k]
     if(!row||Date.now()-row.updated>lifetime)continue
     const successes=row.methods.advance?.ok||0,errors=row.methods.validation?.fail||0
     if(errors>successes)return 900
     if(successes>=3&&!errors)return 650
   }
 }catch{}
 return 1800
}
