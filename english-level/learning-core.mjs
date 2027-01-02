export const UNITS=['المفردات العامة','التاريخ الحديث','التاريخ والحضارات','الجغرافيا والبيئة','القواعد وبناء الكلمات','الأفعال والنطق','التعبيرات العملية','مفردات الحياة اليومية'];
export const DAY=86400000;
export const dateKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export const normalize=s=>String(s).normalize('NFKC').toLowerCase().replace(/[\u064b-\u065f\u0670]/g,'').replace(/[أإآ]/g,'ا').trim();
export function empty(){return {v:1,cards:{},quizzes:{},daily:{}};}
export function review(old,correct,now=Date.now()){const stage=correct?Math.min((old?.stage||0)+1,6):0;return {stage,due:now+(correct?[0,1,3,7,14,30,60][stage]*DAY:600000)};}
export function dueCards(entries,state,now=Date.now()){return entries.filter(e=>!state.cards[e[0]]||state.cards[e[0]].due<=now).sort((a,b)=>(state.cards[a[0]]?.due??now)-(state.cards[b[0]]?.due??now));}
export function progress(entries,state){return {total:entries.length,seen:entries.filter(e=>state.cards[e[0]]).length,mastered:entries.filter(e=>(state.cards[e[0]]?.stage||0)>=3).length};}
export function shuffle(a,random=Math.random){const r=[...a];for(let i=r.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[r[i],r[j]]=[r[j],r[i]];}return r;}
export function seeded(key){let h=2166136261;for(const c of key)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=(Math.imul(h,1664525)+1013904223)>>>0;return h/4294967296;};}
export function quiz(entries,count=10,random=Math.random){const unique=[...new Map(entries.map(e=>[normalize(e[1]),e])).values()];return shuffle(unique,random).slice(0,count).flatMap(e=>{
 const correct=e[2],alternatives=[...new Map(unique.filter(x=>normalize(x[2])!==normalize(correct)).map(x=>[normalize(x[2]),x[2]])).values()];
 if(alternatives.length<3)return [];return [{id:e[0],question:e[1],options:shuffle([correct,...shuffle(alternatives,random).slice(0,3)],random),correct,page:e[3],entry:e}];});}
export function validate(raw,entries){const s=empty(),ids=new Set(entries.map(e=>e[0]));if(raw?.v!==1)return s;for(const [id,v] of Object.entries(raw.cards||{})){if(ids.has(id)&&Number.isInteger(v?.stage)&&v.stage>=0&&v.stage<=6&&Number.isFinite(v.due)&&v.due>=0&&v.due<=Date.now()+366*DAY)s.cards[id]={stage:v.stage,due:v.due};}
for(const [k,v] of Object.entries(raw.quizzes||{}))if(/^[1-8]$/.test(k)&&Number.isInteger(v?.best)&&v.best>=0&&v.best<=100&&Number.isInteger(v.attempts)&&v.attempts>=1&&v.attempts<=100000)s.quizzes[k]={best:v.best,attempts:v.attempts};
for(const [k,v] of Object.entries(raw.daily||{}))if(/^\d{4}-\d{2}-\d{2}$/.test(k)&&Number.isInteger(v)&&v>=0&&v<=100)s.daily[k]=v;return s;}
// Separate practice items: these never enter the frozen placement codec.
export const GRAMMAR_PRACTICE=[
 ['She ___ to school every day.',['go','goes','going','gone'],1,702],
 ['Look! It ___ outside.',['rains','rained','is raining','has rain'],2,702],
 ['I ___ my homework yesterday.',['finish','finishing','finished','have finish'],2,704],
 ['We have lived here ___ 2020.',['for','since','during','at'],1,703],
 ['If it rains, we ___ at home.',['stay yesterday','stayed','will stay','would stayed'],2,709],
 ['You ___ wear a seat belt.',['must','must to','musts','to must'],0,715],
 ['He enjoys ___ books.',['read','reading','to reading','reads'],1,717],
 ['The letter ___ yesterday.',['was sent','was send','sent it','is sending'],0,719],
 ['She said that she ___ tired.',['is be','were','was','been'],2,723],
 ['The person ___ called is my friend.',['which','where','whose book','who'],3,726],
 ['Never ___ such a view before.',['I have seen','have I seen','I saw have','did I seen'],1,728],
 ['The keys are ___ the table.',['on','at to','into of','from on'],0,730],
 ['This is a very ___ answer.',['carefully','careful','care','caringly'],1,736],
 ['There are three ___ in the room.',['childs','childrens','children','child'],2,748]
].map(([question,options,answer,page],i)=>({id:'grammar-practice-'+i,question,options,correct:options[answer],page,grammar:true}));
