import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import {createStore} from '../app/lib/store.mjs';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:16*1024*1024});
const entries=git('ls-files','--stage','-z').split('\0').filter(Boolean);
if(!entries.length)throw Error('No staged files. Stage the source files before running this check.');
const privatePath=/(^|\/)(?:\.local|private|backups|exports|uploads|node_modules|build|dist|releases|\.aws|\.ssh|\.codex|\.agents|\.env(?:\..*)?|\.npmrc|\.netrc|\.DS_Store|desktop-config\.json|workspace\.json|client_secret[^/]*|google-client[^/]*|oauth[^/]*\.json|[^/]*credentials[^/]*\.(?:json|enc)|secret\.key[^/]*|tokens?\.json)(?:\/|$)|\.(?:pem|key|p12|pfx|enc|log|zip|dmg|tgz|pdf|docx|csv|xlsx|sqlite3?|db)$/i;
const patterns=[
 ['private key',/-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/],
 ['API token',/\b(?:sk-[A-Za-z0-9_-]{20,}|AIza[A-Za-z0-9_-]{30,}|GOCSPX-[A-Za-z0-9_-]{15,}|gh[pousr]_[A-Za-z0-9_]{20,}|github_pat_[A-Za-z0-9_]{20,}|ya29\.[A-Za-z0-9_-]{20,})/],
 ['OAuth client ID',/\b\d{8,}-[a-z0-9]+\.apps\.googleusercontent\.com\b/],
 ['personal filesystem path',/\/(?:Users|home)\/[A-Za-z0-9._-]+\//],
 ['email address',/\b[A-Z0-9._%+-]+@(?!example\.(?:com|org|test)\b)[A-Z0-9.-]+\.[A-Z]{2,}\b/i],
];
const known=[];
const username=os.userInfo().username;if(username.length>4)known.push(username);
if(fs.existsSync('.local/workspace.json')){
 const state=JSON.parse(fs.readFileSync('.local/workspace.json','utf8'));
 for(const key of ['name','email','phone','linkedin','website','resume']){const value=state.profile?.[key];if(typeof value==='string'&&value.trim().length>=6)known.push(value.trim());}
 if(fs.existsSync('.local/credentials.enc')&&fs.existsSync('.local/secret.key')){
  const collect=(value,key='')=>{if(['scope','token_type'].includes(key))return;if(typeof value==='string'&&value.length>=8)known.push(value);else if(value&&typeof value==='object')Object.entries(value).forEach(([key,item])=>collect(item,key));};
  collect(createStore('.local').secrets());
 }
}
const failures=[];
for(const entry of entries){
 const match=entry.match(/^(\d+) ([a-f0-9]+) (\d)\t([\s\S]+)$/);if(!match)throw Error('Invalid Git index entry.');
 const [,mode,sha,stage,file]=match;
 if(stage!=='0'||!['100644','100755'].includes(mode)||privatePath.test(file)){failures.push(`${file}: private path, unresolved merge, or non-regular file`);continue;}
 const content=git('cat-file','blob',sha);
 if(content.includes('\0')){failures.push(`${file}: binary data requires manual review`);continue;}
 if(known.some(value=>content.toLowerCase().includes(value.toLowerCase()))){failures.push(`${file}: matches private local data (value withheld)`);continue;}
 // Only these explicit synthetic test fixtures are excluded, not entire test files.
 const scan=content.replaceAll('sk-test-only-fake-key-123456789','TEST_KEY').replaceAll('https://user@linkedin.com/in/name','https://example.com');
 for(const [label,pattern] of patterns)if(pattern.test(scan))failures.push(`${file}: ${label} (value withheld)`);
}
if(failures.length){console.error('Privacy check blocked the commit:\n'+failures.join('\n'));process.exit(1);}
console.log(`Privacy check passed: ${entries.length} staged files; no known local secrets or detected private artifacts. Review changes before sharing.`);
