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
const profile=new JSDOM(inline(index,['bank-300-v2.js','adaptive-bank.js','adaptive-core.js','scoring-v2.js','selection-v2.js','display-settings.js']),{url:'https://example.test/english-level/?account=profile',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.scrollTo=()=>{};w.confirm=()=>true;}});
const pd=profile.window.document;
assert.equal(pd.querySelector('#homeTitle').textContent,'ملفي الشخصي');assert.equal(profile.window.location.search,'?account=profile');
assert.equal(pd.querySelector('#home').getAttribute('aria-labelledby'),'homeTitle');
assert.equal(pd.querySelector('#home a').getAttribute('href'),'./adaptive.html');assert.equal(pd.querySelector('#home a').textContent,'الذهاب إلى الاختبار التكيفي');
for(const id of ['start','startFull','homeSpeaking','homeWriting'])assert.ok(pd.getElementById(id)?.closest('div[hidden]'),id);
assert.equal(profile.window.testBridge.current(),'home');assert.ok(pd.querySelector('#settingsDialog #leave'));assert.ok(!pd.querySelector('header #leave'));assert.equal(pd.querySelector('header').dir,'ltr');assert.equal(pd.querySelector('[data-nav-toggle]').getAttribute('aria-controls'),'access');profile.window.close();
let uid=null;
const test=new JSDOM(inline(adaptive,['display-settings.js','bank-300-v2.js','adaptive-bank.js','adaptive-core.js','study-plan.js','adaptive-app.js']),{url:'https://example.test/english-level/adaptive.html',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.scrollTo=()=>{};w.confirm=()=>true;w.adaptiveCloud={uid:()=>uid,refresh:()=>{},saveName:async name=>name};}});
const w=test.window,d=w.document,el=id=>d.getElementById(id),KEY='collectEnglish:adaptive:v3',GUEST=KEY+':guest';
assert.equal(el('entryDialog').open,false);assert.equal(el('start').disabled,false);assert.equal(el('homeActions').hidden,false);assert.match(el('start').textContent,/ضيف/);assert.equal(el('production'),null);
assert.equal(el('homeLogin').hidden,false);el('homeLogin').click();assert.equal(el('entryDialog').open,true);assert.equal(el('loginStep').hidden,false);el('closeEntry').click();assert.equal(el('home').hidden,false);assert.equal(el('entryDialog').open,false);
el('start').click();assert.equal(el('test').hidden,false);assert.equal(el('entryDialog').open,false);assert.equal(JSON.parse(w.localStorage.getItem(GUEST)).ownerUid,null);
el('saveExit').click();assert.equal(el('resume').hidden,false);el('resume').click();assert.equal(el('test').hidden,false);
let answered=0;while(!el('test').hidden&&answered<24){if(!el('audioBox').hidden)el('skipAudio').click();else el('choices').children[0].click();el('next').click();answered++;}
assert.ok(answered>=12&&answered<=24);assert.equal(el('result').hidden,false);assert.equal(el('skillFeedback').children.length,4);assert.equal(el('studyPlan').children.length,4);assert.equal(w.adaptiveBridge.snapshot().ownerUid,null);assert.equal(w.adaptiveBridge.snapshot().receipt,null);
el('cloudSave').click();assert.equal(el('entryDialog').open,true);el('closeEntry').click();assert.equal(el('result').hidden,false);assert.equal(el('entryDialog').open,false);
w.adaptiveBridge.requestLogin();uid='A';w.adaptiveBridge.checkOwner(uid);assert.equal(el('nameStep').hidden,false);assert.equal(el('confirmName').disabled,true);el('studentName').value='Example Student';el('studentName').dispatchEvent(new w.Event('input'));el('confirmName').click();await new Promise(r=>setTimeout(r,0));assert.equal(el('entryDialog').open,false);assert.equal(el('result').hidden,false);assert.equal(el('homeLogin').hidden,true);assert.equal(w.adaptiveBridge.snapshot().ownerUid,null,'sign-in does not claim guest result');
const id=w.adaptiveBridge.snapshot().id;assert.equal(w.adaptiveBridge.adoptGuest(id,'B'),null);assert.equal(w.adaptiveBridge.adoptGuest(id,'A').name,'Example Student');assert.equal(w.adaptiveBridge.snapshot().ownerUid,'A');assert.equal(w.localStorage.getItem(GUEST),null);
uid=null;w.adaptiveBridge.checkOwner(null);assert.equal(el('home').hidden,false);assert.equal(el('start').disabled,false);assert.equal(el('resume').hidden,true);assert.equal(w.adaptiveBridge.snapshot(),null);assert.equal(el('studentName').value,'');assert.equal(el('homeLogin').hidden,false);
el('start').click();const guest=JSON.parse(w.localStorage.getItem(GUEST));assert.equal(guest.ownerUid,null);assert.equal(guest.name,'');
w.close();assert.deepEqual(errors,[]);console.log('PASS guest start/resume/full attempt, skipped listening, report recommendations, optional login, explicit guest adoption, account isolation, signed-out guest start.');
