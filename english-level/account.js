import config,{region,appCheckSiteKey,deploymentReady,useEmulators} from './config.js';
import {renderProfile,getLabels,formatDate} from './profile.mjs';
const el=id=>document.getElementById(id),app=window.testBridge;
const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n};
const notice=msg=>{el('notice').textContent=msg;el('notice').hidden=!msg};
let user=null,admin=false,all=false,lang='ar',rows=[],cursors={},more=false,source='home',session=0,queryId=0;
const local=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const emulator=useEmulators&&local;
function nav(){
 el('access').hidden=!['home','result','records'].includes(app.current());
 const google=!!user&&!user.isAnonymous;
 el('enter').hidden=google||!['home','result'].includes(app.current());
 el('leave').hidden=!user;
 el('historyBtn').hidden=!google||app.current()==='records'&&!all;
 el('adminBtn').hidden=!admin||app.current()==='records'&&all;
 el('guestInvitation').hidden=google||app.current()!=='result';
}
function clean(){
 rows=[];cursors={};more=false;queryId++;el('searchStudent').value='';
 for(const id of ['stats','entries','columns','distribution','accountEmail','recordsNote','profileContent'])el(id).replaceChildren();
 for(const id of ['adminTools','loadMore','profileContent','profileHistoryTitle','profileLanguage'])el(id).hidden=true;
 el('downloadResults').disabled=true;
}
function clearPrivate(){clean();app.clear();notice('');}
const headersAR=['التاريخ','المستوى','الدرجة','النسبة','القواعد / 10','المفردات / 10','القراءة / 10','الاستماع / 10','الإصدار','ملاحظة'];
const headersEN=['Date','Level','Score','Percentage','Grammar / 10','Vocabulary / 10','Reading / 10','Listening / 10','Version','Note'];
const labels=()=>all?['الاسم','البريد',...headersAR]:lang==='en'?headersEN:headersAR;
function visibleRows(){const s=el('searchStudent').value.toLowerCase().trim();return rows.filter(r=>all?!s||(r.name+' '+r.email).toLowerCase().includes(s):r.uid===user?.uid);}
function cells(r){return [...(all?[r.name,r.email]:[]),formatDate(r.at,!all?lang:'ar'),r.level,r.total+' / '+r.max,r.percent+'%',...r.sub,r.v,[r.inconsistent?(!all&&lang==='en'?'Inconsistent answers':'إجابات غير متسقة'):'',r.skipListening?(!all&&lang==='en'?'Listening not assessed':'الاستماع لم يُقيَّم'):''].filter(Boolean).join(' · ')];}
function renderRows(){
 const display=visibleRows(),L=getLabels(lang);
 if(!all){
  renderProfile(el('profileContent'),{user:{name:user.displayName||'',email:user.email||'',photoURL:user.photoURL||null},rows:display,lang});el('profileContent').hidden=false;el('profileHistoryTitle').hidden=false;el('profileHistoryTitle').textContent=L.history;el('profileLanguage').hidden=false;el('profileLanguage').textContent=L.language;el('dashboardTitle').textContent=L.profile;el('closeRecords').textContent=L.back;
 }
 el('stats').hidden=!all;el('stats').replaceChildren(...(all?[['عدد الطلاب',new Set(display.map(r=>r.uid)).size],['المحاولات',display.length],['متوسط النسب',display.length?Math.round(display.reduce((a,r)=>a+r.percent,0)/display.length)+'%':'—']]:[]).map(([label,value])=>{const c=node('div','');c.className='panel fact';c.append(node('strong',value),node('span',label));return c}));
 el('distribution').replaceChildren(...(all?['Pre-A1',...app.levels].map(l=>{const n=node('span',l+' · '+display.filter(r=>r.level===l).length);n.className='pill';return n}):[]));
 const head=node('tr','');head.append(...labels().map(x=>node('th',x)));el('columns').replaceChildren(head);
 el('entries').replaceChildren(...display.map(r=>{const tr=node('tr','');tr.append(...cells(r).map(x=>{const d=node('td',x);d.dir='auto';return d}));return tr}));
 el('downloadResults').disabled=!admin||!all||display.length===0||display.length>500;
 el('recordsNote').textContent=(!all&&lang==='en'?display.length+' loaded attempts. Results are approximate.':display.length+' محاولة معروضة. النتائج تقديرية.')+(more?(!all&&lang==='en'?' Load older attempts for full history.':' حمّل المحاولات الأقدم لاستعراض السجل الكامل.'):'');
 el('loadMore').hidden=!more;el('loadMore').textContent=all?'عرض محاولات أقدم':L.more;
}
async function connect(){
 if(!emulator&&(!deploymentReady||!appCheckSiteKey))throw Error('Preview configuration required');
 const cdn='https://www.gstatic.com/firebasejs/13.5.1/';
 const [I,A,F,C]=await Promise.all(['app','auth','functions','app-check'].map(x=>import(cdn+'firebase-'+x+'.js')));
 const appConfig=emulator?{apiKey:'demo-api-key',authDomain:'demo-placement.firebaseapp.com',projectId:'demo-placement',appId:'1:123:web:demo'}:config;
 const firebase=I.initializeApp(appConfig);const auth=A.getAuth(firebase),functions=F.getFunctions(firebase,region);
 if(emulator){A.connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});F.connectFunctionsEmulator(functions,'127.0.0.1',5001);}
 else C.initializeAppCheck(firebase,{provider:new C.ReCaptchaV3Provider(appCheckSiteKey),isTokenAutoRefreshEnabled:true});
 await A.setPersistence(auth,A.browserSessionPersistence);
 const call=async(name,data={})=>(await F.httpsCallable(functions,name)(data)).data;
 let initialized=false;
 A.onAuthStateChanged(auth,async account=>{
  const old=user?.uid;const ticket=++session;admin=false;user=account;clean();all=false;
  if(initialized&&old&&old!==account?.uid)clearPrivate();initialized=true;nav();
  if(account&&!account.isAnonymous){try{const res=await call('checkOwner');if(ticket===session)admin=res.owner===true;}catch{}if(ticket===session)nav();}
 });
 await auth.authStateReady();
 async function ensureUser(){await auth.authStateReady();if(!auth.currentUser)await A.signInAnonymously(auth);return auth.currentUser;}
 el('enter').onclick=()=>el('privacy').showModal();el('guestSignIn').onclick=()=>el('privacy').showModal();el('cancelLogin').onclick=()=>el('privacy').close();
 el('consent').onclick=async()=>{el('privacy').close();const provider=new A.GoogleAuthProvider();provider.setCustomParameters({prompt:'select_account'});try{if(auth.currentUser?.isAnonymous){try{await A.linkWithPopup(auth.currentUser,provider);}catch(e){if(e.code==='auth/credential-already-in-use')await A.signInWithPopup(auth,provider);else throw e;}}else await A.signInWithPopup(auth,provider);notice('تم تسجيل الدخول.');}catch(e){notice('لم يكتمل تسجيل الدخول. تحقق من نافذة Google.');}};
 el('leave').onclick=async()=>{session++;admin=false;clearPrivate();try{await A.signOut(auth);user=null;nav();location.replace(location.pathname);}catch{notice('تعذّر إنهاء الجلسة؛ أغلق الصفحة وحاول مجددًا.');}};
 async function loadPage(){if(!user||user.isAnonymous||all&&!admin)return;const id=++queryId,ticket=session;el('loadMore').hidden=true;el('recordsNote').textContent='جارٍ تحميل المحاولات…';try{const page=await call('listResults',{all,cursors});if(id!==queryId||ticket!==session)return;const added=page.rows.filter(r=>all?admin:r.uid===user.uid);rows=[...new Map([...rows,...added].map(r=>[r.id,r])).values()].sort((a,b)=>b.at-a.at);cursors=page.cursors;more=page.more;renderRows();}catch(e){if(id===queryId){el('recordsNote').textContent='تعذّر تحميل النتائج. أعد المحاولة.';el('loadMore').hidden=false;}}}
 function openDashboard(isAdmin){if(!user||user.isAnonymous||isAdmin&&!admin)return;source=app.current()==='records'?source:app.current();clean();all=isAdmin;app.show('records');el('adminTools').hidden=!all;el('dashboardTitle').textContent=all?'لوحة المدير':getLabels(lang).profile;el('accountEmail').textContent=all?(user.email||''):'';el('closeRecords').textContent='عودة';el('dashboardTitle').focus();loadPage();}
 el('adminBtn').onclick=()=>openDashboard(true);el('historyBtn').onclick=()=>openDashboard(false);
 el('closeRecords').onclick=()=>{all=false;clean();app.show(source);};el('loadMore').onclick=loadPage;el('searchStudent').oninput=renderRows;el('profileLanguage').onclick=()=>{if(!user||all)return;lang=lang==='ar'?'en':'ar';renderRows();};
 el('downloadResults').onclick=async()=>{if(!admin||!all)return;const ticket=session;try{const ids=visibleRows().map(r=>r.id);if(ids.length>500)throw Error('Too many rows');const {rows:verified}=await call('exportResults',{ids});const {download}=await import('./excel.js');if(ticket===session&&admin&&all&&app.current()==='records')download([labels(),...verified.map(cells)]);}catch{notice('تعذّر تصدير النتائج أو التحقق من صلاحية المدير.');}};
 window.placementAccount={
  async start(){await ensureUser();return call('startTest');},
  async submit(attemptId,chosen){await ensureUser();return call('submitTest',{attemptId,chosen});},
  completed(attemptId){return call('getCompletedResult',{attemptId});},
  async practice(kind,level){await ensureUser();return call('getPracticeTask',{kind,level});},
  screen(){nav();if(app.current()!=='records')clean();},
  showResult(){el('saved').textContent='تم تصحيح النتيجة وحفظها على الخادم.';el('saved').hidden=false;nav();}
 };
 nav();notice('');
}
connect().catch(()=>{el('start').disabled=true;el('startFull').disabled=true;el('homeSpeaking').disabled=true;el('homeWriting').disabled=true;notice('نسخة المراجعة تحتاج إعداد مشروع Firebase التجريبي وApp Check قبل بدء الاختبار. الموقع الحالي لم يتغيّر.');});
