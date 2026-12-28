import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createStore} from '../app/lib/store.mjs';

const file=process.argv[2];
if(!file)throw Error('Usage: node scripts/set-google-credentials.mjs /path/to/google-client.json');
const {installed:client}=JSON.parse(fs.readFileSync(file,'utf8'));
if(!client?.client_id?.endsWith('.apps.googleusercontent.com'))throw Error('Choose the downloaded Desktop app credentials JSON.');
const root=path.dirname(fileURLToPath(import.meta.url));
const store=createStore(process.env.APPLY_LOCAL_DATA||path.resolve(root,'../.local'));
const secrets=store.secrets();
if(secrets.googleClient?.client_id!==client.client_id){delete secrets.googleTokens;delete secrets.googleEmail;}
secrets.googleClient={client_id:client.client_id,client_secret:client.client_secret||''};
store.secrets(secrets);
console.log('Google credentials saved in the app’s private data folder.');
