// Recovery always goes through a fresh inspection. Only a pending attempt
// with a positive receipt may transition to SUBMITTED.
const transitions={
 QUEUED:['WAITING_FOR_APPLICATION'],
 WAITING_FOR_APPLICATION:['ANALYZING_PAGE','NAVIGATING','WAITING_FOR_PAGE_LOAD'],
 ANALYZING_PAGE:['FILLING_FIELDS','VERIFYING_FIELDS','WAITING_FOR_OPTIONS','WAITING_FOR_APPLICATION','NAVIGATING'],
 FILLING_FIELDS:['VERIFYING_FIELDS','WAITING_FOR_OPTIONS','ANALYZING_PAGE'],
 WAITING_FOR_OPTIONS:['VERIFYING_FIELDS','FILLING_FIELDS','ANALYZING_PAGE'],
 VERIFYING_FIELDS:['READY_FOR_REVIEW','NAVIGATING','ANALYZING_PAGE','WAITING_FOR_OPTIONS','FILLING_FIELDS'],
 NAVIGATING:['WAITING_FOR_PAGE_LOAD','ANALYZING_PAGE'],
 WAITING_FOR_PAGE_LOAD:['ANALYZING_PAGE','WAITING_FOR_APPLICATION','NAVIGATING'],
 READY_FOR_REVIEW:['ANALYZING_PAGE','NAVIGATING'],
 NEEDS_USER_INPUT:['ANALYZING_PAGE','NAVIGATING','WAITING_FOR_APPLICATION'],
 ERROR:['ANALYZING_PAGE','WAITING_FOR_APPLICATION'],
 PAUSED:[],SUBMISSION_PENDING:['SUBMITTED','NEEDS_USER_INPUT'],SUBMITTED:[]
}
export function move(state,next,evidence={}){
 const from=state.automation||'QUEUED'
 if(!Object.hasOwn(transitions,next))throw Error('Unknown automation state')
 if(from===next)return
 const recover=next==='WAITING_FOR_APPLICATION'&&evidence.resume
 const interrupt=['ERROR','PAUSED','NEEDS_USER_INPUT'].includes(next)
 const allowed=recover||!['SUBMITTED','PAUSED'].includes(from)&&(transitions[from]?.includes(next)||
   from!=='SUBMISSION_PENDING'&&(interrupt||next==='SUBMISSION_PENDING'&&evidence.approved||
   next==='WAITING_FOR_PAGE_LOAD'||next==='NAVIGATING'&&evidence.manual))
 if(!allowed||next==='READY_FOR_REVIEW'&&!evidence.final||next==='SUBMITTED'&&!evidence.receipt)
   throw Error('Invalid application transition '+from+' → '+next)
 state.automation=next
}
