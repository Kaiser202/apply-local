import {randomUUID} from 'node:crypto';
export const statuses = ['Saved','Applied','Interviewing','Offer','Rejected','Withdrawn'];
export function cleanText(s, max=50000) { return String(s ?? '').slice(0,max).replace(/\u0000/g,''); }
export function plain(s) {return cleanText(s).replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();}
export function safeURL(value) {if(!value)return ''; const u=new URL(value);if(!['https:','http:'].includes(u.protocol))throw Error('Use an http or https job link.');return u.href;}
export function application(input, old) {
 const company=cleanText(input.company??old?.company,200).trim(), role=cleanText(input.role??old?.role,250).trim();
 if(!company||!role)throw Error('Company and job title are required.');
 const status=input.status??old?.status??'Saved';if(!statuses.includes(status))throw Error('Invalid application stage.');
 const now=new Date().toISOString();const out={...old,id:old?.id??randomUUID(),company,role,status,createdAt:old?.createdAt??now,updatedAt:now,history:old?.history??[]};
 for(const k of ['location','salary','description','notes','contact','followUp','appliedDate'])out[k]=cleanText(input[k]??old?.[k]??'',k==='description'||k==='notes'?50000:500);
 out.url=safeURL(input.url??old?.url??'');
 if(out.followUp&&!/^\d{4}-\d{2}-\d{2}$/.test(out.followUp))throw Error('Use a valid follow-up date.');
 if(!old||old.status!==status)out.history=[...out.history,{id:randomUUID(),at:now,status,note:old?'Stage updated':'Added to tracker',source:'manual'}];
 if(status==='Applied'&&!out.appliedDate)out.appliedDate=now.slice(0,10);
 return out;
}
export function classifyMessage(subject, snippet='') {
 const s=`${subject}. ${snippet}`.toLowerCase().replace(/&#39;|&apos;|’/g,"'").replace(/\s+/g,' ');
 const rejection=/(?:not (?:be )?(?:moving|going) forward|(?:won't|will not|cannot|can't) (?:be )?(?:proceed|progress|move forward|offer you)|(?:have |has |were |was |been |are )?not (?:been )?(?:selected|shortlisted)|(?:decided|decision|chosen|choosing|proceeding|moving forward).{0,90}(?:other candidates|other applicants|another candidate)|(?:position|role|vacancy).{0,25}(?:has been filled|is filled|no longer available)|(?:application|candidacy).{0,35}(?:unsuccessful|rejected|not successful)|unable to (?:offer|proceed|progress)|decided not to proceed|regret to inform)/;
 // Conditional instructions ("if you are not selected...") are not decisions.
 if(s.split(/(?<=[.!?])\s+/).some(sentence=>rejection.test(sentence)&&!/^\s*(?:if|unless|in case)\b/.test(sentence)))return 'Rejected';
 if(/(pleased to (offer|extend)|offer of employment|job offer|offer letter|employment offer)/.test(s))return 'Offer';
 if(/(schedule.{0,35}interview|invite.{0,35}interview|interview.{0,35}(invitation|availability|schedule|confirmed)|technical (assessment|interview)|next round)/.test(s))return 'Interviewing';
 if(/(application.{0,30}(received|submitted)|received.{0,30}application|thank(s| you) for applying|thank you for your (application|interest))/ .test(s))return 'Applied';
 return null;
}
export function matchMessage(msg, apps) {
 const byThread=apps.filter(a=>(a.gmailThreads??[]).includes(msg.threadId));if(byThread.length===1)return byThread[0];
 const normalize=value=>plain(value).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const text=` ${normalize(`${msg.subject||''} ${msg.snippet||''} ${msg.body||''}`)} `;
 const candidates=apps.filter(a=>text.includes(` ${normalize(a.company)} `)&&text.includes(` ${normalize(a.role)} `));
 return candidates.length===1?candidates[0]:null;
}
export function applyMailUpdate(app,msg) {
 const now=Number(msg.timestamp)||Date.now(); const latest=Math.max(0,...app.history.map(h=>new Date(h.at).getTime()));
 const rank={Saved:0,Applied:1,Interviewing:2,Offer:3,Rejected:4,Withdrawn:4};
 if(now<latest||['Rejected','Withdrawn','Offer'].includes(app.status)||rank[msg.suggestedStatus]<rank[app.status])return false;
 app.gmailThreads=[...new Set([...(app.gmailThreads??[]),msg.threadId])];
 if(app.status===msg.suggestedStatus)return true;
 app.status=msg.suggestedStatus;app.updatedAt=new Date().toISOString();
 if(app.status==='Applied'&&!app.appliedDate)app.appliedDate=new Date(now).toISOString().slice(0,10);
 app.history.push({id:randomUUID(),at:new Date(now).toISOString(),status:app.status,note:msg.subject,source:'gmail',messageId:msg.id});return true;
}
export function matchScore(profile,job){
 const skills=String(profile.skills??'').split(/[,\n]/).map(x=>x.trim()).filter(Boolean);
 if(!skills.length)return null;
 const hay=`${job.role} ${job.description}`.toLowerCase();const matched=skills.filter(s=>hay.includes(s.toLowerCase()));
 return {score:Math.round(matched.length/skills.length*100),matched,missing:skills.filter(s=>!matched.includes(s))};
}
