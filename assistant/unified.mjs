import {createConversationStore} from './conversation-store.mjs';
import {adaptCatalog} from './catalog-adapter.mjs?v=13f4831dbbdef384fe4b364c9607f42956a4f1d21d6b8eae00618bd3ac4dd0f9';
import {verifyPublicCatalog,PUBLIC_CATALOG_SHA256} from './catalog-integrity.mjs?v=13f4831dbbdef384fe4b364c9607f42956a4f1d21d6b8eae00618bd3ac4dd0f9';
const base=new URL('./',import.meta.url), $=id=>document.getElementById(id);
const scope=document.querySelector('[data-wq-unified]')?.dataset.wqUnified||'document';
const questions={document:['ما الفكرة الأساسية للمشروع؟','ما الخطوة التالية للمشروع؟','كيف تتحرك الحزم السبع؟','هل جُرّب المشروع ميدانيًا؟'],map:['كيف يتغير الواقع؟','كيف نعرف أن التغيير حدث؟','ما علاقة القدرات بالحركات؟','هل جُرّب بالميدان؟'],guide:['كيف أقرأ المشروع؟','ما الفرق بين الملحق والسجل؟','ما الخطوة التالية؟','هل جُرّب بالميدان؟'],annex:['أنا معلم، ما الذي أستطيع فعله في صفي؟','ما نصيب الأسرة في مسار الطفل؟','ما علامة التحرك وقياس ش12؟','هل جُرّب بالميدان؟'],development:['كيف بُني المشروع؟','تتبع ش12 من المصدر','اختبار ترابط الحركات وكفايتها','ما الذي تغير في السجل التنفيذي؟']};
const titles={document:'الوثيقة الجامعة',map:'الخريطة التفاعلية',guide:'دليل القراءة',annex:'الملحق التنفيذي',development:'سجل بناء المشروع'};
const config=await fetch(new URL('config.json',base),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('config');return r.json()}).catch(()=>({live:false,version:''}));
const toolScope=scope;
const publicEndpoint='https://wathiqa-assistant-public-test.dbyan5919.workers.dev/chat';
const previewEndpoint='https://wathiqa-assistant-public-test.dbyan5919.workers.dev/chat';
const release=location.origin==='https://ldsh-dksdl.github.io'&&location.pathname.startsWith('/wathiqa/');
const preview=location.origin==='http://127.0.0.1:8765'&&config.publicPreview===true;
const endpoint=preview?previewEndpoint:publicEndpoint;
const live=config.live===true&&config.protocol===3&&
  (preview || (release && config.publicRelease===true));
