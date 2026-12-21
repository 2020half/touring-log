(function(){
"use strict";
const button=document.getElementById("pwaInstall"),help=document.getElementById("pwaInstallHelp");
if(!button||!help||!window.isSecureContext||!("serviceWorker" in navigator)||!/^https?:$/.test(location.protocol))return;
let deferredPrompt=null;
const standalone=()=>window.matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const refresh=()=>{button.hidden=standalone();if(button.hidden)help.hidden=true};
refresh();
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();deferredPrompt=event;refresh()});
window.addEventListener("appinstalled",()=>{deferredPrompt=null;button.hidden=true;help.hidden=true});
button.addEventListener("click",async()=>{
  if(standalone()){refresh();return}
  if(deferredPrompt){
    const prompt=deferredPrompt;deferredPrompt=null;
    try{await prompt.prompt();const choice=await prompt.userChoice;if(choice.outcome==="accepted"){button.hidden=true;help.hidden=true;return}}catch{}
  }
  const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  help.textContent=ios?"Safari의 공유 메뉴에서 ‘홈 화면에 추가’를 선택하세요.":"브라우저 메뉴에서 ‘앱 설치’ 또는 ‘홈 화면에 추가’를 선택하세요.";
  help.hidden=false;
});
const theme=document.querySelector('meta[name="theme-color"]');
if(theme){const sync=()=>theme.content=document.documentElement.dataset.theme==="dark"?"#111b23":"#f3f5f7";sync();new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]})}
// No forced page reload: editing and localStorage stay intact during updates.
navigator.serviceWorker.register("./sw.js",{scope:"./",updateViaCache:"none"}).catch(()=>{});
})();
