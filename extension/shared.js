import {fieldInfo,clean,specific} from './answers.js'
import {privateQuestion} from './engine.js'
import {sensitive} from './intent.js'
import {add} from './view.js'

// Only merge reusable answers with compatible widgets. Never merge a scoped,
// conditional, reversed or sensitive prompt based on semantic proximity.
export function sharedKey(f){
 if(f.manual||f.document||f.localOnly||f.failed||f.value||f.ordinal||f.part||!f.required||!f.label||
    specific(f.label)||privateQuestion(f.label)||sensitive.test(f.label)||!['radio','select-one','text','textarea','dropdown'].includes(f.type))return
 const {name,group,reverse,manual}=fieldInfo(f,{})
 if(group||reverse||manual||/\b(?:if|unless|not|without|except|previous|this|our|here|their|manager|reference)\b/i.test([f.label,f.context,f.hint].join(' ')))return
 const reusable=['relocation','travel','minor','major','school','degree','city','github','portfolio','linkedin','skills','languages','hours','notice','availability','certifications']
 if(!reusable.includes(name))return
 const choices=f.choices.map(clean)
 if(choices.includes('')||new Set(choices).size!==choices.length)return
 return JSON.stringify([name,choices.sort(),clean(f.hint||''),name==='relocation'?'':clean(f.context||'')])
}
export function sharedPanel(panel,save){
 const rows=new Map(),groups=new Map()
 return (root,plan=[])=>{
   if(!panel)return
   rows.set(root,plan)
   const current=new Map()
   for(const [card,fields] of rows)for(const f of fields){
     const k=sharedKey(f)
     if(!k)continue
     if(!current.has(k))current.set(k,new Map())
     current.get(k).set(card,f)
   }
   for(const [k,g] of groups)if((current.get(k)?.size||0)<2){g.node.remove();groups.delete(k)}
   for(const [key,items] of current){
     if(items.size<2)continue
     if(!groups.has(key)){
       const f=items.values().next().value,node=add(panel,'section')
       const label=add(node,'strong'),details=add(node,'details')
       add(details,'summary','Check questions and companies')
       const prompts=add(details,'div')
       const input=add(node,f.choices.length?'select':'textarea')
       input.setAttribute('aria-label',f.label)
       if(f.choices.length)for(const c of ['',...f.choices])input.add(new Option(c||'Choose an answer',c))
       const button=add(node,'button'),note=add(node,'small')
       const group={node,label,prompts,button}
       groups.set(key,group)
       button.onclick=async()=>{
         const value=input.value.trim()
         if(!value)return
         button.disabled=true
         try{await save(f.label,value);note.textContent='Saved. Rechecking compatible applications.'}
         catch(e){note.textContent=e.message;button.disabled=false}
       }
     }
     const g=groups.get(key)
     g.label.textContent=items.values().next().value.label
     g.button.textContent='Save and fill across '+items.size+' applications'
     g.prompts.replaceChildren()
     for(const [card,f] of items)add(g.prompts,'p',card.querySelector('h2').textContent+' — '+f.label)
   }
   panel.hidden=groups.size===0
 }
}
