import fs from 'node:fs';import assert from 'node:assert/strict';import {JSDOM} from 'jsdom';
const root=new URL('../',import.meta.url);
let html=fs.readFileSync(new URL('index.html',root),'utf8');
for(const file of ['bank-300-v2.js','adaptive-bank.js','adaptive-core.js','scoring-v2.js','selection-v2.js'])html=html.replace('<script src="./'+file+'"></script>',()=>'<script>'+fs.readFileSync(new URL(file,root),'utf8')+'</script>');
const d=new JSDOM(html,{runScripts:'dangerously',url:'https://example.test/english-level',beforeParse(w){w.scrollTo=()=>{};w.confirm=()=>true;}});
const w=d.window;globalThis.window=w;globalThis.document=w.document;globalThis.confirm=()=>true;
let authObserver=null,history=[],fail=false,saveCalls=0;
const auth={},I={initializeApp:()=>({})},A={getAuth:()=>auth,browserSessionPersistence:{},setPersistence:async()=>{},onAuthStateChanged:(_a,cb)=>{authObserver=cb;queueMicrotask(()=>cb(null));}};
const F={getFirestore:()=>({}),collection:(_d,n)=>({path:n}),doc:(d,...p)=>({path:[d?.path,...p].filter(Boolean).join('/')}),getDocFromServer:async r=>({data:()=>r.path==='placementConfig/owner'?{email:'a@example.test'}:undefined}),serverTimestamp:()=>({}),runTransaction:async(_db,fn)=>{if(fail)throw Error('offline');return fn({get:async()=>({data:()=>({ids:history})}),set:(_ref,v)=>{history=v.ids;}});},setDoc:async()=>{saveCalls++;}};
globalThis.__placementTestSdk=[I,A,F];
const src=fs.readFileSync(new URL('account-v4.js',root),'utf8').replace("await Promise.all(['app','auth','firestore'].map(x=>import(cdn+'firebase-'+x+'.js')))","globalThis.__placementTestSdk");
const temp=new URL('.account-init-test-temp.mjs',root);
try{
 fs.writeFileSync(temp,src);await import(temp.href+'?test='+Date.now());await new Promise(r=>setTimeout(r,25));
 assert.equal(w.testBridge.bank.length,300);assert.equal(w.testBridge.legacyBank.length,100);assert.ok(w.placementAccount);assert.equal(w.document.getElementById('enter').hidden,false);
 assert.equal((await w.placementAccount.reserve()).length,40);
 console.log('PASS Google sign-in controls initialize without authStateReady; guest test starts.');
 await authObserver({uid:'A',displayName:'Student A',photoURL:null,getIdTokenResult:async()=>({claims:{name:'Student A',email:'a@example.test',email_verified:true,firebase:{sign_in_provider:'google.com'}}})});
 assert.equal(w.document.getElementById('historyBtn').hidden,false);assert.equal(w.document.getElementById('adminBtn').hidden,false);
 const a=await w.placementAccount.reserve();const b=await w.placementAccount.reserve();assert.equal(a.length,40);assert.equal(b.length,40);assert.equal(b.filter(x=>a.includes(x)).length,0);
 fail=true;assert.equal((await w.placementAccount.reserve()).length,40);w.placementAccount.begin();w.placementAccount.finish();assert.match(w.document.getElementById('saved').textContent,/محاولة محلية/);assert.equal(saveCalls,0);
 console.log('PASS signed-in reservation, non-repetition, offline local fallback without result write (mock SDK).');
}finally{fs.unlinkSync(temp);delete globalThis.__placementTestSdk;w.close();}
