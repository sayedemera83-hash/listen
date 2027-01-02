import config from './config.js';
export async function connectBook(){
 const [I,A,F]=await Promise.all(['app','auth','firestore'].map(x=>import('./vendor/firebase-'+x+'.js')));
 const app=I.getApps().length?I.getApp():I.initializeApp(config);
 const auth=A.initializeAuth?A.initializeAuth(app,{persistence:[A.browserLocalPersistence,A.inMemoryPersistence],popupRedirectResolver:A.browserPopupRedirectResolver}):A.getAuth(app);
 const db=F.getFirestore(app);
 const signIn=()=>A.signInWithPopup(auth,new A.GoogleAuthProvider());
 const ref=(col,id)=>F.doc(db,col,id);
 async function permissions(user){
  const {claims}=await user.getIdTokenResult();
  if(claims.email_verified!==true||claims.firebase?.sign_in_provider!=='google.com')return {owner:false,buyer:false};
  const [admin,access]=await Promise.all([F.getDocFromServer(ref('placementConfig','owner')).catch(()=>null),F.getDocFromServer(ref('bookAccess',user.uid)).catch(()=>null)]);
  const owner=admin?.data()?.email===user.email;
  return {owner,buyer:owner||access?.data()?.active===true};
 }
 async function load(){
  return Promise.all(Array.from({length:8},(_,i)=>F.getDocFromServer(ref('bookContent','unit-'+(i+1))).then(d=>{
   if(!d.exists())throw Error('missing content');
   return checkUnit(JSON.parse(d.data().payload),i+1);
  })));
 }
 async function upload(groups){
  if(groups.length!==8)throw Error('units');
  const batch=F.writeBatch(db);
  groups.forEach((rows,i)=>{const payload=JSON.stringify(checkUnit(rows,i+1));if(new TextEncoder().encode(payload).length>600000)throw Error('too large');batch.set(ref('bookContent','unit-'+(i+1)),{payload,updatedAt:F.serverTimestamp()});});
  await batch.commit();
 }
 async function grant(uid,active){if(!/^[A-Za-z0-9_-]{1,128}$/.test(uid))throw Error('UID');await F.setDoc(ref('bookAccess',uid),{active,updatedAt:F.serverTimestamp()});}
 return {auth,watch:fn=>A.onAuthStateChanged(auth,fn),signIn,signOut:()=>A.signOut(auth),permissions,load,upload,grant};
}
export function checkUnit(rows,unit){
 if(!Array.isArray(rows)||rows.length<10||rows.length>15000)throw Error('bad unit');
 const ids=new Set();
 for(const row of rows){
  if(!Array.isArray(row)||row.length<4||row.length>7||typeof row[0]!=='string'||!row[0].startsWith('u'+unit+'-')||ids.has(row[0])||typeof row[1]!=='string'||!row[1].trim()||typeof row[2]!=='string'||!row[2].trim()||!Number.isInteger(row[3])||row[3]<1||row[3]>957||row.slice(4).some(x=>typeof x!=='string'))throw Error('bad row');
  ids.add(row[0]);
 }
 return rows;
}
