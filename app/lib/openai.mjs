// Requests stay on the local server; keys never reach the renderer or exports.
export async function openaiText({apiKey,model,instructions,input,fetcher=fetch}) {
 if(!apiKey)throw Error('Add your OpenAI API key in Settings → AI connection to generate a resume.');
 const response=await fetcher('https://api.openai.com/v1/responses',{
  method:'POST',headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'},
  body:JSON.stringify({model,instructions,input,store:false,max_output_tokens:6500}),signal:AbortSignal.timeout(180000)
 });
 let data;try{data=await response.json();}catch{throw Error('OpenAI returned an unreadable response. Try again.');}
 if(!response.ok){
  if(response.status===401)throw Error('OpenAI rejected this API key. Update it in Settings → AI connection.');
  if(response.status===429)throw Error(data.error?.code==='insufficient_quota'?'Your OpenAI API account needs billing credit. Check the API billing page in Settings.':'OpenAI is temporarily rate-limiting requests. Wait a moment and try again.');
  throw Error(String(data.error?.message||`OpenAI request failed (${response.status}).`).slice(0,500));
 }
 if(data.status==='incomplete')throw Error('The AI response reached its output limit. Try a shorter resume or a narrower request.');
 const text=(data.output??[]).filter(i=>i.type==='message').flatMap(i=>i.content??[]).filter(c=>c.type==='output_text').map(c=>c.text).join('\n\n').trim();
 if(!text)throw Error('OpenAI returned no draft. Try a more specific request.');
 return text;
}
