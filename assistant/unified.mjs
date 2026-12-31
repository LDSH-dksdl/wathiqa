import {createConversationStore} from './conversation-store.mjs';
import {adaptCatalog} from './catalog-adapter.mjs?v=99a6a3cbaca0afb3030863e458a8c8d3e39f31d928b4c51a1a46f24abb5ff8f7';
import {verifyPublicCatalog,PUBLIC_CATALOG_SHA256} from './catalog-integrity.mjs?v=99a6a3cbaca0afb3030863e458a8c8d3e39f31d928b4c51a1a46f24abb5ff8f7';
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
// An unqualified page number is printed in the end layout. DOM indices include
// short-route sheets. Layout can change after the router or the fonts settle.
let stopAlignment = ()=>{};
function alignCitation(){
 stopAlignment();
 const host=$('pages'), hash=location.hash;
 if(!host || history.state?.wqReaderOrigin)return;
 const numeric=/^#page=(\d{1,3})(?:&order=(end|ip))?$/.exec(hash);
 const anchor=/^#wq-reader-(end|ip)-(decision|road|next)$/.exec(hash);
 if(!numeric&&!anchor)return;
 const order=anchor?.[1]||numeric?.[2]||'end';
 const n=anchor?READER_PAGE_NUMBERS[order][anchor[2]]:+numeric[1];
 if(!n||n>118)return;
 let cancelled=false, frame, sheet, previous, stable=0;
 const start=performance.now();
 const interrupts=['pointerdown','wheel','touchstart','keydown','popstate','pagehide'];
 const stop=stopAlignment=()=>{
   cancelled=true;
   cancelAnimationFrame(frame);
   interrupts.forEach(type=>window.removeEventListener(type,stop,true));
   if(sheet)sheet.style.contentVisibility=previous;
 };
 interrupts.forEach(type=>window.addEventListener(type,stop,{capture:true,passive:true}));
 function align(now){
   if(cancelled||location.hash!==hash||now-start>4000)return stop();
   if(!sheet){
     sheet=Array.from(host.children).find(p=>!p.hidden&&footerNumber(p)===n);
     if(!sheet||readerOrder()!==order){sheet=null;frame=requestAnimationFrame(align);return}
     previous=sheet.style.contentVisibility;
     sheet.style.contentVisibility='visible';
   }
   if(!sheet.isConnected||sheet.hidden)return stop();
   const marker={decision:'أما الأثر في الميدان',road:'بيئة تنقد',next:'ولا تطلب من أحد تجربة'}[anchor?.[2]];
   let target=marker && Array.from(sheet.querySelectorAll('p')).find(p=>p.textContent.includes(marker));
   if(!target && n===READER_PAGE_NUMBERS[order].eligibility && sheet.querySelector('#h2-381')){
     target=Array.from(sheet.querySelectorAll('tr')).find(t=>t.textContent.includes('فتح الفرص'));
   }
   const top=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--vw-bar-h'))||0;
   const box=(target||sheet).getBoundingClientRect();
   const delta=target?(box.top+box.bottom-top-innerHeight)/2:box.top-top-12;
   if(Math.abs(delta)>2){
     window.scrollBy({top:delta,behavior:'instant'});
     stable=0;
   }else stable++;
   if(stable>=6 && now-start>550 && document.fonts.status==='loaded')return stop();
   frame=requestAnimationFrame(align);
 }
 frame=requestAnimationFrame(align);
}
window.addEventListener('hashchange',alignCitation);
alignCitation();
const referenceHref=id=>{
 const build=buildHref(id);if(build)return new URL('../'+build,base).href;
 const page=readerPageHref(id);if(page)return page;
 return scope==='observatory'&&/^obs-(move|tool)-/.test(id)?new URL('../observatory/',base).href:Object.hasOwn(bookLinks,id)?new URL(bookLinks[id],base).href:publicData?.records.some(r=>r.id===id)?linkFor(publicData.records.find(r=>r.id===id),publicData.ids,publicData.links):null;
};
window.WQ={live,release,toolScope,endpoint,referenceHref,buildHref,readerOrder,readerPageNumbers:READER_PAGE_NUMBERS,questions:questions[scope]||questions.document,where,fold,retrieve,pageAnswer,createConversationStore};
function el(tag,txt){let e=document.createElement(tag);e.textContent=txt;return e;}
// Catalog page numbers always refer to the appendices-at-end edition.
// Only a matching section and ordinal with an identical heading can cross orders.
function footerNumber(p){
 return +(p.querySelector('footer .pg')?.textContent.match(/ص\s*(\d+)\s*·/)?.[1]||0);
}
function contentPages(order){
 const tpl=$('tpl-'+order);
 return Array.from(tpl?.content.children||[]).filter(p=>p.matches('.page')&&!p.dataset.shortRoute&&footerNumber(p));
}
function pageTitle(p){
 return (p?.querySelector('h1,h2,h3,h4,h5,h6')||p?.querySelector('.loc2 b'))?.textContent.trim()||'';
}
function documentLink(n){
 const url=new URL('../index.html#page='+n,base);
 if(scope!=='document'||readerOrder()!=='ip')return url.href;
 const end=contentPages('end'),page=end.find(p=>footerNumber(p)===n);
 if(!page)return url.href;
 const same=p=>p.dataset.sec===page.dataset.sec;
 const other=contentPages('ip').filter(same)[end.filter(same).indexOf(page)];
 if(!other||!pageTitle(page)||pageTitle(page)!==pageTitle(other))return url.href;
 url.hash='page='+footerNumber(other)+'&order=ip';
 return url.href;
}
function readingQuestion(q){return q.split(' — سياق القراءة:')[0].trim()}
function pageRequest(q){
 const m=/^(?:(?:افتح|اعرض|أظهر|اظهر|أين|اين|ما في|ما عنوان)\s+)?(?:ص|الصفحة|صفحة)\s*([0-9٠-٩]{1,3})[؟? .]*$/u.exec(q.trim());
 if(!m)return null;
 return Number(m[1].replace(/[٠-٩]/g,d=>d.charCodeAt(0)-1632));
}
const companionHelp='يساعدك رفيق القراءة على تحديد هدفك واستئناف رحلتك. اختر «في هذا التبويب» ليستمر الحوار بين المكونات. أستطيع شرح النص بشواهده، ثم تختار ما تنقله إلى الرفيق وتحدّد بنفسك ما فهمت.';
function asksAboutCompanion(q){
 return /^(ما (?:هو |دور )?رفيق القراءة|كيف (?:أستخدم|استخدم|أستعمل|أعود إلى) رفيق القراءة|ما الفرق بينك وبين رفيق القراءة)[؟?\s]*$/.test(q.trim());
}
async function pageAnswer(q){
 q=readingQuestion(q);
 if(asksAboutCompanion(q))return companionHelp;
 const n=pageRequest(q);
 if(scope!=='document'||n===null)return null;
 await retrieve();
 const item=publicData.records.find(r=>r.id==='doc-'+n+':1');
 if(!item)return 'الصفحة المطلوبة غير مفهرسة في البحث المحلي. راجع الوثيقة مباشرة.';
 return item.title+'\n\n[م1] '+item.location+' [ref:'+encodeURIComponent(item.id)+']';
}
function exactPage(n,records){
 const item=records.find(r=>r.id==='doc-'+n+':1');
 if(item)return {results:[item],message:'من فهرس الوثيقة بترتيب الملاحق في النهاية.'};
 const page=contentPages('end').find(p=>footerNumber(p)===n);
 if(!page)return {results:[],message:'لم أجد الصفحة المطلوبة في الوثيقة.'};
 return {results:[{title:pageTitle(page),location:'ص '+n,status:'قراءة مباشرة خارج الفهرس',text:'',pageOnly:n}],message:'هذه الصفحة متاحة للقراءة دون فهرسة نصّها.'};
}
function linkFor(r,ids,links){
 if(r.pageOnly)return documentLink(r.pageOnly);
 const doc=/^doc-([0-9]+):1$/.exec(r.id);
 if(doc&&Object.hasOwn(links||{},r.id))return documentLink(+doc[1]);
 const build=buildHref(r.id);if(build)return new URL('../'+build,base).href;
 if(Object.hasOwn(links||{},r.id)){const u=new URL(links[r.id],new URL('../',base));if(u.origin===base.origin&&u.pathname.startsWith(new URL('../',base).pathname))return u.href;}const key=r.id.split(':')[0];const local=(page,params)=>new URL('../'+page+'/#'+new URLSearchParams(params),base).href;
 for(const [kind,page,param] of [['move','annex','move'],['work','annex','work'],['tool','annex','tool'],['path','annex','path'],['actor','annex','actor'],['trace','development','trace']]){if(!key.startsWith(kind+'-'))continue;const code=key.slice(kind.length+1);if((ids[kind==='trace'?'move':kind]||[]).includes(code))return local(page,{[param]:code});}
 const sample=key.match(/^sample-(school|family)-(.+)$/);if(sample&&(ids.move||[]).includes(sample[2]))return local('annex',{move:sample[2],actor:sample[1]==='school'?'S':'F'});
 const role=key.match(/^role-([^ -]+)-(.+)$/);if(role&&(ids.move||[]).includes(role[1])&&(ids.actor||[]).includes(role[2]))return local('annex',{move:role[1],actor:role[2]});
 try{const u=new URL(r.url);if(u.origin==='https://ldsh-dksdl.github.io'&&u.pathname.startsWith('/wathiqa/'))return u.href;}catch(e){}return null;
}
// Keep the suggestion local. Only the reader can move an excerpt between tools.
function offerReadingStep(host,question,answer){
  if(!$('wq-journey')||!answer?.trim())return;
  const topic=readingQuestion(question).split('\n')[0].trim().slice(0,80);
  const review=el('button','أخبر رفيق القراءة بما فهمته عن «'+topic+'»');
  review.type='button';
  review.className='wq-review-step';
  review.addEventListener('click',()=>{
    const excerpt=answer.replace(/\[ref:[^\]\r\n]*\]|\*\*/g,'').replace(/\s+/g,' ').trim().slice(0,480);
    const chosen=prompt('اختر خلاصة للمراجعة مع الرفيق. يمكنك التعديل أو إلغاء النقل.',topic+' — '+excerpt);
    if(chosen?.trim())document.dispatchEvent(new CustomEvent('wq-review-summary',{detail:chosen.trim()}));
  });
  host.append(review);
}
window.WQ.offerReadingStep=offerReadingStep;