questions.books=['ما الكتب الثلاثة؟','ما عدد صفحات الملحق؟','أين سجل المراجعة؟'];questions.explorer=['أين أجد حركة ش12؟','كيف أصل إلى الأدوات؟','أين أجد مصادر المشروع؟'];titles.books='مكتبة الكتب';titles.explorer='مستكشف الوثيقة';questions.observatory=['كيف أستكشف العلاقات بين الحركات؟','ما ضوابط الأدوات؟','هل ثبت الأثر الميداني؟'];titles.observatory='مرصد التطوير';
// Public search has its own IDs and must never be treated as private Worker positions.
let publicLoading;
function loadPublic(){return publicLoading??=fetch(new URL(`public-catalog-index.json?v=${PUBLIC_CATALOG_SHA256}`,base),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('public index');return r.arrayBuffer()}).then(bytes=>verifyPublicCatalog(bytes)).then(adaptCatalog).catch(e=>{publicLoading=null;throw e;});}
function visiblePage(){if(scope!=='document')return null;const mid=innerHeight/2;let best=null,dist=Infinity;for(const p of $('pages')?.children||[]){const r=p.getBoundingClientRect();if(p.hidden||!r.height)continue;const d=mid>=r.top&&mid<=r.bottom?0:Math.min(Math.abs(r.top-mid),Math.abs(r.bottom-mid));if(d<dist){best=p;dist=d;}}return best;}
function pageNumber(p){if(!p)return '';const footer=p.querySelector('footer');return footer?.querySelector('.pg')?.textContent.match(/\d+/)?.[0]||footer?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||'';}
function where(){const p=visiblePage(),n=pageNumber(p),h=(p?.querySelector('h1,h2,h3')?.textContent||p?.querySelector('.loc2 b')?.textContent||'').trim();return titles[scope]+(n?' — ص '+n:'')+(h?' — '+h.slice(0,65):'');}
function fold(hide){$('wq-local').hidden=hide;$('wq-search-toggle').setAttribute('aria-expanded',String(!hide));}
// The same public catalog resolves citations for current and restored answers.
let publicData;
async function retrieve(){publicData=await loadPublic();}
const bookLinks={'book-document':'../wathiqa.pdf','book-annex':'../books/executive-annex.pdf','book-development':'../books/project-build-record.pdf'};
const BUILD_PUBLIC_IDS=new Set(['build-reading','build-integration','build-release','build-separation']);
function buildHref(id){return BUILD_PUBLIC_IDS.has(id)?'development/index.html#'+id:null;}
const READER_PAGE_NUMBERS = {"end":{"decision":65,"road":55,"next":56,"practice":84,"eligibility":84},"ip":{"decision":116,"road":96,"next":97,"practice":51,"eligibility":51}};
function readerOrder(){
 const active=document.querySelector('[data-o][aria-pressed="true"]')?.dataset.o;
 if(active==='ip'||active==='end')return active;
 try{return localStorage.getItem('vw-order')==='ip'?'ip':'end'}
 catch(_){return location.hash==='#full-inplace'?'ip':'end'}
}
function readerPageHref(id){
 const match=/^reader-page-(end|ip)-(decision|road|next|practice|eligibility)$/.exec(String(id));
 if(!match)return null;
 const order=match[1],key=match[2],page=READER_PAGE_NUMBERS?.[order]?.[key];
 if(!Number.isInteger(page))return null;
 if(key==='practice')return new URL('../index.html#h2-381',base).href;
 if(key==='eligibility')return new URL('../index.html#page='+page+'&order='+order,base).href;
 return new URL('../index.html#wq-reader-'+order+'-'+key,base).href;
}
function repairLegacyPageHash(){
 if(!document.querySelector('#pages'))return;
 const match=/^#?page=(\d{1,3})(?:&order=(end|ip))?$/.exec(location.hash);
 if(!match)return;
 // The document router handles ordered page routes and its scroll restoration.
 // Avoid competing with its alignment loop after switching layouts.
 if(match[2])return;
 const requested=Number(match[1]);
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  const target=[...document.querySelectorAll('#pages > .page')].find(p=>{
   if(p.hidden)return false;
   const footer=p.querySelector('footer .pg');
   const number=footer&&footer.textContent.match(/ص\s*(\d+)\s*·/);
   return number&&Number(number[1])===requested;
  });
  if(target)target.scrollIntoView({block:'start',behavior:'instant'});
 }));
}
window.addEventListener('hashchange',repairLegacyPageHash);
window.addEventListener('load',repairLegacyPageHash);
repairLegacyPageHash();
const referenceHref=id=>{
 const build=buildHref(id);if(build)return new URL('../'+build,base).href;
 const page=readerPageHref(id);if(page)return page;
 return scope==='observatory'&&/^obs-(move|tool)-/.test(id)?new URL('../observatory/',base).href:Object.hasOwn(bookLinks,id)?new URL(bookLinks[id],base).href:publicData?.records.some(r=>r.id===id)?linkFor(publicData.records.find(r=>r.id===id),publicData.ids,publicData.links):null;
};
window.WQ={live,release,toolScope,endpoint,referenceHref,buildHref,readerOrder,readerPageNumbers:READER_PAGE_NUMBERS,questions:questions[scope]||questions.document,where,fold,retrieve,createConversationStore};
function el(tag,txt){let e=document.createElement(tag);e.textContent=txt;return e;}
function linkFor(r,ids,links){
 const build=buildHref(r.id);if(build)return new URL('../'+build,base).href;
 if(Object.hasOwn(links||{},r.id)){const u=new URL(links[r.id],new URL('../',base));if(u.origin===base.origin&&u.pathname.startsWith(new URL('../',base).pathname))return u.href;}const key=r.id.split(':')[0];const local=(page,params)=>new URL('../'+page+'/#'+new URLSearchParams(params),base).href;
 for(const [kind,page,param] of [['move','annex','move'],['work','annex','work'],['tool','annex','tool'],['path','annex','path'],['actor','annex','actor'],['trace','development','trace']]){if(!key.startsWith(kind+'-'))continue;const code=key.slice(kind.length+1);if((ids[kind==='trace'?'move':kind]||[]).includes(code))return local(page,{[param]:code});}
 const sample=key.match(/^sample-(school|family)-(.+)$/);if(sample&&(ids.move||[]).includes(sample[2]))return local('annex',{move:sample[2],actor:sample[1]==='school'?'S':'F'});
 const role=key.match(/^role-([^ -]+)-(.+)$/);if(role&&(ids.move||[]).includes(role[1])&&(ids.actor||[]).includes(role[2]))return local('annex',{move:role[1],actor:role[2]});
 try{const u=new URL(r.url);if(u.origin==='https://ldsh-dksdl.github.io'&&u.pathname.startsWith('/wathiqa/')){if(release)return u.href;const localPath=u.pathname.slice('/wathiqa/'.length)||'index.html';return new URL('../'+localPath+u.search+u.hash,base).href;}}catch(e){}return null;
}
let serial=0;
async function run(q){let n=++serial;$('wq-results').replaceChildren();$('wq-status').textContent='جارٍ البحث في المصادر…';const requested=$('wq-scope').value;if(requested==='development'){$('wq-status').textContent='عناوين ملفات سجل البناء غير مفهرسة في المساعد المحلي. ';const a=el('a','افتح سجل البناء العام');a.href=new URL('../development/',base).href;$('wq-status').append(a);return;}try{const {search,records,ids,links}=await loadPublic();if(n!==serial)return;const page=pageNumber(visiblePage());const direct=/^(هنا|هذه الصفحة|هذا القسم|لخص لي هذه الصفحة|لخّص لي هذه الصفحة)[؟?\s]*$/.test(q.trim())&&page;const matches=direct?records.filter(x=>x.id.startsWith('doc-'+page+':')):null;const r=direct?{results:matches.slice(0,5),message:matches.length?'مقاطع من الصفحة في المرجع العام المثبت.':'لا توجد هذه الصفحة في الفهرس العام؛ افتح الوثيقة للقراءة.'}:search(q,{scope:requested,history:false,limit:5,budget:6500});$('wq-status').textContent=r.message;if(direct&&!matches.length){const a=el('a','فتح ص '+page+' للقراءة');a.href=new URL('../index.html#page='+page,base).href;a.addEventListener('click',e=>{let u;try{u=new URL(a.href,location.href)}catch(_){$('ai-close').click();return}const pageToken=u.hash.slice(6).split('&')[0];const route=u.hash.startsWith('#page=')&&/^[1-9][0-9]{0,2}$/.test(pageToken);const root=p=>{let x=p.endsWith('index.html')?p.slice(0,-10):p;return x.endsWith('/')?x.slice(0,-1):x};if(route&&u.origin===location.origin&&root(u.pathname)===root(location.pathname)){e.preventDefault();$('ai-close').click();if(!release){location.assign(u.href)}else if(location.hash!==u.hash){location.hash=u.hash}return}$('ai-close').click()});$('wq-status').append(document.createTextNode(' '),a);}for(const x of r.results){const card=el('article','');card.append(el('b',x.title),el('small',x.status+' · '+x.location),el('pre',x.text));const href=linkFor(x,ids,links);if(href){let a=el('a','افتح المرجع');a.href=href;a.addEventListener('click',()=>$('ai-close').click());card.append(a);}$('wq-results').append(card);}}catch(e){if(n===serial)$('wq-status').textContent='تعذّر تحميل فهرس المصادر العامة. استخدم الملحق أو سجل البناء أو فهرس الروابط للتصفح.';}}
$('wq-history').checked=false;$('wq-history').disabled=true;$('wq-history').closest('label').hidden=true;
$('wq-scope').querySelector('option[value=all]').textContent='كل المصادر العامة المفهرسة';
$('wq-scope').querySelector('option[value=development]').textContent='سجل البناء العام — تصفح مباشر';
$('wq-scope').value=scope==='development'?'development':scope==='annex'?'annex':'current';
for(const q of questions[scope]){let b=el('button',q);b.type='button';b.addEventListener('click',()=>{$('wq-q').value=q;run(q)});$('wq-questions').append(b)}
$('wq-form').addEventListener('submit',e=>{e.preventDefault();run($('wq-q').value.trim())});$('wq-search-toggle').addEventListener('click',()=>fold(!$('wq-local').hidden));
if(!live){$('ai').classList.add('wq-pending');$('ai-code').disabled=true;$('ai-enter').disabled=true;
 const gateNote=$('ai-gate').querySelector('.ai-note');
 $('ai-gate').querySelector('p:first-child').textContent='المساعد الذكي غير مفعّل للزوار في هذه النسخة العامة.';
 if(gateNote)gateNote.textContent='يمكنك استخدام البحث المحلي في المصادر العامة دون رمز. لا تُرسل أسئلتك إلى الخادم ولا تُحفظ محادثاتك هنا.';
 fold(false);
}
else{ $('ai-code').hidden=true;$('ai-enter').hidden=true;fold(true);}
// Privacy information is available in search and chat.
const privacyURL=new URL('../privacy/',base).href;
const privacyLink=()=>{const a=el('a','الخصوصية وحفظ المحادثات');a.href=privacyURL;a.target='_blank';a.rel='noopener noreferrer';a.className='wq-privacy-link';return a;};
$('ai-gate').append(privacyLink());
const chatPrivacy=el('div','يُرسل السؤال وبعض الرسائل الأخيرة لمعالجة الإجابة. لا تكتب معلومات شخصية أو سرية. ');chatPrivacy.className='wq-chat-privacy';chatPrivacy.append(privacyLink());$('ai-chat').insertBefore(chatPrivacy,$('ai-chat').firstChild);
$('wq-local').append(el('p','البحث المحلي في فهرس المصادر العامة من 425 سجلًا: 106 صفحات مختارة من الوثيقة و319 بطاقة من الملحق. لا يشمل عناوين ملفات سجل البناء أو صفوفه أو المسودات أو الصفحتين 98 و118 أو أي فهرس خاص. الصفحات غير المفهرسة تُقرأ مباشرة من الوثيقة. لا يُرسل السؤال إلى الخادم أو نموذج الذكاء الاصطناعي.'));
const alternatives=el('p','للقراءة والتصفح المباشر: ');for(const [label,path] of [['الملحق','../annex/'],['سجل البناء','../development/'],['فهرس الروابط','../references/'],['بحث إضافات R17 (مراجعة غير معتمدة)','../r17-review.html#r17-search']]){const a=el('a',label);a.href=new URL(path,base).href;alternatives.append(a,document.createTextNode(' · '));}$('wq-local').append(alternatives);
// Public pages never expose the legacy conversation service or its history.
const publicPrivacy=el('p','المحادثات الخاصة والمحفوظة خارج هذه الواجهة العامة. لا يستطيع الزائر الوصول إلى محادثات غيره أو استرجاع سجلها، ولا تُرسل أسئلة البحث المحلي إلى الخادم.');
publicPrivacy.className='wq-public-privacy';
$('wq-local').append(publicPrivacy);

const script=document.createElement('script');script.src=new URL('shared-engine.js?v=reader-6d93ef2-20261226',base).href;document.body.append(script);

