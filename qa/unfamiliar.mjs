// Frozen independently scored prompts. No model training or tuning in this script.
import {profile} from './regression.mjs'
import {fieldInfo,interpret,resolve} from '../answers.mjs'
import {performance} from 'node:perf_hooks'
const forms=[
 {school:'What educational institution do you attend?',major:'Your primary area of academic focus',gradDate:'When will you finish college?',blank:'Student identification number'},
 {school:'Where are you currently attending university?',email:'Your email address',phone:'Best telephone number to reach you',blank:'College town'},
 {school:'Name of your college you currently attend',major:'Academic major',gpa:'Overall cumulative GPA',blank:'Name of the university you previously attended'},
 {school:'University currently attended',phone:'Your mobile number',city:'Town where you currently reside',blank:'Phone number for a reference'},
 {school:'Which university do you study at?',github:'GitHub profile URL',linkedin:'Link to your LinkedIn profile',blank:'Your school email address'}
]
for(const model of [false,true]){
 const start=performance.now()
 let correct=0,known=0,wrong=0,blank=0
 for(const form of forms)for(const [key,label] of Object.entries(form)){
   const f={label,type:'text',required:true,choices:[]}
   if(model)f.prediction=await interpret(f)
   const value=resolve(f,profile,[],'mock')?.value
   if(key==='blank')blank++
   else known++
   if(value&&key!=='blank'&&value===profile[key]&&fieldInfo(f,profile).name===key)correct++
   else if(value)wrong++
 }
 console.log({model,correct,known,wrong,blank,ms:Math.round(performance.now()-start)})
 if(wrong)process.exitCode=1
}

export {profile,forms as fixtures}
export const moreFixtures=[]
export function html(url){
 const form=forms[Number(url.split('/').pop())-1]
 if(!form)return ''
 return '<!doctype html><form method=post>'+Object.values(form).map(label=>'<label>'+label+'<input required></label>').join('')+'<button>Submit Application</button></form>'
}
export async function verify({ctx,api,worker,errors,outgoing,listings}){
 const ids=listings.map(j=>j.id)
 await api('queue',{ids})
 const q=await ctx.newPage()
 q.on('pageerror',e=>errors.push(e.message))
 await q.goto(new URL('batch.html',worker.url()).href+'#'+encodeURIComponent(JSON.stringify({ids,attach:[],parallel:5})))
 await q.waitForFunction(()=>document.querySelectorAll('article[data-state=NEEDS_USER_INPUT]').length===5)
 let correct=0,wrong=0
 for(const [i,f] of forms.entries()){
   const page=ctx.pages().find(p=>p.url().endsWith('/job/'+(i+1)))
   const answers=await page.locator('input').evaluateAll(nodes=>nodes.map(n=>n.value))
   for(const [j,key] of Object.keys(f).entries()){
     if(!answers[j]){if(key!=='blank')console.log('Missed',f[key]);continue}
     if(answers[j]===profile[key])correct++
     else wrong++
   }
 }
 const meanMs=await q.evaluate(()=>[...document.querySelectorAll('article')].reduce((n,a)=>n+Number(a.dataset.elapsed),0)/5)
 console.log({browser:true,correct,known:15,wrong,meanMs,external:[...outgoing],errors})
 if(correct!==15||wrong||outgoing.size||errors.length)throw Error('Unexpected action on unfamiliar form')
}
