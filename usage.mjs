import {AsyncLocalStorage} from 'node:async_hooks'
const usage=new AsyncLocalStorage()
export const metered=fn=>usage.run({calls:0,input:0,output:0,cost:0,hits:0},fn)
export const currentUsage=()=>usage.getStore()
