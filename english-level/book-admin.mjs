import {connectBook} from './book-access.mjs';
const $=id=>document.getElementById(id), status=t=>$('status').textContent=t;
let api,allowed=false,seq=0;
try{
 api=await connectBook();$('login').disabled=false;
 $('login').onclick=()=>api.signIn().catch(()=>status('تعذر تسجيل الدخول، حاول مرة أخرى.'));
 $('logout').onclick=()=>api.signOut().catch(()=>status('تعذر تسجيل الخروج.'));
 api.watch(async user=>{const ticket=++seq;allowed=false;$('tools').hidden=true;$('logout').hidden=!user;$('login').hidden=!!user;if(!user){status('سجّل الدخول بحساب مدير الموقع.');return;}try{const p=await api.permissions(user);if(ticket!==seq)return;allowed=p.owner;$('tools').hidden=!allowed;status(allowed?'تم التحقق من صلاحية المدير.':'هذا الحساب غير مخوّل لإدارة الكتاب.');}catch{status('تعذر التحقق من الصلاحية.');}});
 $('upload').onclick=async()=>{if(!allowed)return;const file=$('content').files[0];if(!file||file.size>5000000){status('اختر ملف JSON صالحًا.');return;}$('upload').disabled=true;try{const json=JSON.parse(await file.text());if(json.version!==1)throw Error('version');await api.upload(json.units);status('تم استيراد '+json.units.flat().length+' مدخل بنجاح.');}catch{status('تعذر الاستيراد. تأكد من الملف ونشر قواعد Firestore الحديثة.');}finally{$('upload').disabled=false;}};
 async function change(active){if(!allowed)return;const uid=$('uid').value.trim();if(!uid||!confirm(active?'تفعيل الوصول لهذا الحساب بعد تأكيد الشراء؟':'إيقاف الوصول لهذا الحساب؟'))return;try{await api.grant(uid,active);status(active?'تم تفعيل الوصول.':'تم إيقاف الوصول.');}catch{status('تعذر تعديل الصلاحية؛ تحقق من الرمز والقواعد.');}}
 $('grant').onclick=()=>change(true);$('revoke').onclick=()=>change(false);
}catch{status('تعذر تجهيز خدمة تسجيل الدخول. حدّث الصفحة وحاول مجددًا.');}
