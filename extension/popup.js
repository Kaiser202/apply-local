const $=s=>document.querySelector(s);let token,currentTab;
const show=s=>$('#status').textContent=s;
async function request(endpoint,method='GET',body){const res=await fetch('http://127.0.0.1:4317/api/extension/'+endpoint,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});const data=await res.json();if(!res.ok)throw Error(data.error);return data;}
async function ready(){({token}=await chrome.storage.local.get('token'));$('#pair').hidden=!!token;$('#connected').hidden=!token;if(token){[currentTab]=await chrome.tabs.query({active:true,currentWindow:true});try{const [result]=await chrome.scripting.executeScript({target:{tabId:currentTab.id},func:()=>{
let job;for(const node of document.querySelectorAll('script[type="application/ld+json"]')){try{const parsed=JSON.parse(node.textContent);const values=Array.isArray(parsed)?parsed:[parsed,...(parsed['@graph']||[])];job=values.find(x=>x['@type']==='JobPosting');if(job)break;}catch{}}
return {company:job?.hiringOrganization?.name||'',role:job?.title||document.querySelector('h1')?.textContent?.trim()||document.title,url:location.href,description:(job?.description||document.querySelector('main')?.innerText||document.body.innerText).slice(0,30000)};
}});currentTab.job=result.result;$('#company').value=currentTab.job.company;$('#role').value=currentTab.job.role;}catch{show('Open a normal job webpage to use the companion.');}}}
$('#connect').onclick=async()=>{try{token=$('#token').value.trim();await request('profile');await chrome.storage.local.set({token});await ready();show('Connected.');}catch(e){show(e.message||'Start Apply Local and try again.');}};
$('#unpair').onclick=async()=>{await chrome.storage.local.remove('token');await ready();show('Unpaired.');};
$('#save').onclick=async()=>{try{if(!currentTab?.job)throw Error('Open a job webpage first.');await request('save','POST',{...currentTab.job,company:$('#company').value.trim(),role:$('#role').value.trim(),status:'Saved'});show('Saved to your application tracker.');}catch(e){show(e.message);}};
$('#fill').onclick=async()=>{try{const profile=await request('profile');const [result]=await chrome.scripting.executeScript({target:{tabId:currentTab.id},args:[profile],func:p=>{
 let filled=0;const names=p.name.trim().split(/\s+/);const fields=[[/first.?name|given.?name/i,names[0]],[/last.?name|family.?name|surname/i,names.slice(1).join(' ')],[/full.?name|^name$/i,p.name],[/e.?mail/i,p.email],[/phone|mobile|tel/i,p.phone],[/linkedin/i,p.linkedin],[/portfolio|website|personal.?url/i,p.website],[/^(location|city|current.?location)$/i,p.location]];
 for(const el of document.querySelectorAll('input,textarea')){
  if(el.disabled||el.readOnly||el.value||!el.getClientRects().length||!['text','email','tel','url','textarea','search'].includes(el.type))continue;
  const text=[el.labels?.[0]?.textContent?.trim(),el.getAttribute('aria-label'),el.name,el.id,el.autocomplete,el.placeholder].filter(Boolean).join(' ');
  if(/password|social.?security|ssn|birth|gender|race|veteran|disability|salary|sponsor|authorization|citizen|employer.?name/i.test(text))continue;
  for(const [re,value] of fields){if(value&&(re.test(text)||re.test(el.autocomplete))){const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));filled++;break;}}
 }
 return filled;
}});show(`Filled ${result.result} fields. Review them before submitting. Custom widgets and uploads need manual entry.`);}catch(e){show(e.message||'Could not autofill this page.');}};
ready().catch(e=>show(e.message));
