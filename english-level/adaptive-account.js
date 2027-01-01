import config,{googleEnabled} from './config.js';
import {makeAdaptiveModel} from './adaptive-model.mjs';
// Rules deployed after isolated V1/V2/V3 security and scoring verification.
const V3_CLOUD_ENABLED=true;
const $=id=>document.getElementById(id),bridge=window.adaptiveBridge,model=makeAdaptiveModel({bank:QUESTION_BANK,extra:window.ADAPTIVE_EXTRA,core:window.AdaptiveCore});
let user=null,ready=false,busy=false,auth,session=0,notice='';
function status(s){$("cloudSaveStatus").textContent=s;}
function refresh(){
 bridge.refreshAccess?.();
 if(!V3_CLOUD_ENABLED){$("cloudLogin").hidden=true;$("cloudLogout").hidden=true;$("cloudProfile").hidden=true;$("cloudSave").hidden=true;$("cloudIdentity").textContent='تسجيل الدخول مطلوب';status('النتيجة محفوظة على هذا الجهاز. حفظ نتائج الاختبار التكيفي في الحساب قيد التحقق.');return;}
 $("cloudSave").hidden=false;
 const result=bridge.snapshot(),mine=!!(result?.receipt&&user&&result.receipt.uid===user.uid);
 $("cloudLogin").disabled=!ready;$("cloudLogin").hidden=!!user;$("cloudLogout").hidden=!user;$("cloudProfile").hidden=!user;
 $("cloudIdentity").textContent=user?user.name||'تم تسجيل الدخول':notice||'لم يتم تسجيل الدخول';
 $("cloudSave").disabled=!ready||busy||!user||!result||mine&&result.receipt.saved||result.ownerUid!==user?.uid;
 if(busy)return;
 if(!result)return;
 if(mine&&result.receipt.saved)status('تم حفظ النتيجة في حسابك. ستجدها في الملف الشخصي.');
 else if(!ready)status('خدمة الحسابات غير متاحة الآن؛ النتيجة محفوظة على جهازك.');
 else if(!user)status('سجّل الدخول بحساب Google، ثم احفظ نتيجتك.');
 else status('اضغط حفظ لإرسال اسم الطالب الذي كتبته وبيانات الحساب الموثّقة وإجابات الاختبار الموضوعي إلى Firestore.');
}
window.adaptiveCloud={uid:()=>user?.uid||null,refresh};
async function connect(){
 const [I,A,F]=await Promise.all(['app','auth','firestore'].map(x=>import('./vendor/firebase-'+x+'.js')));
 const firebase=I.initializeApp(config),db=F.getFirestore(firebase);
 auth=A.initializeAuth?A.initializeAuth(firebase,{persistence:[A.browserSessionPersistence,A.inMemoryPersistence],popupRedirectResolver:A.browserPopupRedirectResolver}):A.getAuth(firebase);
 if(!A.initializeAuth)await A.setPersistence(auth,A.browserSessionPersistence);
 const coll=F.collection(db,'placementAttempts');
 A.onAuthStateChanged(auth,async account=>{
  const ticket=++session;ready=false;user=null;busy=false;refresh();
  if(!account){ready=true;notice='';bridge.checkOwner(null);refresh();return;}
  try{const {claims}=await account.getIdTokenResult();if(ticket!==session)return;
   if(claims.email_verified!==true||claims.firebase?.sign_in_provider!=='google.com')throw Error('unverified');
   user={uid:account.uid,email:claims.email,name:claims.name||''};ready=true;notice='';bridge.checkOwner(user.uid);refresh();
  }catch{if(ticket!==session)return;notice='تعذّر التحقق من حساب Google.';await A.signOut(auth).catch(()=>{});ready=true;refresh();}
 });
 $("cloudLogin").onclick=async()=>{
  if(!ready||user||!confirm('سجّل الدخول بحساب Google لحفظ نتائج الاختبار عند الضغط على حفظ. سيتم حفظ اسم الطالب الذي تكتبه، وبيانات حساب Google الموثّقة، والإجابات ووقت الحفظ. يمكن لك ومدير الموقع الاطلاع عليها. لا تُرسل التسجيلات الصوتية أو الكتابة. هل توافق؟'))return;
  try{const provider=new A.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});await A.signInWithPopup(auth,provider);}
  catch{notice='لم يكتمل تسجيل الدخول. سجّل الدخول للمتابعة.';refresh();}
 };
 $("cloudLogout").onclick=async()=>{if(!confirm('تسجيل الخروج سيزيل المحاولة المرتبطة بهذا الحساب من هذا المتصفح. النتائج المحفوظة في حسابك ستظل موجودة.'))return;try{await A.signOut(auth);}catch{notice='تعذّر تسجيل الخروج؛ حاول مرة أخرى.';refresh();}};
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
