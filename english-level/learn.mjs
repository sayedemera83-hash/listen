import {connectBook,checkUnit} from './book-access.mjs';
import {UNITS,dateKey,normalize,empty,review,dueCards,progress,quiz,seeded,validate,GRAMMAR_PRACTICE,shuffle} from './learning-core.mjs';
const $=id=>document.getElementById(id),key='collectEnglish:learning:v1';let storageKey=key,data=[],groups=[],freeGroups=[],state=empty(),limit=30,session=null,voiceToken=0,premium=false,api,currentUser=null,ticket=0;
const notice=t=>{$('notice').textContent=t;$('notice').hidden=!t;};
const el=(tag,text='',cls='')=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
function button(text,fn,cls=''){const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;}
function save(){try{const previous=JSON.parse(localStorage.getItem(storageKey)||'null');const merged={...state,cards:{...(previous?.v===1?previous.cards:{}),...state.cards}};localStorage.setItem(storageKey,JSON.stringify(merged));}catch{notice('تعذر حفظ تقدمك على هذا الجهاز. يمكنك متابعة التدريب وتصدير نسخة احتياطية.');}}
function say(word){if(!('speechSynthesis' in window)){ notice('النطق غير متاح في هذا المتصفح.');return;}try{speechSynthesis.cancel();const t=++voiceToken,u=new SpeechSynthesisUtterance(word);u.lang='en-US';u.rate=.87;const voice=speechSynthesis.getVoices().find(v=>v.lang==='en-US')||speechSynthesis.getVoices().find(v=>v.lang.startsWith('en'));if(voice)u.voice=voice;u.onerror=()=>{if(t===voiceToken)notice('تعذر تشغيل النطق. تحقق من إعدادات الصوت في جهازك.');};speechSynthesis.speak(u);}catch{notice('تعذر تشغيل النطق.');}}
function unitOf(e){return Number(e[0].match(/^u(\d)-/)[1]);}
function renderUnits(){const p=progress(data,state);$('overall').textContent=p.mastered+' / '+p.total;$('dueCount').textContent=dueCards(data,state).length+' بطاقة جديدة أو مستحقة للمراجعة · '+(state.daily[dateKey()]!==undefined?'أكملت تحدي اليوم: '+state.daily[dateKey()]+'%':'تحدي اليوم متاح');
 $('units').replaceChildren(...groups.map((entries,i)=>{const p=progress(entries,state),c=el('article','','unit-card'),meter=el('progress');meter.max=p.total||1;meter.value=p.mastered;meter.setAttribute('aria-label',UNITS[i]);c.append(el('span','الوحدة '+(i+1),'kicker'),el('h3',UNITS[i]),el('p',p.total+' مدخل · '+p.seen+' تمت مراجعته','muted'),meter,el('p',Math.round(100*p.mastered/Math.max(1,p.total))+'% إتقان البطاقات'+(state.quizzes[i+1]?' · أفضل اختبار '+state.quizzes[i+1].best+'%':''),'muted'));
 const actions=el('div','','unit-actions');actions.append(button('اختبار قصير',()=>startQuiz(entries,i+1),'primary'),button('بطاقات المراجعة',()=>startCards(entries,i+1)));if(!premium){actions.append(el('a','افتح كل تدريبات الوحدة','purchase-link'));actions.lastChild.href='buy.html';}c.append(actions);return c;}));}
