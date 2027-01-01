import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';import {makeAdaptiveModel} from './adaptive-model.mjs';
const ctx=vm.createContext({});ctx.window=ctx;const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
vm.runInContext(read('./bank-300-v2.js')+'\nwindow.base=QUESTION_BANK;',ctx);
vm.runInContext(read('./adaptive-bank.js'),ctx);vm.runInContext(read('./adaptive-core.js'),ctx);
const C=ctx.AdaptiveCore,pool=C.getPool(ctx.base,ctx.ADAPTIVE_EXTRA),m=makeAdaptiveModel({bank:ctx.base,extra:ctx.ADAPTIVE_EXTRA,core:C});
let seed=981;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
const fullPattern=/^1((0[0-9]|1[0-4])[0-3]){3}(0[0-9]|1[0-4])[0-3X]([0-3]((0[0-9]|1[0-4])[0-3]){3}(0[0-9]|1[0-4])[0-3X]|[45](0[0-3][0-3]){3}0[0-3][0-3X]){2,5}$/;
const pattern=/^([0-3]((0[0-9]|1[0-4])[0-3]){3}(0[0-9]|1[0-4])[0-3X]|[45](0[0-3][0-3]){3}0[0-3][0-3X])$/;
function trial(fn){
 const rounds=[],seen=[];let level;while(level=C.next(rounds,pool)){
  const items=C.draw(pool,level,seen,[],random);for(const i of items){const q=pool.find(q=>q.id===i.id);i.answer=fn(q);i.heard=q.skill==='Listening'&&i.answer!==-1;seen.push(q.id);}rounds.push({level,items});
 }
 const encoded=m.pack(rounds),codes=encoded.match(/.{13}/g),score=m.score(encoded),r=C.report(rounds,pool);assert.ok(fullPattern.test(encoded));assert.ok(codes.every(c=>pattern.test(c)));assert.equal(codes[0][0],'1');assert.equal(score.level,r.level);assert.equal(score.max,r.assessed);assert.equal(score.asked,r.count);assert.equal(score.subMax.reduce((a,b)=>a+b,0),score.max);return {codes,score};
}
for(let i=-1;i<6;i++){const r=trial(q=>C.LEVELS.indexOf(q.level)<=i?q.answer:(q.answer+1)%4);assert.equal(r.score.level,i<0?'Pre-A1':C.LEVELS[i]);}
for(let i=0;i<500;i++)trial(q=>q.skill==='Listening'&&random()<.15?-1:random()<.5?q.answer:(q.answer+1)%4);
const all=trial(q=>q.answer).codes;assert.throws(()=>m.score(all.slice(1).join('')));assert.throws(()=>m.score(['4000000000000',...all.slice(1)].join('')));assert.throws(()=>m.score(['1990000000000',...all.slice(1)].join('')));
assert.throws(()=>m.score(['100000X000000',...all.slice(1)].join('')));assert.throws(()=>m.score([...all,'1000000000000'].join('')));
console.log('PASS: adaptive v3 codec, scoring parity, 500 seeded attempts and malformed record rejection.');
