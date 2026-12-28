import {test} from 'node:test'
import assert from 'node:assert/strict'
import {jobs,search,normalize} from '../jobs.mjs'

test('Any time, US state locations, employer aliases, major fit, fresh roles and duplicate protection',()=>{
 function add(company,title,location,days){
   const id=String(jobs.size)
   const j=normalize({jobUrl:'https://mock.example/jobs/'+id,title,company_name:company,location,publishedAt:new Date(Date.now()-days*86400000).toISOString()},{slug:'firm'+id})
   jobs.set(j.id,j)
   return j
 }
 const first=add('Micron Technology','Mechanical Engineering Intern','San Jose, CA',45)
 const second=add('Advanced Micro Devices, Inc.','Firmware Co-op','Austin, TX',28)
 const recent=add('Demo','Engineering Intern','Seattle, WA',1)
 add('Demo','Engineering Intern','Toronto, Canada',1)
 add('Micron Technology','Electrical Engineer Intern','Portland, OR',21)
 add('PennEngineering','HR Intern','Boston, MA',1)
 const filters={q:'engineering internships',type:'Internship',days:'0',location:'United States'}
 const state={profile:{companies:['Micron','AMD'],major:'Mechanical Engineering'}}
 const results=search(filters,state)
 assert.equal(results.length,4)
 assert.deepEqual(results.slice(0,2).map(j=>j.id),[first.id,second.id])
 assert.equal(search({...filters,days:'7'},state)[0].id,recent.id)
 assert.equal(search({...filters,location:'San Jose, California'},state).length,1)
 assert.equal(search({...filters,target:'*'},state).length,3)
 assert.equal(search(filters,{...state,records:[{...first,kind:'applied'}]}).length,3)
 jobs.clear()
})
