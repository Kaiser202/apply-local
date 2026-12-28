import {randomUUID} from 'node:crypto';
import {cleanText} from './core.mjs';

export const outreachStatuses = ['Draft', 'Sent', 'Replied', 'Archived'];
const activeStages = new Set(['Applied', 'Interviewing', 'Offer']);

// Each workspace starts without personal recruiter contacts.
export const recruiterSuggestions = [];

export function companyName(name) {
 return cleanText(name,200).replace(/\s+Talent Do Not Reply$/i,'').replace(/\s+Talent Attraction and Acquisition$/i,'').trim();
}

export function outreachTargets(applications) {
 const groups = new Map();
 for (const app of applications.filter(a=>activeStages.has(a.status))) {
  const company=companyName(app.company),key=company.toLowerCase();
  if(!groups.has(key))groups.set(key,{company,applications:[],suggestions:recruiterSuggestions.filter(r=>r.company.toLowerCase()===key)});
  groups.get(key).applications.push({id:app.id,role:app.role,status:app.status,location:app.location||''});
 }
 return [...groups.values()].map(group=>{
  const roles=group.applications.map(a=>a.role).join(' ');
  const specialty=/intern|graduate|entry|early career/i.test(roles)?'(university OR campus OR "early careers")':/engineer|software|technology|data|security|\bIT\b/i.test(roles)?'(technical OR technology)':'';
  const search=`site:linkedin.com/in/ "${group.company}" (recruiter OR "talent acquisition") ${specialty}`.trim();
  // Keep LinkedIn's people search broad; requiring every synonym hides matches.
  return {...group,searchUrl:'https://www.google.com/search?'+new URLSearchParams({q:search}),linkedinSearchUrl:'https://www.linkedin.com/search/results/people/?'+new URLSearchParams({keywords:`${group.company} recruiter`})};
 }).sort((a,b)=>b.suggestions.length-a.suggestions.length||a.company.localeCompare(b.company));
}

export function linkedinProfile(value) {
 let url;
 try {url=new URL(String(value).trim());}catch{throw Error('Paste a LinkedIn profile link, such as https://www.linkedin.com/in/name.');}
 if(url.protocol!=='https:'||!['www.linkedin.com','linkedin.com'].includes(url.hostname)||url.username||url.password||url.port||!/^\/in\/[a-z0-9_%\-]+\/?$/i.test(url.pathname))throw Error('Use an https://www.linkedin.com/in/ profile link.');
 return 'https://www.linkedin.com'+url.pathname.replace(/\/$/,'').toLowerCase();
}

export function starterDraft(app,recipientName) {
 const name=cleanText(recipientName,200).trim().split(/\s+/)[0];
 return `Hi ${name}, I applied for the ${app.role} role at ${companyName(app.company)}. Do you support recruiting for this role, or could you point me to the right person? I'd appreciate any guidance on next steps or similar opportunities. Thank you!`;
}

export function saveOutreach(input,applications,records,old) {
 const applicationId=old?.applicationId||input.applicationId;
 const app=applications.find(a=>a.id===applicationId);
 if(!old&&(!app||!activeStages.has(app.status)))throw Error('Choose an active submitted application first.');
 const name=cleanText(input.name??old?.name,200).trim();
 if(!name)throw Error('Enter the recruiter’s name.');
 const linkedinUrl=linkedinProfile(input.linkedinUrl??old?.linkedinUrl);
 if(records.some(r=>r.id!==old?.id&&linkedinProfile(r.linkedinUrl)===linkedinUrl))throw Error('This person is already in My outreach. Open their existing message to avoid contacting them twice.');
 const status=input.status??old?.status??'Draft';
 if(!outreachStatuses.includes(status))throw Error('Choose a valid outreach status.');
 // Only an explicit update can record a message as sent by the user.
 if(!old&&status!=='Draft')throw Error('Save a draft before recording outreach.');
 const draft=cleanText(input.draft??old?.draft??starterDraft(app,name),10000).trim();
 if(['Sent','Replied'].includes(status)&&!draft)throw Error('Save the message you sent before updating its status.');
 const now=new Date().toISOString();
 const suggestion=recruiterSuggestions.find(r=>linkedinProfile(r.linkedinUrl)===linkedinUrl&&r.company.toLowerCase()===companyName(app?.company||old?.company).toLowerCase());
 return {...old,id:old?.id||randomUUID(),applicationId,name,linkedinUrl,company:app?companyName(app.company):old.company,role:app?.role||old.role,draft,status,notes:cleanText(input.notes??old?.notes,3000),source:suggestion||null,createdAt:old?.createdAt||now,updatedAt:now,sentAt:old?.sentAt||(['Sent','Replied'].includes(status)?now:null),repliedAt:old?.repliedAt||(status==='Replied'?now:null)};
}
