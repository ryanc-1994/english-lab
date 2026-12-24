(()=>{
 const button=document.querySelector('#theme-toggle');
 const key='enlab-theme';
 function apply(light){
  document.documentElement.dataset.theme=light?'light':'dark';
  button.title=light?'切换到夜间模式':'切换到白天模式';
  button.setAttribute('aria-label',button.title);
  button.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" aria-hidden="true">'+(light?
   '<path d="M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z"/>':
   '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>')+'</svg>';
 }
 let light=false;
 try{light=localStorage.getItem(key)==='light'}catch{}
 apply(light);
 button.onclick=()=>{
  apply(document.documentElement.dataset.theme!=='light');
  try{localStorage.setItem(key,document.documentElement.dataset.theme)}catch{}
 };
})();
