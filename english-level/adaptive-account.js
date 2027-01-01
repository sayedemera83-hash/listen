import config,{googleEnabled} from './config.js';
import {makeAdaptiveModel} from './adaptive-model.mjs';
// Rules deployed after isolated V1/V2/V3 security and scoring verification.
const V3_CLOUD_ENABLED=true;
const $=id=>document.getElementById(id),bridge=window.adaptiveBridge,model=makeAdaptiveModel({bank:QUESTION_BANK,extra:window.ADAPTIVE_EXTRA,core:window.AdaptiveCore});
let user=null,ready=false,busy=false,auth,session=0,notice='',profilePending=true,saveName=()=>{};
function profileNotice(message){const el=$('profileSyncStatus');if(el)el.textContent=message;}
const validName=name=>typeof name==='string'&&name.trim().length>0&&name.trim().length<=100;
function bounded(p,ms=7000){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),ms);})]).finally(()=>clearTimeout(timer));}
function status(s){$("cloudSaveStatus").textContent=s;}
function refresh(){
 if(!V3_CLOUD_ENABLED){bridge.refreshAccess?.();$("cloudLogin").hidden=true;$("cloudLogout").hidden=true;$("cloudProfile").hidden=true;$("cloudSave").hidden=true;$("cloudIdentity").textContent='تسجيل الدخول مطلوب';status('النتيجة محفوظة على هذا الجهاز. حفظ نتائج الاختبار التكيفي في الحساب قيد التحقق.');return;}
 $("cloudSave").hidden=false;
 const result=bridge.snapshot(),mine=!!(result?.receipt&&user&&result.receipt.uid===user.uid);
 $("cloudLogin").disabled=!ready;$("cloudLogin").hidden=!!user;$("cloudLogout").hidden=!user;$("cloudProfile").hidden=!user;window.displaySettings?.setSignedIn(!!user);
 $("cloudIdentity").textContent=user?user.name||'تم تسجيل الدخول':notice||'لم يتم تسجيل الدخول';
 if($("loginStatus"))$("loginStatus").textContent=user?'':notice||(!ready?'جارٍ تجهيز تسجيل الدخول…':'');
 bridge.refreshAccess?.();
 $("cloudSave").disabled=!ready||busy||!user||!result||mine&&result.receipt.saved||result.ownerUid!==user?.uid;
 if(busy)return;
 if(!result)return;
 if(mine&&result.receipt.saved)status('تم حفظ النتيجة في حسابك. ستجدها في الملف الشخصي.');
 else if(!ready)status('خدمة الحسابات غير متاحة الآن؛ النتيجة محفوظة على جهازك.');
 else if(!user)status('سجّل الدخول بحساب Google، ثم احفظ نتيجتك.');
 else status('اضغط حفظ لإرسال اسم الطالب الذي كتبته وبيانات الحساب الموثّقة وإجابات الاختبار الموضوعي إلى Firestore.');
}
window.adaptiveCloud={uid:()=>user?.uid||null,refresh,profileLoading:()=>profilePending,saveName:name=>saveName(name)};
async function connect(){
 const [I,A,F]=await Promise.all(['app','auth','firestore'].map(x=>import('./vendor/firebase-'+x+'.js')));
 const firebase=I.initializeApp(config),db=F.getFirestore(firebase);
 auth=A.initializeAuth?A.initializeAuth(firebase,{persistence:[A.indexedDBLocalPersistence,A.browserLocalPersistence,A.browserSessionPersistence,A.inMemoryPersistence].filter(Boolean),popupRedirectResolver:A.browserPopupRedirectResolver}):A.getAuth(firebase);
 if(!A.initializeAuth)await A.setPersistence(auth,A.browserLocalPersistence||A.browserSessionPersistence);
 const coll=F.collection(db,'placementAttempts'),profiles=F.collection(db,'studentProfiles');
 const profileRef=uid=>F.doc(profiles,uid);
 async function syncName(name,mine=user,ticket=session){
  if(!mine||!validName(name))return;
  profileNotice('جارٍ مزامنة اسم الطالب…');
  try{
   const ref=profileRef(mine.uid),existing=await bounded(F.getDocFromServer(ref));
   if(ticket!==session)return;
   if(existing.exists()){
    const saved=existing.data().studentName;if(!validName(saved))throw Error('invalid profile');bridge.restoreStudentName?.(mine.uid,saved);
   }else{
    try{await bounded(F.setDoc(ref,{studentName:name.trim(),createdAt:F.serverTimestamp()}));}
    catch(error){const check=await bounded(F.getDocFromServer(ref));if(!check.exists()||!validName(check.data().studentName))throw error;if(ticket===session)bridge.restoreStudentName?.(mine.uid,check.data().studentName);}
   }
   if(ticket===session)profileNotice('تم حفظ اسم الطالب في حسابك.');
  }catch{if(ticket===session)profileNotice('تم حفظ الاسم على هذا الجهاز؛ ستُعاد محاولة مزامنته عند الدخول مرة أخرى.');}
 }
 saveName=name=>syncName(name);

 A.onAuthStateChanged(auth,async account=>{
  const ticket=++session;ready=false;profilePending=true;user=null;busy=false;profileNotice('');refresh();
  if(!account){ready=true;profilePending=false;notice='';bridge.checkOwner(null);refresh();return;}
  try{const {claims}=await account.getIdTokenResult();if(ticket!==session)return;
   if(claims.email_verified!==true||claims.firebase?.sign_in_provider!=='google.com')throw Error('unverified');
   user={uid:account.uid,email:claims.email,name:claims.name||''};notice='';bridge.checkOwner(user.uid);refresh();
   const mine=user;
   try{
    const existing=await bounded(F.getDocFromServer(profileRef(mine.uid)));if(ticket!==session)return;
    if(existing.exists()&&validName(existing.data().studentName)){bridge.restoreStudentName?.(mine.uid,existing.data().studentName);}
    else if(!existing.exists()){
     let name=bridge.studentName?.(mine.uid);
     if(!validName(name)&&F.getDocsFromServer){const history=await bounded(F.getDocsFromServer(F.query(coll,F.where('uid','==',mine.uid),F.orderBy('at','desc'),F.limit(50))));if(ticket!==session)return;name=history.docs.map(d=>d.data()).find(d=>d.v===3&&validName(d.studentName))?.studentName;}
     if(validName(name)){bridge.restoreStudentName?.(mine.uid,name);void syncName(name,mine,ticket);}
    }
   }catch{if(ticket===session)profileNotice('تعذّر استرجاع الاسم من الحساب الآن؛ يمكنك المتابعة بالاسم الموجود على الجهاز.');}
   if(ticket!==session)return;ready=true;profilePending=false;refresh();
  }catch{if(ticket!==session)return;profilePending=false;notice='تعذّر التحقق من حساب Google.';await A.signOut(auth).catch(()=>{});ready=true;refresh();}
 });
 $("cloudLogin").onclick=async()=>{
  if(!ready||user)return;
  try{const provider=new A.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});await A.signInWithPopup(auth,provider);}
  catch{notice='لم يكتمل تسجيل الدخول. سجّل الدخول للمتابعة.';refresh();}
 };
 $("cloudLogout").onclick=async()=>{try{await A.signOut(auth);}catch{notice='تعذّر تسجيل الخروج؛ حاول مرة أخرى.';refresh();}};
 $("cloudSave").onclick=async()=>{
  const snapshot=bridge.snapshot(),mine=user,ticket=session;if(!ready||busy||!snapshot||!mine||snapshot.ownerUid!==mine.uid||typeof snapshot.name!=='string'||!snapshot.name.trim()||snapshot.name.trim().length>100)return;
  let receipt,answers;
  try{answers=model.pack(snapshot.rounds);receipt=bridge.claim(snapshot.id,mine.uid,F.doc(coll).id);if(!receipt||receipt.saved)return;}
  catch{status('هذه المحاولة غير مكتملة أو غير متوافقة مع الإصدار الحالي.');return;}
  busy=true;refresh();status('جارٍ حفظ النتيجة…');
  const ref=F.doc(coll,receipt.docId),payload={uid:mine.uid,email:mine.email,name:mine.name,studentName:snapshot.name.trim(),at:F.serverTimestamp(),v:3,answers};
  try{
   try{await F.setDoc(ref,payload);}
   catch(error){const existing=await F.getDocFromServer(ref).catch(()=>null);if(!existing?.exists()||existing.data().uid!==mine.uid||existing.data().v!==3||(existing.data().studentName!==undefined&&existing.data().studentName!==payload.studentName)||JSON.stringify(existing.data().answers)!==JSON.stringify(answers))throw error;}
   bridge.saved(snapshot.id,mine.uid,receipt.docId);
   if(ticket===session&&bridge.snapshot()?.id===snapshot.id)status('تم حفظ النتيجة في حسابك.');
  }catch(error){if(ticket===session&&bridge.snapshot()?.id===snapshot.id)status(error?.code==='permission-denied'?'لم تسمح خدمة الحسابات بحفظ النتيجة. النتيجة ما زالت على جهازك.':'تعذّر الحفظ. تأكد من الاتصال ثم أعد المحاولة.');}
  finally{if(ticket===session){busy=false;const message=$("cloudSaveStatus").textContent;refresh();if(!bridge.snapshot()?.receipt?.saved&&bridge.snapshot()?.id===snapshot.id)status(message);}}
 };
}
if(!V3_CLOUD_ENABLED){profilePending=false;refresh();}
else if(googleEnabled&&config)connect().catch(()=>{profilePending=false;notice='خدمة Google غير متاحة حاليًا. يرجى إعادة المحاولة.';refresh();});
else{profilePending=false;refresh();}
