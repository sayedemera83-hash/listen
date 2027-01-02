import assert from 'node:assert/strict';
import fs from 'node:fs';
import {UNITS,review,dueCards,progress,quiz,seeded,empty,validate,GRAMMAR_PRACTICE,DAY,normalize} from '../learning-core.mjs';
import {checkUnit} from '../book-access.mjs';
import {itemAnalysis,skillAnalysis} from '../analytics.mjs';
const groups=UNITS.map((_,i)=>JSON.parse(fs.readFileSync(new URL('../data/unit-'+(i+1)+'.json',import.meta.url),'utf8'))),all=groups.flat();
assert.equal(groups.length,8);const purchase=fs.readFileSync(new URL('../buy.html',import.meta.url),'utf8');assert.match(purchase,/https:\/\/wa\.me\/201555520561\?text=/);assert.match(purchase,/mailto:sayed\.social\.ems@gmail\.com/);assert.doesNotMatch(purchase,/Visa|Mastercard|فيزا|Paymob/i);groups.forEach((g,i)=>assert.equal(checkUnit(g,i+1),g));assert.throws(()=>checkUnit([['u1-x','a','ب',1]],1));assert.equal(all.length,160);assert.ok(groups.every(g=>g.length===20));assert.equal(all.length,new Set(all.map(e=>e[0])).size);
for(const g of groups){assert.ok(g.length>=10);for(const e of g){assert.match(e[1],/[a-z]/i);assert.match(e[2],/[\u0600-\u06ff]/);assert.ok(e[3]>=1&&e[3]<=957);}const qs=quiz(g,10,seeded('2027-01-02'));assert.equal(qs.length,10);for(const q of qs){assert.equal(q.options.length,4);assert.equal(new Set(q.options.map(normalize)).size,4);assert.ok(q.options.includes(q.correct));}}
assert.deepEqual(quiz(all,10,seeded('2027-01-02')),quiz(all,10,seeded('2027-01-02')));
assert.ok(GRAMMAR_PRACTICE.length>=10);for(const q of GRAMMAR_PRACTICE)assert.ok(q.options.includes(q.correct));
let s=empty(),now=Date.now(),e=all[0];assert.equal(dueCards([e],s,now).length,1);s.cards[e[0]]=review(null,true,now);assert.equal(s.cards[e[0]].due,now+DAY);assert.equal(dueCards([e],s,now).length,0);s.cards[e[0]]=review(s.cards[e[0]],true,now);s.cards[e[0]]=review(s.cards[e[0]],true,now);assert.equal(progress([e],s).mastered,1);s.cards[e[0]]=review(s.cards[e[0]],false,now);assert.equal(progress([e],s).mastered,0);assert.deepEqual(validate(s,all),s);assert.deepEqual(validate({v:1,cards:{evil:{stage:6,due:now}}},all),empty());
const q={id:'x',question:'test',answer:0,level:'A1',skill:'Grammar'},items=itemAnalysis([{v:3,answers:'ok'},{v:3,answers:'ok'}],()=>[{items:[{id:'x',answer:0},{id:'x',answer:-1}]}],[q]);assert.equal(items[0].n,2);assert.equal(items[0].rate,1);assert.equal(skillAnalysis([{sub:[2,1,0,'—'],subMax:[3,3,3,0]}])[3].rate,null);
console.log('PASS eight book units, dictionary IDs, 10-question quizzes, deterministic daily challenge, spaced-review timing, progress backup validation, descriptive analytics.');
