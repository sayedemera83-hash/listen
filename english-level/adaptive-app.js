/* The adaptive pilot deliberately keeps all v3 work in this browser. */
(function(){
"use strict";
const C=window.AdaptiveCore,$=id=>document.getElementById(id),pool=C.getPool(QUESTION_BANK,window.ADAPTIVE_EXTRA),byId=new Map(pool.map(q=>[q.id,q]));
const KEY="collectEnglish:adaptive:v3",HISTORY=KEY+":history",skillsAR={Grammar:"القواعد",Vocabulary:"المفردات",Reading:"القراءة",Listening:"الاستماع"};
const GUEST=KEY+":guest";
let state=null,storageOK=true,token=0,media=null,utterance=null,timer=null,busy=false,confirmed=null,nameSaving=false,entryRequested=false;
function read(key){try{return JSON.parse(localStorage.getItem(key)||"null");}catch{return null;}}
function write(key,value){try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(value));}catch{storageOK=false;$("localNotice").hidden=false;$("localNotice").textContent="التخزين المحلي غير متاح؛ لا يمكن ضمان استكمال المحاولة بعد الإغلاق.";}}
function save(){if(state)write(state.ownerUid?KEY:GUEST,state);}
function activeUid(){return window.adaptiveCloud?.uid()||null;}
function hasName(value){return typeof value==="string"&&value.trim().length>0;}
function confirmedName(uid){return uid&&confirmed?.uid===uid&&hasName(confirmed.name)?confirmed.name:"";}
function enteredName(){return $("studentName").value.trim().slice(0,100);}
function visibleAttempt(){return C.validState(state,pool)&&(!state.ownerUid||state.ownerUid===activeUid()&&!!confirmedName(activeUid()));}
function setEntryOpen(open){const d=$("entryDialog");if(open&&!d.open){if(typeof d.showModal==="function")d.showModal();else d.setAttribute("open","");}else if(!open&&d.open){if(typeof d.close==="function")d.close();else d.removeAttribute("open");}}
function closeEntry(){entryRequested=false;setEntryOpen(false);}
function show(name){closeEntry();cancelAudio();["home","test","result"].forEach(id=>$(id).hidden=id!==name);window.scrollTo(0,0);}
function requestLogin(){entryRequested=true;refreshAccess();}
async function confirmName(){
 const uid=activeUid(),name=enteredName();if(!uid||!name||nameSaving)return;nameSaving=true;refreshAccess();$("startAccess").textContent="جارٍ حفظ الاسم…";
 try{const saved=await window.adaptiveCloud.saveName(name);if(uid!==activeUid())return;confirmed={uid,name:saved};$("studentName").value=saved;closeEntry();refreshAccess();window.adaptiveCloud.refresh();}
 catch{if(uid===activeUid())$("startAccess").textContent="تعذّر حفظ الاسم؛ تحقق من الاتصال وحاول مرة أخرى.";}
 finally{nameSaving=false;$("confirmName").disabled=!activeUid()||!enteredName();}
}
function refreshAccess(){
 const uid=activeUid(),registered=confirmedName(uid),name=enteredName();
 $("loginStep").hidden=!!uid;$("nameStep").hidden=!uid;$("entryDialog").setAttribute("aria-labelledby",uid?"nameTitle":"entryTitle");
 $("confirmName").disabled=!uid||!name||nameSaving;
 $("homeWelcome").textContent=registered?"أهلًا، "+registered:"";
 $("homeLogin").hidden=!!registered;$("homeLogin").textContent=uid?"إكمال التسجيل":"تسجيل الدخول";
 $("start").textContent=registered?"ابدأ الاختبار":"ابدأ كضيف";$("start").disabled=false;$("homeActions").hidden=false;
 $("resume").hidden=!visibleAttempt();$("resume").disabled=!visibleAttempt();$("resume").textContent=state?.finished?"عرض آخر نتيجة":"استكمال المحاولة";
 if(entryRequested&&registered)closeEntry();else setEntryOpen(entryRequested);
}
function refreshHome(){refreshAccess();}
function newRound(level){
 const used=state.rounds.flatMap(r=>r.items.map(i=>i.id)),old=read(HISTORY),history=Array.isArray(old)?old.filter(id=>byId.has(id)):[];
 const items=C.draw(pool,level,used,history),ids=items.map(i=>i.id);
 write(HISTORY,[...new Set(history.filter(id=>!ids.includes(id))),...ids]);state.current={level,items};state.pos=0;save();
}
function start(){const entered=confirmedName(activeUid()),uid=entered?activeUid():null;if(visibleAttempt()&&!state.finished&&!confirm("هل تريد بدء محاولة جديدة بدل المحاولة الحالية؟"))return;
 if(uid&&state&&!state.ownerUid)write(GUEST,null);
 state={ownerUid:uid,version:1,rounds:[],current:null,pos:0,finished:false,name:entered||"",startedAt:new Date().toISOString(),id:"CE-"+Date.now().toString(36).toUpperCase()+"-"+Math.random().toString(36).slice(2,6).toUpperCase()};newRound(C.next([],pool));show("test");render();}
