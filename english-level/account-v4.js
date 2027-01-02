import {profileStore,clearProfile,cleanName,bounded} from './profile-store.mjs';
import config,{googleEnabled} from './config.js';
import {makeModel} from './model-v2.mjs';
import {makeAdaptiveModel} from './adaptive-model.mjs';
import {renderProfile,getLabels,formatDate} from './profile.mjs';
import {resultStudentName} from './result-name.mjs';
import {itemAnalysis,skillAnalysis} from './analytics.mjs';
const el=id=>document.getElementById(id),app=window.testBridge;
const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
const notice=msg=>{el('notice').textContent=msg;el('notice').hidden=!msg};
let profiles,profileRows=[],profileCursor=null,profileRequest=0;
let user=null,admin=false,all=false,lang='ar',rows=[],cursor=null,more=false,source='home',session=0,queryId=0,attempt=null,authReady=false;
function nav(){
 el('access').hidden=!['home','result','records'].includes(app.current());
 const google=!!user;
 el('enter').hidden=google||!['home','result'].includes(app.current());
 el('leave').hidden=!user;window.displaySettings?.setSignedIn(!!user);
 el('historyBtn').hidden=!google||app.current()==='records'&&!all;
 el('adminBtn').hidden=!admin||app.current()==='records'&&all;
 el('guestInvitation').hidden=google||app.current()!=='result';
}
function clean(){
 rows=[];cursor=null;more=false;queryId++;profileRows=[];profileCursor=null;profileRequest++;el('registeredStudents').hidden=true;el('registeredEntries').replaceChildren();el('registeredStatus').textContent='';el('moreProfiles').hidden=true;el('profileEditor').hidden=true;el('profileName').value='';el('profileSaveStatus').textContent='';el('searchStudent').value='';for(const id of ['filterLevel','filterVersion','filterFrom','filterTo'])el(id).value='';
 for(const id of ['stats','entries','columns','distribution','accountEmail','recordsNote','profileContent'])el(id).replaceChildren();
 for(const id of ['adminTools','editor','loadMore','profileContent','profileHistoryTitle','profileLanguage'])el(id).hidden=true;
 el('downloadResults').disabled=true;el('adminInsights').hidden=true;el('adminSkillStats').replaceChildren();el('adminItemStats').replaceChildren();
}
function clearPrivate(){attempt=null;clean();app.clear();notice('');}
const headersAR=['التاريخ','المستوى','الدرجة','النسبة الوصفية','القواعد','المفردات','القراءة','الاستماع','الإصدار','ملاحظة'];
const headersEN=['Date','Level','Score','Descriptive percentage','Grammar','Vocabulary','Reading','Listening','Version','Note'];
const labels=()=>all?['اسم الطالب','البريد',...headersAR]:lang==='en'?headersEN:headersAR;
function visibleRows(){const s=el('searchStudent').value.toLowerCase().trim(),level=el('filterLevel').value,version=el('filterVersion').value,from=el('filterFrom').value,to=el('filterTo').value;return rows.filter(r=>{if(!all)return r.uid===user?.uid;const t=r.at?.toMillis?.()??0;return (!s||(r.name+' '+r.email).toLowerCase().includes(s))&&(!level||r.level===level)&&(!version||(version==='classic'?r.v!==3:r.v===3))&&(!from||t>=new Date(from+'T00:00:00').getTime())&&(!to||t<new Date(to+'T00:00:00').getTime()+86400000);});}
function cells(r){return [...(all?[r.name,r.email]:[]),formatDate(r.at,!all?lang:'ar'),r.level,r.total+' / '+r.max,r.percent+'%',...r.sub.map((n,i)=>Number.isFinite(n)?n+'/'+(r.subMax?.[i]??10):'—'),r.v,[r.inconsistent?(!all&&lang==='en'?'Your answers are inconsistent':'إجاباتك غير متسقة'):'',r.skipListening?(!all&&lang==='en'?'Listening not assessed':'الاستماع لم يُقيَّم'):'',r.partialListening?(!all&&lang==='en'?'Some listening skipped':'استماع جزئي'):'',r.adaptive?(!all&&lang==='en'?'Adaptive pilot':'اختبار تكيفي تجريبي'):''].filter(Boolean).join(' · ')];}
function renderRows(){
 const display=visibleRows(),L=getLabels(lang);
 if(!all){
  renderProfile(el('profileContent'),{user:{name:user.profileName||user.displayName||'',email:user.email||'',photoURL:user.photoURL||null},rows:display,lang});el('profileContent').hidden=false;el('profileEditor').hidden=false;el('profileHistoryTitle').hidden=false;el('profileHistoryTitle').textContent=L.history;el('profileLanguage').hidden=false;el('profileLanguage').textContent=L.language;el('dashboardTitle').textContent=L.profile;el('closeRecords').textContent=L.back;
 }
 el('stats').hidden=!all;el('stats').replaceChildren(...(all?[['الطلاب المعروضون',new Set(display.map(r=>r.uid)).size],['المحاولات المعروضة',display.length],['الاختبارات التكيفية',display.filter(r=>r.v===3).length]]:[]).map(([label,value])=>{const c=node('div','');c.className='panel fact';c.append(node('strong',value),node('span',label));return c}));
 el('distribution').replaceChildren(...(all?['Pre-A1',...app.levels,'C1','C2','Undetermined'].map(l=>{const n=node('span',l+' · '+display.filter(r=>r.level===l).length);n.className='pill';return n}):[]));
 el('adminInsights').hidden=!all;
 if(all){
  const skills=skillAnalysis(display.filter(r=>r.v===3));el('adminSkillStats').replaceChildren(node('h4','الأداء التكيفي حسب المهارة'),...skills.map(x=>{const d=node('div','');d.className='score';const bar=node('progress','');bar.max=Math.max(1,x.n);bar.value=x.right;bar.setAttribute('aria-label',x.skill);d.append(node('span',x.skill),bar,node('strong',x.n?Math.round(x.rate*100)+'% ('+x.right+'/'+x.n+')':'—'));return d;}));
  const items=itemAnalysis(display,adaptiveModel.decode,window.AdaptiveCore.getPool(app.bank,window.ADAPTIVE_EXTRA)).filter(x=>x.n>=5).slice(0,20);
  const table=node('table',''),thead=node('thead',''),tr=node('tr','');tr.append(...['السؤال','المستوى / المهارة','الإجابات','نسبة الصحة'].map(x=>node('th',x)));thead.append(tr);const body=node('tbody','');body.append(...items.map(x=>{const row=node('tr','');row.append(...[x.question,x.level+' / '+x.skill,x.n,Math.round(x.rate*100)+'%'].map(v=>node('td',v)));return row;}));table.append(thead,body);el('adminItemStats').replaceChildren(node('h4','الأسئلة الأصعب في العينة'),items.length?table:node('p','لا توجد عينة كافية بعد لكل سؤال.'));
 }
 const head=node('tr','');head.append(...labels().map(x=>node('th',x)));el('columns').replaceChildren(head);
 el('entries').replaceChildren(...display.map(r=>{const tr=node('tr','');tr.append(...cells(r).map(x=>{const d=node('td',x);d.dir='auto';return d}));return tr}));
 el('downloadResults').disabled=!admin||!all||display.length===0||display.length>500;
 el('recordsNote').textContent=(!all&&lang==='en'?display.length+' loaded attempts. Results are approximate.':display.length+' محاولة معروضة. النتائج تقديرية؛ لا تقارن النسب بين الاختبار التكيفي والثابت مباشرة. البحث والإحصائيات للنتائج المحمّلة فقط.')+(more?(!all&&lang==='en'?' Load older attempts for full history.':' حمّل المحاولات الأقدم لاستعراض السجل الكامل.'):'');
 el('loadMore').hidden=!more;el('loadMore').textContent=all?'عرض محاولات أقدم':L.more;
}
const model=makeModel(app),adaptiveModel=makeAdaptiveModel({bank:app.bank,extra:window.ADAPTIVE_EXTRA,core:window.AdaptiveCore}),originals=app.bank.map(q=>({...q}));
const status=(msg,retry=false)=>{el('saved').textContent=msg;el('saved').hidden=!msg;el('retrySave').hidden=!retry;};
async function connect(){
 const cdn='./vendor/';
 const [I,A,F]=await Promise.all(['app','auth','firestore'].map(x=>import(cdn+'firebase-'+x+'.js')));
 const firebase=I.initializeApp(config),auth=A.initializeAuth?A.initializeAuth(firebase,{persistence:[A.browserLocalPersistence,A.inMemoryPersistence],popupRedirectResolver:A.browserPopupRedirectResolver}):A.getAuth(firebase),db=F.getFirestore(firebase);
 // Persistent Google authentication. Firestore uses the default in-memory cache, with server reads for private results.
 if(!A.initializeAuth)try{await A.setPersistence(auth,A.browserLocalPersistence);}catch(e){if(A.inMemoryPersistence)await A.setPersistence(auth,A.inMemoryPersistence);else throw e;}
 profiles=profileStore(F,db,auth);
 const attempts=F.collection(db,'placementAttempts'),owner=F.doc(db,'placementConfig','owner'),wording=F.doc(db,'placementConfig','wording');
 function applyEdits(edits){app.bank.forEach((q,i)=>{const change=edits?.[q.id];for(const key of ['question','explanation'])q[key]=typeof change?.[key]==='string'&&change[key].trim()?change[key]:originals[i][key];});}
 F.getDocFromServer(wording).then(d=>applyEdits(d.data()||{})).catch(()=>{});
 let initialized=false,reservation=null;
 A.onAuthStateChanged(auth,async account=>{
  const old=user?.uid,ticket=++session;authReady=false;admin=false;user=null;all=false;attempt=null;reservation=null;clean();
  if(initialized&&old&&old!==account?.uid)clearPrivate();initialized=true;
  if(app.current()==='records')app.show('home');nav();
  if(!account){clearProfile();authReady=true;return;}
  try{
   const {claims}=await account.getIdTokenResult();if(ticket!==session)return;
   if(claims.email_verified!==true||claims.firebase?.sign_in_provider!=='google.com')throw Error('provider');
   const verified={uid:account.uid,name:claims.name||'',email:claims.email,displayName:account.displayName||claims.name||'',photoURL:account.photoURL||null};
   const profile=await profiles.restore(verified);if(ticket!==session)return;
   user={...verified,profileName:profile.name};
   authReady=true;notice(profile.synced?'تم تسجيل الدخول. ستُحفظ المحاولات الجديدة في حسابك.':'تعذرت مزامنة الملف الشخصي؛ أعد المحاولة عند توفر الاتصال.');nav();
   try{const d=await F.getDocFromServer(owner);if(ticket===session)admin=d.data()?.email===claims.email;}catch(e){if(ticket===session&&e.code!=='permission-denied')notice('تعذّر التحقق من صلاحية المدير.');}
   if(ticket===session){nav();if(new URLSearchParams(window.location.search).get('account')==='profile'&&app.current()==='home')openDashboard(false);}
  }catch(e){if(ticket===session){notice('تعذّر التحقق من الحساب. سجّل الدخول مجددًا.');await A.signOut(auth);}}
 });
 el('enter').onclick=()=>el('privacy').showModal();el('guestSignIn').onclick=()=>el('privacy').showModal();el('cancelLogin').onclick=()=>el('privacy').close();
 el('consent').onclick=async()=>{el('privacy').close();const provider=new A.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});try{await A.signInWithPopup(auth,provider);}catch(e){notice('لم يكتمل تسجيل الدخول. اسمح بفتح نافذة Google أو تابع كضيف.');}};
 el('leave').onclick=async()=>{
  session++;admin=false;authReady=false;clearPrivate();user=null;nav();
  try{await A.signOut(auth);clearProfile();location.replace(location.pathname+location.search);}
  catch(e){notice('تعذّر إنهاء الجلسة. أغلق الصفحة وحاول تسجيل الخروج مجددًا.');}
 };
 async function save(){
  const a=attempt;if(!a||a.busy||a.done||a.session!==session||!user)return;
  const mine={uid:user.uid,name:user.name,email:user.email};a.busy=true;status('جارٍ حفظ المحاولة…');
  try{
   a.answers??=model.pack(app.capture());
   // Save only the answers, not a browser-asserted score/level. Rules validate shape and exact account identity.
   try{await F.setDoc(a.doc,{...mine,at:F.serverTimestamp(),v:2,answers:a.answers});}
   catch(err){
    // A lost acknowledgement must not create a second result. Confirm the original immutable doc.
    const existing=await F.getDocFromServer(a.doc).catch(()=>null);
    if(!existing?.exists()||existing.data().uid!==mine.uid||existing.data().v!==2||JSON.stringify(existing.data().answers)!==JSON.stringify(a.answers))throw err;
   }
   a.done=true;if(a===attempt&&a.session===session)status('حُفظت المحاولة في حسابك.');
  }catch(e){if(a===attempt&&a.session===session)status('تعذّر حفظ المحاولة. تحقق من الاتصال وتحديث قواعد Firebase للإصدار 2، ثم أعد المحاولة.',true);}
  finally{a.busy=false;}
 }
 el('retrySave').onclick=save;
 window.placementAccount={
  async reserve(){
   reservation=null;
   // An unavailable auth/Firestore service must never block the browser's educational test.
   if(!authReady||!user)return app.localDraw();
   const uid=user.uid,ticket=session,ref=F.doc(db,'placementHistory',uid);
   try{
    const ids=await F.runTransaction(db,async tx=>{
     const snap=await tx.get(ref),previous=snap.data()?.ids;
     const draw=window.placementPolicy.select(app.bank,app.levels,app.skills,Array.isArray(previous)?previous:[]);
     tx.set(ref,{ids:draw.history,updatedAt:F.serverTimestamp()});return draw.ids;
    });
    if(ticket!==session||user?.uid!==uid)throw Error('Account changed');
    reservation={uid,session:ticket};return ids;
   }catch(e){
    if(ticket!==session||user?.uid!==uid)throw e;
    if(!confirm('تعذّر الاتصال بسجل الأسئلة. هل تريد متابعة اختبار محلي دون حفظ سحابي أو ضمان عدم التكرار بين الأجهزة؟'))throw e;
    return app.localDraw();
   }
  },
  begin(){attempt=reservation&&user?.uid===reservation.uid&&session===reservation.session?{session,doc:F.doc(attempts),busy:false,done:false}:null;status('');notice('');},
  finish(){if(attempt)save();else status(user?'محاولة محلية غير محفوظة على السحابة. تحقق من الاتصال قبل المحاولة التالية.':'محاولة ضيف لم تُحفظ على السحابة. سجّل الدخول قبل بدء المحاولة القادمة لحفظها.');nav();},
  screen(){nav();if(app.current()!=='records')clean();}
 };
 async function loadPage(){
  if(!user||all&&!admin)return;
  const id=++queryId,ticket=session,uid=user.uid;el('loadMore').hidden=true;el('recordsNote').textContent='جارٍ تحميل المحاولات…';
  try{
   // Non-admin queries MUST include uid==auth.uid; Firestore rules reject unscoped or foreign queries.
   const q=F.query(attempts,...(all?[]:[F.where('uid','==',uid)]),F.orderBy('at','desc'),...(cursor?[F.startAfter(cursor)]:[]),F.limit(50));
   const page=await F.getDocsFromServer(q);if(id!==queryId||ticket!==session||!user)return;
   const added=page.docs.flatMap(d=>{const r=d.data();if(!all&&r.uid!==uid)return [];try{return [{id:d.id,...r,v:r.v??1,...(r.v===3?adaptiveModel.score(r.answers):model.score(r.answers,r.v??1)),name:resultStudentName(r)}];}catch{return [];}});
   rows=[...new Map([...rows,...added].map(r=>[r.id,r])).values()].sort((a,b)=>b.at.toMillis()-a.at.toMillis());
   cursor=page.size===50?page.docs.at(-1):null;more=!!cursor;renderRows();
  }catch(e){if(id===queryId&&ticket===session){el('recordsNote').textContent='تعذّر تحميل النتائج. تحقق من الاتصال والصلاحيات وأعد المحاولة.';el('loadMore').hidden=false;}}
 }
 function openDashboard(isAdmin){
  if(!user||isAdmin&&!admin)return;source=app.current()==='records'?source:app.current();clean();all=isAdmin;app.show('records');
  el('adminTools').hidden=!all;el('profileEditor').hidden=all;el('registeredStudents').hidden=!all;if(all)loadProfiles();else{el('profileName').value=user.profileName||'';el('profileSaveStatus').textContent='';}el('dashboardTitle').textContent=all?'لوحة المدير':getLabels(lang).profile;el('accountEmail').textContent=all?user.email:'';el('closeRecords').textContent='عودة';el('dashboardTitle').focus();loadPage();
 }
 el('adminBtn').onclick=()=>openDashboard(true);el('historyBtn').onclick=()=>openDashboard(false);
 el('closeRecords').onclick=()=>{all=false;clean();app.show(source);};el('loadMore').onclick=loadPage;el('searchStudent').oninput=()=>{renderRows();renderRegistered();};for(const id of ['filterLevel','filterVersion','filterFrom','filterTo'])el(id).onchange=renderRows;
 function renderRegistered(){
  const search=el('searchStudent').value.trim().toLowerCase(),list=profileRows.filter(r=>(r.name+' '+r.email).toLowerCase().includes(search));
  el('registeredEntries').replaceChildren(...list.map(r=>{const tr=node('tr','');for(const value of [r.name,r.email]){const td=node('td',value);td.dir='auto';tr.append(td);}return tr;}));
  el('registeredStatus').textContent=list.length+' طالبًا من السجلات المحمّلة';
 }
 async function loadProfiles(){
  if(!admin||!all||!user)return;
  const ticket=session,id=++profileRequest;el('moreProfiles').disabled=true;el('registeredStatus').textContent='جارٍ تحميل الطلاب…';
  try{
   const q=F.query(F.collection(db,'placementProfiles'),F.orderBy('updatedAt','desc'),...(profileCursor?[F.startAfter(profileCursor)]:[]),F.limit(50));
   const page=await F.getDocsFromServer(q);if(ticket!==session||id!==profileRequest||!all)return;
   profileRows=[...new Map([...profileRows,...page.docs.map(d=>({id:d.id,...d.data()}))].map(r=>[r.id,r])).values()];profileCursor=page.size===50?page.docs.at(-1):null;el('moreProfiles').hidden=!profileCursor;renderRegistered();
  }catch{if(ticket===session&&id===profileRequest){el('registeredStatus').textContent='تعذّر تحميل سجل الطلاب. تحقق من قواعد Firebase والاتصال.';el('moreProfiles').hidden=false;}}
  finally{if(id===profileRequest)el('moreProfiles').disabled=false;}
 }
 el('moreProfiles').onclick=loadProfiles;
 el('saveProfileName').onclick=async()=>{
  const mine=user,ticket=session,name=cleanName(el('profileName').value);if(!mine||all||!name){el('profileSaveStatus').textContent='اكتب اسمًا صحيحًا.';return;}
  el('saveProfileName').disabled=true;el('profileSaveStatus').textContent='جارٍ الحفظ…';
  try{const saved=await bounded(profiles.save(mine,name));if(ticket!==session||user?.uid!==mine.uid)return;user.profileName=saved;el('profileName').value=saved;el('profileSaveStatus').textContent='تم تحديث الاسم في حسابك وعلى هذا الجهاز.';renderRows();}
  catch{if(ticket===session)el('profileSaveStatus').textContent='تعذّر تأكيد الحفظ في Firebase. حاول مرة أخرى.';}
  finally{el('saveProfileName').disabled=false;}
 };
 el('profileLanguage').onclick=()=>{if(!user||all)return;lang=lang==='ar'?'en':'ar';renderRows();};
 el('backupLoaded').onclick=async()=>{
  if(!admin||!all||!user)return;
  if(!confirm('تنزيل نسخة من النتائج وملفات الطلاب المحمّلة؟ يحتوي الملف على معلومات شخصية. احفظه بشكل آمن.'))return;
  const ticket=session,uid=user.uid;try{const ownerDoc=await F.getDocFromServer(owner);if(ticket!==session||uid!==user?.uid||!admin||!all||ownerDoc.data()?.email!==user.email)return;
   const url=URL.createObjectURL(new Blob([JSON.stringify({exportedAt:new Date().toISOString(),scope:'loaded-records-only',attempts:rows,profiles:profileRows},null,2)],{type:'application/json'})),a=node('a','');a.href=url;a.download='collect-english-private-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
  }catch{notice('تعذر التحقق من صلاحية النسخة الاحتياطية.');}
 };
 el('downloadResults').onclick=async()=>{
  if(!admin||!all||!user)return;const ticket=session,uid=user.uid;
  try{
   // Confirm verified owner using server read before exporting the already authorized rows.
   const d=await F.getDocFromServer(owner);if(d.data()?.email!==user?.email)throw Error('Not owner');
   const {download}=await import('./excel.js');if(ticket===session&&user?.uid===uid&&admin&&all&&app.current()==='records')download([labels(),...visibleRows().map(cells)]);
  }catch(e){notice('تعذّر التصدير أو التحقق من صلاحية المدير.');}
 };
 // Preserve the pre-existing owner-only question wording editor. No question is modified by this release.
 function preview(){const q=app.bank[+el('pick').value];if(!q)return;el('wording').value=q.question;el('explain').value=q.explanation;el('answerPreview').textContent=[q.passage||q.audio||'',...q.options.map((o,i)=>(i===q.answer?'✓ ':'')+o)].filter(Boolean).join(' · ');}
 el('manage').onclick=()=>{if(!admin||!all)return;el('editor').hidden=!el('editor').hidden;el('pick').replaceChildren(...app.bank.map((q,i)=>new Option(q.level+' / '+q.skill+' / '+q.question,i)));preview();};
 el('pick').onchange=preview;
 async function edit(reset){if(!admin||!all)return;const q=app.bank[+el('pick').value],question=el('wording').value.trim(),explanation=el('explain').value.trim();if(!q||!reset&&(!question||!explanation))return notice('اكتب السؤال وشرح الإجابة أولًا.');if(!confirm('تأكيد نشر التعديل لكل الطلاب؟'))return;const ticket=session;try{await F.setDoc(wording,{[q.id]:reset?F.deleteField():{question,explanation}},{merge:true});const d=await F.getDocFromServer(wording);if(ticket!==session)return;applyEdits(d.data()||{});preview();notice('تم تحديث الصياغة.');}catch{notice('تعذّر تأكيد التعديل.');}}
 el('publishEdit').onclick=()=>edit(false);el('restoreQuestion').onclick=()=>edit(true);
 nav();
}
if(config&&googleEnabled)connect().catch(error=>{console.warn('Placement account initialization:',error?.code||error?.message||'unknown error');notice('خدمة الحسابات غير متاحة الآن. يمكنك متابعة الاختبار كضيف.');el('notice').title=String(error?.code||error?.message||'unknown').slice(0,200);el('guestSignIn').disabled=true;});

