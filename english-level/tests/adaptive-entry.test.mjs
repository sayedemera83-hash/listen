import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {JSDOM,VirtualConsole} from 'jsdom';
const root=new URL('../',import.meta.url),read=name=>fs.readFileSync(new URL(name,root),'utf8');
const index=read('index.html'),adaptive=read('adaptive.html');
const redirect=index.match(/<meta charset="utf-8">\s*<script>([\s\S]*?)<\/script>/)?.[1];
assert.ok(redirect,'redirect immediately follows charset');
for(const [search,expected] of [['','./adaptive.html'],['?account=profile',null],['?account=other','./adaptive.html'],['?x=1&account=profile',null]]){
 let target=null;vm.runInNewContext(redirect,{URLSearchParams,location:{search,replace(value){target=value;}}});assert.equal(target,expected);
}
const errors=[];const vc=new VirtualConsole();vc.on('jsdomError',e=>{if(!/Not implemented: navigation to another Document/.test(e.message))errors.push(e.message);});
function inline(html,names){for(const name of names)html=html.replace(new RegExp('<script src="(?:\\./)?'+name.replace('.','\\.')+'(?:\\?[^\"]*)?"></script>'),()=>'<script>'+read(name)+'</script>');return html;}
const profile=new JSDOM(inline(index,['bank-300-v2.js','adaptive-bank.js','adaptive-core.js','scoring-v2.js','selection-v2.js']),{url:'https://example.test/english-level/?account=profile',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.scrollTo=()=>{};w.confirm=()=>true;}});
const pd=profile.window.document;
assert.equal(pd.querySelector('#homeTitle').textContent,'ملفي الشخصي');assert.equal(profile.window.location.search,'?account=profile');
assert.equal(pd.querySelector('#home').getAttribute('aria-labelledby'),'homeTitle');
assert.equal(pd.querySelector('#home a').getAttribute('href'),'./adaptive.html');assert.equal(pd.querySelector('#home a').textContent,'الذهاب إلى الاختبار التكيفي');
for(const id of ['start','startFull','homeSpeaking','homeWriting'])assert.ok(pd.getElementById(id)?.closest('div[hidden]'),id);
assert.equal(profile.window.testBridge.current(),'home');profile.window.close();
let uid=null,showEntry=null;
const test=new JSDOM(inline(adaptive,['bank-300-v2.js','adaptive-bank.js','adaptive-core.js','adaptive-app.js']),{url:'https://example.test/english-level/adaptive.html',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.scrollTo=()=>{};w.confirm=()=>true;w.adaptiveCloud={uid:()=>uid,refresh:()=>{}};const set=w.setTimeout.bind(w);w.setTimeout=(fn,ms,...args)=>{if(ms===3000){showEntry=()=>fn(...args);return 1;}return set(fn,ms,...args);};}});
const w=test.window,d=w.document,el=id=>d.getElementById(id);
assert.ok(![...d.querySelectorAll('header a')].some(a=>a.textContent.trim()==='الاختبار السابق'));assert.ok(el('cloudProfile'));assert.equal(el('studentName').required,true);assert.equal(el('home').contains(el('studentName')),false,'no inline entry form');assert.equal(el('entryDialog').open,false,'cover visible initially');assert.equal(el('loginStep').hidden,false);assert.equal(el('nameStep').hidden,true);assert.equal(typeof showEntry,'function');showEntry();assert.equal(el('entryDialog').open,true,'gate opens after scheduled 3 seconds');assert.equal(el('entryDialog').getAttribute('aria-labelledby'),'entryTitle');const cancel=new w.Event('cancel',{cancelable:true});el('entryDialog').dispatchEvent(cancel);assert.equal(cancel.defaultPrevented,true);
assert.equal(el('start').disabled,true);el('start').onclick();assert.equal(el('home').hidden,false);
el('studentName').value='Example Student';el('studentName').dispatchEvent(new w.Event('input'));assert.equal(el('start').disabled,true,'name alone is insufficient');
el('studentName').value='   ';uid='A';w.adaptiveBridge.checkOwner(uid);assert.equal(el('entryDialog').open,true);assert.equal(el('loginStep').hidden,true);assert.equal(el('nameStep').hidden,false);assert.equal(el('entryDialog').getAttribute('aria-labelledby'),'nameTitle');assert.equal(el('start').disabled,true,'verified login alone or whitespace is insufficient');el('start').onclick();assert.equal(el('home').hidden,false);
el('studentName').value='  Example Student  ';el('studentName').dispatchEvent(new w.Event('input'));assert.equal(el('start').disabled,false);el('start').click();
assert.equal(el('entryDialog').open,false);assert.equal(el('home').hidden,true);assert.equal(el('test').hidden,false);assert.equal(el('choices').children.length,4);assert.ok(el('question').textContent.trim());
const state=JSON.parse(w.localStorage.getItem('collectEnglish:adaptive:v3'));assert.equal(state.ownerUid,'A');assert.equal(state.name,'Example Student');
el('saveExit').click();assert.equal(el('entryDialog').open,true);assert.equal(el('resume').hidden,false);el('resume').click();assert.equal(el('test').hidden,false);assert.equal(el('entryDialog').open,false);
uid=null;w.adaptiveBridge.refreshAccess();w.adaptiveBridge.checkOwner(null);assert.equal(el('home').hidden,false);assert.equal(el('entryDialog').open,true);assert.equal(el('loginStep').hidden,false);assert.equal(el('nameStep').hidden,true);assert.equal(el('start').disabled,true);assert.equal(el('resume').hidden,true);assert.equal(el('studentName').value,'');assert.equal(w.adaptiveBridge.snapshot(),null);w.close();
const old=new JSDOM(inline(adaptive,['bank-300-v2.js','adaptive-bank.js','adaptive-core.js','adaptive-app.js']),{url:'https://example.test/english-level/adaptive.html',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.scrollTo=()=>{};w.confirm=()=>true;w.localStorage.setItem('collectEnglish:adaptive:v3',JSON.stringify({...state,ownerUid:null,name:'Old Guest'}));w.adaptiveCloud={uid:()=>'B',refresh:()=>{}};}});
const od=old.window.document;assert.equal(od.getElementById('studentName').value,'');assert.equal(od.getElementById('resume').hidden,true);od.getElementById('resume').onclick();assert.equal(od.getElementById('home').hidden,false);assert.equal(old.window.adaptiveBridge.snapshot(),null);old.window.close();
assert.deepEqual(errors,[]);console.log('PASS adaptive redirect, profile exception, verified login and typed nonblank name required, owner-only resume, sign-out lock, no unexpected JS errors. Three-second entry dialog, Google-first/name-second flow also verified.');
