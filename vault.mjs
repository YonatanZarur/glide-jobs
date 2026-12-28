import {randomBytes,createHmac,createHash,createCipheriv,createDecipheriv,scrypt} from 'node:crypto'
import {promisify} from 'node:util'
import fs from 'node:fs'
import path from 'node:path'

export function fail(message,status=400){throw Object.assign(Error(message),{status})}
const derive=promisify(scrypt)
const random=()=>randomBytes(32).toString('hex')
export class Vault {
  sessions=new Map()
  attempts=new Map()
  constructor(dir){
    this.dir=dir
    fs.mkdirSync(dir,{recursive:true,mode:0o700})
  }
  file(id){return path.join(this.dir,id+'.vault')}
  async open(email,password,create){
    email=String(email||'').toLowerCase().trim()
    if(!/^\S+@\S+\.\S+$/.test(email)||email.length>254||typeof password!=='string'||password.length<12||password.length>512)fail('Enter an email and a password of 12 to 512 characters.')
    const id=createHash('sha256').update(email).digest('hex')
    const now=Date.now()
    const attempts=(this.attempts.get(id)||[]).filter(t=>now-t<300000)
    if(attempts.length>=8)fail('Too many attempts. Try again in five minutes.',429)
    this.attempts.set(id,[...attempts,now])
    let file=this.file(id)
    const salt=!create&&fs.existsSync(file)?JSON.parse(fs.readFileSync(file)).salt:random()
    const key=await derive(password,salt,32,{N:131072,r:8,p:1,maxmem:192*1024*1024})
    const session={key,id,salt}
    if(create){
      if(fs.existsSync(file))fail('That account already exists. Sign in instead.',409)
      this.save(session,{email,profile:{},answers:[],records:[],seen:Date.now()})
    }
    try{this.read(session)}catch{fail('Email or password is incorrect.',401)}
    this.attempts.delete(id)
    const token=random()
    this.sessions.set(token,{...session,expires:Date.now()+8*3600000})
    return token
  }
  async google({email,uid},password){
    const id=createHash('sha256').update(email).digest('hex')
    const master=path.join(this.dir,'google.key')
    if(!fs.existsSync(master))fs.writeFileSync(master,randomBytes(32),{mode:0o600,flag:'wx'})
    const key=createHmac('sha256',fs.readFileSync(master)).update(uid).digest()
    const session={key,id,salt:random(),expires:Date.now()+8*3600000}
    if(!fs.existsSync(this.file(id))){
      this.save(session,{email,profile:{},answers:[],records:[],seen:Date.now()})
    }else{
      try{this.read(session)}catch{
        if(!password)return null
        const temp=await this.open(email,password,false)
        const state=this.read(this.session(temp))
        this.save(session,state)
        for(const [t,user] of this.sessions)if(user.id===id)this.close(t)
      }
    }
    const token=random()
    this.sessions.set(token,session)
    return token
  }
  session(token){
    const s=this.sessions.get(token)
    if(s&&s.expires>Date.now())return s
    this.close(token)
  }
  close(token){
    this.sessions.get(token)?.key.fill(0)
    this.sessions.delete(token)
  }
  read(s){
    const {iv,tag,data}=JSON.parse(fs.readFileSync(this.file(s.id)))
    const cipher=createDecipheriv('aes-256-gcm',s.key,Buffer.from(iv,'hex'))
    cipher.setAAD(Buffer.from(s.id))
    cipher.setAuthTag(Buffer.from(tag,'hex'))
    return JSON.parse(Buffer.concat([cipher.update(data,'base64'),cipher.final()]))
  }
  save(s,state){
    const iv=randomBytes(12)
    const cipher=createCipheriv('aes-256-gcm',s.key,iv)
    cipher.setAAD(Buffer.from(s.id))
    const data=Buffer.concat([cipher.update(JSON.stringify(state)),cipher.final()]).toString('base64')
    const file=this.file(s.id), tmp=file+'.'+random()
    fs.writeFileSync(tmp,JSON.stringify({salt:s.salt,iv:iv.toString('hex'),tag:cipher.getAuthTag().toString('hex'),data}),{mode:0o600,flag:'wx'})
    fs.renameSync(tmp,file)
  }
  delete(s){
    fs.unlinkSync(this.file(s.id))
    for(const [token,user] of this.sessions)if(user.id===s.id)this.close(token)
  }
}
