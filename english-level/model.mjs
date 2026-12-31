// Frozen v1 answer order. Each level has two answers per skill in ascending bank order.
export function makeModel({bank,levels,skills}){
 const groups=levels.flatMap(level=>skills.map(skill=>bank.filter(q=>q.level===level&&q.skill===skill)));
 if(groups.length!==20||groups.some(g=>g.length!==5))throw Error('Invalid bank version');
 function pack(pairs){
  const map=new Map(pairs);
  if(map.size!==pairs.length||![30,40].includes(pairs.length))throw Error('Incomplete form');
  const codes=groups.map(g=>g.map((q,i)=>map.has(q.id)?String(i)+q.options.indexOf(map.get(q.id)):'').join(''));
  score(codes);return codes;
 }
 function score(codes){
  if(!Array.isArray(codes)||codes.length!==20)throw Error('Bad record');
  const skip=codes[3]==='',sub=[0,0,0,0],bands=[0,0,0,0,0],heard=[0,0,0,0,0];
  codes.forEach((code,i)=>{
   if(i%4===3&&skip&&code==='')return;
   if(typeof code!=='string'||!/^[0-4][0-3][0-4][0-3]$/.test(code)||code[0]>=code[2])throw Error('Invalid pair');
   for(const p of [0,2])if(groups[i][+code[p]].answer===+code[p+1]){
    sub[i%4]++;bands[Math.floor(i/4)]++;if(i%4===3)heard[Math.floor(i/4)]++;
   }
  });
  let level='Pre-A1';
  for(let i=0;i<5;i++){if(bands[i]<(skip?4:6)+(i===4?1:0)||(!skip&&!heard[i]))break;level=levels[i]}
  const total=sub.reduce((a,b)=>a+b,0),max=skip?30:40;
  return {total,max,level,sub:skip?[...sub.slice(0,3),'—']:sub,percent:Math.round(total*100/max)};
 }
 return {pack,score};
}
