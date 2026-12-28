const base='http://127.0.0.1:11434';
export const defaultOllamaModel='qwen3:8b';
export function requireLocalAI(provider){if(provider!=='ollama')throw Error('Local AI only: external AI providers are disabled to prevent API charges. Use Ollama with Qwen on this Mac.');}
export async function ollamaStatus({model=defaultOllamaModel,fetcher=fetch}={}){
  try{
    const response=await fetcher(base+'/api/tags',{signal:AbortSignal.timeout(5000)});
    if(!response.ok)throw Error('Ollama is not responding. Open Ollama and try again.');
    const data=await response.json();
    const connected=(data.models||[]).some(m=>m.name===model||m.model===model);
    return {connected,provider:'ollama',method:'Ollama Local AI',model,verifiedAt:connected?new Date().toISOString():null,error:connected?null:`The model ${model} is not installed in Ollama. Choose an installed model in Settings.`};
  }catch(error){return {connected:false,provider:'ollama',method:'Ollama Local AI',model,verifiedAt:null,error:'Cannot reach Ollama. Open the Ollama app on this Mac, then check the connection.'};}
}
export async function ollamaText({model=defaultOllamaModel,instructions,input,fetcher=fetch}) {
  let response;
  try{
    response=await fetcher(base+'/api/chat',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({model,messages:[{role:'system',content:instructions},{role:'user',content:input}],stream:false,...(/^qwen3(?::|$)/i.test(model)?{think:false}:{}),keep_alive:'10m'}),
      signal:AbortSignal.timeout(300000)
    });
  }catch(error){throw Error(error.name==='TimeoutError'?'The local model took too long. Try a shorter request.':'Cannot reach Ollama. Open the Ollama app on this Mac and try again.');}
  if(!response.ok){let data;try{data=await response.json();}catch{}throw Error(`Ollama request failed: ${data?.error||response.status}`);}
  const data=await response.json();
  if(!data.message?.content?.trim())throw Error('Ollama returned no response. Try again.');
  return data.message.content.trim();
}