let serial=0;
async function run(q){q=readingQuestion(q);let n=++serial;$('wq-results').replaceChildren();$('wq-status').textContent='جارٍ البحث في المصادر…';if(asksAboutCompanion(q)){
 $('wq-status').textContent=companionHelp;
 return;
}
const requested=$('wq-scope').value;if(requested==='development'){$('wq-status').textContent='عناوين ملفات سجل البناء غير مفهرسة في المساعد المحلي. ';const a=el('a','افتح سجل البناء العام');a.href=new URL('../development/',base).href;$('wq-status').append(a);return;}try{const {search,records,ids,links}=await loadPublic();if(n!==serial)return;const page=pageNumber(visiblePage());const direct=/^(هنا|هذه الصفحة|هذا القسم|لخص لي هذه الصفحة|لخّص لي هذه الصفحة)[؟?\s]*$/.test(q.trim())&&page;const matches=direct?records.filter(x=>x.id.startsWith('doc-'+page+':')):null;const number=scope==='document'&&requested!=='annex'?pageRequest(q):null;
 const r=number!==null?exactPage(number,records):direct?{results:matches.slice(0,5),message:matches.length?'مقاطع من الصفحة في المرجع العام المثبت.':'لا توجد هذه الصفحة في الفهرس العام؛ افتح الوثيقة للقراءة.'}:search(q,{scope:requested,history:false,limit:5,budget:6500});$('wq-status').textContent=r.message;if(direct&&!matches.length){const a=el('a','فتح ص '+page+' للقراءة');a.href=new URL('../index.html#page='+page,base).href;a.addEventListener('click',e=>{if(!e.defaultPrevented&&a.target!=='_blank')$('ai-close').click()});$('wq-status').append(document.createTextNode(' '),a);}for(const x of r.results){const card=el('article','');card.append(el('b',x.title),el('small',x.status+' · '+x.location),el('pre',x.text));const href=linkFor(x,ids,links);if(href){let a=el('a','افتح المرجع');a.href=href;
 if(scope==='document'&&readerOrder()==='ip'&&href.includes('#page=')&&!href.includes('order=ip')){a.textContent='افتح بترتيب الملاحق في النهاية في تبويب جديد';a.target='_blank';a.rel='noopener noreferrer';}
 a.addEventListener('click',e=>{if(!e.defaultPrevented&&a.target!=='_blank')$('ai-close').click()});card.append(a);}offerReadingStep(card,q,x.text);$('wq-results').append(card);}}catch(e){if(n===serial)$('wq-status').textContent='تعذّر تحميل فهرس المصادر العامة. استخدم الملحق أو سجل البناء أو فهرس الروابط للتصفح.';}}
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
$('ai-chat').append(privacyLink());
$('wq-local').append(el('p','البحث المحلي في فهرس المصادر العامة من 425 سجلًا: 106 صفحات مختارة من الوثيقة و319 بطاقة من الملحق. لا يشمل عناوين ملفات سجل البناء أو صفوفه أو المسودات أو الصفحتين 98 و118 أو أي فهرس خاص. الصفحات غير المفهرسة تُقرأ مباشرة من الوثيقة. لا يُرسل السؤال إلى الخادم أو نموذج الذكاء الاصطناعي.'));
const alternatives=el('p','للقراءة والتصفح المباشر: ');for(const [label,path] of [['الملحق','../annex/'],['سجل البناء','../development/'],['فهرس الروابط','../references/'],['مرصد التطوير الحي (الحركات والأعمال والأدوات)','../observatory/']]){const a=el('a',label);a.href=new URL(path,base).href;alternatives.append(a,document.createTextNode(' · '));}$('wq-local').append(alternatives);
// Public pages never expose the legacy conversation service or its history.
const publicPrivacy=el('p','المحادثات الخاصة والمحفوظة خارج هذه الواجهة العامة. لا يستطيع الزائر الوصول إلى محادثات غيره أو استرجاع سجلها، ولا تُرسل أسئلة البحث المحلي إلى الخادم.');
publicPrivacy.className='wq-public-privacy';
$('wq-local').append(publicPrivacy);

const script=document.createElement('script');script.onload=()=>{window.WQ.assistantReady=true;document.dispatchEvent(new Event('wq-assistant-ready'))};
script.src=new URL('shared-engine.js?v=journey-2',base).href;document.body.append(script);

