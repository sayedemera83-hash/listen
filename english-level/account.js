import config,{googleEnabled} from './config.js';
import {makeModel} from './model.mjs';
const el=id=>document.getElementById(id), app=window.testBridge;
const text=(id,msg)=>{el(id).textContent=msg;el(id).hidden=!msg};
const node=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;return n};
const notice=msg=>text('notice',msg);
async function connect(){
 const cdn='https://www.gstatic.com/firebasejs/13.5.1/';
 const [{initializeApp},A,F]=await Promise.all(['app','auth','firestore'].map(x=>import(cdn+'firebase-'+x+'.js')));
 const service=initializeApp(config),auth=A.getAuth(service),db=F.getFirestore(service);
 await A.setPersistence(auth,A.browserSessionPersistence);
 const attempts=F.collection(db,'placementAttempts'),owner=F.doc(db,'placementConfig','owner'),wording=F.doc(db,'placementConfig','wording');
 const model=makeModel(app), originals=app.bank.map(q=>({...q}));
 let authReady=false,user=null,admin=false,session=0,attempt=null,source='home',all=false,rows=[],cursor=null,queryId=0;
 function nav(){
  el('access').hidden=!['home','result','records'].includes(app.current());
  el('enter').hidden=!!user||app.current()!=='home';
  el('leave').hidden=!user;
  el('historyBtn').hidden=!user||app.current()==='records'&&!all;
  el('adminBtn').hidden=!admin||app.current()==='records'&&all;
 }
 function clean(){
  rows=[];cursor=null;queryId++;el('searchStudent').value='';
  for(const id of ['stats','entries','columns','distribution','accountEmail','recordsNote'])el(id).replaceChildren();
  for(const id of ['adminTools','editor','loadMore'])el(id).hidden=true;
 }
 function applyEdits(edits){
  app.bank.forEach((q,i)=>{
   const change=edits[q.id];
   for(const key of ['question','explanation'])q[key]=typeof change?.[key]==='string'&&change[key].trim()?change[key]:originals[i][key];
  });
 }
 F.getDocFromServer(wording).then(doc=>applyEdits(doc.data()||{})).catch(()=>notice('تعذّر تحديث صياغة الأسئلة. يمكنك استخدام النسخة المدمجة.'));
 A.onAuthStateChanged(auth,async account=>{
  authReady=false;const ticket=++session;clean();admin=false;attempt=null;user=null;all=false;
  if(app.current()==='records')app.show('home');
  text('saved','');el('retrySave').hidden=true;nav();
  if(!account){authReady=true;return;}
  try{
   const {claims}=await account.getIdTokenResult();
   if(ticket!==session)return;
   if(!claims.email_verified||claims.firebase.sign_in_provider!=='google.com')throw Error('provider');
   user={uid:account.uid,name:claims.name||'',email:claims.email};authReady=true;
   notice('تم تسجيل الدخول. ستُحفظ المحاولات الجديدة في حسابك.');nav();
   try{const d=await F.getDocFromServer(owner);if(ticket===session)admin=d.data()?.email===claims.email}
   catch(e){if(ticket===session&&e.code!=='permission-denied')notice('تعذّر التحقق من صلاحية الإدارة. أعد تحميل الصفحة.')}
   if(ticket===session)nav();
  }catch(e){if(ticket===session){notice('تعذّر التحقق من الحساب. سجّل الدخول مجددًا.');await A.signOut(auth)}}
 });
 el('enter').onclick=()=>el('privacy').showModal();
 el('cancelLogin').onclick=()=>el('privacy').close();
 el('consent').onclick=async()=>{
  el('privacy').close();const provider=new A.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});
  try{await A.signInWithPopup(auth,provider)}catch(e){notice('لم يكتمل تسجيل الدخول. اسمح بفتح نافذة Google أو تابع كضيف.')}
 };
 el('leave').onclick=async()=>{try{await A.signOut(auth);location.reload()}catch(e){notice('تعذّر تسجيل الخروج. أغلق الصفحة وحاول مجددًا.')}};
 async function save(){
  const a=attempt;if(!a||a.busy||a.done||a.session!==session||!user)return;
  a.busy=true;el('retrySave').hidden=true;text('saved','جارٍ حفظ المحاولة…');
  try{
   a.answers??=model.pack(app.capture());
   await F.setDoc(a.doc,{...user,at:F.serverTimestamp(),v:2,answers:a.answers});
   a.done=true;if(a===attempt)text('saved','حُفظت النتيجة في محاولاتك.');
  }catch(e){if(a===attempt){text('saved','تعذّر تأكيد الحفظ. تحقق من الاتصال ثم أعد المحاولة.');el('retrySave').hidden=false}}
  finally{a.busy=false}
 }
 el('retrySave').onclick=save;
 window.placementAccount={
  async reserve(){
   if(!authReady)throw Error('Authentication pending');
   if(!user)return app.localDraw();
   const uid=user.uid,ticket=session,ref=F.doc(db,'placementHistory',uid);
   const ids=await F.runTransaction(db,async tx=>{
    const snap=await tx.get(ref),previous=snap.data()?.ids;
    const draw=window.placementPolicy.select(app.bank,app.levels,app.skills,Array.isArray(previous)?previous:[]);
    tx.set(ref,{ids:draw.history,updatedAt:F.serverTimestamp()});
    return draw.ids;
   });
   if(ticket!==session||user?.uid!==uid)throw Error('Account changed');
   return ids;
  },
  screen(name){nav();if(name!=='records')clean()},
  begin(){attempt=user?{session,doc:F.doc(attempts)}:null;text('saved','');el('retrySave').hidden=true;notice('')},
  finish(){if(attempt)save();else text('saved','محاولة ضيف لم تُحفظ على السحابة. سجّل الدخول من الرئيسية قبل بدء المحاولة التالية لحفظها.')}
 };
 const headers=['التاريخ','المستوى','الدرجة','النسبة','القواعد / 10','المفردات / 10','القراءة / 10','الاستماع / 10'];
 const labels=()=>all?['الاسم','البريد',...headers]:headers;
 function filtered(){const s=el('searchStudent').value.toLowerCase().trim();return rows.filter(r=>!all||!s||(r.name+' '+r.email).toLowerCase().includes(s))}
 function cells(r){return [...(all?[r.name,r.email]:[]),r.at.toDate().toLocaleString('ar-EG'),r.level==='Inconsistent'?'غير متسقة':r.level,r.total+' / '+r.max,r.percent+'%',...r.sub]}
 function renderRows(){
  const display=filtered(),latest=display[0], earlier=display.slice(1).find(r=>r.max===latest.max);
  const delta=earlier?latest.percent-earlier.percent:null;
  const stats=all?[['عدد الطلاب',new Set(display.map(r=>r.uid)).size],['المحاولات',display.length],['متوسط النسب',display.length?Math.round(display.reduce((n,r)=>n+r.percent,0)/display.length)+'%':'—']]:
  [['المحاولات',display.length],['آخر مستوى',latest?.level==='Inconsistent'?'غير متسقة':latest?.level||'—'],['التغيّر عن المحاولة المماثلة السابقة',delta===null?'—':(delta>0?'+':'')+delta+' نقطة مئوية']];
  el('stats').replaceChildren(...stats.map(([name,value])=>{const card=node('div','');card.className='panel fact';const b=node('strong',value);b.dir='auto';card.append(b,node('span',name));return card}));
  el('distribution').replaceChildren(...(all?['Pre-A1',...app.levels,'Inconsistent'].map(l=>{const n=node('span',l+' · '+display.filter(r=>r.level===l).length);n.className='pill';n.dir='ltr';return n}):[]));
  const header=node('tr','');header.append(...labels().map(s=>node('th',s)));el('columns').replaceChildren(header);
  el('entries').replaceChildren(...display.map(r=>{const tr=node('tr','');tr.append(...cells(r).map(s=>{const td=node('td',s);td.dir='auto';return td}));return tr}));
  el('downloadResults').disabled=!display.length;
  text('recordsNote',(display.length?'النتائج المعروضة '+display.length+' من '+rows.length+' محاولة محمّلة. ':'لا توجد نتائج مطابقة حاليًا. ')+(cursor?'حمّل المزيد لتوسيع البحث والإحصائيات. ':'')+'الدرجات تقديرية، والشرطة تعني تخطّي الاستماع. المحادثة والكتابة منفصلتان.');
 }
 async function loadPage(){
  if(!user||all&&!admin)return;
  const ticket=++queryId;el('loadMore').hidden=true;text('recordsNote','جارٍ تحميل المحاولات…');
  try{
   const q=F.query(attempts,...(all?[]:[F.where('uid','==',user.uid)]),F.orderBy('at','desc'),...(cursor?[F.startAfter(cursor)]:[]),F.limit(50));
   const page=await F.getDocsFromServer(q);if(ticket!==queryId)return;
   const next=page.docs.flatMap(d=>{const r=d.data();try{return [{...r,...model.score(r.answers,r.v??1)}]}catch(e){console.warn('Invalid attempt record',d.id);return []}});
   rows.push(...next);cursor=page.size===50?page.docs.at(-1):null;el('loadMore').hidden=!cursor;el('loadMore').textContent='عرض محاولات أقدم';renderRows();
  }catch(e){if(ticket===queryId){text('recordsNote','تعذّر تحميل المحاولات. تحقق من اتصالك والصلاحيات.');el('loadMore').hidden=false;el('loadMore').textContent='إعادة المحاولة'}}
 }
 function openDashboard(mode){
  if(!user||mode&&!admin)return;
  if(app.current()!=='records')source=app.current();
  clean();all=mode;app.show('records');notice('');
  el('dashboardTitle').textContent=all?'لوحة المدير':'محاولاتي';el('accountEmail').textContent=user.email;
  el('adminTools').hidden=!all;el('dashboardTitle').focus();loadPage();
 }
 el('adminBtn').onclick=()=>openDashboard(true);el('historyBtn').onclick=()=>openDashboard(false);
 el('closeRecords').onclick=()=>{all=false;app.show(source)};el('loadMore').onclick=loadPage;el('searchStudent').oninput=renderRows;
 el('downloadResults').onclick=async()=>{
  const ticket=session;const {download}=await import('./excel.js');
  if(admin&&all&&session===ticket&&app.current()==='records')download([labels(),...filtered().map(cells)]);
 };
 function preview(){
  const q=app.bank[+el('pick').value];el('wording').value=q.question;el('explain').value=q.explanation;
  el('answerPreview').textContent=[q.passage||q.audio||'',...q.options.map((o,i)=>(i===q.answer?'✓ ':'')+o)].filter(Boolean).join(' · ');
 }
 el('manage').onclick=()=>{
  if(!admin||!all)return;el('editor').hidden=!el('editor').hidden;
  el('pick').replaceChildren(...app.bank.map((q,i)=>new Option(q.level+' / '+q.skill+' / '+q.question,i)));preview();
 };
 el('pick').onchange=preview;
 async function edit(reset){
  if(!admin||!all)return;
  const q=app.bank[+el('pick').value],question=el('wording').value.trim(),explanation=el('explain').value.trim();
  if(!reset&&(!question||!explanation))return notice('اكتب السؤال وشرح الإجابة أولًا.');
  if(!confirm('تأكيد نشر التعديل لكل الطلاب؟'))return;
  const ticket=session;
  try{
   await F.setDoc(wording,{[q.id]:reset?F.deleteField():{question,explanation}},{merge:true});
   const d=await F.getDocFromServer(wording);if(ticket!==session)return;
   applyEdits(d.data()||{});preview();notice('تم تحديث بنك الأسئلة.');
  }catch(e){if(ticket===session)notice('تعذّر تأكيد التعديل. أعد تحميل الصفحة للتحقق.')}
 }
 el('publishEdit').onclick=()=>edit(false);el('restoreQuestion').onclick=()=>edit(true);
}
if(config&&googleEnabled)connect().catch(()=>notice('خدمة الحسابات غير متاحة الآن. يمكنك متابعة الاختبار كضيف.'));
