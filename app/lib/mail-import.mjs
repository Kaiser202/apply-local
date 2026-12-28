import {application,cleanText,plain,classifyMessage,matchMessage,applyMailUpdate} from './core.mjs';
export function emailText(payload){
 const parts=[];function walk(p){if(p?.body?.data&&['text/plain','text/html'].includes(p.mimeType)){const text=Buffer.from(p.body.data,'base64url').toString('utf8');parts.push({plain:p.mimeType==='text/plain',text});}for(const child of p?.parts??[])walk(child);}walk(payload);
 const selected=parts.some(p=>p.plain)?parts.filter(p=>p.plain):parts;
 return selected.map(p=>p.plain?p.text:plain(p.text)).join('\n').slice(0,60000);
}
const trim=s=>String(s||'').replace(/^(the|a|an)\s+/i,'').replace(/\s+(position|role|opportunity|job)\s*$/i,'').replace(/[.!,:;\s]+$/,'').trim().slice(0,200);
export function extractApplication({subject='',snippet='',from='',body=''}){
 const text=`${subject}\n${body||snippet}`.replace(/&amp;/g,'&');let company='',role='';
 const pairPatterns=[
  /(?:application for|applying (?:for|to)|interest in)\s+(?:the\s+)?([^\n.!?]{3,110}?)\s+(?:position\s+|role\s+)?at\s+([^\n.!?]{2,90})/i,
  /(?:application\s*(?:received|submitted|confirmation)?\s*[:–-]\s*)([^\n.!?]{3,110}?)\s+at\s+([^\n.!?]{2,90})/i,
  /(?:interview (?:invitation|for)|offer for)\s*[:–-]?\s*([^\n.!?]{3,110}?)\s+at\s+([^\n.!?]{2,90})/i
 ];
 for(const pattern of pairPatterns){const m=text.match(pattern);if(m){role=trim(m[1]);company=trim(m[2]);break;}}
 if(!company){const m=text.match(/(?:thank(?:s| you) for applying to|application (?:to|with)|interest in joining)\s+([^\n.!?]{2,90})/i);if(m)company=trim(m[1]);}
 if(!role){const m=text.match(/(?:application for|applied for|applying for)\s+(?:the\s+)?([^\n.!?]{3,110}?)(?:\s+(?:position|role)(?:\b|$)|[.!?\n]|$)/i);if(m)role=trim(m[1]);}
 if(!company){const display=from.split('<')[0].replace(/"/g,'').trim();if(/\b(careers|recruiting|talent|recruitment)\b/i.test(display)){const value=trim(display.replace(/\b(careers|recruiting|recruitment|talent acquisition|talent team|team)\b/ig,''));if(value&&!/greenhouse|lever|workday|indeed|linkedin|no.?reply/i.test(value))company=value;}}
 if(/\b(your|our|this|we|thank|you|has been|have received)\b/i.test(company)||company.includes('@'))company='';
 if(/\b(your|our|this|we|thank|you|has been|have received)\b/i.test(role))role='';
 const status=classifyMessage(subject,`${snippet} ${body.slice(0,10000)}`);
 return {company,role,status,confidence:company&&role?'suggested':'needs-details'};
}
export {gmailHistoryQuery} from './gmail-query.mjs';
export const extractionVersion=3;
export function needsMailExtraction(message){return !message?.extracted||message.extractionVersion!==extractionVersion;}
export function parsedMail(raw,existing,apps){
 const header=name=>raw.payload?.headers?.find(h=>h.name.toLowerCase()===name.toLowerCase())?.value||'';
 const body=emailText(raw.payload);
 const message={id:raw.id,threadId:raw.threadId,subject:header('Subject'),from:header('From'),snippet:plain(raw.snippet||''),timestamp:Number(raw.internalDate)||Date.now(),reviewed:existing?.reviewed||false,dismissed:existing?.dismissed||false,extractionVersion};
 message.extracted=extractApplication({...message,body});message.suggestedStatus=message.extracted.status;
 const match=matchMessage({...message,body},apps)||apps.find(a=>a.id===existing?.applicationId);
 message.applicationId=match?.id||null;
 // Bring newly recognized decisions back for review, never silently change a stage.
 if(existing&&match&&!message.dismissed&&message.suggestedStatus&&message.suggestedStatus!==existing.suggestedStatus&&message.suggestedStatus!==match.status)message.reviewed=false;
 return message;
}
export function mailCandidates(messages,apps){
 const groups=new Map();
 for(const message of messages.filter(m=>!m.reviewed)){
  const key=message.threadId||message.id;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(message);
 }
 return [...groups.entries()].map(([id,messages])=>{
  const sorted=[...messages].sort((a,b)=>(b.timestamp||0)-(a.timestamp||0));
  const withDetails=sorted.map(message=>({message,inferred:message.extracted??extractApplication(message)}));
  const decision=withDetails.find(({message,inferred})=>message.suggestedStatus||inferred.status)||withDetails[0];
  const linked=[...new Set(sorted.map(m=>m.applicationId||matchMessage(m,apps)?.id).filter(Boolean))];
  const app=linked.length===1?apps.find(a=>a.id===linked[0]):null;
  const company=app?.company||withDetails.find(x=>x.inferred.company)?.inferred.company||'';
  const role=app?.role||withDetails.find(x=>x.inferred.role)?.inferred.role||'';
  const m=decision.message;
  return {id,company,role,status:m.suggestedStatus||decision.inferred.status||null,timestamp:m.timestamp||0,applicationId:app?.id||null,messageIds:sorted.map(m=>m.id),subject:m.subject,snippet:m.snippet,from:m.from,confidence:company&&role?'suggested':'needs-details'};
 }).sort((a,b)=>b.timestamp-a.timestamp);
}
export function importCandidates(state,selections){
 if(!Array.isArray(selections)||!selections.length||selections.length>100)throw Error('Select 1–100 applications to import.');
 // Work on a copy so a bad selection cannot leave a partially imported batch.
 const apps=structuredClone(state.applications),mail=structuredClone(state.mail);
 let created=0,linked=0,updated=0;
 for(const selection of selections){
  if(!Array.isArray(selection.messageIds)||!selection.messageIds.length)throw Error('Select an email for each application.');
  const messages=selection.messageIds.map(id=>mail.find(m=>m.id===id));
  if(messages.some(m=>!m))throw Error('An email was not found. Refresh the scan results.');
  let app=selection.applicationId?apps.find(a=>a.id===selection.applicationId):null;
  if(selection.applicationId&&!app)throw Error('The selected application no longer exists.');
  const record=application({company:app?.company||selection.company,role:app?.role||selection.role,status:selection.status||app?.status||'Applied'});
  if(!app){
   const matches=apps.filter(a=>messages.some(m=>(a.gmailThreads??[]).includes(m.threadId))||(a.company.toLowerCase()===record.company.toLowerCase()&&a.role.toLowerCase()===record.role.toLowerCase()));
   if(matches.length>1)throw Error('Several tracked applications match. Choose the application to update.');
   app=matches[0];
  }
  if(!app){
   const chronological=[...messages].sort((a,b)=>a.timestamp-b.timestamp),first=chronological.find(m=>m.suggestedStatus==='Applied')||chronological[0];
   const at=new Date(first.timestamp||Date.now()).toISOString();
   app={...record,createdAt:at,appliedDate:at.slice(0,10),history:chronological.filter(m=>m.suggestedStatus).map(m=>({at:new Date(m.timestamp||Date.now()).toISOString(),status:m.suggestedStatus,note:m.subject,source:'gmail',messageId:m.id}))};
   app.history.push({at:new Date().toISOString(),status:record.status,note:'Imported from Gmail after review',source:'manual'});
   apps.unshift(app);created++;
  }else{
   linked++;
   if(app.status!==record.status){
    const changed=application({status:record.status},app);
    changed.history.at(-1).note='Stage confirmed after Gmail review';
    changed.history.at(-1).messageId=messages[0].id;
    Object.assign(app,changed);updated++;
   }
  }
  app.gmailThreads=[...new Set([...(app.gmailThreads??[]),...messages.map(m=>m.threadId)])];
  for(const message of messages){message.reviewed=true;message.dismissed=false;message.applicationId=app.id;}
 }
 state.applications=apps;state.mail=mail;
 return {created,linked,updated};
}
