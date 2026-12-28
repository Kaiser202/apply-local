import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';
const root=process.cwd(),dest=path.join(root,'build/Apply Local.app');
fs.mkdirSync(path.dirname(dest),{recursive:true});
if(fs.existsSync(dest))fs.rmSync(dest,{recursive:true,force:true});
fs.cpSync(path.join(root,'node_modules/electron/dist/Electron.app'),dest,{recursive:true,verbatimSymlinks:true});
const resources=path.join(dest,'Contents/Resources'),bundle=path.join(resources,'app');fs.mkdirSync(bundle,{recursive:true});
for(const folder of ['app','desktop'])fs.cpSync(path.join(root,folder),path.join(bundle,folder),{recursive:true,filter:p=>!p.endsWith('.swift')});
fs.copyFileSync(path.join(root,'package.json'),path.join(bundle,'package.json'));
fs.cpSync(path.join(root,'node_modules'),path.join(bundle,'node_modules'),{recursive:true,filter:p=>{const relative=path.relative(path.join(root,'node_modules'),p);return !relative.split(path.sep).includes('electron')&&!relative.split(path.sep).includes('.bin');}});
fs.copyFileSync(process.execPath,path.join(resources,'node'));fs.chmodSync(path.join(resources,'node'),0o755);
fs.writeFileSync(path.join(bundle,'desktop-config.json'),JSON.stringify({dataDir:path.join(root,'.local')}));
const plist=path.join(dest,'Contents/Info.plist');
for(const [key,value] of [['CFBundleDisplayName','Apply Local'],['CFBundleName','Apply Local'],['CFBundleIdentifier','local.apply.workspace'],['CFBundleShortVersionString','1.0.0']])execFileSync('/usr/libexec/PlistBuddy',['-c',`Set :${key} ${value}`,plist]);
if(fs.existsSync('build/AppIcon.icns')){fs.copyFileSync('build/AppIcon.icns',path.join(resources,'electron.icns'));}
execFileSync('/usr/bin/codesign',['--force','--deep','--sign','-',dest],{stdio:'inherit'});
execFileSync('/usr/bin/codesign',['--verify','--deep','--strict',dest],{stdio:'inherit'});
console.log('Built: '+dest);
