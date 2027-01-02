// Descriptive statistics for loaded, authorized V3 attempts; not psychometric calibration.
export function itemAnalysis(rows,decode,pool){
 const byId=new Map(pool.map(q=>[q.id,q])),map=new Map();
 for(const r of rows){if(r.v!==3)continue;let rounds;try{rounds=decode(r.answers);}catch{continue;}
 for(const item of rounds.flatMap(r=>r.items)){const q=byId.get(item.id);if(!q||item.answer<0)continue;const a=map.get(q.id)||{id:q.id,question:q.question,level:q.level,skill:q.skill,n:0,right:0};a.n++;a.right+=Number(q.answer===item.answer);map.set(q.id,a);}}
 return [...map.values()].map(x=>({...x,rate:x.right/x.n})).sort((a,b)=>a.rate-b.rate||b.n-a.n||a.id.localeCompare(b.id));
}
export function skillAnalysis(rows){return ['Grammar','Vocabulary','Reading','Listening'].map((skill,i)=>{let n=0,right=0;for(const row of rows){const max=row.subMax?.[i]??10,val=row.sub?.[i];if(Number.isFinite(val)&&Number.isFinite(max)&&max>0){n+=max;right+=val;}}return {skill,n,right,rate:n?right/n:null};});}
