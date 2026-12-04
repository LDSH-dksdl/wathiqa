import {adaptCatalog} from './catalog-adapter.mjs';
import {verifyPublicCatalog} from './catalog-integrity.mjs';
const base=new URL('./',import.meta.url), $=id=>document.getElementById(id);
const scope=document.querySelector('[data-wq-unified]')?.dataset.wqUnified||'document';
const questions={document:['ما الفكرة الأساسية للمشروع؟','ما الخطوة التالية للمشروع؟','كيف تتحرك الحزم السبع؟','هل جُرّب المشروع ميدانيًا؟'],map:['كيف يتغير الواقع؟','كيف نعرف أن التغيير حدث؟','ما علاقة القدرات بالحركات؟','هل جُرّب بالميدان؟'],guide:['كيف أقرأ المشروع؟','ما الفرق بين الملحق والسجل؟','ما الخطوة التالية؟','هل جُرّب بالميدان؟'],annex:['أنا معلم، ما الذي أستطيع فعله في صفي؟','ما نصيب الأسرة في مسار الطفل؟','ما علامة التحرك وقياس ش12؟','هل جُرّب بالميدان؟'],development:['كيف بُني المشروع؟','تتبع ش12 من المصدر','اختبار ترابط الحركات وكفايتها','ما الذي تغير في السجل التنفيذي؟']};
const titles={document:'الوثيقة الجامعة',map:'الخريطة التفاعلية',guide:'دليل القراءة',annex:'الملحق التنفيذي',development:'سجل بناء المشروع'};
const config=await fetch(new URL('config.json',base),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('config');return r.json()}).catch(()=>({live:false,version:''}));
const toolScope=({annex:'annex',development:'development',books:'books',explorer:'explorer',observatory:'observatory'})[scope]||null;
// Isolated preview only; release origin requires separate accepted configuration.
const preview=location.origin==='http://127.0.0.1:8765'&&config.scopedPreview===true;
const release=location.origin==='https://ldsh-dksdl.github.io'&&location.pathname.startsWith('/wathiqa/')&&config.scopedRelease===true&&config.endpoint==='https://wathiqa-assistant-test.dbyan5919.workers.dev/';
const live=!!toolScope&&config.live===true&&(preview||release);
questions.books=['ما الكتب الثلاثة؟','ما عدد صفحات الملحق؟','أين سجل المراجعة؟'];questions.explorer=['أين أجد حركة ش12؟','كيف أصل إلى الأدوات؟','أين أجد مصادر المشروع؟'];titles.books='مكتبة الكتب';titles.explorer='مستكشف الوثيقة';questions.observatory=['كيف أستكشف العلاقات بين الحركات؟','ما ضوابط الأدوات؟','هل ثبت الأثر الميداني؟'];titles.observatory='مرصد التطوير';
// Public search has its own IDs and must never be treated as private Worker positions.
let publicLoading;
function loadPublic(){return publicLoading??=fetch(new URL('public-catalog-index.json',base),{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('public index');return r.arrayBuffer()}).then(bytes=>verifyPublicCatalog(bytes)).then(adaptCatalog).catch(e=>{publicLoading=null;throw e;});}
function visiblePage(){if(scope!=='document')return null;const mid=innerHeight/2;let best=null,dist=Infinity;for(const p of $('pages')?.children||[]){const r=p.getBoundingClientRect();if(p.hidden||!r.height)continue;const d=mid>=r.top&&mid<=r.bottom?0:Math.min(Math.abs(r.top-mid),Math.abs(r.bottom-mid));if(d<dist){best=p;dist=d;}}return best;}
function pageNumber(p){if(!p)return '';const footer=p.querySelector('footer');return footer?.querySelector('.pg')?.textContent.match(/\d+/)?.[0]||footer?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||'';}
function where(){const p=visiblePage(),n=pageNumber(p),h=(p?.querySelector('h1,h2,h3')?.textContent||p?.querySelector('.loc2 b')?.textContent||'').trim();return titles[scope]+(n?' — ص '+n:'')+(h?' — '+h.slice(0,65):'');}
function fold(hide){$('wq-local').hidden=hide;$('wq-search-toggle').setAttribute('aria-expanded',String(!hide));}
// Live/private retrieval is intentionally unavailable until Barq supplies an approved server-side contract.
let publicData;
async function retrieve(){if(!live)throw Error('scoped retrieval disabled');publicData=await loadPublic();return {status:'found'};}
const bookLinks={'book-document':'../wathiqa.pdf','book-annex':'../books/executive-annex.pdf','book-development':'../books/project-build-record.pdf'};
const referenceHref=id=>scope==='observatory'&&/^obs-(move|tool)-/.test(id)?new URL('../observatory/',base).href:Object.hasOwn(bookLinks,id)?new URL(bookLinks[id],base).href:publicData?.records.some(r=>r.id===id)?linkFor(publicData.records.find(r=>r.id===id),publicData.ids,publicData.links):null;
window.WQ={live,toolScope,release,referenceHref,version:config.version,questions:questions[scope],where,fold,retrieve};
function el(tag,txt){let e=document.createElement(tag);e.textContent=txt;return e;}
function linkFor(r,ids,links){
 if(Object.hasOwn(links||{},r.id)){const u=new URL(links[r.id],new URL('../',base));if(u.origin===base.origin&&u.pathname.startsWith(new URL('../',base).pathname))return u.href;}const key=r.id.split(':')[0];const local=(page,params)=>new URL('../'+page+'/#'+new URLSearchParams(params),base).href;
 for(const [kind,page,param] of [['move','annex','move'],['work','annex','work'],['tool','annex','tool'],['path','annex','path'],['actor','annex','actor'],['trace','development','trace']]){if(!key.startsWith(kind+'-'))continue;const code=key.slice(kind.length+1);if((ids[kind==='trace'?'move':kind]||[]).includes(code))return local(page,{[param]:code});}
 const sample=key.match(/^sample-(school|family)-(.+)$/);if(sample&&(ids.move||[]).includes(sample[2]))return local('annex',{move:sample[2],actor:sample[1]==='school'?'S':'F'});
 const role=key.match(/^role-([^ -]+)-(.+)$/);if(role&&(ids.move||[]).includes(role[1])&&(ids.actor||[]).includes(role[2]))return local('annex',{move:role[1],actor:role[2]});
 const f=key.match(/^file-(\d+)(?:-s(\d+)-r(\d+)|-l(\d+))?$/);if(f&&+f[1]>=1&&+f[1]<=24){const p={file:String(+f[1])};if(f[2]!==undefined){p.sheet=f[2];p.row=f[3]}else if(f[4]!==undefined)p.row=f[4];return local('development',p);}
 try{const u=new URL(r.url);if(u.origin==='https://ldsh-dksdl.github.io'&&u.pathname.startsWith('/wathiqa/'))return u.href;}catch(e){}return null;
}
let serial=0;
async function run(q){let n=++serial;$('wq-results').replaceChildren();$('wq-status').textContent='جارٍ البحث في المصادر…';try{const requested=$('wq-scope').value;const {search,records,ids,links}=await loadPublic();if(n!==serial)return;const page=pageNumber(visiblePage());const direct=/^(هنا|هذه الصفحة|هذا القسم|لخص لي هذه الصفحة|لخّص لي هذه الصفحة)[؟?\s]*$/.test(q.trim())&&page;const matches=direct?records.filter(x=>x.id.startsWith('doc-'+page+':')):null;const r=direct?{results:matches.slice(0,5),message:matches.length?'مقاطع من الصفحة في المرجع العام المثبت.':'لا توجد هذه الصفحة في الفهرس العام؛ افتح الوثيقة للقراءة.'}:search(q,{scope:requested,history:false,limit:5,budget:6500});$('wq-status').textContent=r.message;if(direct&&!matches.length){const a=el('a','فتح ص '+page+' للقراءة');a.href=new URL('../index.html#page='+page,base).href;a.addEventListener('click',()=>$('ai-close').click());$('wq-status').append(document.createTextNode(' '),a);}for(const x of r.results){const card=el('article','');card.append(el('b',x.title),el('small',x.status+' · '+x.location),el('pre',x.text));const href=linkFor(x,ids,links);if(href){let a=el('a','افتح المرجع');a.href=href;a.addEventListener('click',()=>$('ai-close').click());card.append(a);}$('wq-results').append(card);}}catch(e){if(n===serial)$('wq-status').textContent='تعذّر تحميل فهرس المصادر العامة. استخدم الملحق أو سجل البناء أو فهرس الروابط للتصفح.';}}
$('wq-history').checked=false;$('wq-history').disabled=true;$('wq-history').closest('label').hidden=true;
$('wq-scope').querySelector('option[value=all]').textContent='كل المصادر العامة المفهرسة';
$('wq-scope').querySelector('option[value=development]').textContent='سجل البناء — عناوين الملفات وأسماء الأوراق';
$('wq-scope').value=scope==='development'?'development':scope==='annex'?'annex':'current';
for(const q of questions[scope]){let b=el('button',q);b.type='button';b.addEventListener('click',()=>{$('wq-q').value=q;run(q)});$('wq-questions').append(b)}
$('wq-form').addEventListener('submit',e=>{e.preventDefault();run($('wq-q').value.trim())});$('wq-search-toggle').addEventListener('click',()=>fold(!$('wq-local').hidden));
if(!live){$('ai').classList.add('wq-pending');$('ai-code').disabled=true;$('ai-enter').disabled=true;$('ai-gate').querySelector('.ai-note').textContent='المساعد الذكي والبحث في المصادر الخاصة غير متاحين في نسخة المراجعة. البحث المحلي في المصادر العامة المفهرسة متاح دون رمز.';fold(false);}
else{ $('ai-code').disabled=false;$('ai-enter').disabled=false;fold(true);}
// Privacy information is available before entering an invitation and while chatting.
const privacyURL=new URL('../privacy/',base).href;
const privacyLink=()=>{const a=el('a','الخصوصية وحفظ المحادثات');a.href=privacyURL;a.target='_blank';a.rel='noopener noreferrer';a.className='wq-privacy-link';return a;};
if (live) $('ai-gate').append(el('p','استخدم رمزًا تجريبيًا فرديًا. المحادثات في جلسة التبويب فقط، وتمسح عند تسجيل الخروج. يرسل السؤال وسياق الحوار إلى خدمة الذكاء الاصطناعي. لا تدخل معلومات شخصية أو سرية.'));
$('ai-gate').append(privacyLink());
const chatPrivacy=el('div','لا تكتب معلومات شخصية أو سرية. ');chatPrivacy.className='wq-chat-privacy';chatPrivacy.append(privacyLink());$('ai-chat').insertBefore(chatPrivacy,$('ai-chat').firstChild);
$('wq-local').append(el('p','البحث المحلي في فهرس عام تجريبي من 449 سجلًا: 106 صفحات مختارة من الوثيقة و319 بطاقة من الملحق و24 عنوانًا لملفات سجل البناء وأسماء أوراقه. لا يشمل صفوف السجل أو المسودات أو الصفحتين 98 و118 أو أي فهرس خاص. الصفحات غير المفهرسة تُقرأ مباشرة من الوثيقة. لا يُرسل السؤال إلى الخادم أو نموذج الذكاء الاصطناعي.'));
const alternatives=el('p','للقراءة والتصفح المباشر: ');for(const [label,path] of [['الملحق','../annex/'],['سجل البناء','../development/'],['فهرس الروابط','../references/'],['بحث إضافات R17 (مراجعة غير معتمدة)','../r17-review.html#r17-search']]){const a=el('a',label);a.href=new URL(path,base).href;alternatives.append(a,document.createTextNode(' · '));}$('wq-local').append(alternatives);
// The separately labelled prior interface is reached only by an explicit navigation.
const legacyEntry=el('p','للانتقال الاختياري إلى الخدمة السابقة (ليست جزءًا من بحث R17): ');
const legacyLink=el('a','المساعد الأصلي — واجهة الإصدار السابق');
legacyLink.id='wq-original-reader';legacyLink.href=new URL('../original-reader.html',base).href;
legacyEntry.append(legacyLink,document.createTextNode(' · قد تحفظ الخدمة السابقة المحادثات وتسترجعها برمز الدعوة. لا تكتب معلومات شخصية أو سرية.'));
$('wq-local').append(legacyEntry);

const script=document.createElement('script');script.src=new URL('shared-engine.js',base).href;document.body.append(script);