function current(){let item=state.current.items[state.pos];return [item,byId.get(item.id)];}
function setAudioStatus(text){$("audioStatus").textContent=text;}
function cancelAudio(){token++;busy=false;clearTimeout(timer);if(media){media.onended=media.onerror=null;media.pause();media=null;}if(utterance&&"speechSynthesis" in window){utterance.onend=utterance.onerror=null;window.speechSynthesis.cancel();utterance=null;}}
function speak(text,rate,done,fail,onStart=()=>{}){
 if(!("speechSynthesis" in window)||!("SpeechSynthesisUtterance" in window)){fail();return;}
 const t=token;try{const u=new SpeechSynthesisUtterance(text);utterance=u;u.lang="en-US";u.rate=rate;
 const voices=window.speechSynthesis.getVoices(),voice=voices.find(v=>/^en-US/i.test(v.lang))||voices.find(v=>/^en/i.test(v.lang));if(voice){u.voice=voice;u.lang=voice.lang;}
 const finish=fn=>{if(t!==token)return;clearTimeout(timer);utterance=null;fn();};u.onstart=()=>{if(t===token)onStart();};u.onend=()=>finish(done);u.onerror=()=>finish(fail);
 timer=setTimeout(()=>{if(t===token){window.speechSynthesis.cancel();finish(fail);}},120000);window.speechSynthesis.speak(u);}catch{fail();}
}
function clip(q,done,fail,started){
 cancelAudio();busy=true;const t=token;const finish=fn=>{if(t!==token)return;busy=false;clearTimeout(timer);media=null;fn();};
 let fallingBack=false;const fallback=()=>{if(t!==token||fallingBack)return;fallingBack=true;clearTimeout(timer);if(media){media.onended=media.onerror=null;media.pause();media=null;}speak(q.audio||q.text,({A1:.85,A2:.9,B1:.95})[q.level]||1,()=>finish(done),()=>finish(fail),started);};
 if(!q.audioPath||typeof Audio!=="function"){fallback();return;}
 try{let a=new Audio(q.audioPath);media=a;a.onplaying=()=>{if(t===token){clearTimeout(timer);started();timer=setTimeout(fallback,120000);}};a.onended=()=>finish(done);a.onerror=fallback;timer=setTimeout(fallback,12000);Promise.resolve(a.play()).catch(fallback);}catch{fallback();}
}
function render(){
 if(state.finished){showResult();return;}const [i,q]=current();$("reportQuestion").href="mailto:sayed.social.ems@gmail.com?subject="+encodeURIComponent("Collect English – سؤال "+q.id);const count=state.rounds.length*4+state.pos;
 $("step").textContent="السؤال "+(count+1)+" · المجموعة "+(state.rounds.length+1);$("progressText").textContent=count+" إجابة مكتملة";$("progress").value=count;
 $("skill").textContent=q.skill;$("question").textContent=q.question;$("passage").hidden=!q.passage;$("passage").textContent=q.passage||"";
 const audio=q.skill==="Listening";$("audioBox").hidden=!audio;$("listen").disabled=busy;$("listen").textContent=i.heard?"استمع مرة أخرى":"استمع إلى المقطع";$("skipAudio").disabled=busy;
 if(audio&&!busy)setAudioStatus(i.answer===-1?"تم تخطي هذا السؤال؛ لن يُحسب كخطأ.":i.heard?"يمكنك اختيار الإجابة.":"استمع أولًا. إذا تعذر الاستماع، يمكنك تخطي السؤال.");
 $("choices").replaceChildren(...i.order.map((n,index)=>{const b=document.createElement("button");b.textContent=String.fromCharCode(65+index)+". "+q.options[n];b.className=i.answer===n?"selected":"";b.setAttribute("aria-pressed",String(i.answer===n));b.disabled=audio&&!i.heard||busy;b.onclick=()=>{i.answer=n;save();render();$("choices").children[index].focus();};return b;}));
 $("next").disabled=i.answer===null||busy;$("next").textContent=state.pos===3?"متابعة التقييم":"التالي";
}
$("listen").onclick=()=>{let [i,q]=current();if(busy)return;clip(q,()=>{i.heard=true;if(i.answer===-1)i.answer=null;save();render();},()=>{render();setAudioStatus("تعذر تشغيل المقطع أو النطق الآلي. يمكنك المحاولة مرة أخرى أو تخطيه.");},()=>setAudioStatus("جارٍ تشغيل المقطع…"));if(busy){render();setAudioStatus("جارٍ تحميل الصوت…");}};
$("skipAudio").onclick=()=>{let [i]=current();if(busy)return;i.answer=-1;save();render();};
$("next").onclick=()=>{if(busy||current()[0].answer===null)return;cancelAudio();if(state.pos<3){state.pos++;save();render();$("question").focus();return;}
 state.rounds.push(state.current);const next=C.next(state.rounds,pool);
 if(next){newRound(next);render();$("question").focus();}else{state.current=null;state.finished=true;state.completedAt=new Date().toISOString();save();showResult();}
};
function node(tag,text,cls){let n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;}
function showResult(){
 const r=C.report(state.rounds,pool);show("result");
 const firm=!r.uncertain&&r.assessed>=16,mid=r.level!=="Undetermined"&&r.assessed>=12&&r.skills.Listening.assessed>0;
 $("confidence").textContent="قوة أدلة التقدير: "+(firm?"جيدة":mid?"متوسطة":"محدودة")+" · مؤشر إرشادي يعتمد على عدد الإجابات وتناسق المجموعات والاستماع، وليس نسبة ثقة إحصائية أو معايرة رسمية.";
 $("resultLevel").textContent=r.level==="Undetermined"?"غير حاسم":r.level==="Pre-A1"?"< A1":r.level;
 const date=new Date(state.completedAt);$("reportMeta").textContent=[state.name||"ضيف",r.count+" سؤالًا · "+r.assessed+" مُقيّمًا",Number.isNaN(+date)?"":date.toLocaleDateString("ar-EG"),state.id].filter(Boolean).join(" · ");
 $("reportWarning").textContent=r.uncertain?"النتيجة غير حاسمة بالكامل: بعض الحدود لم تُؤكد أو كانت الإجابات متباينة/ناقصة. يُنصح بمحاولة أخرى أو تقييم المدرس.":"هذا تقدير أولي من عينة قصيرة؛ لا يمثل اختبار CEFR معايرًا أو شهادة معتمدة.";
 $("skillScores").replaceChildren(...C.SKILLS.map(s=>{let v=r.skills[s],box=node("div","","score"),bar=document.createElement("meter");bar.max=Math.max(v.assessed,1);bar.value=v.correct;bar.setAttribute("aria-label",skillsAR[s]);box.append(node("span",skillsAR[s]),bar,node("strong",v.assessed?v.correct+"/"+v.assessed+(v.skipped?" (تخطّى "+v.skipped+")":""):"لم يُقيّم"));return box;}));
 const labels={pass:"اجتاز المجموعة",fail:"لم يجتز المجموعة",mixed:"نتيجة مختلطة"};
 $("bandScores").replaceChildren(...r.bands.filter(b=>b.rounds).map(b=>{const div=node("div","","band");div.append(node("strong",b.level),node("span",b.correct+" / "+b.assessed+" · "+labels[b.decision]));return div;}));
 const feedback=window.StudyPlan?.build(r)||[];
 $("skillFeedback").replaceChildren(...feedback.map(x=>{const box=node("article","","feedback-card");box.append(node("strong",skillsAR[x.skill]),node("p",x.feedback));return box;}));
 $("studyPlan").replaceChildren(...feedback.map(x=>{const box=node("article","","feedback-card");box.append(node("strong",skillsAR[x.skill]),node("p",x.lesson));if(x.skill==="Listening"){const a=node("a","تدرب على القراءة والاستماع");a.href="../";box.append(a);}return box;}));
 window.adaptiveCloud?.refresh();
}
$("cloudSave").onclick=()=>{requestLogin();$("loginStatus").textContent="إذا لم تبدأ خدمة التسجيل، تحقق من الاتصال وأعد تحميل الصفحة.";$("retryLogin").hidden=false;$("retryLogin").onclick=()=>window.location.reload();};
$("homeLogin").onclick=()=>{requestLogin();if(!window.adaptiveCloud){$("loginStatus").textContent="إذا لم تبدأ خدمة التسجيل، تحقق من الاتصال وأعد تحميل الصفحة.";$("retryLogin").hidden=false;$("retryLogin").onclick=()=>window.location.reload();}};
$("start").onclick=start;$("again").onclick=()=>{show("home");refreshHome();};
$("saveExit").onclick=()=>{save();show("home");refreshHome();};
$("studentName").oninput=refreshAccess;$("confirmName").onclick=confirmName;
$("studentName").addEventListener("keydown",e=>{if(e.key==="Enter"&&!$("confirmName").disabled){e.preventDefault();confirmName();}});
$("closeEntry").onclick=closeEntry;$("entryDialog").addEventListener("cancel",e=>{e.preventDefault();closeEntry();});
$("resume").onclick=()=>{if(!visibleAttempt())return;if(state.finished)showResult();else{show("test");render();}};
$("print").onclick=()=>window.print();
$("share").onclick=async()=>{if(!visibleAttempt()||!state.finished)return;const r=C.report(state.rounds,pool);const text="Collect English | تقدير تعليمي غير معتمد: "+(r.level==="Undetermined"?"غير حاسم":r.level)+"\n"+C.SKILLS.map(s=>skillsAR[s]+": "+(r.skills[s].assessed?r.skills[s].correct+"/"+r.skills[s].assessed:"لم يُقيّم")).join(" · ")+"\nhttps://sayedemera83-hash.github.io/listen/english-level/";try{if(navigator.share)await navigator.share({title:"Collect English",text});else if(navigator.clipboard)await navigator.clipboard.writeText(text);else throw Error("clipboard");$("shareStatus").textContent=navigator.share?"":"تم نسخ النتيجة دون بيانات شخصية.";}catch(e){if(e.name!=="AbortError")$("shareStatus").textContent="تعذرت المشاركة؛ يمكنك طباعة التقرير أو حفظ PDF.";}};
window.addEventListener("pagehide",()=>{save();cancelAudio();});
try{const guest=read(GUEST),old=read(KEY);if(C.validState(guest,pool)&&!guest.ownerUid)state=guest;else if(C.validState(old,pool)&&!old.ownerUid){state=old;state.name="";delete state.receipt;save();write(KEY,null);}}catch{}
window.adaptiveBridge={
 refreshAccess,requestLogin,
 snapshot(){return visibleAttempt()&&state.finished?{id:state.id,rounds:state.rounds,ownerUid:state.ownerUid||null,name:state.name,receipt:state.receipt||null}:null;},
 adoptGuest(id,uid){const name=confirmedName(uid);if(!state?.finished||state.id!==id||!name||uid!==activeUid()||state.ownerUid&&state.ownerUid!==uid)return null;
  if(!state.ownerUid){state.ownerUid=uid;state.name=name;save();write(GUEST,null);showResult();}return this.snapshot();},
 claim(id,uid,docId){if(!state?.finished||state.id!==id||!uid||uid!==activeUid()||state.ownerUid!==uid||!hasName(state.name))return null;if(state.receipt&&(state.receipt.uid!==uid||!/^[A-Za-z0-9]{20}$/.test(state.receipt.docId)))return null;state.receipt??={uid,docId,saved:false};save();return state.receipt;},
 saved(id,uid,docId){if(state?.id===id&&state.receipt?.uid===uid&&state.receipt?.docId===docId){state.receipt.saved=true;save();return true;}return false;},
 checkOwner(uid,profileName=""){confirmed=uid&&hasName(profileName)?{uid,name:profileName}:null;
  $("studentName").value=confirmed?.name||"";
  if(state?.ownerUid&&state.ownerUid!==uid){state=null;write(KEY,null);show("home");}
  const old=read(KEY);if(!uid&&old?.ownerUid)write(KEY,null);else if(uid&&old?.ownerUid&&old.ownerUid!==uid)write(KEY,null);
  if(!state&&uid&&confirmed&&C.validState(old,pool)&&old.ownerUid===uid)state=old;
  refreshAccess();}
};
refreshHome();
})();
