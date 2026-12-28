import test from 'node:test';
import assert from 'node:assert/strict';
import {ollamaStatus,ollamaText,requireLocalAI} from '../lib/ollama.mjs';
test('Ollama status checks the installed model and handles unavailable service',async()=>{
 assert.equal((await ollamaStatus({fetcher:async()=>({ok:true,json:async()=>({models:[{name:'qwen3:8b'}]})})})).connected,true);
 assert.equal((await ollamaStatus({fetcher:async()=>({ok:true,json:async()=>({models:[]})})})).connected,false);
 assert.equal((await ollamaStatus({fetcher:async()=>{throw Error('offline');}})).connected,false);
});
test('Qwen requests stay local and return the final answer',async()=>{
 const answer=await ollamaText({instructions:'Be helpful',input:'Hello',fetcher:async(url,options)=>{assert.equal(url,'http://127.0.0.1:11434/api/chat');const body=JSON.parse(options.body);assert.equal(body.model,'qwen3:8b');assert.equal(body.think,false);assert.equal(body.stream,false);return {ok:true,json:async()=>({message:{content:' Ready ',thinking:'private'}})};}});
 assert.equal(answer,'Ready');
});

test('local-only protection rejects cloud and unknown providers',()=>{assert.doesNotThrow(()=>requireLocalAI('ollama'));for(const provider of ['openai','codex',undefined,'other'])assert.throws(()=>requireLocalAI(provider),/Local AI only/);});
