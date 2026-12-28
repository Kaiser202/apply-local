import test from 'node:test';
import assert from 'node:assert/strict';
import {emailText,extractApplication,gmailHistoryQuery,mailCandidates,importCandidates,parsedMail,needsMailExtraction,extractionVersion} from '../lib/mail-import.mjs';

test('full history includes old mail and extracts details from the message body',()=>{
 assert.ok(!gmailHistoryQuery('all').includes('newer_than'));
 const body=emailText({mimeType:'multipart/alternative',parts:[{mimeType:'text/plain',body:{data:Buffer.from('Thank you for applying for the Software Engineer position at Acme.').toString('base64url')}}]});
 assert.deepEqual(extractApplication({body}),{company:'Acme',role:'Software Engineer',status:'Applied',confidence:'suggested'});
});
test('reviewed email import preserves application date and does not duplicate threads',()=>{
 const message={id:'m1',threadId:'t1',timestamp:Date.parse('2020-01-02'),subject:'Thank you for applying for the Engineer position at Acme.',snippet:'',suggestedStatus:'Applied'};
 const state={mail:[message],applications:[]};
 const candidate=mailCandidates(state.mail,state.applications)[0];
 assert.equal(candidate.company,'Acme');assert.equal(candidate.role,'Engineer');
 assert.deepEqual(importCandidates(state,[candidate]),{created:1,linked:0,updated:0});
 assert.equal(state.applications[0].appliedDate,'2020-01-02');
 assert.equal(mailCandidates(state.mail,state.applications).length,0);
 assert.deepEqual(importCandidates(state,[candidate]),{created:0,linked:1,updated:0});
 assert.equal(state.applications.length,1);
});

test('both recent and full-history searches include decisions without application in the subject',()=>{
 for(const range of ['90','all']){
  const q=gmailHistoryQuery(range);
  for(const term of ['"not been selected"','"other candidates"','"another candidate"','"position has been filled"','"regret to inform"'])assert.ok(q.includes(term));
  assert.ok(q.includes('-in:spam -in:trash'));
 }
 assert.throws(()=>gmailHistoryQuery('bad'));
});
test('reviewing a rejection updates the selected existing application, without a duplicate',()=>{
 const a={id:'a',company:'Acme',role:'Engineer',status:'Applied',history:[],createdAt:'2026-01-01',appliedDate:'2026-01-01'};
 const m={id:'rejection',threadId:'decision',subject:'Update',snippet:'We selected another candidate.',suggestedStatus:'Rejected',timestamp:100};
 const s={applications:[a],mail:[m]};
 assert.deepEqual(importCandidates(s,[{applicationId:'a',messageIds:['rejection'],status:'Rejected'}]),{created:0,linked:1,updated:1});
 assert.equal(s.applications.length,1);assert.equal(s.applications[0].status,'Rejected');
 assert.equal(s.applications[0].appliedDate,'2026-01-01');assert.equal(s.applications[0].history[0].source,'manual');
 assert.equal(s.mail[0].reviewed,true);assert.equal(s.mail[0].applicationId,'a');
 assert.deepEqual(importCandidates(s,[{applicationId:'a',messageIds:['rejection'],status:'Rejected'}]),{created:0,linked:1,updated:0});
});
test('invalid batches do not partially import or mark emails as reviewed',()=>{
 const s={applications:[],mail:[{id:'m',threadId:'t',timestamp:1}]},before=structuredClone(s);
 assert.throws(()=>importCandidates(s,[{messageIds:['m'],company:'Acme',role:'Engineer'},{messageIds:['missing'],company:'B',role:'C'}]));
 assert.deepEqual(s,before);
});
test('candidate details and decisions remain coherent regardless of input order',()=>{
 const older={id:'old',threadId:'thread',subject:'Application received',snippet:'Old',timestamp:1,suggestedStatus:'Applied',extracted:{company:'Acme',role:'Engineer'}},newer={id:'new',threadId:'thread',subject:'Hiring decision',snippet:'New',timestamp:2,suggestedStatus:'Rejected',extracted:{}};
 for(const messages of [[older,newer],[newer,older]]){
  const c=mailCandidates(messages,[])[0];assert.equal(c.subject,'Hiring decision');assert.equal(c.status,'Rejected');assert.equal(c.snippet,'New');assert.equal(c.company,'Acme');assert.equal(c.role,'Engineer');
 }
});
test('old extraction is refreshed; body matching recognizes new decisions without changing stages',()=>{
 const app={id:'a',company:'Acme',role:'Engineer',status:'Applied'};
 const raw={id:'mail',threadId:'t',internalDate:'12345',snippet:'Thank you for your time.',payload:{mimeType:'text/plain',headers:[{name:'Subject',value:'An update'}],body:{data:Buffer.from('Your Engineer application at Acme was unsuccessful.').toString('base64url')}}};
 const old={id:'mail',applicationId:'a',reviewed:true,suggestedStatus:null,extracted:{}};
 assert.equal(needsMailExtraction(old),true);
 const parsed=parsedMail(raw,old,[app]);
 assert.equal(parsed.suggestedStatus,'Rejected');assert.equal(parsed.applicationId,'a');assert.equal(parsed.reviewed,false);assert.equal(app.status,'Applied');assert.equal(parsed.extractionVersion,extractionVersion);assert.equal(needsMailExtraction(parsed),false);
 assert.equal(parsedMail(raw,{...old,dismissed:true},[app]).reviewed,true);
 assert.equal(parsedMail(raw,{...old,suggestedStatus:'Rejected'},[app]).reviewed,true);
});
