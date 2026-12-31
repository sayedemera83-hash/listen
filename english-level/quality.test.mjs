import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {makeModel} from './model-v2.mjs';
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync(new URL('./bank-300-v2.js',import.meta.url),'utf8')+'\nglobalThis.data={bank:QUESTION_BANK,legacyBank:LEGACY_BANK,tasks:productionVariants}',ctx);
vm.runInContext(fs.readFileSync(new URL('./scoring-v2.js',import.meta.url),'utf8'),ctx);
vm.runInContext(fs.readFileSync(new URL('./selection-v2.js',import.meta.url),'utf8'),ctx);
const {bank,legacyBank,tasks}=ctx.data,levels=['A1','A2','B1','B2','B2+'],skills=['Grammar','Vocabulary','Reading','Listening'];
assert.equal(bank.length,300);assert.equal(new Set(bank.map(q=>q.id)).size,300);
assert.equal(new Set(bank.map(q=>q.question+(q.passage||q.audio||''))).size,300);
for(const l of levels){assert.equal(tasks[l].length,10);for(const sk of skills)assert.equal(bank.filter(q=>q.level===l&&q.skill===sk).length,15);}
for(const q of bank){assert.equal(new Set(q.options).size,4);assert.ok(q.options[q.answer]);assert.ok(q.canDo);if(q.skill==='Listening')assert.ok(q.audio&&q.audioPath);}
const model=makeModel({bank,legacyBank,levels,skills});
let history=[],seen=new Set();
for(let i=0;i<8;i++){
 const draw=ctx.placementPolicy.select(bank,levels,skills,history);history=draw.history;
 assert.equal(draw.ids.length,40);assert.equal(draw.ids.filter(id=>!seen.has(id)).length,i<7?40:20);draw.ids.forEach(id=>seen.add(id));
 const pairs=draw.ids.map(id=>{const q=bank.find(q=>q.id===id);return [id,q.options[q.answer]]});
 const result=model.score(model.pack(pairs),2);assert.equal(result.total,40);assert.equal(result.level,'B2+');
 const skip=pairs.filter(([id])=>bank.find(q=>q.id===id).skill!=='Listening');assert.equal(model.score(model.pack(skip),2).max,30);
}
assert.equal(ctx.placementPolicy.classify([5,8,8,8,8],[1,2,2,2,2],false,levels).level,'B2+');
assert.equal(ctx.placementPolicy.classify([5,8,8,8,8],[1,2,2,2,2],false,levels).inconsistent,true);
assert.equal(ctx.placementPolicy.classify([6,6,0,0,0],[1,1,0,0,0],false,levels).level,'A2');
const legacyCodes=levels.flatMap(l=>skills.map(sk=>legacyBank.filter(q=>q.level===l&&q.skill===sk).slice(0,2).map((q,i)=>''+i+q.answer).join('')));
assert.equal(model.score(legacyCodes,1).total,40);
console.log('PASS: bank, task counts, 8 draws, no repeats, both score versions, skip and inconsistent.');
