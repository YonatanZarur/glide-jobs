import {verify} from 'node:crypto'
import {fail} from './vault.mjs'
export const project='glide-jobs'
export async function googleUser(token){
  if(typeof token!=='string'||token.length>10000)fail('Invalid sign-in.',401)
  const parts=token.split('.')
  const invalid=()=>fail('Google sign-in expired or invalid. Please try again.',401)
  if(parts.length!==3)invalid()
  let h,u
  try{[h,u]=parts.slice(0,2).map(p=>JSON.parse(Buffer.from(p,'base64url')))}catch{invalid()}
  const now=Date.now()/1000
  if(h?.alg!=='RS256'||typeof h.kid!=='string'||u?.aud!==project||u.iss!=='https://securetoken.google.com/'+project||
     !(u.exp>now&&u.iat<=now+30&&u.auth_time<=now+30&&u.auth_time>now-600)||!u.sub||!u.email||u.email_verified!==true||
     u.firebase?.sign_in_provider!=='google.com')invalid()
  const res=await fetch('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',{signal:AbortSignal.timeout(10000)})
  if(!res.ok)fail('Could not verify Google sign-in.',503)
  const certs=await res.json()
  if(!Object.hasOwn(certs,h.kid)||!verify('RSA-SHA256',Buffer.from(parts[0]+'.'+parts[1]),certs[h.kid],Buffer.from(parts[2],'base64url')))invalid()
  return {uid:u.sub,email:u.email.toLowerCase()}
}
