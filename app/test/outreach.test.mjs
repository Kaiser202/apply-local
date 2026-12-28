import test from 'node:test';
import assert from 'node:assert/strict';
import {outreachTargets,linkedinProfile,saveOutreach,starterDraft} from '../lib/outreach.mjs';

const job={id:'job1',company:'Acme',role:'Technology Intern',status:'Applied'};
const recipient={applicationId:job.id,name:'A Recruiter',linkedinUrl:'https://linkedin.com/in/A-Recruiter/?trk=test'};

test('search targets follow active submitted applications and group multiple roles',()=>{
 const targets=outreachTargets([job,{...job,id:'job2',role:'Data Intern'},{...job,id:'saved',company:'Saved Co',status:'Saved'},{...job,id:'rejected',company:'Rejected Co',status:'Rejected'},{...job,id:'withdrawn',company:'Withdrawn Co',status:'Withdrawn'},{...job,id:'ey',company:'Zeta Talent Attraction and Acquisition',status:'Interviewing'}]);
 assert.equal(targets.length,2);
 assert.equal(targets[0].company,'Acme');assert.equal(targets[0].applications.length,2);
 assert.match(new URL(targets[0].searchUrl).searchParams.get('q'),/Acme.*recruiter.*university/);
 assert.equal(targets[1].company,'Zeta');assert.equal(job.company,'Acme');
 assert.deepEqual(targets[0].suggestions,[]);assert.deepEqual(targets[1].suggestions,[]);
});

test('profile links strip tracking and reject non-profile and unsafe destinations',()=>{
 assert.equal(linkedinProfile(recipient.linkedinUrl),'https://www.linkedin.com/in/a-recruiter');
 for(const url of ['javascript:alert(1)','http://linkedin.com/in/name','https://linkedin.com.evil.test/in/name','https://evil.test/in/name','https://user@linkedin.com/in/name','https://linkedin.com/jobs/1','https://linkedin.com/in/name/extra','https://linkedin.com:444/in/name'])assert.throws(()=>linkedinProfile(url));
});

test('one outreach per person across applications, including archived outreach',()=>{
 const record=saveOutreach(recipient,[job],[]);
 assert.equal(record.status,'Draft');assert.equal(record.sentAt,null);
 assert.throws(()=>saveOutreach({...recipient,applicationId:'job2'},[job,{...job,id:'job2'}],[record]),/already in My outreach/);
 const archived=saveOutreach({status:'Archived'},[job],[record],record);
 assert.throws(()=>saveOutreach(recipient,[job],[archived]),/already in My outreach/);
 assert.equal(saveOutreach({draft:'Edited message'},[job],[record],record).draft,'Edited message');
});

test('status is explicit, validated, and records timestamps only when manually updated',()=>{
 const record=saveOutreach(recipient,[job],[]);
 assert.throws(()=>saveOutreach({...recipient,status:'Sent'},[job],[]),/Save a draft/);
 assert.throws(()=>saveOutreach({status:'Sending'},[job],[record],record),/valid outreach status/);
 assert.throws(()=>saveOutreach({status:'Sent',draft:''},[job],[record],record),/Save the message/);
 const sent=saveOutreach({status:'Sent'},[job],[record],record);
 assert.ok(sent.sentAt);assert.equal(sent.repliedAt,null);
 const replied=saveOutreach({status:'Replied'},[job],[sent],sent);
 assert.ok(replied.repliedAt);assert.equal(replied.sentAt,sent.sentAt);
 assert.equal(saveOutreach({notes:'Still available'},[],[replied],replied).company,'Acme');
});

test('drafts require an active application and never invent candidate experience',()=>{
 assert.throws(()=>saveOutreach(recipient,[],[]),/active submitted/);
 assert.throws(()=>saveOutreach(recipient,[{...job,status:'Saved'}],[]),/active submitted/);
 assert.equal(starterDraft(job,'A Recruiter'),"Hi A, I applied for the Technology Intern role at Acme. Do you support recruiting for this role, or could you point me to the right person? I'd appreciate any guidance on next steps or similar opportunities. Thank you!");
});
