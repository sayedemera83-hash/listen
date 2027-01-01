// Frozen v3 adaptive codec; v1/v2 remain in model-v2.mjs. Never reorder this bank for saved v3 attempts.
export function makeAdaptiveModel({bank,extra,core}){
 const C=core,pool=C.getPool(bank,extra),groups=C.LEVELS.map(l=>C.SKILLS.map(s=>pool.filter(q=>q.level===l&&q.skill===s))),map=new Map(pool.map(q=>[q.id,q]));
 if(groups.some((band,i)=>band.some(g=>g.length!==(i<4?15:4))))throw Error('Unexpected adaptive bank layout');
 function decode(encoded){
  if(typeof encoded!=='string'||encoded.length<39||encoded.length>78||encoded.length%13!==0)throw Error('Invalid adaptive record');
  const codes=encoded.match(/.{13}/g);if(!codes||codes.join('')!==encoded)throw Error('Invalid adaptive record');
  const rounds=[],seen=new Set();
  for(const code of codes){
   if(typeof code!=='string'||!/^[0-5](?:[0-9]{2}[0-3]){3}[0-9]{2}[0-3X]$/.test(code))throw Error('Invalid adaptive round');
   const l=Number(code[0]),level=C.LEVELS[l];
   if(C.next(rounds,pool)!==level)throw Error('Invalid adaptive path');
   const items=C.SKILLS.map((skill,i)=>{
    const n=Number(code.slice(1+i*3,3+i*3)),q=groups[l][i][n],a=code[3+i*3];
    if(!q||seen.has(q.id)||a==='X'&&skill!=='Listening')throw Error('Invalid adaptive item');
    seen.add(q.id);return {id:q.id,order:[0,1,2,3],answer:a==='X'?-1:Number(a),heard:skill==='Listening'&&a!=='X'};
   });rounds.push({level,items});
  }
  if(C.next(rounds,pool)!==null||!C.validState({version:1,rounds,current:null,finished:true},pool))throw Error('Incomplete adaptive attempt');
  return rounds;
 }
 function pack(rounds){
  if(!Array.isArray(rounds)||rounds.length<3||rounds.length>6)throw Error('Invalid rounds');
  const codes=rounds.map(r=>{
   const l=C.LEVELS.indexOf(r.level);if(l<0||r.items.length!==4)throw Error('Invalid level');
   return String(l)+r.items.map((i,s)=>{
    const n=groups[l][s].findIndex(q=>q.id===i.id),a=i.answer;
    if(n<0||!Number.isInteger(a)||a<-1||a>3||a===-1&&s!==3)throw Error('Invalid answer');
    return String(n).padStart(2,'0')+(a===-1?'X':String(a));
   }).join('');
  });
  const encoded=codes.join('');decode(encoded);return encoded;
 }
 function score(codes){
  const rounds=decode(codes),report=C.report(rounds,pool),subMax=C.SKILLS.map(s=>report.skills[s].assessed),sub=C.SKILLS.map(s=>report.skills[s].assessed?report.skills[s].correct:'—');
  const total=Object.values(report.skills).reduce((a,s)=>a+s.correct,0),max=report.assessed;
  return {level:report.level,total,max,percent:max?Math.round(total*100/max):0,sub,subMax,asked:report.count,inconsistent:report.uncertain,skipListening:subMax[3]===0,partialListening:report.skills.Listening.skipped>0&&subMax[3]>0,adaptive:true};
 }
 return {pack,score,decode};
}
