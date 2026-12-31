import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';
import '../scoring-v2.js';import {makeModel} from '../model-v2.mjs';
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
const data=fs.readFileSync(new URL('../bank-300-v2.js',import.meta.url),'utf8');const bank=JSON.parse(data.match(/const QUESTION_BANK=(.*);/)[1]),legacyBank=JSON.parse(data.match(/const LEGACY_BANK=(.*);/)[1]);
const levels=['A1','A2','B1','B2','B2+'],skills=['Grammar','Vocabulary','Reading','Listening'];
const model=makeModel({bank,legacyBank,levels,skills});
const cases=[[[8,8,8,8,8],'B2+',false],[[5,8,8,8,8],'B2+',true],[[8,5,4,3,2],'A1',false],[[5,5,5,5,5],'Pre-A1',false],[[5,8,5,8,8],'A2',true],[[8,2,8,8,8],'A1',true]];
function fixture(bands,skip=false,noListen=-1){
 const items=[],answers=[];
 for(let i=0;i<5;i++){
  let remaining=bands[i];
  const groups=skills.map(skill=>bank.filter(q=>q.level===levels[i]&&q.skill===skill).slice(0,2));
  // Allocate a correct listening answer first whenever possible (except explicit failure).
  const hit=skip||noListen===i?0:Math.min(2,remaining);remaining-=hit;
  for(let k=0;k<4;k++){if(skip&&k===3)continue;for(let j=0;j<2;j++){const q=groups[k][j];const correct=k===3?j<hit:remaining-->0;items.push(q);answers.push(correct?q.answer:(q.answer+1)%4);}}
 }
 const order=items.map((q,i)=>[q,answers[i]]).sort((a,b)=>Number(a[0].skill==='Listening')-Number(b[0].skill==='Listening'));
 return {items:order.map(v=>v[0]),answers:order.map(v=>v[1])};
}
const gradeSource=html.slice(html.indexOf('function grade('),html.indexOf('function meter('));
function browserScore(bands,skip=false,noListen=-1){const f=fixture(bands,skip,noListen);const ctx=vm.createContext({items:f.items,originalCount:30,levels,placementScoring:globalThis.placementScoring,placementPolicy:{classify:(b,h,s)=>globalThis.placementScoring.estimate(b,h,s,2)},answers:f.answers});return vm.runInContext(gradeSource+'\ngrade(answers,'+skip+')',ctx);}
function modelScore(bands,skip=false,version=2,noListen=-1){const f=fixture(bands,skip,noListen);return model.score(model.pack(f.items.map((q,i)=>[q.id,q.options[f.answers[i]]])),version);}
for(const [bands,level,warn] of cases){const g=browserScore(bands),m=modelScore(bands);assert.equal(g.earned,level);assert.equal(m.level,level);assert.equal(g.inconsistent,warn);assert.equal(m.inconsistent,warn);assert.equal(g.total,m.total);console.log(bands.join(','),level,warn?'warning':'no warning');}
const v1=levels.flatMap(l=>skills.map(sk=>legacyBank.filter(q=>q.level===l&&q.skill===sk).slice(0,2).map((q,i)=>''+i+q.answer).join('')));assert.equal(model.score(v1,1).level,'B2+');assert.equal(placementScoring.estimate([5,8,8,8,8],[1,2,2,2,2],false,1).level,'Pre-A1');
assert.equal(browserScore([3,6,6,6,6],true).earned,'B2+');
assert.equal(modelScore([3,6,6,6,6],true).max,30);
assert.equal(browserScore([6,8,8,8,8],false,0).earned,'Pre-A1');
assert.equal(modelScore([6,8,8,8,8],false,2,0).level,'Pre-A1');
console.log('PASS: grade/model.score parity, v1 compatibility, skip, listening condition.');
