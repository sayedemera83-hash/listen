/* The adaptive pilot deliberately keeps all v3 work in this browser. */
(function(){
"use strict";
const C=window.AdaptiveCore,$=id=>document.getElementById(id),pool=C.getPool(QUESTION_BANK,window.ADAPTIVE_EXTRA),byId=new Map(pool.map(q=>[q.id,q]));
const KEY="collectEnglish:adaptive:v3",HISTORY=KEY+":history",skillsAR={Grammar:"القواعد",Vocabulary:"المفردات",Reading:"القراءة",Listening:"الاستماع"};
let state=null,storageOK=true,token=0,media=null,utterance=null,timer=null,busy=false,task=null,taskLevel=null,recording=null,stream=null,recordUrl=null,recognizer=null,recPending=false,taskEpoch=0;
function read(key){try{return JSON.parse(localStorage.getItem(key)||"null");}catch{return null;}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{storageOK=false;$("storageNotice").textContent="التخزين المحلي غير متاح؛ لا يمكن ضمان استكمال المحاولة بعد الإغلاق.";}}
function save(){if(state)write(KEY,state);}
let entryElapsed=false,confirmed=null;
const NAME_SESSION=KEY+":student";
const NAME_LOCAL=KEY+":student:local";
function storeName(value){try{if(value)localStorage.setItem(NAME_LOCAL,JSON.stringify(value));else localStorage.removeItem(NAME_LOCAL);}catch{}try{sessionStorage.removeItem(NAME_SESSION);}catch{}}
function restoreName(uid){try{const v=JSON.parse(localStorage.getItem(NAME_LOCAL)||sessionStorage.getItem(NAME_SESSION)||"null");return uid&&v?.uid===uid&&hasName(v.name)?{uid,name:v.name.trim().slice(0,100)}:null;}catch{return null;}}
function confirmedName(uid){return uid&&confirmed?.uid===uid&&hasName(confirmed.name)?confirmed.name:"";}
function confirmName(){const uid=activeUid(),name=enteredName();if(!uid||!name){refreshAccess();return;}confirmed={uid,name};storeName(confirmed);show("home");refreshAccess();$("start").focus();window.adaptiveCloud?.saveName?.(name);}
function setEntryOpen(open){const dialog=$("entryDialog");if(open&&!dialog.open){if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');}else if(!open&&dialog.open){if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');}}
function show(name){if(name!=="home")setEntryOpen(false);cancelAudio();if(name!=="production"){taskEpoch++;stopRecording();stopRecognition();}["home","test","result","production"].forEach(id=>$(id).hidden=id!==name);window.scrollTo(0,0);}
function activeUid(){return window.adaptiveCloud?.uid()||null;}
function enteredName(){return $("studentName").value.trim().slice(0,100);}
function hasName(value){return typeof value==="string"&&value.trim().length>0&&value.trim().length<=100;}
function ownedAttempt(uid){return !!uid&&C.validState(state,pool)&&state.ownerUid===uid;}
function refreshAccess(){
 const uid=activeUid(),name=enteredName(),registered=window.adaptiveCloud?.profileLoading?.()?"":confirmedName(uid),owned=ownedAttempt(uid),wasName=!$("nameStep").hidden;
 $("loginStep").hidden=!!uid;$("nameStep").hidden=!uid;$("entryDialog").setAttribute("aria-labelledby",uid?"nameTitle":"entryTitle");if(!uid&&wasName)$("studentName").value="";
 $("confirmName").disabled=!uid||!name;
 $("homeActions").hidden=!registered;
 $("homeWelcome").textContent=registered?"أهلًا، "+registered:"";
 $("start").disabled=!registered;
 $("resume").hidden=!owned||!registered;
 $("resume").disabled=!owned||!registered;
 $("resume").textContent=state?.finished?"عرض آخر نتيجة":"استكمال المحاولة";
 $("startAccess").textContent=uid&&!name?"اكتب اسم الطالب ثم اضغط تأكيد الاسم.":"";
 if(!storageOK)$("storageNotice").textContent="التخزين المحلي غير متاح؛ لا يمكن ضمان استكمال المحاولة بعد الإغلاق.";
 if(!uid&&$("home").hidden){save();show("home");}
 const shouldOpen=entryElapsed&&!$("home").hidden&&!registered&&!window.adaptiveCloud?.profileLoading?.(),wasOpen=$("entryDialog").open;setEntryOpen(shouldOpen);if(shouldOpen&&uid&&(!wasOpen||!wasName))$("studentName").focus();
}
function refreshHome(){refreshAccess();}
function newRound(level){
 const used=state.rounds.flatMap(r=>r.items.map(i=>i.id)),old=read(HISTORY),history=Array.isArray(old)?old.filter(id=>byId.has(id)):[];
 const items=C.draw(pool,level,used,history),ids=items.map(i=>i.id);
 write(HISTORY,[...new Set(history.filter(id=>!ids.includes(id))),...ids]);state.current={level,items};state.pos=0;save();
}
function start(){if(window.adaptiveCloud?.profileLoading?.())return;const uid=activeUid(),entered=confirmedName(uid);if(!uid||!entered){refreshAccess();return;}if(ownedAttempt(uid)&&!state.finished&&!confirm("هل تريد بدء محاولة جديدة بدل المحاولة الحالية؟"))return;
 state={ownerUid:uid,version:1,rounds:[],current:null,pos:0,finished:false,name:entered,startedAt:new Date().toISOString(),id:"CE-"+Date.now().toString(36).toUpperCase()+"-"+Math.random().toString(36).slice(2,6).toUpperCase()};newRound(C.next([],pool));show("test");render();}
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
 if(state.finished){showResult();return;}const [i,q]=current();const count=state.rounds.length*4+state.pos;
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
 $("resultLevel").textContent=r.level==="Undetermined"?"غير حاسم":r.level==="Pre-A1"?"< A1":r.level;
 const date=new Date(state.completedAt);$("reportMeta").textContent=[state.name||"طالب",r.count+" سؤالًا · "+r.assessed+" مُقيّمًا",Number.isNaN(+date)?"":date.toLocaleDateString("ar-EG"),state.id].filter(Boolean).join(" · ");
 $("reportWarning").textContent=r.uncertain?"النتيجة غير حاسمة بالكامل: بعض الحدود لم تُؤكد أو كانت الإجابات متباينة/ناقصة. يُنصح بمحاولة أخرى أو تقييم المدرس.":"هذا تقدير أولي من عينة قصيرة؛ لا يمثل اختبار CEFR معايرًا أو شهادة معتمدة.";
 $("skillScores").replaceChildren(...C.SKILLS.map(s=>{let v=r.skills[s],box=node("div","","score"),bar=document.createElement("meter");bar.max=Math.max(v.assessed,1);bar.value=v.correct;bar.setAttribute("aria-label",skillsAR[s]);box.append(node("span",skillsAR[s]),bar,node("strong",v.assessed?v.correct+"/"+v.assessed+(v.skipped?" (+"+v.skipped+" skipped)":""):"لم يُقيّم"));return box;}));
 const labels={pass:"اجتاز المجموعة",fail:"لم يجتز المجموعة",mixed:"نتيجة مختلطة"};
 $("bandScores").replaceChildren(...r.bands.filter(b=>b.rounds).map(b=>{const div=node("div","","band");div.append(node("strong",b.level),node("span",b.correct+" / "+b.assessed+" · "+labels[b.decision]));return div;}));
 window.adaptiveCloud?.refresh();
}
const criteria={speaking:["أجبت عن المطلوب بأمثلة مناسبة","الكلام مفهوم والنطق واضح","ربطت الأفكار وتحدثت باسترسال مناسب","استخدمت مفردات وتراكيب مناسبة للمهمة"],writing:["غطيت المطلوب","نظمت الأفكار وترابطت الجمل","استخدمت مفردات وقواعد مناسبة","راعيت أسلوب المهمة والإملاء والترقيم"]};
function clearRecording(){stopRecording();if(recordUrl){URL.revokeObjectURL(recordUrl);recordUrl=null;}$("recorded").hidden=true;$("recorded").removeAttribute("src");$("saveRecording").hidden=true;$("recordStatus").textContent="";}
function chooseTask(level){taskEpoch++;cancelAudio();stopRecognition();clearRecording();taskLevel=level;const list=(productionVariants[level]||window.ADAPTIVE_TASKS[level]);if(!list?.length)return;
 const previous=task;let alternatives=list.filter(x=>x!==previous);task=alternatives[Math.floor(Math.random()*alternatives.length)]||list[0];
 $("taskLevel").value=level;$("situation").textContent=task.situation;$("writingPrompt").textContent=task.writing+" ("+task.min+"–"+task.max+" words)";
 $("turns").replaceChildren(...task.turns.map(t=>{const d=node("div","","turn"),p=node("p",t),b=node("button","استمع إلى السؤال");p.dir="ltr";b.onclick=()=>clip({text:t,level},()=>{},()=>{$("recordStatus").textContent="النطق الآلي غير متاح. اقرأ السؤال المكتوب.";},()=>{});d.append(p,b);return d;}));
 $("writing").value="";$("transcript").value="";for(const kind of ["speaking","writing"]){$(""+kind+"Rubric").replaceChildren(...criteria[kind].map((x,index)=>{const lb=node("label",x),sel=document.createElement("select");sel.setAttribute("aria-label",x);sel.id=kind+"Rate"+index;for(const [v,label] of [["","اختر"],["0","لم يتحقق"],["1","جزئيًا"],["2","تحقق"]]){let o=node("option",label);o.value=v;sel.append(o);}sel.onchange=()=>rubric(kind);lb.append(sel);return lb;}));rubric(kind);}
 updateMetrics();
}
function rubric(kind){const vals=criteria[kind].map((_,i)=>$(kind+"Rate"+i)?.value||"");$(""+kind+"Score").textContent=vals.some(x=>x==="")?"أكمل المعايير الأربعة للتقييم الذاتي أو تقييم المدرس.":"درجة المعايير: "+vals.reduce((s,x)=>s+Number(x),0)+" / 8. لا تدخل في مستوى الاختبار الموضوعي.";}
function updateMetrics(){
 const w=C.writingFeedback($("writing").value,task?.min||1,task?.max||999),s=C.writingFeedback($("transcript").value,1,9999);
 $("writingMetrics").textContent="الكلمات: "+w.words+" · كلمات مختلفة: "+w.unique+" · جمل تقريبية: "+w.sentences+" · "+(w.target==="within"?"ضمن المدى المقترح":w.target==="short"?"أقل من الطول المقترح":"أطول من المقترح")+(w.words&&!w.ends?" · تأكد من علامة الترقيم في النهاية.":"")+(w.repeated.length?" · راجع التكرار إن كان غير ضروري: "+w.repeated.map(x=>x[0]+" ("+x[1]+")").join("، "):"");
 $("speakingMetrics").textContent=s.words?"الكلمات في النص: "+s.words+" · كلمات مختلفة: "+s.unique+" · راجع الوضوح، النطق والترابط مع المدرس.":"أضف نص الإجابة للحصول على مؤشرات لغوية بسيطة؛ لم يتم تقييم النطق.";
}
function stopRecording(){if(recording&&recording.state!=="inactive"){try{recording.stop();}catch{}}else if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}}
function stopRecognition(){if(recognizer){try{recognizer.stop();}catch{}recognizer=null;}$("stopTranscribe").hidden=true;}
$("record").onclick=async()=>{if(recPending||recording&&recording.state!=="inactive"||recognizer)return;if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){$("recordStatus").textContent="التسجيل غير مدعوم على هذا المتصفح.";return;}cancelAudio();recPending=true;const epoch=taskEpoch;$("record").disabled=true;try{const s=await navigator.mediaDevices.getUserMedia({audio:true});if($("production").hidden||epoch!==taskEpoch){s.getTracks().forEach(t=>t.stop());return;}stream=s;const recorder=new MediaRecorder(s),chunks=[];recording=recorder;recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onstop=()=>{s.getTracks().forEach(t=>t.stop());stream=null;recording=null;$("record").disabled=false;$("stopRecord").disabled=true;if(chunks.length&&!$("production").hidden&&epoch===taskEpoch){if(recordUrl)URL.revokeObjectURL(recordUrl);const type=recorder.mimeType||chunks[0].type||"audio/webm";recordUrl=URL.createObjectURL(new Blob(chunks,{type}));$("recorded").src=recordUrl;$("recorded").hidden=false;$("saveRecording").href=recordUrl;$("saveRecording").download="collect-english-speaking."+(type.includes("mp4")?"m4a":type.includes("ogg")?"ogg":"webm");$("saveRecording").hidden=false;$("recordStatus").textContent="تم حفظ التسجيل مؤقتًا في الصفحة.";} };recorder.start();$("stopRecord").disabled=false;$("recordStatus").textContent="جارٍ التسجيل…";}catch{$("recordStatus").textContent="تعذر التسجيل؛ تحقق من إذن الميكروفون.";}finally{recPending=false;$("record").disabled=!!recording;}};
$("stopRecord").onclick=stopRecording;
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
if(Recognition){$("transcribe").hidden=false;$("transcribe").onclick=()=>{if(recognizer||recording||recPending)return;if(!confirm("ميزة التفريغ اختيارية، وقد يرسل المتصفح الصوت إلى خدمة التعرف الخاصة به. هل تريد استخدامها؟"))return;cancelAudio();try{const r=new Recognition();recognizer=r;r.lang="en-US";r.continuous=true;r.interimResults=false;r.onresult=e=>{if(recognizer!==r)return;for(let j=e.resultIndex;j<e.results.length;j++)if(e.results[j].isFinal)$("transcript").value+=e.results[j][0].transcript+" ";updateMetrics();};r.onerror=()=>{$("recordStatus").textContent="لم يكتمل التفريغ. يمكنك كتابة النص يدويًا.";};r.onend=()=>{if(recognizer===r)recognizer=null;$("stopTranscribe").hidden=true;};r.start();$("stopTranscribe").hidden=false;}catch{recognizer=null;$("recordStatus").textContent="التفريغ غير متاح.";}};
 $("stopTranscribe").onclick=stopRecognition;}
