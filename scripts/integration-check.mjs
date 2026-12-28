import {createStore} from '../app/lib/store.mjs';
import {spawn} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'apply-local-integration-'));const base='http://127.0.0.1:4318';
const fixture=createStore(dir);fixture.get().mail.push({id:'decision-test',threadId:'decision-thread',subject:'Hiring decision',snippet:'Another candidate was selected.',timestamp:Date.now(),suggestedStatus:'Rejected',reviewed:false});fixture.save();
const child=spawn(process.execPath,['app/server.mjs'],{env:{...process.env,PORT:'4318',APPLY_LOCAL_DATA:dir},stdio:['ignore','pipe','pipe']});let logs='';child.stderr.on('data',d=>logs+=d);let token;const report=[];
async function call(p,method='GET',data){const r=await fetch(base+'/api'+p,{method,headers:{'X-App-Token':token,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});const result=await r.json();if(!r.ok)throw Error(result.error);return result;}
try{
 for(let i=0;i<80;i++){try{const r=await fetch(base+'/api/session');token=(await r.json()).token;break;}catch{await new Promise(r=>setTimeout(r,100));}}
 assert.ok(token,'server starts');
 let r=await fetch(base+'/api/state');assert.equal(r.status,401);r=await fetch(base+'/api/session',{headers:{Origin:'https://evil.example'}});assert.equal(r.status,403);report.push('Unauthenticated and cross-origin requests blocked');
 const protection=await call('/state');assert.equal(protection.settings.aiProvider,'ollama');assert.equal(protection.integration.localAIOnly,true);
 for(const provider of ['openai','codex'])await assert.rejects(()=>call('/openai/settings','PUT',{provider,model:'test',apiKey:'sk-test-only-fake-key-123456789'}),/Local AI only/);
 await assert.rejects(()=>call('/openai/test','POST',{}),/Local AI only/);
 await assert.rejects(()=>call('/auth/login','POST',{}),/Local AI only/);
 assert.equal((await call('/state')).settings.aiProvider,'ollama');assert.equal(createStore(dir).secrets().openaiKey,undefined);
 report.push('External AI configuration, tests, and sign-in are blocked; local AI remains selected');
 const a=await call('/applications','POST',{company:'Integration Test',role:'Engineer',description:'Build JavaScript tools',url:'https://example.com/job'});
 const b=await call('/applications/'+a.id,'PATCH',{status:'Interviewing'});assert.equal(b.status,'Interviewing');assert.equal(b.history.length,2);
 await call('/profile','PUT',{name:'Test Candidate',skills:'JavaScript, SQL',resume:'Test Candidate\nEngineer with five years of experience building JavaScript applications.'});
 if(fs.existsSync('/tmp/apply-local-test-resume.pdf')){const imported=await call('/resume/import','POST',{name:'test.pdf',data:fs.readFileSync('/tmp/apply-local-test-resume.pdf').toString('base64')});assert.match(imported.text,/Test Candidate/);report.push('PDF resume import extracts text');}
 const exported=await call('/export');assert.equal(exported.applications[0].id,a.id);assert.ok(!('integration' in exported));
 const targets=(await call('/state')).outreachTargets;assert.equal(targets.length,1);assert.equal(targets[0].applications[0].id,a.id);
 const outreach=await call('/outreach','POST',{applicationId:a.id,name:'Test Recruiter',linkedinUrl:'https://www.linkedin.com/in/test-recruiter/?trk=test'});
 assert.equal(outreach.status,'Draft');assert.equal(outreach.sentAt,null);assert.match(outreach.draft,/Engineer/);
 await assert.rejects(()=>call('/outreach','POST',{applicationId:a.id,name:'Duplicate',linkedinUrl:'https://linkedin.com/in/test-recruiter'}),/already in My outreach/);
 await assert.rejects(()=>call('/outreach/'+outreach.id,'PATCH',{linkedinUrl:'https://evil.example/in/test'}),/profile link/);
 await call('/outreach/'+outreach.id,'PATCH',{draft:'Hello, could you point me to the recruiter for this role?',status:'Sent'});
 assert.ok((await call('/state')).outreach[0].sentAt);
 assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'workspace.json'),'utf8')).outreach[0].status,'Sent');
 await assert.rejects(()=>call('/outreach/'+outreach.id+'/draft','POST',{}),/unsent draft/);
 await call('/outreach/'+outreach.id,'DELETE');assert.equal((await call('/state')).outreach.length,0);
 report.push('Recruiter targets, drafts, duplicate prevention, safe profile links, manual status and persistence work');
 const update=await call('/mail/import','POST',{selections:[{applicationId:a.id,messageIds:['decision-test'],status:'Rejected'}]});
 assert.equal(update.updated,1);assert.equal((await call('/state')).applications.find(x=>x.id===a.id).status,'Rejected');
 assert.equal((await call('/state')).mailCandidates.length,0);assert.equal((await call('/state')).mail[0].suggestedStatus,'Rejected');
 await call('/mail/review','POST',{id:'decision-test',reopen:true});assert.equal((await call('/state')).mailCandidates.length,1);
 await call('/mail/review','POST',{id:'decision-test',dismiss:true});assert.equal((await call('/state')).mail[0].dismissed,true);
 report.push('Gmail review updates the correct existing stage, retains rejection history, and supports reopening or dismissal');
 await call('/applications/'+a.id,'DELETE');assert.equal((await call('/state')).applications.length,0);report.push('Application creation, stage changes, history, profile, export and deletion work');
 const pair=await call('/extension/pair','POST',{});r=await fetch(base+'/api/extension/profile',{headers:{Authorization:'Bearer '+pair.token}});assert.equal(r.status,200);assert.equal((await r.json()).name,'Test Candidate');report.push('Extension pairing and authenticated profile access work');
 await call('/google/configure','POST',{installed:{client_id:'test.apps.googleusercontent.com',client_secret:'test-only'}});
 assert.equal((await call('/state')).integration.googleConfigured,true);
 const login=new URL((await call('/google/connect','POST',{})).url);
 assert.equal(login.origin,'https://accounts.google.com');
 assert.equal(login.searchParams.get('redirect_uri'),base+'/oauth/google/callback');
 assert.equal(login.searchParams.get('code_challenge_method'),'S256');
 assert.equal(login.searchParams.get('scope'),'https://www.googleapis.com/auth/gmail.readonly');
 assert.ok(login.searchParams.get('state'));assert.ok(login.searchParams.get('code_challenge'));
 r=await fetch(base+'/oauth/google/callback?state=invalid&code=test');assert.equal(r.status,400);
 report.push('Google credentials, read-only OAuth URL, PKCE and callback state validation work');
 const auth=await call('/auth/status');report.push('ChatGPT authentication: '+JSON.stringify(auth));
 if(process.argv.includes('--live')){
  const jobs=await call('/discover');assert.ok(jobs.jobs.length>0);report.push(`Live job discovery: ${jobs.jobs.length} roles, ${jobs.errors.length} provider errors`);
  const draft=await call('/ai','POST',{type:'chat',message:'This is an integration test. Reply with exactly: Connection verified.'});assert.match(draft.content,/Connection verified/i);report.push('Live ChatGPT generation: '+draft.content);
 }
 console.log(report.join('\n'));fs.mkdirSync('.local',{recursive:true});fs.writeFileSync('.local/verification.json',JSON.stringify({at:new Date().toISOString(),checks:report},null,2));
}catch(e){console.error(e);if(logs)console.error(logs.slice(-2000));process.exitCode=1;}finally{child.kill('SIGTERM');await new Promise(r=>child.on('close',r));fs.rmSync(dir,{recursive:true,force:true});}
