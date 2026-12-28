// Real framework state, rendered a second time after the extension's change events.
import React from 'react'
import {createRoot} from 'react-dom/client'
import {createApp,ref,h} from 'vue'
import '@angular/compiler'
import {Component,provideZonelessChangeDetection,signal} from '@angular/core'
import {bootstrapApplication} from '@angular/platform-browser'

const target=document.querySelector('#target')
function ReactForm(){
 const [value,setValue]=React.useState('')
 return React.createElement('label',null,'First name',React.createElement('input',{required:true,value,onChange:e=>setValue(e.target.value)}),React.createElement('output',null,value))
}
if(target.dataset.framework==='react')createRoot(target).render(React.createElement(ReactForm))
if(target.dataset.framework==='vue')createApp({setup(){
 const value=ref('')
 return ()=>h('div',[h('input',{'aria-label':'Email',required:true,value:value.value,onInput:e=>value.value=e.target.value}),h('output',value.value)])
}}).mount(target)
if(target.dataset.framework==='angular'){
 class FormComponent{value=signal('')}
 Component({selector:'app-root',standalone:true,template:'<input aria-label="Last name" required [value]="value()" (input)="value.set($any($event.target).value)"><output>{{value()}}</output>'})(FormComponent)
 bootstrapApplication(FormComponent,{providers:[provideZonelessChangeDetection()]})
}
