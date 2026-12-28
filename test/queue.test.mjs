import test from 'node:test'
import assert from 'node:assert/strict'
import {inspectForm} from '../extension/form.js'
import {inspectSubmission} from '../extension/submit.js'
import {followSteps} from '../extension/steps.js'
import {base} from '../extension/engine.js'

class Element{
 constructor(){this.children=[]}
 append(node){this.children.push(node)}
 replaceChildren(){this.children=[]}
 setAttribute(){}
}
test('queue asks for listed origins, skips duplicates, and continues past redirects without submitting',async t=>{
 const jobs=['A','B','C'].map(id=>({id,title:'Role '+id,company:id,location:'NY',url:'https://'+id.toLowerCase()+'.example/job'}))
 const account={email:'test@example.org',profile:{first:'Ada'},answers:[],records:[{...jobs[2],kind:'applied'}]}
 const elements=new Map()
 const get=s=>{if(!elements.has(s))elements.set(s,new Element());return elements.get(s)}
 const tabs=new Map(),filled=new Set(),origins=[],submitted=[]
 global.location={hash:'#'+encodeURIComponent(JSON.stringify(['A','B','B','C']))}
 global.localStorage={getItem:()=>null}
 global.document={querySelector:get,createElement:()=>new Element()}
 global.chrome={
   runtime:{onMessage:{addListener(){}}},
   permissions:{request:async p=>{origins.push(...p.origins);return true}},
   tabs:{query:async()=>[{url:base,id:10}],create:async({url})=>{
     const id=tabs.size+1
     tabs.set(id,{id,status:'complete',url:url.includes('a.example')?'https://other.example/':url})
     return {id}
   },get:async id=>tabs.get(id)},
   scripting:{executeScript:async({target,func,args})=>{
     const respond=result=>[{result}]
     if(target.tabId===10){
       const [,path,b]=args
       if(path==='me')return respond(account)
       const job=jobs.find(j=>j.id===b.id||j.url===b.url)
       if(path==='detail')return respond(job)
       if(path==='job'){account.records.push({...job,kind:'draft'});return respond(account)}
       if(path==='prepare')return respond({account:account.email,record:job,plan:[]})
       throw Error('unexpected '+path)
     }
     if(func===inspectForm){
       const [url,answers]=args
       if(answers){assert.equal(answers[0].value,'Ada');filled.add(url);return respond({done:[0]})}
       return respond({url,fields:filled.has(url)?[]:[{label:'First name',required:true,type:'text',choices:[]}]})
     }
     if(func===followSteps)return respond({watching:true})
     if(func===inspectSubmission){
       if(args[1])submitted.push(target.tabId)
       return respond({manual:true})
     }
     return respond({ready:true})
   }}
 }
 t.after(()=>{for(const k of ['chrome','location','document','localStorage'])delete global[k]})
 await import('../extension/batch.js')
 for(let i=0;i<30&&!get('#start').onclick;i++)await new Promise(r=>setTimeout(r,10))
 assert.equal(tabs.size,0)
 assert.match(get('#status').textContent,/2 roles ready/)
 await get('#start').onclick()
 assert.deepEqual(origins,['https://a.example/*','https://b.example/*'])
 assert.equal(tabs.size,2)
 assert.deepEqual([...filled],[jobs[1].url])
 assert.match(get('#status').textContent,/2 of 2/)
 assert.deepEqual(submitted,[])
})
