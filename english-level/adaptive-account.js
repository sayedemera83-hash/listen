import {profileStore,clearProfile,cacheProfile,cleanName,bounded} from './profile-store.mjs';
import config,{googleEnabled} from './config.js';
import {makeAdaptiveModel} from './adaptive-model.mjs';
// Rules deployed after isolated V1/V2/V3 security and scoring verification.
const V3_CLOUD_ENABLED=true;
const $=id=>document.getElementById(id),bridge=window.adaptiveBridge,model=makeAdaptiveModel({bank:QUESTION_BANK,extra:window.ADAPTIVE_EXTRA,core:window.AdaptiveCore});
let user=null,ready=false,busy=false,auth,session=0,notice='',profiles;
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
window.adaptiveCloud={uid:()=>user?.uid||null,refresh,async saveName(name){
 const mine=user,ticket=session;if(!mine||!ready)throw Error('not signed in');
 name=cleanName(name);if(!name)throw Error('invalid name');
 try{const saved=await bounded(profiles.save(mine,name));if(ticket!==session||user?.uid!==mine.uid)throw Error('account changed');return saved;}
 catch(e){if(ticket!==session||user?.uid!==mine.uid)throw e;cacheProfile(mine.uid,name);$("storageNotice").textContent='تم حفظ الاسم على جهازك فقط؛ تعذّرت المزامنة مع Firebase. حاول مجددًا من ملفك الشخصي.';return name;}
}};
async function connect(){
 const [I,A,F]=await Promise.all(['app','auth','firestore'].map(x=>import('./vendor/firebase-'+x+'.js')));
 const firebase=I.initializeApp(config),db=F.getFirestore(firebase);
 auth=A.initializeAuth?A.initializeAuth(firebase,{persistence:[A.browserLocalPersistence,A.inMemoryPersistence],popupRedirectResolver:A.browserPopupRedirectResolver}):A.getAuth(firebase);
 if(!A.initializeAuth)await A.setPersistence(auth,A.browserLocalPersistence);
 const coll=F.collection(db,'placementAttempts');profiles=profileStore(F,db,auth);
 A.onAuthStateChanged(auth,async account=>{
  const ticket=++session;ready=false;user=null;busy=false;refresh();
  if(!account){clearProfile();ready=true;notice='';bridge.checkOwner(null);refresh();return;}
  try{const {claims}=await account.getIdTokenResult();if(ticket!==session)return;
   if(claims.email_verified!==true||claims.firebase?.sign_in_provider!=='google.com')throw Error('unverified');
   const verified={uid:account.uid,email:claims.email,name:claims.name||''};const profile=await profiles.restore(verified);if(ticket!==session)return;user=verified;ready=true;notice='';bridge.checkOwner(user.uid,profile.name);refresh();if(!profile.synced)$('storageNotice').textContent='تعذرت مزامنة الملف الشخصي حاليًا؛ يمكنك المتابعة بالاسم المحفوظ على جهازك.';
  }catch{if(ticket!==session)return;notice='تعذّر التحقق من حساب Google.';await A.signOut(auth).catch(()=>{});ready=true;refresh();}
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
if(!V3_CLOUD_ENABLED)refresh();
else if(googleEnabled&&config)connect().catch(()=>{notice='خدمة Google غير متاحة حاليًا. يرجى إعادة المحاولة.';refresh();});

