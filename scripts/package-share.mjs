import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';

const root=process.cwd();
const release=path.join(root,'releases');
const stage=path.join(release,'.staging-apply-local');
if(fs.existsSync(stage))throw Error('Staging folder already exists. Inspect it before creating another release.');
fs.mkdirSync(stage,{recursive:true});
const name='Apply Local - macOS Apple Silicon';
const folder=path.join(stage,name),dest=path.join(folder,'Apply Local.app');
fs.mkdirSync(folder);
const copy=(from,to)=>fs.cpSync(from,to,{recursive:true,verbatimSymlinks:true,filter:p=>!['.DS_Store','.local','.git','.env'].includes(path.basename(p))});
copy(path.join(root,'node_modules/electron/dist/Electron.app'),dest);
const resources=path.join(dest,'Contents/Resources'),bundle=path.join(resources,'app');
fs.mkdirSync(bundle,{recursive:true});
// Only application source is allowed into the release; never copy the project root.
const files=['app/server.mjs','app/lib/core.mjs','app/lib/gmail-query.mjs','app/lib/store.mjs','app/lib/mail-import.mjs','app/lib/ollama.mjs','app/lib/openai.mjs','app/lib/outreach.mjs','app/public/app.js','app/public/analytics.js','app/public/theme.js','app/public/styles.css','app/public/index.html','app/public/favicon.svg','desktop/main.cjs'];
for(const file of files){const target=path.join(bundle,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(path.join(root,file),target);}
const manifest=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
fs.writeFileSync(path.join(bundle,'package.json'),JSON.stringify({name:manifest.name,productName:'Apply Local',version:manifest.version,type:'module',main:'desktop/main.cjs',description:manifest.description},null,2));
const ui=path.join(bundle,'app/public/app.js');
let text=fs.readFileSync(ui,'utf8');
const replacements=[
 ['Applications and drafts stay in this project’s .local folder.','Applications and drafts stay in your Mac’s Application Support folder.'],
 ['folder inside this project.','folder included beside the app in the download.']
];
for(const [before,after] of replacements){if(!text.includes(before))throw Error('Shared edition text changed: '+before);text=text.replace(before,after);}
fs.writeFileSync(ui,text);
// PDF runtime and its native canvas dependency; no development tools or caches.
for(const dep of ['pdfjs-dist','@napi-rs/canvas','@napi-rs/canvas-darwin-arm64'])copy(path.join(root,'node_modules',dep),path.join(bundle,'node_modules',dep));
fs.copyFileSync(process.execPath,path.join(resources,'node'));fs.chmodSync(path.join(resources,'node'),0o755);
const notices=path.join(folder,'Third-party licenses');fs.mkdirSync(notices);
fs.copyFileSync(path.resolve(path.dirname(process.execPath),'../LICENSE'),path.join(notices,'Node-LICENSE.txt'));
for(const file of ['LICENSE','LICENSES.chromium.html'])fs.copyFileSync(path.join(root,'node_modules/electron/dist',file),path.join(notices,'Electron-'+file));
copy(path.join(root,'extension'),path.join(folder,'extension'));
if(fs.existsSync(path.join(root,'build/AppIcon.icns')))fs.copyFileSync(path.join(root,'build/AppIcon.icns'),path.join(resources,'electron.icns'));
const plist=path.join(dest,'Contents/Info.plist');
for(const [key,value] of [['CFBundleDisplayName','Apply Local'],['CFBundleName','Apply Local'],['CFBundleIdentifier','local.apply.workspace'],['CFBundleShortVersionString',manifest.version]])execFileSync('/usr/libexec/PlistBuddy',['-c',`Set :${key} ${value}`,plist]);
const minOS=execFileSync('/usr/libexec/PlistBuddy',['-c','Print :LSMinimumSystemVersion',plist],{encoding:'utf8'}).trim();
fs.writeFileSync(path.join(folder,'START HERE.txt'),`APPLY LOCAL — PERSONAL JOB TRACKER\n\nFOR MACS WITH APPLE SILICON (M1 OR NEWER)\nRequires macOS ${minOS} or newer. This build does not run on Intel Macs or Windows.\n\nGET STARTED\n1. Extract the ZIP.\n2. Drag Apply Local.app into Applications.\n3. Open Apply Local from Applications.\n4. Add your own applications and resume. No account is needed for the tracker.\n\nThis is an independently built app, not an Apple-notarized release. macOS may block it when downloaded. No developer signing certificate is included.\n\nYOUR OWN WORKSPACE\nThis download contains no saved applications, resumes, email messages, recruiter contacts, conversations, drafts, account credentials, or author-specific settings. It starts empty.\nNew data is saved on your Mac under:\n~/Library/Application Support/Apply Local/data\nThe app and its browser view at http://127.0.0.1:4317 share the same local workspace. If you already have Apply Local running, the app reuses that workspace.\nUse Settings to export your own data. Do not share your Application Support folder or personal exports. The downloaded ZIP itself can be shared unchanged.\n\nOPTIONAL AI\nAI is restricted to local Ollama to avoid paid API calls:\n- Local AI: install Ollama from https://ollama.com and download qwen3:8b. Keep Ollama running, select Ollama with model qwen3:8b, and check the connection. Model weights are not included in this download.\nYou can track applications without AI. Cloud AI providers are blocked. Ollama requests stay local.\n\nOPTIONAL GMAIL\nGmail is disconnected by default. Users need their own Google OAuth Desktop app credentials:\n1. In Google Cloud, enable the Gmail API.\n2. Configure the OAuth consent screen and add your email as a test user if in Testing.\n3. Create a Desktop app OAuth client and download its JSON.\n4. In Apply Local Settings, import the JSON and click Connect Gmail.\n5. Approve read-only access and review the applications found in your mailbox.\nCallback address: http://127.0.0.1:4317/oauth/google/callback\nGoogle apps in Testing may require reconnection after seven days. Gmail syncing runs while the local service is open. No shared Google credentials are included.\n\nRECRUITER OUTREACH\nMark a job Applied to get recruiter searches based on that company and role. Add a recruiter's name and LinkedIn profile, prepare a draft, and optionally personalize it with AI. Send it yourself on LinkedIn, then record Sent or Replied. No Apollo account is required. Recruiter searches open public search pages; results are not imported automatically.\n\nOPTIONAL CHROME EXTENSION\nOpen chrome://extensions, enable Developer mode, choose Load unpacked, and select the extension folder beside this file. In Apply Local Settings, generate your own pairing code. The extension saves jobs and fills common fields; it never submits applications.\n\nTROUBLESHOOTING\nIf the app cannot start, check whether another process is using local port 4317. Startup logs are in your workspace's desktop.log. For AI errors, check the chosen provider and installed model in Settings.\n\nThird-party license notices are included in this download and within the app dependencies.\n`);
// Scan every regular file before archiving, including native binaries.
const forbidden=[process.env.USER||'',path.basename(root),process.env.HOME||''].filter(x=>x.length>4).map(x=>Buffer.from(x));
const bannedNames=new Set(['workspace.json','credentials.enc','secret.key','desktop-config.json','.DS_Store','.env','.local','.git']);
let scanned=0;
function scan(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,entry.name);if(bannedNames.has(entry.name)||/client_secret.*\.json$|\.log$/i.test(entry.name))throw Error('Private artifact in release: '+path.relative(folder,p));if(entry.isDirectory())scan(p);else if(entry.isSymbolicLink()){const resolved=fs.realpathSync(p);if(!resolved.startsWith(dest+path.sep))throw Error('External symlink in release.');}else if(entry.isFile()){const bytes=fs.readFileSync(p);if(forbidden.some(value=>bytes.includes(value)))throw Error('Personal identifier in release: '+path.relative(folder,p));scanned++;}}}
scan(folder);
execFileSync('/usr/bin/codesign',['--force','--deep','--sign','-',dest],{stdio:'inherit'});
execFileSync('/usr/bin/codesign',['--verify','--deep','--strict',dest],{stdio:'inherit'});
// ditto preserves the executable bits and app-bundle symlinks, without metadata.
const zip=path.join(release,'Apply-Local-macOS-Apple-Silicon.zip');
execFileSync('/usr/bin/ditto',['-c','-k','--keepParent','--norsrc','--noextattr',folder,zip],{stdio:'inherit'});
const digest=createHash('sha256').update(fs.readFileSync(zip)).digest('hex');
fs.writeFileSync(zip+'.sha256',digest+'  '+path.basename(zip)+'\n');
fs.writeFileSync(path.join(release,'privacy-check.json'),JSON.stringify({archive:path.basename(zip),architecture:'arm64',minimumMacOS:minOS,filesScanned:scanned,personalIdentifiersFound:0,privateDataFilesFound:0,sha256:digest},null,2));
console.log(JSON.stringify({zip,megabytes:Math.round(fs.statSync(zip).size/1e6),filesScanned:scanned,minimumMacOS:minOS,stagingFolder:folder}));
