// V1 remains frozen for historical records. V2 uses two decimal digits per item index.
export function makeModel({bank,legacyBank,levels,skills}){
 const group=b=>levels.flatMap(level=>skills.map(skill=>b.filter(q=>q.level===level&&q.skill===skill)));
 const groups=group(bank),old=group(legacyBank);
 if(groups.length!==20||groups.some(g=>g.length!==15)||old.some(g=>g.length!==5))throw Error('Invalid bank version');
 function pack(pairs){
  const map=new Map(pairs);
  if(map.size!==pairs.length||![30,40].includes(pairs.length))throw Error('Incomplete form');
  const codes=groups.map(g=>g.map((q,i)=>map.has(q.id)?String(i).padStart(2,'0')+q.options.indexOf(map.get(q.id)):'').join(''));
  score(codes,2);return codes;
 }
 function score(codes,v=1){
  if(!Array.isArray(codes)||codes.length!==20||![1,2].includes(v))throw Error('Bad record');
  const set=v===1?old:groups,step=v===1?2:3;
  const skip=codes[3]==='',sub=[0,0,0,0],bands=[0,0,0,0,0],heard=[0,0,0,0,0];
  codes.forEach((code,i)=>{
   if(i%4===3&&skip&&code==='')return;
   if(typeof code!=='string'||code.length!==step*2)throw Error('Invalid pair');
   const indexes=[];
   for(const p of [0,step]){
    const part=code.slice(p,p+step);
    if(!/^\d+[0-3]$/.test(part))throw Error('Invalid code');
    const index=Number(part.slice(0,-1)),answer=Number(part.at(-1));
    if(!set[i][index]||indexes.includes(index)||indexes.length&&index<=indexes[0])throw Error('Invalid item');
    indexes.push(index);
    if(set[i][index].answer===answer){sub[i%4]++;bands[Math.floor(i/4)]++;if(i%4===3)heard[Math.floor(i/4)]++;}
   }
  });
  const passed=bands.map((n,i)=>n>=(skip?4:6)+(i===4?1:0)&&(skip||heard[i]>0));
  const first=passed.indexOf(false),level=first<0?levels.at(-1):passed.slice(first+1).some(Boolean)?'Inconsistent':first===0?'Pre-A1':levels[first-1];
  const total=sub.reduce((a,b)=>a+b,0),max=skip?30:40;
  return {total,max,level,sub:skip?[...sub.slice(0,3),'—']:sub,percent:Math.round(total*100/max)};
 }
 return {pack,score};
}
