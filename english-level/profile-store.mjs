// Cookie is a non-authoritative cache only; all data access requires Firebase Auth.
const COOKIE='ce_adaptive_student', LEGACY='collectEnglish:adaptive:v3:student';
const attrs='; Path=/listen/english-level/; SameSite=Lax; Secure';
export const cleanName=value=>typeof value==='string'?value.trim().slice(0,100):'';
export function cacheProfile(uid,name){
 if(!uid||!cleanName(name))return;
 try{document.cookie=COOKIE+'='+encodeURIComponent(JSON.stringify({uid,name:cleanName(name)}))+'; Max-Age=31536000'+attrs;}catch{}
 try{sessionStorage.removeItem(LEGACY);}catch{}
}
export function clearProfile(){
 try{document.cookie=COOKIE+'=; Max-Age=0'+attrs;}catch{}
 try{sessionStorage.removeItem(LEGACY);}catch{}
}
export function cachedName(uid){
 if(!uid)return '';
 try{const raw=document.cookie.split(/;\s*/).find(s=>s.startsWith(COOKIE+'='));
 const p=JSON.parse(raw?decodeURIComponent(raw.slice(COOKIE.length+1)):sessionStorage.getItem(LEGACY)||'null');
 return p?.uid===uid?cleanName(p.name):'';}catch{return '';}
}
export function bounded(promise,ms=7000){
 let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('network-timeout')),ms);})]).finally(()=>clearTimeout(timer));
}
export function profileStore(F,db,auth){
 const ref=uid=>F.doc(db,'placementProfiles',uid);
 const current=uid=>auth.currentUser?.uid===uid;
 async function save(user,name,onlyIfMissing=false){
  name=cleanName(name);if(!name||!current(user.uid))throw Error('invalid-profile');
  const saved=await F.runTransaction(db,async tx=>{
   if(!current(user.uid))throw Error('account-changed');
   const doc=await tx.get(ref(user.uid)),old=doc.data();
   if(onlyIfMissing&&cleanName(old?.name)&&old.email===user.email)return cleanName(old.name);
   const next=onlyIfMissing&&cleanName(old?.name)?cleanName(old.name):name;
   tx.set(ref(user.uid),{uid:user.uid,name:next,email:user.email,createdAt:doc.exists()?old.createdAt:F.serverTimestamp(),updatedAt:F.serverTimestamp()});
   return next;
  });
  if(!current(user.uid))throw Error('account-changed');
  cacheProfile(user.uid,saved);return saved;
 }
 async function restore(user){
  const local=cachedName(user.uid);
  try{
   const doc=await bounded(F.getDocFromServer(ref(user.uid)));
   if(!current(user.uid))return {name:'',synced:false};
   const remote=cleanName(doc.data()?.name);
   if(remote){cacheProfile(user.uid,remote);if(doc.data().email!==user.email)await bounded(save(user,remote,true));return {name:remote,synced:true};}
   // Upgrade legacy students who already saved a named adaptive attempt.
   let name=local;
   if(!name){
    const q=F.query(F.collection(db,'placementAttempts'),F.where('uid','==',user.uid),F.orderBy('at','desc'),F.limit(50));
    const page=await bounded(F.getDocsFromServer(q));
    name=page.docs.map(d=>cleanName(d.data().studentName)).find(Boolean)||'';
   }
   if(name)return {name:await bounded(save(user,name,true)),synced:true};
   return {name:'',synced:true};
  }catch{return {name:current(user.uid)?local:'',synced:false};}
 }
 return {save,restore};
}
