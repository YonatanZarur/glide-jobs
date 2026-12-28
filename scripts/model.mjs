import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'

const base='https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/751bff37182d3f1213fa05d7196b954e230abad9/'
const files={
 'tokenizer.json':'c17ed520ed8438736732a54957a69306b8822215',
 'tokenizer_config.json':'37fca74771bc76a8e01178ce3a6055a0995f8093',
 'onnx/model_quantized.onnx':'afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1'
}
fs.mkdirSync('.data/minilm/onnx',{recursive:true})
for(const [path,expected] of Object.entries(files)){
 const dest='.data/minilm/'+path
 function valid(file){
   if(!fs.existsSync(file))return false
   const buf=fs.readFileSync(file)
   const hash=expected.length===40?createHash('sha1').update('blob '+buf.length+'\0'):createHash('sha256')
   return hash.update(buf).digest('hex')===expected
 }
 if(!valid(dest)){
   execFileSync('curl',['-fsSL','--proto','=https','--max-time','120','--retry','2',base+path,'-o',dest+'.part'],{stdio:'inherit'})
   if(!valid(dest+'.part'))throw Error('Unexpected model checksum for '+path)
   fs.renameSync(dest+'.part',dest)
 }
 console.log('Verified',path)
}
