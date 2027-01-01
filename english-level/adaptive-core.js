/* Version 3 adaptive educational pilot. Browser-only, no calibrated CEFR claim. */
(function(root){
"use strict";
const LEVELS=Object.freeze(["A1","A2","B1","B2","C1","C2"]);
const SKILLS=Object.freeze(["Grammar","Vocabulary","Reading","Listening"]);
const MAX_ROUNDS=6;
function shuffle(values,random=Math.random){let a=[...values];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
function getPool(base,extra){const pool=[...base,...extra].filter(q=>LEVELS.includes(q.level));const ids=new Set();for(const q of pool){if(ids.has(q.id)||q.options.length!==4||!Number.isInteger(q.answer)||q.answer<0||q.answer>3)throw Error("Invalid bank");ids.add(q.id);}for(const l of LEVELS)for(const s of SKILLS)if(pool.filter(q=>q.level===l&&q.skill===s).length<2)throw Error("Incomplete bank");return pool;}
function draw(pool,level,used=[],history=[],random=Math.random){
 const past=new Map(history.map((id,i)=>[id,i])),excluded=new Set(used);
 return SKILLS.map(skill=>{const candidates=pool.filter(q=>q.level===level&&q.skill===skill&&!excluded.has(q.id)).map(q=>({q,rank:past.get(q.id)??-1,tie:random()})).sort((a,b)=>a.rank-b.rank||a.tie-b.tie);
 if(!candidates.length)throw Error("No fresh question");return {id:candidates[0].q.id,order:shuffle([0,1,2,3],random),answer:null,heard:false};});
}
function bands(rounds,pool){
 const map=new Map(pool.map(q=>[q.id,q]));let out=LEVELS.map(level=>({level,rounds:0,total:0,assessed:0,correct:0,decision:"untested"}));
 for(const round of rounds){const b=out[LEVELS.indexOf(round.level)];if(!b)continue;b.rounds++;for(const item of round.items){const q=map.get(item.id);if(!q)continue;b.total++;if(Number.isInteger(item.answer)&&item.answer>=0&&item.answer<=3){b.assessed++;b.correct+=Number(item.answer===q.answer);}}}
 for(const b of out)if(b.rounds){if(b.assessed<3||b.assessed/b.total<.75)b.decision="mixed";else if(b.rounds===1){b.decision=b.correct>=3?"pass":b.correct<=1?"fail":"mixed";}else {const p=b.correct/b.assessed;b.decision=p>=.7?"pass":p<=.45?"fail":"mixed";}}
 return out;
}
function next(rounds,pool){
 if(!rounds.length)return "A2";
 if(rounds.length>=MAX_ROUNDS)return null;
 const b=bands(rounds,pool),last=b[LEVELS.indexOf(rounds.at(-1).level)];
 if(last.decision==="mixed"&&last.rounds<2)return last.level;
 const high=b.reduce((n,x,i)=>x.decision==="pass"?i:n,-1);
 if(high<0){
  const low=b.findIndex(x=>x.rounds);
  if(low>0)return LEVELS[low-1];
  if(b[0].rounds<2)return LEVELS[0];
  if(rounds.length<3&&b[1].rounds<2)return LEVELS[1];
  return null;
 }
 if(high===LEVELS.length-1){
  return b[high].rounds<2?LEVELS[high]:null;
 }
 const upper=b[high+1];
 if(!upper.rounds)return upper.level;
 if(upper.decision==="mixed"&&upper.rounds<2)return upper.level;
 if(b[high].rounds<2)return LEVELS[high];
 if(rounds.length<3&&upper.rounds<2)return upper.level;
 return null;
}
function report(rounds,pool){
 const map=new Map(pool.map(q=>[q.id,q])),b=bands(rounds,pool);
 const high=b.reduce((n,x,i)=>x.decision==="pass"?i:n,-1);
 const skills=Object.fromEntries(SKILLS.map(s=>[s,{correct:0,assessed:0,skipped:0}]));
 for(const r of rounds)for(const i of r.items){const q=map.get(i.id);if(!q)continue;const s=skills[q.skill];if(Number.isInteger(i.answer)&&i.answer>=0&&i.answer<=3){s.assessed++;s.correct+=Number(i.answer===q.answer);}else s.skipped++;}
 const level=high>=0?LEVELS[high]:b[0].decision==="fail"?"Pre-A1":"Undetermined";
 const higher=high===LEVELS.length-1?null:b[high+1];
 const uncertain=level==="Undetermined"||b.some(x=>x.decision==="mixed"||x.assessed<x.total)||(higher!==null&&!higher.rounds)||high>=0&&b[high].rounds<2||high>=0&&b.slice(0,high).some(x=>x.decision==="fail");
 return {level,bands:b,skills,uncertain,count:rounds.length*4,assessed:Object.values(skills).reduce((s,x)=>s+x.assessed,0)};
}
function validState(state,pool){
 if(!state||state.version!==1||!Array.isArray(state.rounds)||state.rounds.length>MAX_ROUNDS||typeof state.finished!=="boolean")return false;
 const map=new Map(pool.map(q=>[q.id,q])),used=new Set();
 const validRound=(r,completed)=>r&&LEVELS.includes(r.level)&&Array.isArray(r.items)&&r.items.length===4&&r.items.every((i,j)=>{const q=map.get(i.id);if(!q||q.level!==r.level||q.skill!==SKILLS[j]||used.has(i.id)||!Array.isArray(i.order)||i.order.length!==4||new Set(i.order).size!==4||!i.order.every(x=>Number.isInteger(x)&&x>=0&&x<=3)||!(i.answer===null&&!completed||Number.isInteger(i.answer)&&i.answer>=-1&&i.answer<=3)||i.answer===-1&&q.skill!=="Listening"||typeof i.heard!=="boolean")return false;used.add(i.id);return true;});
 if(!state.rounds.every(r=>validRound(r,true)))return false;
 if(state.finished)return state.rounds.length>=3&&!state.current;
 return state.rounds.length<MAX_ROUNDS&&validRound(state.current,false)&&Number.isInteger(state.pos)&&state.pos>=0&&state.pos<4;
}
function writingFeedback(text,min,max){
 const words=(String(text).match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]),lower=words.map(w=>w.toLowerCase()),unique=new Set(lower);
 const sentences=String(text).trim().split(/[.!?]+/).filter(s=>/[A-Za-z]/.test(s)).length;
 const freq=new Map();for(const w of lower)if(w.length>=5)freq.set(w,(freq.get(w)||0)+1);
 const repeated=[...freq].filter(([,n])=>n>=4).sort((a,b)=>b[1]-a[1]).slice(0,5);
 return {words:words.length,unique:unique.size,sentences,repeated,target:words.length<min?"short":words.length>max?"long":"within",ends:/[.!?]\s*$/.test(text),paragraphs:String(text).trim().split(/\n\s*\n/).filter(s=>/[A-Za-z]/.test(s)).length};
}
root.AdaptiveCore=Object.freeze({LEVELS,SKILLS,MAX_ROUNDS,getPool,shuffle,draw,bands,next,report,validState,writingFeedback});
})(globalThis);
