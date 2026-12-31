// Educational placement v2. History is ordered least-recently seen first.
(function(root){
 function select(bank,levels,skills,history=[],random=Math.random){
  const last=new Map(history.map((id,i)=>[id,i])),draw=[];
  for(const level of levels) for(const skill of skills){
   const group=bank.filter(q=>q.level===level&&q.skill===skill);
   const ranked=group.map(q=>({q,rank:last.get(q.id)??-1,tie:random()})).sort((a,b)=>a.rank-b.rank||a.tie-b.tie);
   if(ranked.length!==15)throw Error('Invalid group size');
   draw.push(...ranked.slice(0,2).map(x=>x.q.id));
  }
  const valid=new Set(bank.map(q=>q.id)),used=new Set(draw);
  return {ids:draw,history:[...new Set(history.filter(id=>valid.has(id)&&!used.has(id))),...draw]};
 }
 function classify(bands,heard,skip,levels){
  const passed=bands.map((n,i)=>n>=(skip?4:6)+(i===4?1:0)&&(skip||heard[i]>0));
  const first=passed.indexOf(false);
  const inconsistent=first>=0&&passed.slice(first+1).some(Boolean);
  return {level:inconsistent?'Inconsistent':first<0?levels.at(-1):first===0?'Pre-A1':levels[first-1],inconsistent,passed};
 }
 root.placementPolicy={select,classify};
})(globalThis);
