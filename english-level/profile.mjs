// UI-only helpers. Profile summaries and charts are built from the authenticated user's own rows.
const labels={
 ar:{profile:'ملفي الشخصي', latest:'أحدث نتيجة', level:'المستوى', score:'الدرجة', percent:'النسبة', date:'التاريخ', performance:'الأداء حسب المهارة', approximate:'مؤشرات تقريبية تعليمية، وليست تقييمًا معتمدًا.', strength:'نقطة قوة',good:'جيد',practice:'تحتاج إلى تدريب',notAssessed:'الاستماع لم يُقيَّم',chart:'تطور النتائج',chartNote:'المحاولات المحمّلة من نفس نوع أحدث اختبار؛ النسب وصفية، وقد تختلف صعوبة الأسئلة والاستماع.',empty:'لا توجد محاولات مكتملة حتى الآن.',history:'سجل المحاولات',more:'عرض محاولات أقدم',back:'عودة',guest:'ضيف',invite:'سجّل الدخول بحساب Google للاحتفاظ بنتائج المحاولات القادمة.',language:'English',skills:['القواعد','المفردات','القراءة','الاستماع'],tips:['راجع قاعدة واحدة يوميًا وحل تدريبات قصيرة.','راجع الكلمات في جمل واقرأها بصوت عالٍ.','اقرأ نصًا قصيرًا وحدد فكرته الرئيسية.','استمع لمقطع قصير وأعد تلخيصه.']},
 en:{profile:'My profile',latest:'Latest result',level:'Level',score:'Score',percent:'Percentage',date:'Date',performance:'Performance by skill',approximate:'Approximate learning indicators, not an accredited assessment.',strength:'Strength',good:'Good',practice:'Needs practice',notAssessed:'Listening not assessed',chart:'Progress',chartNote:'Loaded attempts of the same type as the latest result; percentages are descriptive and difficulty/listening may vary.',empty:'No completed attempts yet.',history:'Attempt history',more:'Load older attempts',back:'Back',guest:'Guest',invite:'Sign in with Google to keep future results.',language:'العربية',skills:['Grammar','Vocabulary','Reading','Listening'],tips:['Review one grammar point each day and practise with short exercises.','Review words in sentences and say them aloud.','Read a short passage and identify its main idea.','Listen to a short recording and summarise it.']}
};
export function indicator(score,max=10){
 if(!Number.isFinite(score)||!Number.isFinite(max)||max<=0)return 'notAssessed';
 const ratio=score/max;return ratio>=.8?'strength':ratio<=.5?'practice':'good';
}
export function profileData(rows){
 const sorted=[...rows].sort((a,b)=>dateValue(b.at)-dateValue(a.at));
 return {latest:sorted[0]||null,history:sorted,chart:sorted.slice().reverse().filter(r=>Number.isFinite(r.percent))};
}
function dateValue(at){return at?.toMillis?.()??(typeof at==='number'?at:new Date(at||0).getTime());}
export function formatDate(at,lang){const value=dateValue(at);return Number.isFinite(value)?new Date(value).toLocaleString(lang==='ar'?'ar-EG':'en-GB'):'—';}
export function getLabels(lang){return labels[lang]||labels.ar;}
export function renderProfile(container,{user,rows,lang='ar'}){
 const L=getLabels(lang),data=profileData(rows),doc=container.ownerDocument;
 const make=(tag,text='',className='')=>{const n=doc.createElement(tag);n.textContent=text;if(className)n.className=className;return n;};
 container.dir=lang==='ar'?'rtl':'ltr';container.lang=lang;container.replaceChildren();
 const head=make('div','','panel profile-head'),avatar=make('div','','profile-avatar'),fallback=make('span',Array.from(user?.name?.trim()||L.guest)[0]||'?');
 avatar.append(fallback);
 if(user?.photoURL){try{const url=new URL(user.photoURL);if(url.protocol==='https:'){const img=make('img');img.alt='';img.referrerPolicy='no-referrer';img.onload=()=>{fallback.hidden=true;};img.onerror=()=>{img.remove();fallback.hidden=false;};img.src=url.href;avatar.append(img);}}catch{}}
 const identity=make('div');identity.append(make('h2',user?.name||L.guest),make('p',user?.email||L.invite,'smallnote'));head.append(avatar,identity);container.append(head);
 if(!data.latest){container.append(make('p',L.empty,'panel profile-box'));return data;}
 const r=data.latest,summary=make('section','','panel profile-box');summary.append(make('h3',L.latest));
 const metrics=make('div','','profile-metrics');
 for(const [label,value] of [[L.level,r.level],[L.score,r.total+' / '+r.max],[L.percent,r.percent+'%'],[L.date,formatDate(r.at,lang)]]){const metric=make('div');metric.append(make('span',label,'smallnote'),make('strong',String(value??'—')));metrics.append(metric);}
 summary.append(metrics);if(r.inconsistent)summary.append(make('p',lang==='ar'?'إجاباتك غير متسقة':'Your answers are inconsistent','warning'));if(r.skipListening||!r.adaptive&&r.max===30)summary.append(make('p',L.notAssessed,'smallnote'));if(r.adaptive)summary.append(make('p',lang==='ar'?'اختبار تكيفي تجريبي A1–C2؛ النسبة وصفية وتختلف صعوبة الأسئلة.':'Adaptive A1–C2 pilot; the percentage is descriptive and item difficulty varies.','smallnote'));if(r.partialListening)summary.append(make('p',lang==='ar'?'تم تخطي بعض أسئلة الاستماع.':'Some listening items were skipped.','smallnote'));container.append(summary);
 const skills=make('section','','panel profile-box');skills.append(make('h3',L.performance),make('p',L.approximate,'smallnote'));
 L.skills.forEach((label,i)=>{const score=r.sub?.[i],max=r.subMax?.[i]??10,key=indicator(score,max),card=make('div','','profile-skill'),row=make('div','','profile-skill-row');row.append(make('strong',label),make('span',key==='notAssessed'?L.notAssessed:String(score)+'/'+max+' · '+L[key],'pill profile-'+key));card.append(row);
 if(key!=='notAssessed'){const meter=doc.createElement('progress');meter.max=max;meter.value=score;meter.setAttribute('aria-label',label);card.append(meter);}if(key==='practice')card.append(make('p',L.tips[i],'smallnote'));skills.append(card);});container.append(skills);
 const chart=make('section','','panel profile-box');chart.append(make('h3',L.chart),make('p',L.chartNote,'smallnote'));const scroll=make('div','','profile-chart');
 data.chart.filter(attempt=>!!attempt.adaptive===!!r.adaptive).forEach((attempt,i)=>{const col=make('div','','profile-bar-col'),bar=make('div','','profile-bar');bar.style.height=Math.max(2,Math.min(100,attempt.percent))*1.15+'px';bar.title=formatDate(attempt.at,lang)+' · '+attempt.level+' · '+attempt.total+'/'+attempt.max;bar.setAttribute('aria-label',bar.title);col.append(make('span',attempt.percent+'%','smallnote'),bar,make('strong',attempt.level||'—','smallnote'),make('span',String(i+1),'smallnote'));scroll.append(col);});chart.append(scroll);container.append(chart);return data;
}

