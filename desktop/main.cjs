const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const root=path.resolve(__dirname,'..');
const base='http://127.0.0.1:4317';
let child,win,log;
app.setName('Apply Local');
if(!app.requestSingleInstanceLock()){app.quit();}else{
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.show();win.focus();}});
 app.whenReady().then(async()=>{
  const configPath=path.join(root,'desktop-config.json');
  const defaults={dataDir:app.isPackaged?path.join(app.getPath('userData'),'data'):path.join(root,'.local'),node:process.env.APPLY_NODE||(app.isPackaged?path.join(process.resourcesPath,'node'):'node')};
  const config={...defaults,...(fs.existsSync(configPath)?JSON.parse(fs.readFileSync(configPath)):{})};
  function alive(){return new Promise(resolve=>{const req=require('node:http').get(base+'/api/session',res=>{let body='';res.on('data',chunk=>body+=chunk);res.on('end',()=>{try{resolve(res.statusCode===200&&JSON.parse(body).app==='apply-local');}catch{resolve(false);}});res.on('error',()=>resolve(false));});req.setTimeout(1000,()=>{req.destroy();resolve(false);});req.on('error',()=>resolve(false));});}
  if(!await alive()){
   fs.mkdirSync(config.dataDir,{recursive:true,mode:0o700});
   log=fs.openSync(path.join(config.dataDir,'desktop.log'),'a',0o600);
   child=spawn(config.node||path.join(process.resourcesPath,'node'),[path.join(root,'app/server.mjs')],{env:{...process.env,APPLY_LOCAL_DATA:config.dataDir,CODEX_BIN:config.codex||'/Applications/ChatGPT.app/Contents/Resources/codex'},cwd:root,stdio:['ignore',log,log]});
   child.on('error',e=>dialog.showErrorBox('Could not start Apply Local',e.message));
   let ready=false;for(let i=0;i<240;i++){if(await alive()){ready=true;break;}await new Promise(r=>setTimeout(r,250));}
   if(!ready){dialog.showErrorBox('Could not start Apply Local','Another app may be using port 4317. See .local/desktop.log in the project folder.');app.quit();return;}
  }
  win=new BrowserWindow({width:1400,height:940,minWidth:800,minHeight:600,title:'Apply Local',backgroundColor:'#f5f7f6',show:false,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true}});
  win.webContents.session.setPermissionRequestHandler((_wc,_p,callback)=>callback(false));
  win.webContents.session.setPermissionCheckHandler(()=>false);
  win.webContents.setWindowOpenHandler(({url})=>{if(/^https?:\/\//.test(url))shell.openExternal(url);return {action:'deny'};});
  win.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith(base+'/')&&url!==base){event.preventDefault();if(/^https?:\/\//.test(url))shell.openExternal(url);}});
  win.once('ready-to-show',()=>win.show());
  const menu=Menu.buildFromTemplate([{label:'Apply Local',submenu:[{role:'about'},{type:'separator'},{role:'quit'}]},{role:'editMenu'},{label:'View',submenu:[{role:'reload'},{role:'resetZoom'},{role:'zoomIn'},{role:'zoomOut'},{type:'separator'},{label:'Open in browser',click:()=>shell.openExternal(base)},{label:'Print',accelerator:'CmdOrCtrl+P',click:()=>win.webContents.print({printBackground:false})}]},{role:'windowMenu'}]);
  Menu.setApplicationMenu(menu);
  app.setAboutPanelOptions({applicationName:'Apply Local',applicationVersion:'1.0.0',copyright:'Independent personal job-search software.'});
  await win.loadURL(base);
 });
 app.on('window-all-closed',()=>app.quit());
 app.on('before-quit',()=>{if(child&&!child.killed)child.kill('SIGTERM');if(log)fs.closeSync(log);});
}
