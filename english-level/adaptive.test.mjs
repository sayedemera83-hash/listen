import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({});ctx.window=ctx;
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
vm.runInContext(read('./bank-300-v2.js')+'\nwindow.baseBank=QUESTION_BANK;window.baseTasks=productionVariants;',ctx);
vm.runInContext(read('./adaptive-bank.js'),ctx);
vm.runInContext(read('./adaptive-core.js'),ctx);
new vm.Script(read('./adaptive-app.js'));
const C=ctx.AdaptiveCore,pool=C.getPool(ctx.baseBank,ctx.ADAPTIVE_EXTRA);
assert.equal(ctx.baseBank.length,300);
assert.equal(pool.length,272);
assert.equal(ctx.ADAPTIVE_EXTRA.length,32);
assert.equal(new Set(pool.map(q=>q.id)).size,pool.length);
assert.equal(Object.values(ctx.baseTasks).flat().flatMap(t=>t.audioPaths).filter(Boolean).length,0);
for(const q of pool)if(q.audioPath)assert.ok(fs.existsSync(new URL(q.audioPath,import.meta.url)));
function trial(answer,random=Math.random){
 const rounds=[],seen=[];let level;
 while((level=C.next(rounds,pool))){
  const items=C.draw(pool,level,seen,[],random);
  for(const i of items){const q=pool.find(q=>q.id===i.id);i.answer=answer(q);i.heard=q.skill==='Listening'&&i.answer!==-1;seen.push(i.id);}
  rounds.push({level,items});assert.ok(rounds.length<=6);
 }
 const report=C.report(rounds,pool);
 assert.ok(report.count>=12&&report.count<=24);assert.equal(new Set(seen).size,seen.length);
 assert.ok(C.validState({version:1,rounds,current:null,finished:true},pool));
 return report;
}
for(let i=-1;i<6;i++)assert.equal(trial(q=>C.LEVELS.indexOf(q.level)<=i?q.answer:(q.answer+1)%4).level,i<0?'Pre-A1':C.LEVELS[i]);
let seed=391;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
for(let i=0;i<500;i++)trial(q=>q.skill==='Listening'&&random()<.1?-1:random()<.5?q.answer:(q.answer+1)%4,random);
const skipped=trial(q=>q.skill==='Listening'?-1:q.answer);assert.ok(skipped.uncertain);assert.equal(skipped.skills.Listening.assessed,0);
assert.equal(C.writingFeedback("Hello. This is a test.",2,10).words,5);
console.log('PASS: adaptive levels Pre-A1 through C2, 500 seeded trials, lengths, unique items, audio paths, skip and local metrics.');
