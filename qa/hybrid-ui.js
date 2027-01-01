import React,{useState,createElement as h} from 'react'
import {createRoot} from 'react-dom/client'
import Select from 'react-select'
import MaterialSelect from '@mui/material/Select'
import MenuItem from '@mui/material/MenuItem'
import {createApp,ref,h as vue} from 'vue'
import '@angular/compiler'
import {Component,provideZonelessChangeDetection} from '@angular/core'
import {bootstrapApplication} from '@angular/platform-browser'
const root=document.querySelector('#root')
function Form(){
 const [value,set]=useState(null)
 if(root.dataset.kind==='material')return h(MaterialSelect,{value:value||'',name:'state',required:true,inputProps:{'aria-label':'State'},onChange:e=>set(e.target.value)},['NY','CA'].map(s=>h(MenuItem,{key:s,value:s},s)))
 const multi=root.dataset.kind==='multi'
 return h(Select,{value,name:multi?'skills':'school',isMulti:multi,required:true,classNamePrefix:'select','aria-label':multi?'Skills':'University',menuPortalTarget:document.body,
 options:(multi?['CAD','Python','Rust']:['Brandeis','Other']).map(label=>({label,value:label.toLowerCase()})),onChange:set})
}
if(root.dataset.kind==='vue')createApp({setup(){
 const state=ref('')
 return ()=>vue('select',{'aria-label':'State',name:'state',required:true,value:state.value,onChange:e=>state.value=e.target.value},['Select your state','CA - California'].map(s=>vue('option',{value:s},s)))
}}).mount(root)
else if(root.dataset.kind==='angular'){
 class Menu{open=false;value=''}
 Component({selector:'#root',template:'<button type="button" role="combobox" aria-label="State" aria-required="true" [attr.aria-expanded]="open" aria-controls="list" (click)="open=!open">{{value || "Select State / Province"}}</button>@if(open){<div role="listbox" id="list"><div role="option" (click)="value=\'CA\';open=false">California (CA)</div></div>}<input type="hidden" name="state" [value]="value">' })(Menu)
 bootstrapApplication(Menu,{providers:[provideZonelessChangeDetection()]})
}else createRoot(root).render(h(Form))
