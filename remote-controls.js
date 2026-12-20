(function(){
"use strict";
const $=id=>document.getElementById(id),header=document.querySelector(".topbar"),left=$("remoteLeft"),right=$("remoteRight"),pairs=[["remoteNew","new"],["remoteSave","saveRecord"],["remoteResetAll","annualResetAll"],["remotePeriod","periodSwitch"],["remoteTheme","siteTheme"]];
function sync(){
 for(const [remote,original] of pairs){const dst=$(remote),src=$(original);dst.disabled=src.disabled;dst.hidden=src.hidden;dst.title=src.getAttribute("aria-label")||src.textContent.trim();dst.setAttribute("aria-label",dst.title)}
 const annual=!$("annualPage").hidden,dark=document.documentElement.dataset.theme==="dark";
 $("remotePeriodLabel").textContent=annual?"월간":"연간";$("remoteThemeLabel").textContent=dark?"라이트 모드":"다크 모드";$("remoteThemeIcon").textContent=dark?"☀":"☾";$("remoteTheme").setAttribute("aria-pressed",String(dark));$("remoteFont").value=$("siteFontSize").value;
}
function place(){
 if(!$("homePage").hidden){left.hidden=true;right.hidden=true;return}
 const main=$("annualPage").hidden?$("monthlyPage"):$("annualPage"),r=main.getBoundingClientRect(),width=document.documentElement.clientWidth,gutterLeft=r.left,gutterRight=width-r.right;
 const usable=window.innerHeight>=380&&header.getBoundingClientRect().bottom<0;
 for(const [panel,gutter,side] of [[left,gutterLeft,"left"],[right,gutterRight,"right"]]){
  const space=Math.min(148,Math.floor(gutter-12));panel.hidden=!usable||space<52;
  if(!panel.hidden){panel.style.width=space+"px";panel.style[side]=Math.max(6,Math.floor((gutter-space)/2))+"px";panel.classList.toggle("remote-compact",space<112)}
 }
}
for(const [remote,original] of pairs)$(remote).onclick=()=>{$(original).click();sync();place()};
$("remoteFont").onchange=()=>{$("siteFontSize").value=$("remoteFont").value;$("siteFontSize").dispatchEvent(new Event("change"));sync();place()};
$("siteFontSize").addEventListener("change",sync);
const observer=new MutationObserver(()=>{sync();place()});for(const [,id] of pairs)observer.observe($(id),{attributes:true,attributeFilter:["disabled","hidden","aria-label","aria-pressed"],childList:true,subtree:true,characterData:true});
observer.observe($("annualPage"),{attributes:true,attributeFilter:["hidden"]});
observer.observe($("homePage"),{attributes:true,attributeFilter:["hidden"]});
let scheduled=false;function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;place()})}
window.addEventListener("scroll",schedule,{passive:true});window.addEventListener("resize",schedule,{passive:true});window.addEventListener("hashchange",()=>{sync();schedule()});sync();place();
})();
