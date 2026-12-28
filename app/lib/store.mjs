import fs from 'node:fs';
import {defaultGmailQuery} from './gmail-query.mjs';
import path from 'node:path';
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
export function createStore(dir){
 fs.mkdirSync(dir,{recursive:true,mode:0o700});fs.chmodSync(dir,0o700);
 const file=path.join(dir,'workspace.json');
 const initial={version:1,applications:[],profile:{name:'',email:'',phone:'',location:'',linkedin:'',website:'',skills:'',resume:'',targetRole:'',wins:''},documents:[],contacts:[],mail:[],settings:{gmailAuto:false,gmailQuery:defaultGmailQuery,boards:[{provider:'greenhouse',slug:'stripe',name:'Stripe'},{provider:'greenhouse',slug:'figma',name:'Figma'},{provider:'greenhouse',slug:'anthropic',name:'Anthropic'}]},lastSync:null};
 let state=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):initial;
 function write(){const temp=file+'.tmp';fs.writeFileSync(temp,JSON.stringify(state,null,2),{mode:0o600});fs.renameSync(temp,file);}
 if(!fs.existsSync(file))write();
 const keyPath=path.join(dir,'secret.key');if(!fs.existsSync(keyPath))fs.writeFileSync(keyPath,randomBytes(32),{mode:0o600});
 const key=fs.readFileSync(keyPath),secretPath=path.join(dir,'credentials.enc');
 function readSecrets(){if(!fs.existsSync(secretPath))return {};const b=fs.readFileSync(secretPath);const d=createDecipheriv('aes-256-gcm',key,b.subarray(0,12));d.setAuthTag(b.subarray(12,28));return JSON.parse(Buffer.concat([d.update(b.subarray(28)),d.final()]).toString());}
 function secrets(value){if(value===undefined)return readSecrets();const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);const bytes=Buffer.concat([c.update(JSON.stringify(value)),c.final()]);fs.writeFileSync(secretPath+'.tmp',Buffer.concat([iv,c.getAuthTag(),bytes]),{mode:0o600});fs.renameSync(secretPath+'.tmp',secretPath);}
 return {get:()=>state,save:write,secrets};
}
