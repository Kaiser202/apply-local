(() => {
 const key='apply-local-theme',system=window.matchMedia('(prefers-color-scheme: dark)');
 let preference;
 try{preference=localStorage.getItem(key);}catch{}
 const valid=value=>value==='dark'||value==='light';
 function apply(){
  const dark=valid(preference)?preference==='dark':system.matches;
  document.documentElement.dataset.theme=dark?'dark':'light';
  const button=document.querySelector('[data-action="toggle-theme"]');
  if(button){button.setAttribute('aria-pressed',String(dark));button.title=dark?'Switch to light mode':'Switch to dark mode';}
 }
 window.applyTheme={isDark:()=>document.documentElement.dataset.theme==='dark',toggle(){
  preference=this.isDark()?'light':'dark';
  try{localStorage.setItem(key,preference);}catch{}
  apply();
 }};
 system.addEventListener('change',()=>{if(!valid(preference))apply();});
 window.addEventListener('storage',event=>{if(event.key===key||event.key===null){preference=event.newValue;apply();}});
 apply();
})();
