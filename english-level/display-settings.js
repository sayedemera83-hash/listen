/* Local-only display preferences, shared by test and profile. */
(function(){
"use strict";
const key="collectEnglish:display:v1",root=document.documentElement,$=id=>document.getElementById(id),dialog=$("settingsDialog");
if(!dialog)return;
const defaults={theme:"light",size:"normal",weight:"regular",spacing:"normal"},allowed={theme:["light","dark"],size:["small","normal","large"],weight:["regular","medium","bold"],spacing:["normal","wide"]},ids={theme:"settingTheme",size:"settingSize",weight:"settingWeight",spacing:"settingSpacing"};
let prefs={...defaults},signedIn=false,lastTrigger=null;
try{const saved=JSON.parse(localStorage.getItem(key)||"null");for(const k of Object.keys(defaults))if(allowed[k].includes(saved?.[k]))prefs[k]=saved[k];}catch{}
function apply(){for(const k of Object.keys(defaults)){root.dataset[k]=prefs[k];$(ids[k]).value=prefs[k];}try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}}
function resetConfirm(){ $("logoutConfirm").hidden=true;$("settingsLogout").hidden=false;}
function open(trigger){lastTrigger=trigger;resetConfirm();if(!dialog.open){if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");}$("settingsClose").focus();}
function close(){resetConfirm();if(dialog.open){if(typeof dialog.close==="function")dialog.close();else dialog.removeAttribute("open");}if(lastTrigger?.isConnected)lastTrigger.focus();}
for(const trigger of document.querySelectorAll("[data-settings-open]"))trigger.addEventListener("click",()=>open(trigger));
for(const k of Object.keys(defaults))$(ids[k]).addEventListener("change",()=>{const value=$(ids[k]).value;if(allowed[k].includes(value)){prefs[k]=value;apply();}});
$("settingsClose").addEventListener("click",close);dialog.addEventListener("cancel",e=>{e.preventDefault();close();});
$("settingsReset").addEventListener("click",()=>{prefs={...defaults};apply();});
$("settingsLogout").addEventListener("click",()=>{if(!signedIn)return;$("settingsLogout").hidden=true;$("logoutConfirm").hidden=false;$("logoutCancel").focus();});
$("logoutCancel").addEventListener("click",()=>{resetConfirm();$("settingsLogout").focus();});
const confirmLogout=$("cloudLogout")||$("leave");
confirmLogout?.addEventListener("click",()=>{if(signedIn)close();});
window.displaySettings={setSignedIn(value){signedIn=!!value;$("settingsAccount").hidden=!signedIn;if(!signedIn)resetConfirm();}};
apply();
const navToggle=document.querySelector("[data-nav-toggle]"),navMenu=document.querySelector("[data-nav-menu]");
if(navToggle&&navMenu){function setMenu(open){navToggle.setAttribute("aria-expanded",String(open));navToggle.setAttribute("aria-label",open?"إغلاق القائمة":"فتح القائمة");navMenu.toggleAttribute("data-open",open);}navToggle.addEventListener("click",()=>setMenu(navToggle.getAttribute("aria-expanded")!=="true"));navMenu.addEventListener("click",e=>{if(e.target.closest("a,button"))setMenu(false);});document.addEventListener("click",e=>{if(!navMenu.contains(e.target)&&!navToggle.contains(e.target))setMenu(false);});document.addEventListener("keydown",e=>{if(e.key==="Escape"&&navToggle.getAttribute("aria-expanded")==="true"){setMenu(false);navToggle.focus();}});}
})();