function exportPractice(){const fields={level:taskLevel,prompt:task.writing,writing:$("writing").value,speakingPrompts:task.turns,speakingTranscript:$("transcript").value,writingRubric:criteria.writing.map((x,i)=>[x,$("writingRate"+i).value]),speakingRubric:criteria.speaking.map((x,i)=>[x,$("speakingRate"+i).value]),note:"Educational practice, not certified or automatically graded."};const a=document.createElement("a"),url=URL.createObjectURL(new Blob([JSON.stringify(fields,null,2)],{type:"application/json;charset=utf-8"}));a.href=url;a.download="collect-english-practice.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);}
$("exportPractice").onclick=exportPractice;$("writing").oninput=updateMetrics;$("transcript").oninput=updateMetrics;
$("practice").onclick=()=>{const r=C.report(state.rounds,pool);show("production");chooseTask(C.LEVELS.includes(r.level)?r.level:"A1");};$("taskLevel").onchange=()=>{if(recording||recPending||recognizer){stopRecording();stopRecognition();}$("taskLevel").blur();chooseTask($("taskLevel").value);};$("newTask").onclick=()=>{if(confirm("بدء مهمة أخرى سيزيل الإجابة الحالية من الصفحة. هل تريد المتابعة؟"))chooseTask($("taskLevel").value);};
$("backResult").onclick=showResult;$("start").onclick=start;$("again").onclick=()=>{show("home");refreshHome();};$("saveExit").onclick=()=>{save();show("home");refreshHome();};$("studentName").oninput=refreshAccess;$("confirmName").onclick=confirmName;$("studentName").addEventListener("keydown",e=>{if(e.key==="Enter"&&!$("confirmName").disabled){e.preventDefault();confirmName();}});$("entryDialog").addEventListener("cancel",e=>e.preventDefault());$("resume").onclick=()=>{const uid=activeUid();if(!ownedAttempt(uid)||!confirmedName(uid)){refreshAccess();return;}if(!hasName(state.name)){const name=confirmedName(uid);if(!name){refreshAccess();return;}state.name=name;save();}if(state.finished)showResult();else{show("test");render();}};$("print").onclick=()=>window.print();
window.addEventListener("pagehide",()=>{save();cancelAudio();stopRecording();stopRecognition();});
try{const saved=read(KEY);if(C.validState(saved,pool))state=saved;}catch{}
window.adaptiveBridge={
 refreshAccess,
 studentName(uid){return confirmedName(uid);},
 restoreStudentName(uid,name){if(uid!==activeUid()||!hasName(name)||name.trim().length>100)return false;confirmed={uid,name:name.trim()};storeName(confirmed);$("studentName").value=confirmed.name;refreshAccess();return true;},
 snapshot(){return state?.finished&&state.ownerUid===activeUid()&&!!activeUid()&&hasName(state.name)?{id:state.id,rounds:state.rounds,ownerUid:state.ownerUid,name:state.name,receipt:state.receipt||null}:null;},
 claim(id,uid,docId){if(!state?.finished||state.id!==id||!uid||uid!==activeUid()||state.ownerUid!==uid||!hasName(state.name))return null;if(state.receipt&&(state.receipt.uid!==uid||!/^[A-Za-z0-9]{20}$/.test(state.receipt.docId)))return null;state.ownerUid=uid;state.receipt??={uid,docId,saved:false};save();return state.receipt;},
 saved(id,uid,docId){if(state?.id===id&&state.receipt?.uid===uid&&state.receipt?.docId===docId){state.receipt.saved=true;save();return true;}return false;},
 checkOwner(uid){confirmed=restoreName(uid);if(!confirmed)storeName(null);if(!uid)$("studentName").value="";if(state?.ownerUid&&state.ownerUid!==uid){state=null;write(KEY,null);$("studentName").value="";clearRecording();$("writing").value="";$("transcript").value="";show("home");}else if(uid&&state?.ownerUid===uid&&hasName(state.name)&&!enteredName()){$("studentName").value=state.name;}if(confirmed){storeName(confirmed);$("studentName").value=confirmed.name;}refreshAccess();}
};
refreshHome();
setTimeout(()=>{entryElapsed=true;refreshAccess();},3000);
})();
