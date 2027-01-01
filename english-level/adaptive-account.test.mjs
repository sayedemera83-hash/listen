import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeAdaptiveModel} from './adaptive-model.mjs';
import {resultStudentName} from './result-name.mjs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const win={},bank=new Function(read('./bank-300-v2.js')+'\nreturn QUESTION_BANK')();
new Function('window',read('./adaptive-bank.js'))(win);
new Function('globalThis',read('./adaptive-core.js'))(win);
const C=win.AdaptiveCore,pool=C.getPool(bank,win.ADAPTIVE_EXTRA),model=makeAdaptiveModel({bank,extra:win.ADAPTIVE_EXTRA,core:C});
const rounds=[],seen=[];
for(let level;(level=C.next(rounds,pool));){
 const items=C.draw(pool,level,seen,[],()=>.2);
 for(const item of items){const q=pool.find(q=>q.id===item.id);item.answer=q.answer;item.heard=q.skill==='Listening';seen.push(q.id);}
 rounds.push({level,items});
}
let state=null,cleared=0,profileName='',profileUid='';
win.adaptiveBridge={
 snapshot:()=>state,
 studentName:uid=>uid===profileUid?profileName:'',
 restoreStudentName(uid,name){profileUid=uid;profileName=name;return true;},
 checkOwner(uid){if(uid!==profileUid){profileUid=uid;profileName='';}if(state?.ownerUid&&state.ownerUid!==uid){state=null;cleared++;}},
 claim(id,uid,docId){if(!state||state.id!==id||state.ownerUid&&state.ownerUid!==uid)return null;state.ownerUid=uid;state.receipt??={uid,docId,saved:false};return state.receipt;},
 saved(id,uid,docId){if(state?.id===id&&state.receipt.uid===uid&&state.receipt.docId===docId){state.receipt.saved=true;return true;}return false;}
};
const elements=Object.fromEntries(['cloudSave','cloudSaveStatus','cloudLogin','cloudLogout','cloudProfile','cloudIdentity'].map(id=>[id,{hidden:false,disabled:true,textContent:''}]));
const document={getElementById:id=>elements[id]},records=new Map(),profiles=new Map(),calls=[];
let observer,autoId=0,mode='offline',popup=0;
const claims=(email,name,provider='google.com')=>({email,name,email_verified:true,firebase:{sign_in_provider:provider}});
const account=(uid,email,name,provider)=>({uid,getIdTokenResult:async()=>({claims:claims(email,name,provider)})});
const I={initializeApp:()=>({})};
const A={getAuth:()=>({}),setPersistence:async()=>{},browserSessionPersistence:{},onAuthStateChanged:(_auth,fn)=>{observer=fn;queueMicrotask(()=>fn(null));},GoogleAuthProvider:class{setCustomParameters(){}},signInWithPopup:async()=>{popup++;await observer(account('A','a@example.test','Student A'));},signOut:async()=>observer(null)};
const F={getFirestore:()=>({}),collection:(_db,path)=>({path}),doc:(_c,id)=>({path:_c.path,id:id||String(++autoId).padStart(20,'A')}),serverTimestamp:()=>({server:true}),getDocFromServer:async ref=>{const store=ref.path==='studentProfiles'?profiles:records;return {exists:()=>store.has(ref.id),data:()=>store.get(ref.id)};},setDoc:async(ref,payload)=>{if(ref.path==='studentProfiles'){profiles.set(ref.id,payload);return;}calls.push({id:ref.id,payload});if(mode==='offline')throw Object.assign(Error('Offline'),{code:'unavailable'});records.set(ref.id,payload);if(mode==='ack-lost')throw Object.assign(Error('Acknowledgement lost'),{code:'unavailable'});}};
const src=read('./adaptive-account.js').replace(/^import .*;\r?\n/gm,'').replace("await Promise.all(['app','auth','firestore'].map(x=>import('./vendor/firebase-'+x+'.js')))","sdk");
assert.ok(src.includes('const V3_CLOUD_ENABLED=true;'));
new Function('config','googleEnabled','makeAdaptiveModel','QUESTION_BANK','window','document','confirm','sdk',src)({},true,makeAdaptiveModel,bank,win,document,()=>true,[I,A,F]);
for(let i=0;i<12;i++)await Promise.resolve();
assert.ok(observer);assert.equal(elements.cloudLogin.disabled,false);assert.equal(elements.cloudSave.disabled,true);
await elements.cloudLogin.onclick();assert.equal(popup,1);assert.equal(win.adaptiveCloud.uid(),'A');assert.equal(elements.cloudSave.disabled,true);
await win.adaptiveCloud.saveName('Typed Student');assert.equal(profiles.get('A').studentName,'Typed Student');
await observer(null);assert.equal(profileName,'');await observer(account('A','a@example.test','Student A'));assert.equal(profileName,'Typed Student','remote profile restores on another session');
state={id:'test-objective-only',rounds,ownerUid:'A',name:'Typed Student',receipt:null};win.adaptiveCloud.refresh();assert.equal(elements.cloudSave.disabled,false);
await elements.cloudSave.onclick();assert.equal(calls.length,1);assert.equal(state.receipt.saved,false);assert.match(elements.cloudSaveStatus.textContent,/تعذّر الحفظ/);
mode='ack-lost';await elements.cloudSave.onclick();assert.equal(calls.length,2);assert.equal(calls[0].id,calls[1].id);assert.equal(records.size,1);assert.equal(state.receipt.saved,true);assert.equal(elements.cloudSave.disabled,true);
const payload=calls[1].payload;assert.deepEqual(Object.keys(payload).sort(),['answers','at','email','name','studentName','uid','v']);assert.equal(payload.v,3);assert.equal(payload.uid,'A');assert.equal(payload.name,'Student A');assert.equal(payload.studentName,'Typed Student');assert.equal(resultStudentName(payload),'Typed Student');assert.equal(resultStudentName({v:3,name:'Legacy Google'}),'Legacy Google');assert.equal(resultStudentName({v:2,name:'Legacy Student'}),'Legacy Student');assert.equal(resultStudentName({v:3,name:'Legacy Google',studentName:'  '}),'Legacy Google');assert.match(read('./account-v4.js'),/name:resultStudentName\(r\)/);assert.equal(model.score(payload.answers).level,'C2');
await elements.cloudSave.onclick();assert.equal(calls.length,2);
await observer(account('B','b@example.test','Student B'));assert.equal(state,null);assert.equal(cleared,1);assert.equal(elements.cloudSave.disabled,true);
await elements.cloudLogout.onclick();assert.equal(win.adaptiveCloud.uid(),null);assert.equal(records.size,1);
console.log('PASS V3 mock sign-in, explicit save, offline recovery, idempotent retry, score replay and account isolation.');
