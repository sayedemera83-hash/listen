// Shared placement policy. Version 1 is frozen for existing records.
(function (root) {
 'use strict';
 const levels=['A1','A2','B1','B2','B2+'];
 function estimate(bands,heard,skip=false,version=2){
  if(!Array.isArray(bands)||bands.length!==5||!bands.every(n=>Number.isInteger(n)&&n>=0&&n<=(skip?6:8)))throw Error('Invalid band scores');
  if(!Array.isArray(heard)||heard.length!==5||!heard.every(n=>Number.isInteger(n)&&n>=0&&n<=2))throw Error('Invalid listening scores');
  if(version!==1&&version!==2)throw Error('Unknown scoring version');
  const cut=bands.map((_,i)=>(skip?4:6)+(i===4?1:0));
  const eligible=i=>skip||heard[i]>=1;
  const passed=bands.map((n,i)=>n>=cut[i]&&eligible(i));
  let last=-1,exceptionUsed=false,stop=5;
  for(let i=0;i<5;i++){
   if(passed[i]){last=i;continue;}
   if(version===2&&!exceptionUsed&&i<4&&bands[i]===cut[i]-1&&eligible(i)&&passed[i+1]){
    exceptionUsed=true;last=i;continue;
   }
   stop=i;break;
  }
  return {level:last<0?'Pre-A1':levels[last],inconsistent:version===2&&(exceptionUsed||passed.slice(stop+1).some(Boolean)),exceptionUsed,passed,stop,skipListening:skip};
 }
 root.placementScoring=Object.freeze({estimate});
})(globalThis);
