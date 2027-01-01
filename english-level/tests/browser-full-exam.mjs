import {chromium,devices} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
const root=process.cwd(),profiles=new Map(),attempts=new Map();
const app='export const initializeApp=()=>({});';
const auth=`export const indexedDBLocalPersistence='indexed-local',browserLocalPersistence='local',browserSessionPersistence='session',inMemoryPersistence='memory',browserPopupRedirectResolver={};
export const initializeAuth=(_,opts)=>{if(!opts.persistence.includes('local'))throw Error('missing persistent login');return {}};
let observer;const account={uid:'E2E-A',getIdTokenResult:async()=>({claims:{email:'student@example.test',name:'Google Account',email_verified:true,firebase:{sign_in_provider:'google.com'}}})};
export const onAuthStateChanged=(_,fn)=>{observer=fn;queueMicrotask(()=>fn(localStorage.getItem('__test_auth')?account:null))};
export class GoogleAuthProvider{setCustomParameters(){}}
export const signInWithPopup=async()=>{localStorage.setItem('__test_auth','1');await observer(account)};
export const signOut=async()=>{localStorage.removeItem('__test_auth');await observer(null)};`;
const firestore=`export const getFirestore=()=>({}),collection=(_,path)=>({path}),doc=(ref,id)=>({path:ref.path,id:id||'E2ETestAttempt123456'}),serverTimestamp=()=>({server:true});
export const getDocFromServer=async ref=>{const res=await fetch('/__mock/'+ref.path+'/'+ref.id);const data=await res.json();return {exists:()=>data!==null,data:()=>data}};
export const setDoc=async(ref,data)=>{const res=await fetch('/__mock/'+ref.path+'/'+ref.id,{method:'PUT',body:JSON.stringify(data)});if(!res.ok)throw Error('mock write rejected')};
export const query=(...args)=>args,where=(...args)=>args,orderBy=(...args)=>args,limit=(...args)=>args,getDocsFromServer=async()=>({docs:[]});`;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp3':'audio/mpeg','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
 try{const url=new URL(req.url,'http://localhost'),p=url.pathname;
 if(p.startsWith('/__mock/')){const [, ,coll,id]=p.split('/'),m=coll==='studentProfiles'?profiles:attempts;res.setHeader('Content-Type','application/json');
 if(req.method==='PUT'){if(m.has(id)){res.writeHead(403);return res.end('{}')}let chunks=[];for await(const ch of req)chunks.push(ch);m.set(id,JSON.parse(Buffer.concat(chunks)));return res.end('{}')}return res.end(JSON.stringify(m.get(id)??null));}
 const mock={'/vendor/firebase-app.js':app,'/vendor/firebase-auth.js':auth,'/vendor/firebase-firestore.js':firestore}[p];
 if(mock){res.setHeader('Content-Type','text/javascript');return res.end(mock)}
 const file=path.resolve(root,'.'+p);if(!file.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
 const bytes=await fs.readFile(file);res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
 if(req.headers.range&&p.endsWith('.mp3')){const m=req.headers.range.match(/bytes=(\d+)-(\d*)/),start=+m[1],end=m[2]?Math.min(+m[2],bytes.length-1):bytes.length-1;res.writeHead(206,{'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+bytes.length,'Content-Length':end-start+1});return res.end(bytes.subarray(start,end+1))}
 res.setHeader('Content-Length',bytes.length);res.end(bytes);
 }catch{res.writeHead(404);res.end('not found')}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port+'/adaptive.html';
const browser=await chromium.launch({headless:true});
async function init(options,label){const ctx=await browser.newContext(options);await ctx.addInitScript(()=>{
 window.__audioEvents=[];
 const NativeAudio=window.Audio;
 window.Audio=new Proxy(NativeAudio,{construct(Target,args){const a=new Target(...args);let played=false;a.addEventListener('playing',()=>{played=true;window.__audioEvents.push({event:'playing',src:a.src});});a.addEventListener('ended',()=>window.__audioEvents.push({event:'ended',src:a.src,played,duration:a.duration,currentTime:a.currentTime}));a.addEventListener('error',()=>window.__audioEvents.push({event:'error',src:a.src}));return a}});
 });const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message)); await page.goto(url);return {ctx,page,errors,label};}
async function verifyLayout(page){const sizes=await page.evaluate(()=>({w:document.documentElement.scrollWidth,v:innerWidth}));assert.ok(sizes.w<=sizes.v+2,JSON.stringify(sizes));}
async function exam(page,label){await page.locator('#start').click();let n=0,listening=0;
 while(await page.locator('#test').isVisible()){
 const q=await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('collectEnglish:adaptive:v3')),i=s.current.items[s.pos];const q=AdaptiveCore.getPool(QUESTION_BANK,ADAPTIVE_EXTRA).find(q=>q.id===i.id);return {id:q.id,skill:q.skill,path:q.audioPath,choice:i.order.indexOf(q.answer)}});
 if(q.skill==='Listening'){listening++;assert.ok(q.path.startsWith('audio/kokoro/'));await page.locator('#listen').click();await page.waitForFunction(p=>window.__audioEvents.some(e=>e.event==='ended'&&e.src.endsWith(p)&&e.played&&e.duration>0&&e.currentTime>=e.duration-.15),q.path,{timeout:45000});await page.waitForFunction(()=>[...document.querySelectorAll('#choices button')].every(b=>!b.disabled));assert.ok(!(await page.evaluate(()=>window.__audioEvents)).some(e=>e.event==='error'));console.log(label,'played native MP3 to end',q.id);}
 await page.locator('#choices button').nth(q.choice).click();await page.locator('#next').click();n++;assert.ok(n<=24);await verifyLayout(page);}
 await page.locator('#result').waitFor({state:'visible'});assert.ok(n>=12&&listening>=3);assert.match(await page.locator('#reportMeta').innerText(),/Typed Student/);assert.equal(await page.locator('#resultLevel').innerText(),'C2');console.log(label,'completed',n,'questions with',listening,'native listening clips');
}
try{
 const d=await init({viewport:{width:1366,height:768}},'desktop');await d.page.locator('#cloudLogin').click();await d.page.locator('#studentName').fill('Typed Student');await d.page.locator('#confirmName').click();await d.page.waitForFunction(()=>document.querySelector('#profileSyncStatus').textContent.includes('تم حفظ اسم'));assert.equal(profiles.get('E2E-A').studentName,'Typed Student');
 await d.page.reload();await d.page.locator('#start').waitFor({state:'visible'});assert.equal(await d.page.locator('#entryDialog').evaluate(e=>e.open),false);assert.match(await d.page.locator('#homeWelcome').innerText(),/Typed Student/);
 await exam(d.page,'desktop');await d.page.locator('#cloudSave').click();await d.page.waitForFunction(()=>document.querySelector('#cloudSaveStatus').textContent.includes('تم حفظ النتيجة'));assert.equal([...attempts.values()][0].studentName,'Typed Student');assert.deepEqual(d.errors,[]);await d.ctx.close();
 const m=await init({...devices['Pixel 7']},'mobile');await m.page.locator('#cloudLogin').click();await m.page.locator('#start').waitFor({state:'visible'});assert.equal(await m.page.locator('#entryDialog').evaluate(e=>e.open),false);assert.match(await m.page.locator('#homeWelcome').innerText(),/Typed Student/);await verifyLayout(m.page);await exam(m.page,'mobile');assert.deepEqual(m.errors,[]);await m.ctx.close();
 console.log('PASS desktop/mobile full adaptive test, real MP3 playback, same-device reload, cross-device profile restore, result name, no JS errors (mock auth and Firestore only).');
}finally{await browser.close();server.close();}