function renderDict(){const term=normalize($('search').value),u=Number($('filter').value),matches=data.filter(e=>(!u||unitOf(e)===u)&&(!term||normalize(e[1]).includes(term)||normalize(e[2]).includes(term)||normalize(e[4]||'').includes(term)));$('dictCount').textContent=matches.length+' مدخل';$('dictionary').replaceChildren(...matches.slice(0,limit).map(e=>{const row=el('article','','dict-entry'),left=el('div'),en=el('strong',e[1]);en.dir='ltr';left.append(en,el('p',e[2]));if(e[4])left.append(el('p','مرادفات / صيغ: '+e[4],'entry-detail'));if(e[5])left.append(el('p',e[5],'entry-example'));left.append(el('small','الوحدة '+unitOf(e)+' · صفحة PDF '+e[3]));row.append(left,button('استمع',()=>say(e[1])),button('راجع',()=>startCards([e],unitOf(e),true)));return row;}));$('more').hidden=matches.length<=limit;}
function open(title){$('activity').hidden=false;$('activityTitle').textContent=title;$('activityTitle').focus();$('activity').scrollIntoView({behavior:'smooth',block:'start'});}
function close(){session=null;voiceToken++;if('speechSynthesis' in window)speechSynthesis.cancel();$('activity').hidden=true;renderUnits();}
function startCards(entries,u,force=false){const list=force?entries:dueCards(entries,state).slice(0,20);session={kind:'cards',list,i:0,unit:u};open('بطاقات المراجعة · '+UNITS[u-1]);renderCard();}
function renderCard(){const b=$('activityBody'),s=session;if(!s||s.kind!=='cards')return;const e=s.list[s.i];if(!e){b.replaceChildren(el('h3',s.list.length?'اكتملت المراجعة!':'لا توجد بطاقات مستحقة الآن'),el('p','ستظهر البطاقات مجددًا وفق موعد المراجعة.'),button('عودة',close,'primary'));return;}const face=el('article','','flash-face'),word=el('h3',e[1]);word.dir='ltr';face.append(el('p',(s.i+1)+' / '+s.list.length,'muted'),word,button('استمع',()=>say(e[1])));const meaning=el('p',e[2],'meaning');meaning.hidden=true;const actions=el('div','','unit-actions');actions.hidden=true;const show=button('أظهر المعنى',()=>{meaning.hidden=false;actions.hidden=false;show.hidden=true;},'primary');actions.append(button('لم أتذكر',()=>rate(false)),button('تذكرت',()=>rate(true),'primary'));if(e[4])meaning.append(el('small','مرادفات / صيغ: '+e[4],'entry-detail'));if(e[5])meaning.append(el('small',e[5],'entry-example'));face.append(meaning,show,actions,el('small','صفحة PDF '+e[3]));b.replaceChildren(face);}
function rate(correct){const s=session,e=s?.list[s.i];if(!e)return;const old=state.cards[e[0]];if(!old||old.due<=Date.now()||!correct)state.cards[e[0]]=review(old,correct);else notice('مراجعة مبكرة: الموعد القادم لم يتغير.');save();s.i++;renderUnits();renderCard();}
function startQuiz(entries,u){const daily=u===0,qs=u===5?shuffle(GRAMMAR_PRACTICE).slice(0,10):quiz(entries,10,daily?seeded(dateKey()):Math.random);if(!qs.length){notice('لا توجد أسئلة كافية لهذه الوحدة.');return;}session={kind:'quiz',qs,i:0,score:0,unit:u,date:dateKey(),answered:false};open(daily?'تحدي اليوم':'اختبار قصير · '+UNITS[u-1]);renderQuestion();}
function renderQuestion(){const s=session,b=$('activityBody'),q=s.qs[s.i];if(!q){const score=Math.round(s.score*100/s.qs.length);if(s.unit===0)state.daily[s.date]=Math.max(state.daily[s.date]??0,score);else{const old=state.quizzes[s.unit]||{best:0,attempts:0};state.quizzes[s.unit]={best:Math.max(old.best,score),attempts:old.attempts+1};}save();renderUnits();b.replaceChildren(el('h3','نتيجتك '+s.score+' / '+s.qs.length),el('p','اختبار تدريبي مستقل لا يغيّر نتيجة تحديد المستوى.'),button('عودة',close,'primary'));return;}s.answered=false;const card=el('div','','quiz-card'),word=el('h3',q.question);word.dir='ltr';card.append(el('p','السؤال '+(s.i+1)+' من '+s.qs.length,'muted'),el('p',q.grammar?'أكمل الجملة بالاختيار الصحيح':'اختر المعنى الصحيح'),word,button('استمع',()=>say(q.question.replace('___','blank'))));const options=el('div','','quiz-options'),feedback=el('p','','notice'),next=button('التالي',()=>{s.i++;renderQuestion();},'primary');next.disabled=true;q.options.forEach(o=>options.append(button(o,()=>{if(s.answered)return;s.answered=true;const correct=o===q.correct;s.score+=Number(correct);options.querySelectorAll('button').forEach(x=>{x.disabled=true;if(x.textContent===q.correct)x.classList.add('right');});feedback.textContent=(correct?'إجابة صحيحة. ':'الإجابة الصحيحة: '+q.correct+' · ')+'صفحة PDF '+q.page;next.disabled=false;})));card.append(options,feedback,next);b.replaceChildren(card);}
$('finish').onclick=close;$('search').oninput=$('filter').onchange=()=>{limit=30;renderDict();};$('more').onclick=()=>{limit+=30;renderDict();};$('dailyStart').onclick=()=>startQuiz(data,0);
$('restore').onchange=async()=>{const file=$('restore').files?.[0],currentKey=storageKey;if(!file)return;try{if(file.size>2*1024*1024)throw Error('large');const raw=JSON.parse(await file.text());if(currentKey!==storageKey)throw Error('account');if(raw?.v!==1||!raw.cards||!raw.quizzes||!raw.daily)throw Error('invalid');if(!confirm('استبدال تقدم التدريبات المحلي بالنسخة المختارة؟'))return;state=validate(raw,data);save();close();notice('تم استرجاع تقدم التدريبات.');}catch{notice('ملف النسخة الاحتياطية غير صالح.');}finally{$('restore').value='';}};
$('backup').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='collect-english-learning-'+dateKey()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
function switchData(next,unlocked,uid){
 if(session){session=null;voiceToken++;if('speechSynthesis' in window)speechSynthesis.cancel();$('activityBody').replaceChildren();$('activity').hidden=true;}
 groups=next;data=groups.flat();premium=unlocked;storageKey=uid?key+':'+uid:key;
 state=empty();try{state=validate(JSON.parse(localStorage.getItem(storageKey)),data);}catch{}
 limit=30;renderUnits();renderDict();
 $('accessTitle').textContent=unlocked?'المحتوى الكامل مفتوح':'جرّب التدريبات مجانًا';
 $('accessInfo').textContent=unlocked?'يمكنك استخدام جميع المفردات والتدريبات المتاحة في حسابك.':'استمتع بعينة مجانية من كل وحدة. اشترِ الكتاب لفتح جميع المفردات والتدريبات.';
 $('buyBook').hidden=unlocked;
}
async function updateAccess(user){
 const t=++ticket;currentUser=user;switchData(freeGroups,false,user?.uid);
 $('bookLogin').hidden=!!user;$('bookLogout').hidden=!user;$('checkAccess').hidden=!user;$('uidBox').hidden=!user;$('adminBook').hidden=true;
 $('buyerUid').textContent=user?.uid||'';
 $('authStatus').textContent=user?'جارٍ التحقق من صلاحية الوصول…':'سجّل الدخول بعد شراء الكتاب لتفعيل حسابك.';
 if(!user)return;
 try{const p=await api.permissions(user);if(t!==ticket)return;
  $('adminBook').hidden=!p.owner;
  if(!p.buyer){$('authStatus').textContent='المحتوى المجاني متاح. إذا اشتريت الكتاب، أرسل رمز الحساب للبائع ثم حدّث صلاحية الوصول.';return;}
  const full=await api.load();if(t!==ticket)return;
  switchData(full,true,user.uid);$('authStatus').textContent='تم تفعيل حسابك.';
 }catch(e){if(t===ticket)$('authStatus').textContent='لم يتم تحميل المحتوى الكامل بعد. يمكنك متابعة التدريبات المجانية والمحاولة مرة أخرى.';}
}
try{
 freeGroups=await Promise.all(UNITS.map((_,i)=>fetch('data/unit-'+(i+1)+'.json?v=20270102-book').then(r=>{if(!r.ok)throw Error('data');return r.json();}).then(rows=>checkUnit(rows,i+1).slice(0,20))));
 for(const id of ['search','filter','dailyStart','backup','restore'])$(id).disabled=false;
 UNITS.forEach((u,i)=>{const o=el('option',u);o.value=i+1;$('filter').append(o);});
 switchData(freeGroups,false);notice('');
 try{
  api=await connectBook();$('bookLogin').disabled=false;api.watch(updateAccess);
  $('bookLogin').onclick=async()=>{try{await api.signIn();}catch{$('authStatus').textContent='تعذر تسجيل الدخول. اسمح بفتح نافذة Google ثم حاول مرة أخرى.';}};
  $('bookLogout').onclick=()=>api.signOut().catch(()=>{$('authStatus').textContent='تعذر تسجيل الخروج.';});
  $('checkAccess').onclick=()=>updateAccess(currentUser);
  $('copyUid').onclick=async()=>{try{await navigator.clipboard.writeText(currentUser?.uid||'');$('authStatus').textContent='تم نسخ رمز الحساب.';}catch{$('authStatus').textContent='انسخ رمز الحساب يدويًا.';}};
 }catch{$('authStatus').textContent='تسجيل الدخول غير متاح مؤقتًا؛ التدريبات المجانية تعمل.';}
}catch{notice('لم يتم تحميل بيانات الكتاب. تحقق من الإنترنت ثم حدّث الصفحة.');}
