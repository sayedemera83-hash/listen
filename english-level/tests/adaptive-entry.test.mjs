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
function inline(html,names){for(const name of names)html=html.replace(new RegExp('<script src="(?:\\./)?'+name.replace('.','\\.')+'"></script>'),()=>'<script>'+read(name)+'</script>');return html;}
const profile=new JSDOM(inline(index,['bank-300-v2.js','adaptive-bank.js','adaptive-core.js','scoring-v2.js','selection-v2.js']),{url:'https://example.test/english-level/?account=profile',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.scrollTo=()=>{};w.confirm=()=>true;}});
const pd=profile.window.document;
assert.equal(pd.querySelector('#homeTitle').textContent,'ملفي الشخصي');assert.equal(profile.window.location.search,'?account=profile');
assert.equal(pd.querySelector('#home').getAttribute('aria-labelledby'),'homeTitle');
assert.equal(pd.querySelector('#home a').getAttribute('href'),'./adaptive.html');assert.equal(pd.querySelector('#home a').textContent,'الذهاب إلى الاختبار التكيفي');
for(const id of ['start','startFull','homeSpeaking','homeWriting'])assert.ok(pd.getElementById(id)?.closest('div[hidden]'),id);
assert.equal(profile.window.testBridge.current(),'home');profile.window.close();
const test=new JSDOM(inline(adaptive,['bank-300-v2.js','adaptive-bank.js','adaptive-core.js','adaptive-app.js']),{url:'https://example.test/english-level/adaptive.html',runScripts:'dangerously',virtualConsole:vc,beforeParse(w){w.scrollTo=()=>{};w.confirm=()=>true;}});
const d=test.window.document;assert.ok(![...d.querySelectorAll('header a')].some(a=>a.textContent.trim()==='الاختبار السابق'));assert.ok(d.getElementById('cloudProfile'));
d.getElementById('start').click();assert.equal(d.getElementById('home').hidden,true);assert.equal(d.getElementById('test').hidden,false);assert.equal(d.getElementById('choices').children.length,4);assert.ok(d.getElementById('question').textContent.trim());test.window.close();
assert.deepEqual(errors,[]);console.log('PASS adaptive entry redirect, profile exception, hidden legacy controls, new adaptive attempt, no unexpected JS errors (DOM simulation).');
