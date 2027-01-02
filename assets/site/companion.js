/* Shared reader state. No account or assistant history. Speech services require consent. */
(() => {
'use strict';
const base = new URL('../../', document.currentScript.src);
const byId = id => document.getElementById(id);
const slot = byId('journey-slot');
const route = location.pathname.slice(base.pathname.length).replace(/index\.html$/, '');
const pages = {
  '': 'الغلاف', 'annex/': 'الملحق التنفيذي', 'explore.html': 'مستكشف الحركات',
  'observatory/': 'مرصد التطوير', 'references/': 'مستكشف الوثيقة', 'books/': 'مكتبة الكتب',
  'books/executive-annex-intro.html': 'تقديم الملحق', 'books/project-build-record-intro.html': 'تقديم سجل البناء',
  'development/': 'التطوير', 'development/build-record.html': 'سجل البناء',
  'map.html': 'خريطة التجارب', 'guide.html': 'دليل القراءة', 'reading-12-13.html': 'رحلة الحزم والجهات',
  'case-route-12-13.html': 'دراسة حالة', 'national-readiness/': 'الجاهزية الوطنية',
  'national-readiness/institutional.html': 'تدريب القرار', 'national-readiness/lab.html': 'مختبر الفرص',
  'innovation/example.html': 'التحقق قبل التدخل', 'innovation/timing/': 'الزمن والقدرة',
  'creative-gallery.html': 'معرض التجارب', 'mas02-reader.html': 'الفهم والاستدلال',
  'original-reader.html': 'القارئ الأصلي'
};
if (!Object.hasOwn(pages, route) || byId('wq-journey')) return;
// The sticky header is in normal flow. Let the page move with it, without
// a second compensating scroll from browser scroll anchoring.
if(slot)document.documentElement.style.overflowAnchor='none';
const guidanceRoot=new URL('assets/site/reading-guidance/',base);
let guidanceManifest=null,manualCard='',manualFor='',manualEntity='',manualEntityFor='',trainingOpen=false,showCriterion=false,skippedGuidance=false,guideRender=0;
const guideCache=new Map();
async function guideFile(name){
  if(!/^(?:manifest|cards-[a-z]+-\d\d|entities-\d\d|checks|dialogues|library|pages)\.json$/.test(name))throw Error('guide-file');
  if(!guideCache.has(name))guideCache.set(name,fetch(new URL(name,guidanceRoot),{credentials:'same-origin'}).then(r=>{
    if(!r.ok)throw Error('guide-download');return r.json();
  }));
  return guideCache.get(name);
}
const guidanceReady=guideFile('manifest.json').then(data=>{
  if(data?.version!==1||!data?.routes?.full||data.routes.full.length!==21)throw Error('guide-version');
  guidanceManifest=data;
  queueMicrotask(()=>{if(byId('wq-journey'))render()});
}).catch(()=>{});
// The same OFL-licensed Arabic faces embedded in the reader, scoped to this tool.
if(!slot && window.FontFace){
  for(const weight of ['500','700']){
    const url=new URL('assets/site/plex-arabic-'+weight+'.woff2',base).href;
    const face=new FontFace('Journey Arabic','url("'+url+'")',{weight,display:'swap'});
    document.fonts.add(face);
    face.load().catch(()=>document.fonts.delete(face));
  }
}
const sections = ['','من أين بدأ المشروع','السؤال الأم','الغاية والمرجعية','الإنسان والمجتمع',
  'الفكرة المركزية','المفاهيم التأسيسية','خريطة الإمكان الإنساني','الجدول الأم','ثلاثة مسارات للعمل',
  'قراءة الواقع','أصغر حزمة كافية','الحزم السبع','الجهات ونصيب كل جهة','القدرة',
  'القياس والتعلّم','تجارب العالم','ما ينتجه المشروع','أين يقف المشروع','الخطوة التالية','نضج الفكرة','أسئلة مفتوحة'];
const modes = {'sec-sp':'المسار القصير','sec-i41':'الفكرة في صفحة','p-dec':'القرار','p-end':'الختام',
  'sec-ob':'عرض المشروع','sec-i1006':'خاتمة','sec-hk':'المعرفة الإنسانية','sec-i1011':'قاموس مبسّط',
  'sec-i1015':'مثالان يوضّحان الطريقة','sec-ij':'أين تجد وثائق المشروع',
  'part-1':'الأساس','part-2':'الطريقة','part-3':'الحامل والقياس','part-4':'أين نقف','part-5':'الختام','part-6':'الملاحق',full:'الوثيقة كاملة',short:'المسار القصير',decision:'القرار',idea:'الفكرة في صفحة', 'sec-toc':'الفهرس', cover:'الغلاف'};
const rootPath = path => new URL(path || 'index.html', base);
const label = key => {
  const [path,id] = key.split('#');
  if (id==='wq-kb-fab') return 'مكتبة المصادر';
  if(path&&id&&guidanceManifest?.entityIndex['move-'+id])return guidanceManifest.entityIndex['move-'+id].title;
  if (path) return (pages[path] || 'الوثيقة')+(id?' · '+id:'');
  return modes[id] || sections[Number(id?.slice(4))] || 'الوثيقة';
};
const arabic = n => Number(n).toLocaleString('ar-EG');
const uid = () => crypto.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
const storeKey='wathiqa.reading-journey';
const epochKey=storeKey+'.epoch';
const pendingKey=storeKey+'.return';
const openSourcesKey=storeKey+'.openSources';
const tempKey=storeKey+'.temporary';
const tabKey=storeKey+'.tab';
const routeSessionKey=storeKey+'.route';
let routeActive=false,routeOpenAt='',routePlaces={},routeRestoring=false,documentPlace=null;
const draftKey=storeKey+'.assistantDraft';
let tab=false,temporary=false,storageEpoch=null;
try{storageEpoch=localStorage.getItem(epochKey)}catch{}
const edition='2026.12';
const fresh=()=>({version:1,id:uid(),dialogue:uid(),goal:'',visits:[],messages:[]});
const statuses=['زرت','قرأت','فهمت','أحتاج مراجعة'];
let state=fresh(), saved=false, storageWarning='', paused=false;
const valid = s => s && s.version===1 && typeof s.id==='string' && Array.isArray(s.visits)
  && s.visits.every(v=>v && typeof v.key==='string' && Object.hasOwn(pages,v.key.split('#')[0])
    && typeof v.hash==='string' && statuses.includes(v.status)) && Array.isArray(s.messages)
  && s.messages.every(m=>m && typeof m.q==='string' && typeof m.answer==='string');
function read(inTab=false){
  const raw=inTab?sessionStorage.getItem(tabKey):localStorage.getItem(storeKey);
  if (!raw) return null;
  let data;
  try{data=JSON.parse(raw)}catch{throw Error('version')}
  if (!valid(data)) throw Error('version');
  return data;
}
function unavailable(error){
  saved=false;
  storageWarning=error.message==='version'?'نسخة محفوظة غير متوافقة. لن نكتب فوقها.':
    'تعذّر الحفظ على المتصفح. يمكنك متابعة الرحلة مؤقتًا هنا.';
}
try {
  // A new window with an opener may inherit a copy of the opener's tab storage.
  // Never treat that copy as consent to move the private journey to a second tab.
  if(window.opener && history.length===1 && (sessionStorage.getItem(tabKey)||sessionStorage.getItem(routeSessionKey)) &&
     performance.getEntriesByType('navigation')[0]?.type==='navigate'){
    sessionStorage.setItem(tempKey,'1');
    for(const k of [tabKey,routeSessionKey,pendingKey,draftKey,openSourcesKey])sessionStorage.removeItem(k);
  }
  temporary=!!sessionStorage.getItem(tempKey);
  const journey=temporary?null:read(true);
  if(journey){state=journey;tab=true;temporary=false}
  else if (!temporary) {
    const data=read();
    if(data){state=data;saved=true}
  }
} catch(e){unavailable(e)}
// Read under the same lock as the write. A stale tab must never recreate a cleared journey.
function change(edit, action='edit'){
  const id=state.id;
  const run=()=>{
    if(id!==state.id) return;
    if(action==='forget' && !saved){
      try{sessionStorage.removeItem(tabKey)}catch{if(tab){notice('تعذّر مسح رحلة التبويب.');return}}
      reset();return;
    }
    if(action==='forget'){
      try {if(saved && read()?.id===id){storageEpoch=uid();localStorage.setItem(epochKey,storageEpoch);localStorage.removeItem(storeKey)}
        sessionStorage.removeItem(tabKey)}
      catch(e){storageWarning='تعذّر المسح. راجع تخزين الموقع في المتصفح.';render();return}
      reset();
      return;
    }
    const saving=action==='save';
    if(saved || saving){
      let edited=false;
      try {
        if(localStorage.getItem(epochKey)!==storageEpoch){reset();return}
        const previous=read();
        if(saving && previous && previous.id!==id){
          if((tab || hasProgress()) && !confirm('توجد رحلة مشتركة. هل تفتحها بدل رحلتك الحالية؟ ستفقد التقدم الخاص بهذه الصفحة أو التبويب.'))return;
          state=previous;
        }else if(!saving && previous?.id!==id){
          reset();return;
        }else if(previous && !saving)state=previous;
        edit(state);
        edited=true;
        localStorage.setItem(storeKey,JSON.stringify(state));
        saved=true;storageWarning='';
        if(saving){
          tab=false;temporary=false;
          sessionStorage.removeItem(tabKey);
          sessionStorage.removeItem(tempKey);
        }
      } catch(e){
        if(!edited)edit(state);
        unavailable(e);
      }
    }else if(tab || action==='tab'){
      let edited=false;
      try{
        const prior=read(true);
        if(tab && prior?.id!==id){reset();return}
        if(prior)state=prior;
        edit(state);edited=true;
        sessionStorage.setItem(tabKey,JSON.stringify(state));
        tab=true;temporary=false;storageWarning='';
        if(action==='tab')sessionStorage.removeItem(tempKey);
      }catch(e){
        if(!edited)edit(state);
        if(!tab)temporary=false;
        storageWarning='تعذّر تحديث رحلة التبويب. راجع مساحة التخزين قبل مغادرة الصفحة.';
      }
    }else edit(state);
    saveRouteProgress();
    render();
  };
  if((saved||action==='save') && navigator.locks) return navigator.locks.request(storeKey,run);
  run();
}
function reset(){
  try{sessionStorage.removeItem(historyKey())}catch{}
  ui('insight').hidden=true;ui('insight').textContent='';sourceCard=null;
  explained.clear();recentIdeas.length=0;lastHeard='';eliaaReplay=null;
  routeActive=false;routeOpenAt='';routePlaces={};documentPlace=null;try{sessionStorage.removeItem(routeSessionKey)}catch{}
  state=fresh(); saved=false; tab=false;paused=true; storageWarning='';trainingOpen=false;showCriterion=false;skippedGuidance=false;
  stopVoice();
  ui('question').value='';
  ui('options').hidden=true;
  ui('manage').setAttribute('aria-expanded','false');
  ui('notice').textContent='مُسحت الرحلة والحوار.';
  try{
    for(const k of [pendingKey,draftKey,openSourcesKey])sessionStorage.removeItem(k);
  }catch{}

  ui('review').hidden=true;
  ui('summary').value='';
  render();
}
function hasProgress(){
  return state.readingPath || state.goal || state.messages.length || state.visits.some(v=>v.corrected || v.status!==statuses[0]);
}
function sync(){
  if(temporary||paused)return;
  try{
    const data=read(tab);
    if(!saved&&!tab){
      if(data && !hasProgress()){
        state=data;saved=true;visit(true);render();
      }
      return;
    }
    if(data?.id!==state.id)reset();
    else {
      if(current && state.visits.some(v=>v.key===current.key)&&!data.visits.some(v=>v.key===current.key))removed=current.key;
      const retained=new Set(data.messages.map(item=>item.id));
      if(data.dialogue!==state.dialogue || state.messages.some(m=>!retained.has(m.id))){
        stopVoice();

        lastHeard='';eliaaReplay=null;
        if(data.dialogue!==state.dialogue)discardSummary();
      }
      state=data;render();
    }
  }catch(e){unavailable(e);render()}
}
window.addEventListener('storage',e=>{
  if(e.key===epochKey&&saved&&e.newValue!==storageEpoch){storageEpoch=e.newValue;reset();return}
  if(e.key===storeKey||e.key===null)sync();
});

// Only known anchors and structured choices travel. Omit search text, forms and URL queries.
function componentHash(){
  const raw=location.hash.slice(1);
  if(/^[a-z][\w-]{0,62}$/i.test(raw) && (byId(raw)||/^s\d+$/.test(raw)))return raw;
  const allow=['row','move','actor','path','fn','scope','ref','tool','work','capacity','bundle','group-select',
    'compare-a','compare-b','compare-kind','trace','file','t','cap','b','e','v','bk','pg'];
  const params=new URLSearchParams(raw), clean=new URLSearchParams();
  for(const name of allow){
    const value=params.get(name);
    if(value && /^[\p{L}\p{N}_,-]{1,35}$/u.test(value))clean.set(name,value);
  }
  return clean.toString();
}
function topEdge(){
  const bar=slot?.closest('header');
  return bar && getComputedStyle(bar).position==='sticky' ? bar.getBoundingClientRect().bottom : 0;
}
function position(){
  const point={key:route,hash:'',edition};
  if(!slot){
    point.hash=componentHash();
    point.y=Math.round(scrollY);
    point.detail=activeDetail();
    point.viewTab=activeTab();
    if(route==='national-readiness/lab.html')point.stage=[...document.querySelectorAll('nav button')].findIndex(x=>x.ariaPressed==='true');
    if(route==='observatory/')point.view=document.querySelector('[data-nav][aria-pressed=true]')?.dataset.nav;
    const move=new URLSearchParams(point.hash).get('move');
    if(move && /^(?:[ء-ي]\d{1,3})$/.test(move))point.key+='#'+move;
    return point;
  }
  if(byId('wq-kb-panel')?.hidden===false)return {...point,key:'#wq-kb-fab',hash:'wq-kb-fab',viewTab:libraryTab()};
  point.viewTab=activeTab();
  const host=byId('pages');
  const edge=topEdge()+18;
  const page=Array.from(host.children).find(p=>!p.hidden && p.getBoundingClientRect().bottom>edge);
  if(!page)return null;
  const sec=page.dataset.sec;
  const m=host.dataset.mode;
  const key=(m==='full'||m==='decision')?(page.id==='cover'?'cover':sec):m==='home'?'cover':m;
  if(!key)return null;
  const rect=page.getBoundingClientRect();
  const block=[...page.querySelectorAll('[data-reading-key]')].find(n=>n.getBoundingClientRect().bottom>edge);
  // One source page can occupy several sheets in landscape.
  const sheets=[...host.children].filter(p=>!p.hidden&&p.dataset.sourceIndex===page.dataset.sourceIndex);
  Object.assign(point,{sheet:sheets.indexOf(page),key:'#'+key, hash:key, mode:m, order:host.dataset.order, orientation:host.dataset.orientation,
    shortSheet:page.id.startsWith('sr-page-')?page.id:undefined, source:page.dataset.sourceIndex, block:block?.dataset.readingKey, zoom:host.dataset.zoom,
    offset:Math.round((edge-rect.top)/Math.max(1,rect.height)*10000)/10000,
    x:document.querySelector('.vw-stage').scrollLeft});
  return point;
}
let removed,current,last='',timer,restoring=false,cancelReturn;
function visit(force=false,leaving=false){
  if(restoring || (document.hidden && !leaving))return;
  const point=position();
  if(!point)return;
  const changedContext=contextOf(point)!==contextOf(current);
  if(changedContext){
    if(slot||manualFor!==point.key)manualCard='';
    manualEntity='';
    trainingOpen=showCriterion=false;notice('');

    if(speech)stopVoice();
  }
  current=point;
  if(!temporary&&!paused)routeActive=true;
  if(!leaving)scheduleStationVoice();
  const mark=JSON.stringify(point);
  if(!force && mark===last)return;
  last=mark;
  if(removed!==point.key)removed=null;
  if(paused||removed){render();return}
  return change(s=>{
    const found=s.visits.find(v=>v.key===point.key||v.autoRoute&&itineraryKey(v)===itineraryKey(point));
    point.at=Date.now();
    if(found){Object.assign(found,point);delete found.autoRoute;}
    else s.visits.push({...point,status:statuses[0]});
  });
}
function schedule(){
  clearTimeout(timer);
  timer=setTimeout(()=>visit(),240);
}
function visitURL(v){
  const u=rootPath(v.key.split('#')[0]);
  u.hash=v.hash;
  return u.href;
}
function framePoint(){
  const point=position()||current;
  const details=[...document.querySelectorAll('details')];
  return {...point,card:guideCardId(),opened:details.flatMap((item,i)=>item.open?[i]:[])};
}
async function restoreCard(point){
  await guidanceReady;
  if(guidanceManifest?.cardIndex[point.card]?.page!==guidePage())return;
  await activateGuidance(point.card);
  if(Array.isArray(point.opened)){
    document.querySelectorAll('details').forEach((el,i)=>{el.open=point.opened.includes(i)});
  }
  manualCard=point.card;manualFor=point.key;renderGuidance();
  ui('training').querySelector('button')?.focus({preventScroll:true});
}
function resume(v){
  cancelReturn?.();
  restoring=true;
  if(v.card)restoreCard(v);
  const nav=byId('pages');
  if(slot && v.order && v.edition===edition){
    // Use the reader's own ordering, orientation and pagination.
    nav.dispatchEvent(new CustomEvent('journey-return',{detail:v}));
  }
  if(route==='national-readiness/lab.html' && v.stage>=0)document.querySelectorAll('nav button')[v.stage]?.click();
  if(route==='observatory/' && v.view)byId('nav-'+v.view)?.click();
  function align(){
    if(!restoring)return;
    if(!slot){window.scrollTo(0,v.y||0);return}
    if(v.edition!==edition)return;
    const block=v.block && nav.querySelector('[data-reading-key="'+CSS.escape(v.block)+'"]');
    const sheets=[...nav.children].filter(p=>!p.hidden&&p.dataset.sourceIndex===v.source);
    const page=sheets[v.sheet] || block?.closest('.page') || sheets[0];
    if(page && !page.hidden){
      const r=page.getBoundingClientRect();
      scrollTo(0,scrollY+r.top+(v.offset||0)*r.height-topEdge()-18);
      document.querySelector('.vw-stage').scrollLeft=v.x||0;
    }
  }
  // The reader can repaginate hundreds of blocks after fonts and images settle.
  // Align again after load, but relinquish control immediately on reader input.
  const aborter=new AbortController();
  const {signal}=aborter;
  function finish(){
    if(signal.aborted)return;
    aborter.abort();restoring=false;cancelReturn=null;schedule();
  }
  cancelReturn=finish;
  for(const name of ['pointerdown','wheel','keydown','pagehide']){
    window.addEventListener(name,finish,{signal,passive:true});
  }
  const realign=()=>{if(!signal.aborted)align()};
  requestAnimationFrame(()=>requestAnimationFrame(realign));
  function settled(){
    document.fonts.ready.then(()=>{
      if(signal.aborted)return;
      requestAnimationFrame(realign);
      setTimeout(realign,300);
      setTimeout(()=>{realign();finish()},800);
    });
  }
  if(document.readyState==='complete')settled();
  else window.addEventListener('load',settled,{once:true,signal});
  setTimeout(finish,6000);
}
function returnTo(v){
  const path=v.key.split('#')[0];
  if(path===route){
    if(v.key==='#wq-kb-fab'){openSourceLibrary();return}
    if(!slot)location.hash=v.hash;
    resume(v);
  }else if(saved||tab){
    try{
      const request={id:state.id,key:v.key,open:!ui('panel').hidden,rate:ui('rate').value};
      if(v.card)request.point=v;
      if(voiceMode||v.status)sessionStorage.setItem(pendingKey,JSON.stringify(request));
    }catch{}
  }
}

// A small, editable route graph. Evidence comes only from reader statements.
// Each step pairs an actual destination with something the reader can try there.
const steps = {
  '#idea':['لنبدأ بالفكرة الأساسية والسؤال الأم في صفحة الفكرة الموجودة.','بعدها اختر المسار القصير أو الوثيقة كاملة، كما يناسبك.'],
  '#full':['تابع الوثيقة كاملة من بدايتها.','تقدّم بالوتيرة التي تناسبك، وسأحفظ موضعك ضمن إذن الحفظ.'],
  '#short':['حدّد السؤال الذي تريد أن تجيب عنه الوثيقة.','اربط السؤال الأم بقرار واحد في واقعك.'],
  '#sec-12':['تعرّف إلى الحزم السبع قبل اختيار حركة.','اختر حزمة تناسب سؤالك واشرح سبب اختيارك.'],
  '#sec-13':['الحزمة تحدد مجال العمل. بقي تعيين من يستطيع أن يبدأ.','سمِّ جهة واحدة وحدّد نصيبها وحدود قدرتها.'],
  'explore.html':['اختبر الصلة بين الجهة وحركة محددة.','اختر حركة واقرأ ما يلزمها معها.'],
  'annex/':['تحقّق من شروط الحركة قبل تنفيذها.','حدّد أول إجراء وما يتوقف عليه ودليل نجاحه.'],
  'observatory/':['تتبّع كيف يُراجع المشروع مع ظهور دليل جديد.','ما الدليل الذي سيغيّر قرارك؟'],
  '#decision':['حوّل ما اخترته إلى قرار يمكن مراجعته.','من سيبدأ، ومتى تراجعون الأثر؟'],
  'references/':['استكشف كائنات الوثيقة.','تتبّع صلة الكائن بموضعه في المتن.'],
  '#wq-kb-fab':['افتح مكتبة المصادر من زر المصادر في الوثيقة.','اختر إحالة وافتح رابط المصدر لتقارن كلامه باستنتاجك.'],
  'national-readiness/lab.html':['جرّب القرار على مثال افتراضي.','سمِّ عائقًا قد يغيّر أولوية التدخل.']
};
const fullPath=Array.from({length:21},(_,i)=>'#sec-'+(i+1));
 // The editorial journey follows the numbered sections, inserting substantive
 // companion components immediately after the idea to which they belong.
 const itineraryGroups=[
   ['بداية الرحلة',['#idea','#sec-ob']],
   ['الأساس',fullPath.slice(0,6)],
   ['الطريقة',[...fullPath.slice(6,10),'innovation/example.html','#sec-11','#sec-12','annex/','#sec-13','explore.html','reading-12-13.html','case-route-12-13.html']],
   ['الحامل والقياس والتعلّم',['#sec-14','#sec-15','innovation/timing/','#sec-16','map.html','creative-gallery.html','#sec-hk','references/','#sec-17','observatory/']],
   ['أين نقف وإلى أين',['#sec-18','#sec-19','national-readiness/','national-readiness/lab.html','national-readiness/institutional.html','#sec-20','development/build-record.html','#sec-21']],
   ['الختام والملاحق',['#sec-i1006','#sec-i1011','#sec-i1015','#sec-ij','#p-end','#decision']]
 ];
 const itinerary=itineraryGroups.flatMap(group=>group[1]);
 const itineraryTitles={'#idea':'الفكرة في صفحة واحدة','#sec-ob':'عرض المشروع','map.html':'التجارب العالمية','annex/':'الملحق التنفيذي','creative-gallery.html':'معرض التجارب','#p-end':'ما مرّ بك','#decision':'القرار','#sec-i1006':'خاتمة','#sec-ij':'أين تجد المشروع ووثائقه'};
 function itineraryTitle(key){return itineraryTitles[key]||label(key);}
 function itineraryKey(point){
   const key=point?.key||'';
   if(key==='#sec-i41')return '#idea';
   if(key==='#p-dec')return '#decision';
   return key.startsWith('#')?key:key.split('#')[0];
 }
 function itineraryURL(key){
   const cardId=key==='#idea'?'sec-i41':key==='#decision'?'p-dec':key.startsWith('#')?key.slice(1):null;
   const external={'annex/':'annex','map.html':'world.0','explore.html':'explore','reading-12-13.html':'journey','case-route-12-13.html':'case.1','innovation/example.html':'innovation','innovation/timing/':'timing','creative-gallery.html':'gallery','references/':'ref.browse','development/build-record.html':'record','books/':'books','observatory/':'obs.home','national-readiness/':'national','national-readiness/lab.html':'lab.1','national-readiness/institutional.html':'inst.d1'};
   const href=guidanceManifest?.cardIndex[cardId||external[key]]?.href;
   if(href){
     const url=guideDestination({entry:{href}});
     if(url){
       if(key==='#decision')url.hash='p-dec';
       const place=routePlaces[key];
       if(place&&typeof place.hash==='string')url.hash=place.hash;
       return url;
     }
   }
   return key.startsWith('#')?rootPath('index.html'+key):rootPath(key);
 }
 // Automatic continuity is limited to known navigation stations in this browser
 // tab. No messages, user text, reading claims, search values or localStorage writes.
 function saveRouteProgress(){
   if(!routeActive||temporary||paused)return;
   try{
     const visited=[...new Set(state.visits.map(itineraryKey).filter(k=>itinerary.includes(k)))];
     if(!routeRestoring&&route&&Object.hasOwn(pages,route)&&current?.key?.split('#')[0]===route){
       routePlaces[route]={hash:componentHash(),card:guideCardId()||''};
     }
     if(slot&&!restoring&&itinerary.includes(itineraryKey(current))){
       const {key,mode,order,orientation,zoom,source,sheet,offset,x,edition}=current;
       documentPlace={key,mode,order,orientation,zoom,source,sheet,offset,x,edition};
     }
     sessionStorage.setItem(routeSessionKey,JSON.stringify({version:1,documentPlace,visited,goal:Object.hasOwn(goals,state.goal)?state.goal:'',openAt:routeOpenAt,places:routePlaces}));
   }catch{storageWarning='تعذّر حفظ مسار التنقل تلقائيًا في هذا التبويب.';}
 }
 function restoreRouteProgress(){
   if(temporary)return;
   try{
     const data=JSON.parse(sessionStorage.getItem(routeSessionKey));
     if(data?.version!==1||!Array.isArray(data.visited))return;
     routeActive=true;
     const place=data.documentPlace;
     if(place?.edition===edition&&itinerary.includes(itineraryKey(place))&&place.key.startsWith('#')&&
        Number.isFinite(place.offset)&&Number.isInteger(place.sheet)&&/^\d+$/.test(place.source))documentPlace=place;
     routeOpenAt=itinerary.includes(data.openAt)?data.openAt:'';
     routePlaces=Object.fromEntries(Object.entries(data.places||{}).filter(([page,place])=>
       Object.hasOwn(pages,page)&&page&&typeof place?.hash==='string'&&place.hash.length<250&&
       typeof place.card==='string'&&/^[a-zA-Z0-9._-]{0,80}$/.test(place.card)&&!/[<>\s]/.test(place.hash)));
     if(!saved&&!tab){
       if(['learn','apply','decide','research'].includes(data.goal))state.goal=data.goal;
       state.visits=[...new Set(data.visited.filter(k=>itinerary.includes(k)))].map((key,i)=>({key,hash:key.startsWith('#')?key.slice(1):'',at:i,status:statuses[0],edition,autoRoute:true}));
     }
   }catch{}
 }
 restoreRouteProgress();
 const incomingDocumentPlace=slot&&documentPlace&&(
   (routeOpenAt&&routeOpenAt===itineraryKey(documentPlace))||
   (!routeOpenAt&&(!location.hash||itineraryKey({key:location.hash})===itineraryKey(documentPlace))&&
     ['reload','back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type))
 )?documentPlace:null;
 const routeArrival=routeOpenAt===route&&!!route;
 const routeRestore=routePlaces[route];
 routeRestoring=!!routeRestore&&!!routeRestore.card&&(routeArrival||routeRestore.hash===componentHash());
 // The main reader repaginates after fonts load. Align an explicit journey
 // destination after that layout, then release it as soon as the reader moves.
 function alignStation(key){
   if(!slot||!key?.startsWith('#'))return;
   const anchor=key==='#idea'?'sec-i41':key==='#decision'?'p-dec':key.slice(1);
   const abort=new AbortController();
   for(const type of ['pointerdown','wheel','touchstart','keydown','hashchange','pagehide'])
     window.addEventListener(type,()=>abort.abort(),{signal:abort.signal,once:true,passive:true});
   const align=()=>{
     if(abort.signal.aborted)return;
     const page=byId(anchor)?.closest('#pages>.page');
     if(page&&!page.hidden&&itineraryKey(position())!==key){
       window.scrollBy(0,page.getBoundingClientRect().top-topEdge()-12);
       visit(true);
     }
   };
   requestAnimationFrame(align);
   document.fonts.ready.then(()=>requestAnimationFrame(align));
   if(document.readyState!=='complete')window.addEventListener('load',align,{once:true,signal:abort.signal});
   setTimeout(()=>{align();abort.abort()},1200);
 }
 async function followItinerary(key){
   if(!itinerary.includes(key))return;
   const url=itineraryURL(key);
   const cross=url.pathname.replace(/index\.html$/,'')!==location.pathname.replace(/index\.html$/,'');
   if(!temporary){routeActive=true;paused=false;routeOpenAt=cross?key:'';}
   await visit(true);
   saveRouteProgress();
   if(cross){location.assign(url.href);return;}
   if(url.hash!==location.hash){
     window.addEventListener('hashchange',()=>alignStation(key),{once:true});location.hash=url.hash;
   }else{alignStation(key);visit(true);}
 }
 function itineraryLink(key){
   const a=document.createElement('a');
   const url=itineraryURL(key);
   a.href=slot&&key.startsWith('#')?url.hash:url.href;
   a.className='jr-next-cta';
   a.textContent='انتقل إلى '+itineraryTitle(key)+' ←';
   a.onclick=e=>{
     if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button)return;
     e.preventDefault();followItinerary(key);
   };
   return a;
 }
 function externalStations(key){
   const page=key.endsWith('/')?key+'index.html':key;
   const ordered=componentOrder[key]||[];
   const cards=guidanceManifest?.cardIndex||{};
   const available=Object.keys(cards).filter(id=>cards[id].page===page);
   return [...ordered.filter(id=>available.includes(id)),...available.filter(id=>!ordered.includes(id))];
 }
 function itineraryPicker(openBranches=new Set()){
   const details=document.createElement('details');details.className='jr-itinerary';
   const summary=document.createElement('summary');summary.textContent=slot?'رحلة القراءة · '+(itinerary.includes(itineraryKey(current))?itineraryTitle(itineraryKey(current)):'الفكرة في صفحة واحدة'):'الرحلة العامة للوثيقة';
   details.append(summary);
   const list=document.createElement('div');list.className='jr-itinerary-list';
   for(const [name,keys] of itineraryGroups){
     const group=document.createElement('div');group.className='jr-itinerary-group';
     const heading=document.createElement('strong');heading.textContent=name;group.append(heading);
     for(const key of keys){
       const a=itineraryLink(key);a.textContent=itineraryTitle(key);a.dataset.station=key;
       if(!key.startsWith('#')){
         a.classList.add('jr-external-station');a.textContent='تبويب خارجي · '+itineraryTitle(key);
         a.setAttribute('aria-label','تبويب خارجي، '+itineraryTitle(key));
       }
       if(key===itineraryKey(current))a.setAttribute('aria-current','location');
       if(key.startsWith('#'))group.append(a);
       if(!key.startsWith('#')){
         const branch=document.createElement('details');branch.className='jr-external-branch';
         const toggle=document.createElement('summary');toggle.append(a);
         branch.append(toggle);branch.dataset.external=key;branch.open=openBranches.has(key);
         for(const id of externalStations(key)){
           const meta=guidanceManifest.cardIndex[id],target=guideDestination({entry:{href:meta.href}});
           if(!target)continue;
           const item=document.createElement('a');item.href=target.href;item.textContent=meta.title;
           item.dataset.externalLocal=id;
           item.onclick=event=>{
             if(event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
             event.preventDefault();
             if(key===route){followLocalStation(id);return;}
             if(!temporary){routeActive=true;routeOpenAt=key;paused=false;routePlaces[key]={hash:target.hash.slice(1),card:id};}
             saveRouteProgress();
             location.assign(target.href);
           };
           branch.append(item);
         }
         group.append(branch);
       }
     }
     list.append(group);
   }
   details.append(list);return details;
 }
 // Local stations are drawn from the existing approved guidance cards, never
 // from the generic site tools menu. Main steps precede optional detail cards.
 const componentOrder={
   'explore.html':['explore','explore.roles','explore.filter','explore.results','explore.detail','explore.mutual','explore.compare','explore.save'],
   'annex/':['annex','annex.roles','annex.topics','annex.worker','annex.method','annex.catalog','annex.mutual'],
   'map.html':Array.from({length:9},(_,i)=>'world.'+i),
   'national-readiness/':['national','national.use','national.start','national.value','national.engines','national.connections'],
   'national-readiness/lab.html':['lab.1','lab.2','lab.3','lab.4','lab.5','lab.studio','lab.compose','lab.orders','lab.ledger','lab.note','lab.record'],
   'national-readiness/institutional.html':Array.from({length:30},(_,i)=>'inst.d'+(i+1)),
   'references/':['ref.browse','ref.grid','ref.print','ref.audit','ref.move','ref.work','ref.tool','ref.actor','ref.path','ref.doc','ref.trace','ref.file'],
   'observatory/':['obs.home','obs.map','obs.search','obs.about','obs.reach','obs.mutual','obs.compare','obs.mentions'],
   'reading-12-13.html':['journey',...Array.from({length:14},(_,i)=>'station.'+(i+1))],
   'case-route-12-13.html':['case.1','case.2','case.3','case.4']
 };
 function localStationGroups(){
   const all=Object.entries(guidanceManifest?.cardIndex||{}).filter(([,v])=>v.page===guidePage()).map(([id])=>id);
   const main=(componentOrder[route]||all).filter(id=>all.includes(id));
   return [main,all.filter(id=>!main.includes(id))];
 }
 function stationNode(id,meta){
   const target=meta.target||'';
   if(id==='ref.guide')return byId('explorer-tour');
   if(target.startsWith('click:'))return document.querySelector(target.slice(6));
   if(id.startsWith('world.'))return document.querySelector('#stepper [data-i="'+id.slice(6)+'"]');
   if(target.startsWith('binding:ref.'))return document.querySelector('button[data-t="'+id.slice(4)+'"]');
   if(id.startsWith('obs.')&&target.startsWith('manual:'))return byId('view-title');
   if(id.startsWith('exp.'))return byId('mtitle');
   if(route==='creative-gallery.html'&&target.startsWith('manual:'))return byId('viewerTitle');
   const numbered=target.match(/^(.*?) @(\d+)$/);
   if(numbered){
     if(route==='national-readiness/institutional.html'&&['details','h3'].includes(numbered[1]))
       return document.querySelector('[data-guide-'+numbered[1]+'="'+numbered[2]+'"]');
     return document.querySelectorAll(numbered[1])[Number(numbered[2])-1];
   }
   if(target.startsWith('#'))return byId(target.slice(1));
   try{return document.querySelector(target)}catch{return null}
 }
 async function followLocalStation(id){
   const meta=guidanceManifest?.cardIndex[id];
   if(meta?.page!==guidePage())return;
   const activated=await activateGuidance(id);
   await new Promise(resolve=>requestAnimationFrame(resolve));
   const node=stationNode(id,meta);
   for(let detail=node?.closest('details');detail;detail=detail.parentElement?.closest('details'))detail.open=true;
   if(!activated||!node?.getClientRects().length){
     notice('تعذّر فتح موضع '+meta.title);return;
   }
   node.scrollIntoView({block:'start',behavior:'instant'});
   await visit(true);
   manualCard=id;manualFor=current?.key||route;trainingOpen=false;showCriterion=false;
   saveRouteProgress();render();scheduleStationVoice();
 }
 function componentPicker(id){
   const details=document.createElement('details');details.className='jr-itinerary jr-component-itinerary';
   const summary=document.createElement('summary');summary.textContent='محطات هذا التبويب · '+(guidanceManifest.cardIndex[id]?.title||itineraryTitle(route));
   details.append(summary);
   const [main,extra]=localStationGroups();
   const list=document.createElement('div');list.className='jr-itinerary-list';
   const at=main.indexOf(id);
   const next=at>=0?main[at+1]:null;
   if(next){
     const n=button('التالي داخل التبويب: '+guidanceManifest.cardIndex[next].title,()=>followLocalStation(next));
     n.className='jr-local-next';list.append(n);
   }
   for(const [name,ids] of [['ترتيب القراءة داخل التبويب',main],['تفاصيل وأمثلة إضافية',extra]]){
     if(!ids.length)continue;
     const group=document.createElement('div');group.className='jr-itinerary-group';
     const heading=document.createElement('strong');heading.textContent=name;group.append(heading);
     for(const key of ids){
       const meta=guidanceManifest.cardIndex[key];
       const a=button(meta.title,()=>followLocalStation(key));a.dataset.localStation=key;
       if(key===id)a.setAttribute('aria-current','location');
       group.append(a);
     }
     list.append(group);
   }
   details.append(list);return details;
 }
for(let n=1;n<=21;n++)if(!steps['#sec-'+n])steps['#sec-'+n]=[
  'اقرأ القسم '+arabic(n)+' «'+sections[n]+'».',
  'اختر فقرة محورية، ثم أخبرني بما قرأته أو اطلب سؤال فهم اختياريًا.'
];
const paths={
  learn:['#short','#sec-12','#sec-13','explore.html','annex/','observatory/'],
  apply:['#sec-12','#sec-13','explore.html','annex/','national-readiness/lab.html','#decision'],
  decide:['#short','#sec-13','annex/','#decision'],
  research:['#wq-kb-fab','observatory/']
};
const goals={learn:'أفهم الفكرة',apply:'أطبّقها',decide:'أتخذ قرارًا',research:'أتحقق من المصادر'};
const goalHints={learn:'لهدف الفهم، لخّص الفقرة وقارن خلاصتك بالنص.',apply:'لهدف التطبيق، حدّد خطوة صغيرة وشرطها.',
  decide:'لهدف القرار، سمِّ بديلًا وما قد يغيّر حكمك.',research:'لهدف التحقق، ميّز النص الأصلي عن استنتاجك وراجع الشاهد.'};
const normalize=text=>text.replace(/[\u064b-\u065fـ]/g,'').replace(/[إأآٱ]/g,'ا')
  .replace(/[٠-٩]/g,n=>'٠١٢٣٤٥٦٧٨٩'.indexOf(n)).replace(/[۰-۹]/g,n=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(n));
function fullAdvice(s,question){
  if(s.readingPath!=='full')return null;
  const q=normalize(question).trim();
  const number=q.match(/(?:القسم|قسم)\s*(\d{1,2})(?!\d)/);
  const explicit=number&&fullPath[Number(number[1])-1];
  if(number&&!explicit)return {q:question,answer:'رقم القسم خارج المسار. اختر قسمًا من ١ إلى ٢١.',next:null,guided:true};
  const here=fullPath.includes(current?.key)?current.key:null;
  const target=explicit||here;
  const questionOnly=/[؟?]$/.test(q)||/^(?:هل|ماذا|كيف|اين|لماذا)\s/.test(q);
  if(questionOnly&&/قرات|فهمت|اقرا/.test(q))return {q:question,answer:'هذا سؤال لا تقرير قراءة. حدّد القسم أو افتحه، ثم أخبرني بما قرأته إذا أردت.',next:target||null,guided:true};
  const negative=/(?:لم|ما)\s+اقرا|لا\s+اقرا/.test(q);
  const read=/^(?:قرات|انهيت|اطلعت)(?:\s|$)/.test(q)&&!negative&&!questionOnly;
  const understood=/^فهمت(?:\s|$)/.test(q)&&!questionOnly;
  const review=/(?:لم|ما)\s+افهم|لا\s+افهم|احتاج\s+مراجعة/.test(q);
  const continueNow=/^(?:التالي|تابع|اكمل|بعدها|ثم ماذا)(?:\s|$)/.test(q);
  const returning=/^(?:ارجع|العودة|عد)(?:\s|$)/.test(q);
  if(read&&!explicit&&/الوثيقه|الوثيقة/.test(q))return {q:question,answer:'هل تقصد قسمًا محددًا من الوثيقة؟ اذكر رقمه؛ لا أسجل الأقسام كلها من هذه العبارة.',next:target||'#sec-1',guided:true};
  if(returning && Array.isArray(s.guidanceFrames)&&s.guidanceFrames.length){
    const frame=s.guidanceFrames.at(-1);
    return {q:question,answer:'يمكنك العودة إلى «'+label(frame.key)+'» من موضعك المحفوظ.',next:frame.key,guided:true,popFrame:true};
  }
  if((read||understood||review)&&!target)return {q:question,answer:'أي قسم تقصد؟ اذكر رقمه كي أسجل تقريرك له وحده، أو تابع القراءة دون تسجيل.',next:'#sec-1',guided:true};
  if(/[«»“”"]/.test(q)||/القسم\s*\d{1,2}.*القسم\s*\d{1,2}/.test(q))return {q:question,answer:'أي قسم تقصد بتقريرك الشخصي؟',next:here,guided:true};
  if(negative)return {q:question,answer:'لن أسجل قراءة لم تقررها. يمكنك البقاء هنا أو اختيار القسم التالي بنفسك.',next:target||'#sec-1',guided:true};
  if(read||understood||review){
    const at=fullPath.indexOf(target),next=fullPath[at+1];
    const claims={[target]:review?'review':understood?'understood':'read'};
    const stateText=review?'سجلت أنك تحتاج إلى مراجعة هذا القسم.':understood?'سجلت أنك قلت إنك فهمت هذا القسم؛ هذا تقريرك، وليس نتيجة تمرين.':'سجلت أنك قرأت «'+sections[at+1]+'» وفق تقريرك.';
    const onward=next?' التالي هو القسم '+arabic(at+2)+' «'+sections[at+2]+'». يمكنك فتحه أو مراجعة فقرة هنا أولًا.':' وصلت إلى نهاية الأقسام الواحد والعشرين. يمكنك مراجعة ما تركته أو الانتقال إلى الختام.';
    return {q:question,answer:stateText+onward,next:next||null,claims,readReport:read?target:null,guided:true};
  }
  if(continueNow){
    const at=fullPath.indexOf(target);
    const next=at<0?fullPath[0]:fullPath[at+1];
    return {q:question,answer:next?'افتح القسم '+arabic(fullPath.indexOf(next)+1)+' «'+sections[fullPath.indexOf(next)+1]+'» عندما تريد.':'هذه نهاية الأقسام الواحد والعشرين. يمكنك العودة أو قراءة الختام.',next:next||null,guided:true};
  }
  if(q)return null;
  const reported=evidence(s).get(here)?.value;
  const at=fullPath.indexOf(here);
  const finished=['read','understood'].includes(reported);
  const next=finished?fullPath[at+1]:here||fullPath[0];
  return {q:'',answer:next?'أقترح متابعة «'+label(next)+'» بحسب مسار القراءة.':'وصلت إلى نهاية الأقسام. يمكنك العودة إلى أي موضع يهمك.',next:next||null,guided:true};
}
const topics=[
  [/(?:ال|لل)?مسار القصير|المختصر/,'#short'],[/الحزم|حزمة|القسم 12/,'#sec-12'],
  [/الجهات|نصيب|القسم 13/,'#sec-13'],[/المستكشف|الحركات/,'explore.html'],
  [/الملحق/,'annex/'],[/المرصد/,'observatory/'],[/مستكشف الوثيقة/,'references/'],[/المراجع|المصادر/,'#wq-kb-fab'],
  [/المختبر/,'national-readiness/lab.html'],[/صفحة القرار/,'#decision']
];
// Claims in dialogue are reversible context, never synthetic visits. A later
// manual correction supersedes the earlier turn. Deleting a turn drops its claims.
function evidence(s){
  const facts=new Map();
  for(const m of s.messages){
    for(const [key,value] of Object.entries(m.claims||{})){
      if(Object.hasOwn(steps,key))facts.set(key,{value,at:m.at});
    }
  }
  for(const v of s.visits){
    if(!v.corrected && v.status===statuses[0])continue;
    if((facts.get(v.key)?.at||0)>(v.corrected||v.at))continue;
    facts.set(v.key,{value:['visit','read','understood','review'][statuses.indexOf(v.status)]});
  }
  return facts;
}
function advise(s,question){
  const full=fullAdvice(s,question);
  if(full)return full;
  const q=normalize(question);
  const starting=!s.readingPath && s.messages.every(m=>m.next==='#idea') && !s.visits.some(v=>!['#cover','#idea'].includes(v.key));
  if(starting && (!question || /(?:وين|اين|كيف|من اين)\s+(?:ابدا|البداية)|اريد ان افهم/.test(q)))return {q:question,answer:steps['#idea'].join(' '),next:'#idea'};
  const goal=/اطبق|تطبيق|انفذ/.test(q)?'apply':/اتخذ قرار|اصنع قرار/.test(q)?'decide':
    /اتحقق|اوثق/.test(q)?'research':/اريد ان افهم/.test(q)?'learn':s.goal||'learn';
  const path=s.readingPath==='full'?fullPath:paths[goal];
  const mentioned=topics.map(([re,k])=>[q.search(re),k]).filter(([i])=>i>=0).sort((a,b)=>a[0]-b[0]);
  const facts=evidence(s),claims={};
  let clarify=false,priorTopics=[];
  const negUnderstand=/(?:(?:و|ف)?(?:لكن(?:ني)?|الا ان(?:ني)?|غير ان(?:ي|ني)?)\s+)?(?:لم (?:افهم|استوعب)|ما فهمت|لا افهم|لست افهم|لا استوعب)(?:ها|ه|هما|هم)?(?=\s|$|[.!؟?,،;؛])/;
  const doubtRe=/(?:لا اظن|لا اعتقد|لا اتصور|لا احسب|لست متاكد(?:ا|ة)?|اشك|غير متاكد(?:ة)?)(?:\s+(?:انني|اني|باني|ان))?/;
  const negReadRe=/(?:ما|لم)\s+(?:قرات|اقرا|انه|انهيت|اطلعت|اطلع|تصفحت|اتصفح)/;
  const reviewRe=/(?:لم (?:افهم|استوعب)|ما فهمت|صعب|اراجع|اشرح|راجع|لا افهم|لست افهم|لا استوعب)/;
  for(const clause of q.match(/[^؛;،,.!?؟]+[؟?]?/g)||[]){
    const trimmed=clause.trim();
    const uncertain=/هل |^(?:اين|ماذا|كيف|متى) |[؟?]$/.test(trimmed);
    const clauseTopics=topics.map(([re,k])=>[clause.search(re),k]).filter(([i])=>i>=0).sort((a,b)=>a[0]-b[0]);
    let claim='',offset=0;
    if(!clauseTopics.length){
      if(!uncertain && priorTopics.length && (negUnderstand.test(trimmed) || doubtRe.test(trimmed))){
        const pronoun=/(?:افهم|استوعب|فهمت)(?:ها|ه|هما|هم)|علي|فيها|فيه/.test(trimmed);
        if(priorTopics.length===1){
          claims[priorTopics[0]]='review';
          if(doubtRe.test(trimmed))clarify=true;
        }else if(pronoun || /لم افهم|لم استوعب|ما فهمت|لا افهم/.test(trimmed)){
          clarify=true;
        }
      }
      continue;
    }
    for(const [index,key] of clauseTopics){
      const prefix=clause.slice(offset,index);
      if(uncertain){
        if(/قرات|فهمت|انهيت|اطلعت/.test(clause))clarify=true;
        continue;
      }
      const hasDoubt=doubtRe.test(prefix);
      if(hasDoubt && /(?:فهمت|استوعبت)/.test(prefix)){claim='review';clarify=true;}
      else if(hasDoubt && /(?:قرات|انهيت|اطلعت)/.test(prefix)){claim='unread';clarify=true;}
      else if(reviewRe.test(prefix))claim='review';
      else if(negReadRe.test(prefix))claim='unread';
      else if(/فهمت|استوعبت/.test(prefix))claim='understood';
      else if(/قرات|انهيت|اطلعت/.test(prefix))claim='read';
      if(claim){
        const prev=claims[key];
        if((prev==='unread' && (claim==='read'||claim==='understood')) || ((prev==='read'||prev==='understood') && claim==='unread')){
          claims[key]='unread';clarify=true;
        }else claims[key]=claim;
      }
      const after=clause.slice(index);
      if(/^[^ ]+(?:\s+[^ ]+)?\s+(?:(?:و)?لكن(?:ني)?\s+|الا ان(?:ني)?\s+|غير ان(?:ي|ني)?\s+|و)?(?:(?:لا اظن|لا اعتقد|لست متاكد(?:ا|ة)?)\s+(?:انني|اني|ان)\s+(?:فهمت|استوعبت)|لم (?:افهم|استوعب)|ما فهمت|لا افهم)(?:ها|ه|هما|هم)?(?=\s|$|[.!؟?,،;؛])/.test(after)){
        claims[key]='review';
        if(doubtRe.test(after))clarify=true;
      }
      offset=index;
    }
    priorTopics=clauseTopics.map(([,k])=>k);
  }
  const previous=s.messages.at(-1),here=current?.key;
  if(!mentioned.length && !/[؟?]|هل /.test(q) && (reviewRe.test(q) || doubtRe.test(q) && /(?:فهمت|استوعبت)/.test(q))){
    const prior=Object.keys(previous?.claims||{});
    const pronoun=/(?:افهم|استوعب|فهمت)(?:ها|ه|هما|هم)/.test(q);
    const target=pronoun && prior.length===1 ? prior[0] : steps[here]?here:previous?.next;
    if(pronoun && prior.length>1)clarify=true;
    if(!clarify && steps[target])claims[target]='review';
    if(doubtRe.test(q))clarify=true;
  }
  for(const [key,value] of Object.entries(claims))facts.set(key,{value});
  const done=key=>['read','understood'].includes(facts.get(key)?.value);
  const review=key=>facts.get(key)?.value==='review';
  const follow=previous && /ثم ماذا|بعدها|بعد ذلك|التالي|وبعد/.test(q);
  const focus=mentioned.at(-1)?.[1] || (follow?previous.next:here);
  const start=Math.max(0,path.indexOf(focus)+1);
  const pending=Object.keys(claims).find(review)||path.find(review);
  const unreadTarget=Object.keys(claims).find(k=>claims[k]==='unread'&&path.includes(k));
  const deep=/تمكن|ينقص|يكف|اتقن|اختبر/.test(q);
  const seek=(goal==='research' && mentioned.some(([,key])=>key==='#wq-kb-fab')) || /اين اجد|خذني|افتح|اريد قراءة|اريد ان اقرا|للوصول/.test(q);
  let next=(seek&&mentioned.at(-1)?.[1]) || pending || unreadTarget ||
    path.slice(start).find(k=>!done(k)) || path.find(k=>!done(k));
  if(/ارجع|اعود|رجعني|العودة|عودني/.test(q)&&mentioned.length){
    const target=mentioned.at(-1)[1];
    return {q:question,next:target,answer:'لنعد إلى «'+label(target)+'». '+steps[target][1]};
  }
  if(/اين كنت|اين توقفت|ارجع|اعود/.test(q)){
    const last=s.visits.filter(v=>v.key!==here).sort((a,b)=>b.at-a.at)[0];
    if(last)return {q:question,answer:'آخر موضع سابق لك في «'+label(last.key)+'». يمكنك العودة إليه من المسار.',next:last.key};
  }
  const askStart=/(?:من\s+)?(?:وين|اين)\s+(?:ابدا|البداي[ةه])|(?:كيف|بماذا)\s+ابدا|نقط[ةه]\s+البداي[ةه]|(?:من\s+)?(?:وين|اين)\s+ادخل/.test(q);
  if(askStart && !mentioned.length && !Object.keys(claims).length && !deep && !follow){
    const startNext=path.find(k=>!done(k))||path[0];
    const extra=pending && pending!==startNext?' وبعدها نعود لمراجعة «'+label(pending)+'» التي طلبت مراجعتها.':'';
    const alt=previous?.next===startNext?' ويمكنك أيضًا فتح «القرار» للانتقال إلى الجاهزية الوطنية أو فتح «مستكشف الحركات» للبحث حسب حاجتك.':'';
    const startAnswer='إن أردت نقطة البداية المناسبة لهدفك («'+goals[goal]+'»)، فابدأ من «'+label(startNext)+'»: '+steps[startNext][0]+' '+steps[startNext][1]+extra+alt;
    return {q:question,goal,next:startNext,claims,answer:startAnswer};
  }
  if(/لماذا|كيف اختبر/.test(q)&&!mentioned.length&&steps[previous?.next])next=previous.next;
  if(!next)next=goal==='research'?'#wq-kb-fab':'national-readiness/lab.html';
  const reason=pending?'لنراجع هذه المحطة. ':Object.keys(claims).length?'بناءً على ما أخبرتني به، ':
    path.some(done)?'بحسب ما سجّلته، ':'';
  let check=steps[next][1];
  if(goal==='apply'&&next==='#sec-12')check='سمِّ عائقًا تواجهه، ثم اختر أصغر حزمة تعالجه.';
  if(deep && next==='#sec-13'){
    check='لا تكفي تسمية الحزم. جرّب ربط حزمة واحدة بجهة قادرة على البدء، ثم بيّن ما تحتاجه من غيرها وكيف ستلاحظ الأثر.';
  }else if(deep){
    check='اختبر فهمك دون الرجوع إلى النص. '+check;
  }
  let answer=reason+steps[next][0]+' '+check;
  if(question && !mentioned.length && !pending && !deep && !follow &&
    !/هدف|اقرا|قرات|ابدا|اين|وين|اتجه|اذهب|خطو|تطبيق|اطبق|قرار|اتحقق|مسار|اريد|لماذا|التالي|فهم|اراجع/.test(q)){
    answer='أستطيع توجيه رحلتك هنا. '+(byId('ai')?'للبحث في مضمون الوثيقة، انقل سؤالك إلى المساعد أدناه. ':'')+'أقترح أن تبدأ بهذا التمرين. '+check;
  }
  if(clarify)answer='هل تخبرني بما قرأته أم تسأل عن المحطة؟ يمكنك تحديد حالتها بنفسك. '+answer;
  if(question && !clarify && /اشرح|ما معنى|ما المقصود|ما هي|ما هو|الدليل|شاهد|فسر لي|ما الفرق|ما الفكرة/.test(q)){
    const referral='أحتاج إلى شاهد من الوثيقة لشرح ذلك. اسأل المساعد عن «'+question+'» واطلب منه موضع الدليل.';
    return {q:question,goal,next,claims,answer:referral,referral:true};
  }
  return {q:question,goal,next,claims,answer};

}

const container=document.createElement('div');
container.id='wq-journey';
container.dir='rtl';
const shadow=container.attachShadow({mode:'open'});
const ui=id=>shadow.getElementById('jr-'+id);
const sheet=new CSSStyleSheet();
sheet.replaceSync(`
:host{display:block;position:relative;min-width:0;max-width:100%;color:#fff;font:500 14px/1.6 "Journey Arabic","IBM Plex Sans Arabic",Tahoma,Arial,sans-serif;letter-spacing:normal;white-space:normal;text-align:right;--gold:#ffdf99;--muted:#c0dddb;--line:#ffffff2e}
*{box-sizing:border-box}
[hidden]{display:none!important}
:host(.floating){position:fixed;right:max(8px,env(safe-area-inset-right));bottom:24dvh;z-index:61;width:max-content;max-width:calc(100vw - 16px)}
:host(.floating.open){width:390px;bottom:12px;max-height:calc(100dvh - 24px);z-index:2147482002}
#jr-card{display:flex;flex-direction:column;max-height:min(82dvh,760px);background:radial-gradient(ellipse at 92% 0%,#155c61,transparent 58%),linear-gradient(120deg,#062f39,#083f45);border:1px solid #cfad70;border-radius:17px;box-shadow:0 7px 22px #052d3926,inset 0 1px #fff2;overflow:hidden}
:host(.floating) #jr-card{box-shadow:0 6px 26px #082c3940}
:host(.floating:not(.open)) #jr-card{border-radius:24px}
button,input,select,a{font:inherit;color:inherit;line-height:1.55;border-radius:9px;min-height:34px}
button,a,select{cursor:pointer;touch-action:manipulation}
button,select{background:#ffffff08;border:1px solid var(--line);padding:4px 9px}
option{background:#07383d;color:white}
button:hover,a:hover,select:hover{background:#ffffff20}
button:focus-visible,a:focus-visible,select:focus-visible,input:focus-visible{outline:2px solid var(--gold);outline-offset:-2px}
svg{display:block;flex:none;width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.row,#jr-top,#jr-trail,a,button,form{display:flex;align-items:center;gap:6px}
.row{flex-wrap:wrap}
#jr-top{padding:4px 8px;gap:4px;flex-wrap:wrap}
#jr-toggle{flex:1 0 auto;padding:2px 3px;border:none;justify-content:space-between;font-weight:700;background:transparent;gap:7px;min-height:36px;color:white}
#jr-toggle:hover{color:var(--gold)}
#jr-toggle .seal{width:26px;height:26px;color:var(--gold)}
#jr-toggle .chev{margin-right:auto;width:15px;color:var(--gold)}
#jr-toggle[aria-expanded=true] .chev{transform:rotate(180deg)}
#jr-trail{flex:100 1 36%;min-width:min(100%,125px);overflow-x:auto;scrollbar-width:thin;scrollbar-color:#debd79 transparent;padding:2px;max-width:100%;color:var(--gold)}
#jr-trail a{white-space:nowrap;min-height:30px;font-size:15px;border:1px solid var(--line);border-radius:18px;text-decoration:none;padding:2px 10px;color:#fff}
#jr-trail a[aria-current]{background:#ffdf99;color:#103d40;border-color:#ffe8b7;font-weight:700}
#jr-trail a[aria-current]:before{content:'';border-radius:50%;background:#126464;width:7px;height:7px}
#jr-panel{border-top:1px solid var(--line);flex:1 1 auto;max-height:min(64dvh,620px);display:flex;flex-direction:column;min-height:0}
:host(.floating) #jr-panel{max-height:none}
#jr-scroll{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;padding:7px 10px;scrollbar-width:thin;scrollbar-color:#82b0ae transparent}
#jr-options,#jr-dialogue article{padding:9px 0;border-top:1px solid var(--line);margin-top:8px}
#jr-options .row{margin-top:7px}
#jr-manage{background:#ffdf99;color:#06343b;border:2px solid #fff0c8;font-weight:800;box-shadow:0 0 0 1px #07383d}
#jr-dialogue .assistant-handoff{background:#ffdf99;color:#07383d;border:2px solid #fff0c8;font-weight:800;padding:7px 12px}
#jr-preferences{justify-content:space-between;font-size:14px}
#jr-preferences select{max-width:100%}
#jr-preferences button{margin-inline-start:auto}
#jr-hint{margin:7px 0 4px;padding:8px 11px;text-align:center;background:#fffcf2;border-radius:6px;color:#143f43;font-size:15px;line-height:1.65}
#jr-hint strong{display:block;color:#805117;font-size:15px;font-weight:700}
#jr-card #jr-hint a{color:#07545b;width:fit-content;margin-inline:auto;font-size:16px;min-height:30px}
#jr-card #jr-hint a.jr-next-cta,#jr-card a.jr-next-cta,#jr-card button.jr-next-cta{display:inline-flex;align-items:center;justify-content:center;gap:6px;margin:8px auto 2px;padding:7px 16px;background:#0b4f5c;color:#fffdf7;border:1px solid #0b4f5c;border-radius:999px;font-weight:700;font-size:15px;line-height:1.4;text-decoration:none;box-shadow:0 2px 8px #052d3924;cursor:pointer;width:fit-content;min-height:36px}
#jr-card #jr-hint a.jr-next-cta:hover,#jr-card a.jr-next-cta:hover,#jr-card button.jr-next-cta:hover,#jr-card a.jr-next-cta:focus-visible,#jr-card button.jr-next-cta:focus-visible{background:#073b45;border-color:#efd191;color:#fff;outline:2px solid #efd191;outline-offset:2px}
#jr-card .jr-stations-branch{margin-top:10px;padding:10px 12px;border:1px solid #cfad7080;border-radius:12px;background:#042a3366}
#jr-card .jr-stations-branch>summary{cursor:pointer;font-weight:700;color:#f6e2b3;padding:2px 0}
#jr-card .jr-stations-branch details{margin:8px 0;padding:8px 10px;border:1px solid #ffffff22;border-radius:9px;background:#07394480}
#jr-card .jr-stations-branch a{color:#f8dfa2;text-decoration:underline;text-underline-offset:3px}
#jr-card .jr-st-actions,#jr-card .jr-st-links{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:6px;font-size:13.5px}
#jr-card .jr-st-links a{padding:2px 8px;border:1px solid #f8dfa255;border-radius:999px;text-decoration:none;background:#03262e88}
#jr-card .jr-st-btn{font:inherit;font-size:13.5px;padding:4px 10px;border:1px solid #efd19188;border-radius:8px;background:#0a4b55;color:#fff8e6;cursor:pointer;min-height:32px}
#jr-card .jr-st-btn:hover,#jr-card .jr-st-btn:focus-visible{background:#0d616e;border-color:#efd191;outline:2px solid #efd191;outline-offset:1px}
#jr-card .jr-st-return{margin:8px 0;padding:6px 10px;border-radius:8px;background:#104c52;border:1px solid #efd19166;font-size:13.5px;color:#fff}
#jr-card .jr-st-foot{margin:8px 0 0;font-size:13.5px}
#jr-name,#jr-hint strong{font-family:"Noto Kufi Arabic","Journey Arabic","IBM Plex Sans Arabic",Tahoma,sans-serif}
#jr-name{font-size:16px}
#jr-audio{font-size:15px;padding:5px 10px 0;gap:5px}
#jr-audio button{padding:3px 9px}
#jr-enable[aria-pressed=true]{color:var(--gold);border-color:#f6cb77}
#jr-settings{margin-inline-start:auto}
#jr-sounds,#jr-review{margin:9px 0;background:#002a3459;border-radius:12px;padding:10px;font-size:15px}
#jr-sounds select{max-width:100%;min-width:0}
#jr-sounds .ez-opt{display:flex;align-items:center;justify-content:flex-start;flex-wrap:nowrap;font-size:13px;margin-top:8px;gap:8px;cursor:pointer;line-height:1.5;text-align:right;color:#e8f2f0}
#jr-sounds .ez-opt input[type=checkbox]{flex:0 0 18px;width:18px;height:18px;min-height:18px;margin:0;padding:0;accent-color:#f6cb77;cursor:pointer;border-radius:4px}
#jr-summary{display:block;width:100%;resize:vertical;font:inherit;color:#12383c;border-radius:9px;padding:8px;margin:6px 0}
#jr-review .row{justify-content:flex-start}
#jr-consent .row{gap:5px;font-size:15px}
#jr-tab{border-color:#edcd8b;color:var(--gold)}
#jr-preferences select{flex:auto;min-width:0}
#jr-preferences{gap:6px}
#jr-scroll{container-type:inline-size}
@container(max-width:365px){#jr-preferences select{flex:1 1 36%}#jr-manage{flex:auto;justify-content:center}#jr-hint{padding:9px 12px}}
#jr-resume a,#jr-hint a,article a{color:var(--gold);font-weight:bold;text-decoration:underline;text-underline-offset:4px}
#jr-hint a:hover,article a:hover{text-decoration:none}
#jr-dialogue{overflow-wrap:anywhere}
article p{margin:4px 0 7px}
article .question{background:#e2f5ef;color:#143f42;border-radius:12px 12px 2px 12px;padding:6px 10px;width:fit-content;max-width:95%;white-space:pre-wrap}
article .row{font-size:15px}
article button:last-child{margin-inline-start:auto}
form{padding:8px;border-top:1px solid var(--line);background:#042f36}
input{flex:1;width:0;min-width:0;color:#153a40;background:#fff;border:1px solid #fff;padding:6px 9px;min-height:39px;font-size:16px}
input:focus-visible{outline:3px solid #d39f44}
form button{height:39px;min-width:38px;justify-content:center}
.gold{background:var(--gold);color:#163b3f;font-weight:700}
.gold:hover{background:#ffedc5}
#jr-voice[aria-pressed=true]{background:#9e4935}
small,#jr-notice,#jr-warning{color:var(--muted);font-size:15px;display:block}
#jr-notice:not(:empty),#jr-warning:not(:empty){padding:4px 10px;color:#ffdf99}
#jr-consent{margin:9px 0 0}
#jr-consent small{margin-bottom:5px}
#jr-consent:not(.details) #jr-tab,#jr-consent:not(.details) #jr-temporary{display:none}
#jr-paths{justify-content:center;margin-top:7px}
#jr-training{margin:8px 0;padding:10px;border:1px solid var(--line);border-radius:11px;background:#fffdf6;color:#173b40;line-height:1.55}
#jr-training h3{margin:0 0 5px;font-size:16px}
#jr-training p{margin:5px 0}
#jr-training .row{margin-top:7px;flex-wrap:wrap}
#jr-training select,#jr-training textarea{max-width:100%;width:100%;box-sizing:border-box}
#jr-training .excerpt{border-inline-start:3px solid #bc9b61;padding-inline-start:8px}
#jr-paths a{font-size:14px;color:var(--gold);padding:4px 8px;border:1px solid var(--line);text-decoration:none}
#jr-name{font-size:14px}#jr-toggle{min-height:30px}#jr-trail a{font-size:13px;min-height:28px}#jr-audio{font-size:13px}
@media(max-width:480px){#jr-top{padding:3px 6px}#jr-trail a{font-size:14px;padding:3px 8px}#jr-audio{font-size:14px;padding-inline:6px;gap:4px}#jr-audio button{padding-inline:6px}#jr-name{font-size:15px}#jr-scroll{padding:7px 9px}#jr-panel{max-height:min(var(--journey-height,340px),250px,36dvh)}}
@media(max-height:500px){:host(.floating.open){bottom:8px;max-height:calc(100dvh - 16px)}#jr-card{max-height:calc(100dvh - 16px)}#jr-panel,:host(.floating) #jr-panel{max-height:none}#jr-top{padding:1px 5px}}
#jr-save{justify-content:center;gap:6px;min-height:38px;font-size:15px}
#jr-preferences #jr-save{margin:0}
#jr-hint{position:relative;isolation:isolate;overflow:hidden}
#jr-paths{margin:4px auto;gap:6px}
#jr-paths a{color:#143f43;background:#ffdf99;justify-content:center;flex:auto;font-weight:700}
#jr-consent .row{justify-content:center}
#jr-scroll{padding-block:5px}
@container(max-width:365px){
  #jr-preferences select{flex:1 1 40%}
  #jr-manage,#jr-save{flex:1 0 auto}
  #jr-hint{margin:4px 0 0;padding:2px 6px}
  #jr-hint strong{display:inline;margin-inline-end:6px}
  #jr-hint:has(+ #jr-paths:not([hidden])){display:none}
  #jr-paths a{padding-inline:4px}
}
@media(max-width:365px) and (min-height:600px){
  :host(:not(.floating)) #jr-panel{max-height:min(284px,42dvh)}
}
@media(min-width:1121px){
  :host(:not(.floating)) #jr-panel{max-height:min(64dvh,620px)}
  :host(:not(.floating)) #jr-scroll{grid-column:1/-1;min-height:0}
  :host(:not(.floating)) #jr-audio{padding:5px 8px;align-self:stretch;background:#042f36}
  :host(:not(.floating)) form{min-width:0}
  :host(:not(.floating)) #jr-warning,:host(:not(.floating)) #jr-notice{grid-column:1/-1}
  #jr-hint{padding:5px 10px;margin:5px 0}
  #jr-hint strong{display:inline;margin-inline-end:8px}
  #jr-card #jr-hint a{display:inline-flex;margin-inline-start:8px}
}

/* Petroleum and gold: author-approved artwork; all live controls retained. */
#jr-training{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;align-items:start;margin:8px 0;padding:14px 16px;border:1px solid #c8a86c9c;border-radius:14px;background:radial-gradient(ellipse at 2% 95%,#1d646652,transparent 58%),linear-gradient(115deg,#07333c,#0a454a 52%,#062f38);box-shadow:inset 0 1px 0 #f7dfb134,0 5px 16px #001c2440;color:#f6faf8;font-size:17px;line-height:1.75;overflow-wrap:anywhere}
#jr-training>*{min-width:0;max-width:100%;margin:0;grid-column:1/-1}
#jr-training h3{color:#ffe0a2;font-size:23px;font-weight:700;line-height:1.5;margin:0}
#jr-training p{font-size:17px;line-height:1.75;margin:0;color:#f0f8f6}
#jr-training>.excerpt{border-inline-start:3px solid #e6ba6c;padding:7px 10px;background:#082d3794;border-radius:6px;color:#faecd0}
#jr-training select,#jr-training textarea{width:100%;min-height:37px;font-size:16px;background:#082f39;color:#fff;border:1px solid #83b1af70;border-radius:9px;padding:5px 9px}
#jr-training>.row,#jr-training .jr-practice .row{margin:0;gap:7px;align-items:stretch}
#jr-training button{min-height:36px;font-size:15px;line-height:1.6;padding:6px 12px;border:1px solid #94bebd68;background:linear-gradient(160deg,#245b60,#103d44);color:#fff;text-align:start;white-space:normal;overflow-wrap:anywhere}
#jr-training>.row>button:first-child{color:#ffe0a2;border-color:#d6b36b}
#jr-training button:hover{background:#28666c;border-color:#f7d798}
#jr-training button:focus-visible,#jr-training select:focus-visible,#jr-training textarea:focus-visible{outline:2px solid #ffdf99;outline-offset:1px}
#jr-training .jr-lookup{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
#jr-training .jr-lookup input{flex:1 1 200px;width:auto;min-width:0;max-width:100%;font-size:16px;color:#fff;background:#062d37;border:1px solid #9ac0bd77}
#jr-training .jr-lookup input::placeholder,#jr-training textarea::placeholder{color:#c6dfdd;opacity:1}
#jr-training .jr-lookup button{flex:none}
#jr-training .jr-practice{padding:10px;border:1px solid #bbab7475;border-radius:10px;background:#06323bd9}
#jr-training .jr-practice p{margin-block:0 7px}
#jr-training .jr-practice textarea{display:block;margin-bottom:8px}
#jr-audio,form,#jr-warning,#jr-notice{flex:0 0 auto}
#jr-dialogue article{font-size:16px;line-height:1.75}
#jr-hint{font-size:16px}
#jr-name{font-size:16px}
@container(min-width:650px){
 #jr-training{grid-template-columns:minmax(0,1fr) minmax(180px,30%);column-gap:18px}
 #jr-training{position:relative;isolation:isolate;overflow:hidden}
 #jr-training::before{content:'';position:absolute;inset:0 auto 0 0;width:38%;z-index:-1;pointer-events:none;background:url("${rootPath('assets/site/reading-cards/companion-art.webp')}") left 48% / cover no-repeat;opacity:.94;mask-image:linear-gradient(to right,#000 0%,#000 46%,#000b 68%,transparent 100%),linear-gradient(to bottom,transparent 0%,#000 13%,#000 65%,transparent 100%);mask-composite:intersect;-webkit-mask-image:linear-gradient(to right,#000 0%,#000 46%,#000b 68%,transparent 100%),linear-gradient(to bottom,transparent 0%,#000 13%,#000 65%,transparent 100%);-webkit-mask-composite:source-in}

 #jr-training>h3,#jr-training>p:first-of-type,#jr-training>select,#jr-training>.excerpt{grid-column:1}
}
@container(max-width:649px){
 #jr-training{padding:12px;gap:8px;background:radial-gradient(ellipse at 0% 0%,#1d64665c,transparent 58%),linear-gradient(135deg,#0b474e,#062f38)}
 #jr-training h3{font-size:21px}
 #jr-training p{font-size:16px}
 #jr-training .jr-lookup input{flex-basis:160px}
}
@media(max-width:480px){
 :host(:not(.floating)) #jr-panel{max-height:min(56dvh,470px)}
 #jr-training button{padding:6px 9px;min-height:40px}
}
@media(max-height:500px){
 :host(:not(.floating)) #jr-panel{max-height:min(72dvh,380px)}
}
@container(min-width:900px){
 #jr-training{grid-template-columns:repeat(2,minmax(0,1fr));align-content:start}
 #jr-training>h3{grid-column:1/-1}
 #jr-training>p:first-of-type{grid-column:1}
 #jr-training>.excerpt{grid-column:2;grid-row:2;background:#082d37d9}
 #jr-training>.row,#jr-training>details{grid-column:auto}
}
/* Closed floating companion: compact, accessible, and out of the reader's way. */
:host(.floating:not(.open)){width:44px;max-width:44px}
:host(.floating:not(.open)) #jr-card{width:44px;height:44px;border-radius:50%}
:host(.floating:not(.open)) #jr-top{padding:0;gap:0;flex-wrap:nowrap;flex:1}
:host(.floating:not(.open)) #jr-toggle{width:100%;height:100%;min-height:0;flex:1;padding:0;gap:0;justify-content:center;border-radius:50%}
:host(.floating:not(.open)) #jr-name,:host(.floating:not(.open)) #jr-toggle .chev{display:none}
/* A short, gentle compass gesture; the button itself never moves. */
:host(.floating:not(.open)) #jr-toggle .needle{transform-box:view-box;transform-origin:50% 50%;animation:jr-compass-attention 2s ease-in-out infinite}
@keyframes jr-compass-attention{0%,100%{transform:rotate(0deg)}30%{transform:rotate(48deg)}65%{transform:rotate(-25deg)}}
/* Integrated reader bar: a quiet welcome gesture without moving the text or controls. */
:host(:not(.floating)) #jr-toggle .needle{transform-box:view-box;transform-origin:50% 50%;animation:jr-compass-header 2s ease-in-out infinite}
@keyframes jr-compass-header{0%,100%{transform:rotate(0deg)}30%{transform:rotate(28deg)}65%{transform:rotate(-16deg)}}
:host(:not(.floating)) #jr-top{position:relative;isolation:isolate;overflow:hidden}
:host(:not(.floating)) #jr-top::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:1;background:linear-gradient(115deg,transparent 36%,rgba(255,223,153,.085) 50%,transparent 64%);transform:translateX(-110%);animation:jr-bar-sheen 3.8s ease-in-out 1}
@keyframes jr-bar-sheen{0%{transform:translateX(-110%)}100%{transform:translateX(110%)}}
@media (prefers-reduced-motion:reduce){:host(.floating:not(.open)) #jr-toggle .needle,:host(:not(.floating)) #jr-toggle .needle,:host(:not(.floating)) #jr-top::after{animation:none}}
.jr-current-place{display:block;color:#176269;font-size:13px;font-weight:700}
#jr-training .jr-itinerary{border:1px solid #c8a86c9c;border-radius:9px;padding:0;overflow:hidden;background:#082f39}
#jr-training .jr-itinerary>summary{cursor:pointer;padding:7px 10px;color:#ffe5af;font-weight:700}
.jr-itinerary-list{max-height:min(42dvh,310px);overflow:auto;overscroll-behavior:contain}
.jr-itinerary-group>strong{display:block;background:#f5e8ce;color:#163e42;padding:5px 10px;font-weight:700}
.jr-itinerary-group>a{display:block;padding:6px 12px;color:#fff;text-decoration:none;border-radius:0;border-bottom:1px solid #ffffff16;font-size:14px}
.jr-itinerary-group>a[aria-current]{background:#e8c67a;color:#173b40;font-weight:700}
.jr-itinerary-group>a.jr-external-station:not([aria-current]){color:#ffdc91;font-weight:600;border-inline-start:2px solid #d5ac55}
.jr-itinerary-group>strong{width:max-content;max-width:100%;margin:4px 8px;padding:4px 8px;border-radius:6px}
.jr-itinerary-group>.jr-external-branch{margin-inline:12px;border-inline-start:1px solid #6cbbb5}
.jr-external-branch>summary{cursor:pointer;color:#ffdc91;padding:5px 9px}
.jr-external-branch>summary>a{display:inline;color:#ffdc91;text-decoration:none;font-weight:600}
.jr-external-branch>summary:has([aria-current]){background:#154f54}
.jr-external-branch>a{display:block;color:#a7eeeb;padding:5px 12px;text-decoration:none}
#jr-training .jr-component-itinerary{border-color:#72c6c6;background:#0b454c}
#jr-training .jr-component-itinerary>summary{color:#a7eeeb;background:#124e54;text-align:right}
#jr-training .jr-component-itinerary .jr-itinerary-group>strong{background:#d4eeee;color:#133d42}
#jr-training .jr-component-itinerary .jr-itinerary-group>button{display:block;width:100%;text-align:right;color:#c3f5f1;background:transparent;border:0;border-bottom:1px solid #ffffff20;border-radius:0;padding:7px 12px;font-size:14px}
#jr-training .jr-component-itinerary .jr-itinerary-group>button[aria-current]{background:#a2dedb;color:#12383d;font-weight:700}
#jr-training .jr-component-itinerary .jr-local-next{display:block;width:100%;text-align:right;background:#155b61;color:#e0ffff;border:0;border-radius:0;padding:8px 10px;font-weight:700}

:host(.coexisting.open){position:fixed;inset:auto 12px 12px auto;width:min(390px,calc(100vw - 24px));max-width:calc(100vw - 24px);z-index:2147482002}
@media(max-width:840px){:host(.coexisting.open){inset:8px 8px auto 8px;width:auto;max-width:none;max-height:calc(46dvh - 16px)}:host(.coexisting.open) #jr-card{max-height:calc(46dvh - 16px)}:host(.coexisting.open) #jr-panel{max-height:none;min-height:0}:host(.coexisting.floating:not(.open)){top:8px;bottom:auto;z-index:2147482002}}
@media print{:host{display:none!important}}
`);
shadow.adoptedStyleSheets=[sheet];
const icon=d=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
shadow.innerHTML=`
<section id="jr-card" aria-label="رفيق رحلة القراءة">
 <div id="jr-top">
  <button id="jr-toggle" aria-label="رفيق القراءة" title="رفيق القراءة" aria-expanded="false" aria-controls="jr-panel">
   <svg class="seal" aria-hidden="true" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" stroke-width="1"/><path d="M16 1v4m0 22v4M1 16h4m22 0h4"/><g class="needle"><path d="M22 9l-3 10-10 4 4-10z"/><path fill="currentColor" d="M22 9l-6 7-3-3z"/></g></svg>
   <span id="jr-name"></span><svg class="chev" aria-hidden="true" viewBox="0 0 20 20"><path d="m4 7 6 6 6-6"/></svg>
  </button>
  <nav id="jr-trail" aria-label="محطات رحلتي"></nav>
 </div>
 <div id="jr-panel" hidden>
  <div id="jr-scroll">
   <div id="jr-review" hidden>
    <label for="jr-summary">راجع الخلاصة وعدّلها قبل إضافتها للحوار</label>
    <textarea id="jr-summary" maxlength="800" rows="3"></textarea>
    <div class="row"><button id="jr-accept" class="gold">أضف إلى حواري</button><button id="jr-decline">تجاهل</button></div>
   </div>
   <div id="jr-preferences" class="row">
    <select aria-label="اختر ما تريد الآن" id="jr-goal"><option value="">اختر ما تريد الآن</option></select>
    <select aria-label="حالتي في هذه المحطة" id="jr-status"></select>
    <button id="jr-save" class="gold" title="احفظ الرحلة والحوار على هذا المتصفح حتى المسح">${icon('M5 3h14v18l-7-5-7 5z')}احفظ عبر التبويبات</button>
    <button id="jr-manage" aria-expanded="false" aria-controls="jr-options">رحلتي</button>
   </div>
   <div id="jr-options" hidden>
    <small id="jr-memory"></small>
    <div class="row"><button id="jr-free">حرّر المسار</button><button id="jr-remove">احذف محطتي</button><button id="jr-clearChat">امسح الحوار</button><button id="jr-forget">امسح الكل</button></div>
   </div>
   <div id="jr-resume"></div>
   <div id="jr-consent" hidden><small>الحفظ عبر التبويبات يبقي الرحلة والحوار في هذا المتصفح حتى المسح.</small>
    <div class="row"><button id="jr-tab">في هذا التبويب فقط</button><button id="jr-temporary">هذه الصفحة فقط</button></div>
   </div>
   <div id="jr-hint"></div><div id="jr-paths" class="row" hidden></div><p id="jr-insight" aria-live="polite" hidden></p>
   <div id="jr-training" hidden></div>
   <div id="jr-sounds" hidden>
    <small>تشغّل المقاطع الجاهزة صوت Eliaa دون تنزيل نموذج. للردود الأخرى يمكنك السماح بإرسال نص الرد إلى Cloudflare وRailway في هذا التبويب. قد يتضمن الرد تفاصيل من سؤالك. عند الرفض يبقى النص متاحًا. <a href="${rootPath('assets/site/eliaa/NOTICE.txt')}" target="_blank" rel="noopener">تراخيص الصوت ومصدره</a></small>
    <label class="row ez-opt"><input type="checkbox" id="jr-live-eliaa"><span>أسمح بنطق الردود عبر الخدمة الخارجية في هذا التبويب</span></label>
    <button id="jr-sample">استمع إلى العينة</button>
    <div class="row"><select id="jr-rate" aria-label="سرعة النطق"><option value="0.82">بطيء</option><option value="1" selected>معتدل</option><option value="1.12">سريع</option></select>
     </div>
    <label class="row ez-opt"><input type="checkbox" id="jr-local-eliaa"><span>للمتقدمين: تفعيل محرك Eliaa المحلي للجمل الحرة (تنزيل نحو 344 MiB مرة واحدة)</span></label>
   </div>
   <div id="jr-dialogue" aria-live="polite"></div>
  </div>
  <div id="jr-audio" class="row">
   <button id="jr-enable" aria-pressed="false">فعّل الصوت</button>
   <button id="jr-stop" hidden>إيقاف</button>
   <button id="jr-replay">استمع مجددًا</button>
   <button id="jr-settings" aria-expanded="false" aria-controls="jr-sounds">ضبط الصوت</button>
  </div>
  <div id="jr-warning" role="status"></div>
  <div id="jr-notice" role="status"></div>
  <form><input id="jr-question" autocomplete="off" maxlength="800" aria-label="سؤالي لرفيق القراءة" placeholder="ماذا قرأت؟ وإلى أين بعد؟">
   <button id="jr-voice" type="button" aria-pressed="false" aria-label="أملِ سؤالك" title="أملِ سؤالك">${icon('M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v4M8 22h8')}</button>
   <button class="gold" type="submit" aria-label="اسأل الرفيق">${icon('M21 12H3m8-8-8 8 8 8')}</button>
  </form>
 </div>
</section>`;
if(!slot)container.className='floating';
(slot||document.body).append(container);
for(const [key,value] of Object.entries(goals))ui('goal').add(new Option(value,key));
for(const value of statuses)ui('status').add(new Option('حالة القراءة · '+value,value));
const notice=msg=>{ui('notice').textContent=msg};
function syncCoexist(){container.classList.toggle('coexisting',!!byId('ai')?.classList.contains('on'));}
function toggle(open){
  container.classList.toggle('open',open);syncCoexist();
  ui('panel').hidden=!open;
  ui('toggle').setAttribute('aria-expanded',String(open));
  ui('name').textContent='رفيق القراءة';
  ui('trail').hidden=!slot&&!open;
  if(!open){stopVoice();eliaaReplay=null;notice('')}
  if(slot)history.replaceState({...history.state,journeyOpen:open},'');
  if(open){
    render();
    showCurrent();scheduleStationVoice();
    if(state.messages.length)ui('scroll').scrollTop=ui('scroll').scrollHeight;
  }
}
ui('toggle').onclick=()=>{
  const opening=ui('panel').hidden;
  toggle(opening);
  if(opening&&voiceMode){authorize();scheduleStationVoice()}
};
shadow.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!ui('panel').hidden){
    e.stopPropagation();
    toggle(false);ui('toggle').focus();
  }
});
function showCurrent(){
  const trail=ui('trail'),active=trail.querySelector('[aria-current]');
  if(!active)return;
  const r=active.getBoundingClientRect(),box=trail.getBoundingClientRect();
  if(r.left<box.left||r.right>box.right)trail.scrollLeft+=r.left-box.left-(box.width-r.width)/2;
}
function station(v,active=false){
  const a=document.createElement('a');
  a.textContent=v.key==='#sec-i41'||v.key==='#idea'?'الفكرة في صفحة واحدة':label(v.key);
  a.href=visitURL(v);
  a.dataset.key=v.key;
  a.title=v.status+' · '+a.textContent;
  if(active)a.setAttribute('aria-current','location');
  a.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button)return;
    visit(true);
    const target=state.visits.find(p=>p.key===v.key);
    if(!target){e.preventDefault();return}
    if(target.autoRoute&&itinerary.includes(itineraryKey(target))){e.preventDefault();followItinerary(itineraryKey(target));return;}
    if(target.key.split('#')[0]===route){
      e.preventDefault();
      scheduleStationVoice();
    }
    returnTo(target);
  };
  return a;
}
function openSourceLibrary(dismissAutoTour=false){
  if(dismissAutoTour){
    document.querySelector('#document-tour-auto[open] button.document-tour-auto-skip')?.click();
  }
  const fab=byId('wq-kb-fab'),panel=byId('wq-kb-panel');
  if(!fab||!panel)return false;
  if(panel.hidden){
    fab.click();
  }
  return !panel.hidden;
}
function link(key){
  const old=state.visits.find(v=>v.key===key);
  if(old&&key!=='#wq-kb-fab')return station(old);
  const a=document.createElement('a');
  const [path,id]=key.split('#');
  a.className='jr-next-cta';
  a.textContent='انتقل إلى '+label(key)+' ←';
  a.href=!path&&slot?'#'+id:rootPath(path)+(id?'#'+id:'');
  a.onclick=event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button)return;
    // Flush the position even when navigation beats the scroll debounce.
    visit(true);
    if(path!==route)returnTo({key});
    else if(steps[key])scheduleStationVoice();
  };
  if(key==='#wq-kb-fab'){
    if(slot)a.onclick=event=>{event.preventDefault();openSourceLibrary()};
    else a.onclick=async event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button)return;
      event.preventDefault();
      if(tab||saved)try{sessionStorage.setItem(openSourcesKey,'1')}catch{}
      await visit(true);
      location.href=a.href;
    };
  }
  return a;
}
function button(text,action){
  const b=document.createElement('button');
  b.type='button';b.textContent=text;b.onclick=action;
  return b;
}
function message(m,historical=false,showPlace=historical){
  const article=document.createElement('article');
  const q=document.createElement('p'),a=document.createElement('p'),row=document.createElement('div');
  row.className='row';q.className='question';q.textContent=m.q;a.textContent=m.answer;
  article.append(q,a);
  if(historical){
    if(showPlace&&m.place)q.prepend(m.place+' · ');
  }else{
    if(m.next!==current?.key&&(itinerary.includes(m.next)||steps[m.next]||state.visits.some(v=>v.key===m.next)))article.append(itinerary.includes(m.next)?itineraryLink(m.next):link(m.next));
    if(m.nextLocal&&guidanceManifest?.cardIndex[m.nextLocal]?.page===guidePage()){const nb=button('انتقل إلى '+guidanceManifest.cardIndex[m.nextLocal].title+' ←',()=>followLocalStation(m.nextLocal));nb.className='jr-next-cta';article.append(nb);}
    if(m.optional)row.append(button('أجرّب معك',()=>{
      if(!trainingOpen){ui('training').querySelector('[data-start-practice]')?.click();return}
      ui('question').focus();
    }));
    if(m.subject&&(m.openSubject||m.subject!==guideCardId())){
      const meta=guidanceManifest?.entityIndex[m.subject]||guidanceManifest?.cardIndex[m.subject];
      const url=meta&&guideDestination({entry:{href:meta.href}});
      if(url){
        if(guidanceManifest.cardIndex[m.subject])row.append(button('اقرأ الموضع: '+meta.title,()=>guideFollow(m.subject,true)));
        else{
          const a=document.createElement('a');a.textContent='افتح موضع «'+meta.title+'»';a.href=url.href;
          a.onclick=event=>{if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button)return;
            if(url.pathname!==location.pathname&&!tab&&!saved&&!confirm('الرحلة مؤقتة هنا. هل تفتح الصفحة دون نقل الحوار؟')){event.preventDefault();return}
            visit(true);if(url.pathname!==location.pathname)returnTo({key:url.pathname.slice(base.pathname.length).replace(/index\.html$/,'')});};
          row.append(a);
        }
      }
    }
    if(m.sources){const sourceLink=link('#wq-kb-fab');sourceLink.textContent='افتح مكتبة المصادر';row.append(sourceLink);}
    if(m.move)article.append(button('افتح تدريب المعلم',()=>openTrainingMove()));
    const cue=voiceReply(m);
    if(cue)row.append(button('استمع إلى توجيه قصير',e=>speak(cue,e.currentTarget)));
    if(m.answer){const d=button('استمع إلى الرد',e=>{if(!voiceMode)return notice('الصوت مكتوم. شغّله للاستماع إلى الرد.');if(!state.messages.some(x=>x.id===m.id))return notice('حُذف هذا الرد من الحوار.');speakEliaa(m.answer,e.currentTarget)});d.dataset.eliaa='true';row.append(d)}
  }
  const options=document.createElement('details'),caption=document.createElement('summary');caption.textContent='خيارات الرد';options.append(caption);
  if(!m.summary){const handoffButton=button('انقل السؤال للمساعد',()=>handoff(m.q));handoffButton.className='assistant-handoff';(m.referral?row:options).append(handoffButton);}
  options.append(button('حذف',()=>{
    stopVoice();
    lastHeard='';eliaaReplay=null;
    change(s=>{s.messages=s.messages.filter(x=>x.id!==m.id);if(s.pending===m.id)s.pending=null});
    ui('question').focus();
  }));
  if(row.childElementCount)article.append(row);
  article.append(options);
  return article;
}
function guidePage(){return route?route.endsWith('/')?route+'index.html':route:'index.html'}
let lastDetail;
function activeDetail(){
  if(slot)return;
  const details=[...document.querySelectorAll('details')];
  const open=details.filter(el=>el.open&&el.getClientRects().length);
  const el=open.includes(lastDetail)?lastDetail:open.length===1?open[0]:null;
  if(!el)return;
  const target='details @'+(el.dataset.guideDetails||details.indexOf(el)+1);
  return Object.keys(guidanceManifest?.cardIndex||{}).find(id=>{
    const item=guidanceManifest.cardIndex[id];
    return item.page===guidePage()&&(item.target===target||(el.id&&item.target==='#'+el.id));
  });
}
function libraryTab(){
  const panel=byId('wq-kb-panel');
  if(!panel||panel.hidden||!panel.getClientRects().length)return;
  const kind=byId('wq-kb-tabs')?.querySelector('[aria-selected=true]')?.dataset.kind;
  return guidanceManifest?.tabs['wq-kb-tabs '+kind]||'library';
}
function activeTab(){
  if(!guidanceManifest)return;
  for(const el of document.querySelectorAll('[aria-pressed=true],[aria-selected=true]')){
    if(!el.getClientRects().length||el.closest('[hidden],[aria-hidden=true]'))continue;
    const tabs=guidanceManifest.tabs;
    const id=tabs[guidePage()+' '+el.id]||tabs[el.id]||tabs[guidePage()+' data-t='+el.dataset.t];
    if(id&&guidanceManifest.cardIndex[id]?.page===guidePage())return id;
  }
}
function contextOf(point){
  return JSON.stringify([point?.key,point?.hash,point?.shortSheet,point?.stage,point?.detail,point?.viewTab]);
}
function guideCardId(){
  if(!guidanceManifest)return null;
  if(manualCard&&manualFor===(current?.key||route))return manualCard;
  const index=guidanceManifest.cardIndex, key=current?.key||'';
  if(slot&&current?.viewTab)return current.viewTab;
  if(/^#sec-(?:[1-9]|1\d|2[01])$/.test(key))return key.slice(1);
  if(key==='#wq-kb-fab')return libraryTab();
  if(key==='#idea')return 'sec-i41';
  if(key==='#decision')return 'p-dec';
  if(key==='#short'||key==='#sec-sp')return guidanceManifest.shortSheets[current.shortSheet]||'sec-sp';
  if(slot&&!key)return null;
  if(current?.detail&&index[current.detail]?.page===guidePage())return current.detail;
  if(key.startsWith('#')&&index[key.slice(1)])return key.slice(1);
  const page=guidePage(),params=new URLSearchParams(location.hash.slice(1));
  for(const name of ['e','move','trace']){
    const value=params.get(name);
    if(value){
      const id=name==='e'?value:name+'-'+value;
      if(guidanceManifest.entityIndex[id])return guidanceManifest.entityIndex[id].card;
    }
  }
  if(current?.viewTab&&index[current.viewTab]?.page===guidePage())return current.viewTab;
  if(route==='national-readiness/lab.html'&&current?.stage>=0)return 'lab.'+(current.stage+1);
  const href=location.pathname+location.hash;
  const exact=location.hash&&Object.entries(index).find(([,meta])=>meta.page===page&&meta.href&&new URL(meta.href,base).pathname+new URL(meta.href,base).hash===href);
  if(exact)return exact[0];
  const fallback={'annex/':'annex','explore.html':'explore','observatory/':'obs.home','references/':'ref.browse',
    'books/':'books','development/':'record','national-readiness/lab.html':'lab.1','original-reader.html':'original',
    'map.html':'world.0','national-readiness/':'national'};
  return index[fallback[route]]?fallback[route]:Object.keys(index).find(id=>index[id].page===page)||null;
}
async function guideCard(id){
  const info=guidanceManifest?.cardIndex[id];
  if(!info)return null;
  return (await guideFile(info.shard)).find(item=>item.id===id)||null;
}
function guideEntityId(){
  if(!guidanceManifest)return null;
  if(manualEntity&&manualEntityFor===(current?.key||route))return manualEntity;
  const params=new URLSearchParams(location.hash.slice(1));
  for(const name of ['e','move','trace']){
    const value=params.get(name),id=name==='e'?value:name+'-'+value;
    if(guidanceManifest.entityIndex[id])return id;
  }
  return null;
}
async function guideEntity(id){
  const info=guidanceManifest?.entityIndex[id];
  return info?(await guideFile(info.shard)).find(item=>item.id===id)||null:null;
}
function guideDestination(card){
  try{
    const url=new URL(card.entry.href,base);
    const path=url.pathname.slice(base.pathname.length).replace(/index\.html$/,'');
    return url.origin===base.origin&&Object.hasOwn(pages,path)&&!url.search?url:null;
  }catch{return null}
}
function guideButton(labelText,action){return button(labelText,action)}
// Navigation recipes come only from the approved card shard for this component.
async function activateGuidance(id, seen=new Set()){
  if(seen.has(id))return false;
  seen.add(id);
  const card=await guideCard(id);
  if(!card||card.entry.page!==guidePage())return false;
  if(route==='reading-12-13.html'){
    const hash=new URL(card.entry.href,base).hash;
    if(hash!==location.hash)await new Promise(resolve=>{
      window.addEventListener('hashchange',resolve,{once:true});location.hash=hash;
    });
  }
  if(route==='creative-gallery.html'&&!byId('viewer').hidden)byId('back').click();
  if(route==='map.html'){
    if(!byId('modal').hidden)document.querySelector('.mclose')?.click();
    if(!byId('welcome').hidden&&!/^help\.[1-4]$/.test(id))byId('wclose').click();
    if(!byId('dm').hidden&&!/^help\.[56]$/.test(id))byId('dm-go').click();
    const step=new URL(card.entry.href,base).hash.match(/^#s(\d+)$/);
    if(step)document.querySelector('#stepper [data-i="'+step[1]+'"]')?.click();
  }
  if(route==='references/'){
    if(id==='ref.guide'){byId('tour-open').click();return byId('explorer-tour').open;}
    if(byId('explorer-tour')?.open)byId('tour-close').click();
    if(id.startsWith('ref.')&&card.entry.target.startsWith('binding:')){
      byId('t-browse').click();
      await new Promise(resolve=>requestAnimationFrame(resolve));
      stationNode(id,card.entry)?.click();
    }else if(/^#t-/.test(card.entry.target))stationNode(id,card.entry)?.click();
  }
  if(route==='national-readiness/institutional.html'&&id.startsWith('cell.')){
    const hash=new URL(card.entry.href,base).hash;
    if(hash!==location.hash)await new Promise(resolve=>{
      window.addEventListener('hashchange',resolve,{once:true});location.hash=hash;
    });
  }
  for(const step of card.entry.activate){
    if(step===id)continue;
    if(step==='library'){if(!openSourceLibrary())return false;continue}
    if(Object.hasOwn(guidanceManifest.cardIndex,step)){
      if(!await activateGuidance(step,seen))return false;
      continue;
    }
    const split=step.indexOf(':'),action=step.slice(0,split),value=step.slice(split+1);
    if(step.startsWith('manual:')||step==='manual-only'){
      let trigger;
      if(route==='map.html'&&id.startsWith('help.')){
        trigger=document.querySelector(card.entry.target);
        if(!trigger?.getClientRects().length){(id==='help.5'||id==='help.6'?byId('dm-open'):byId('helpbtn'))?.click();trigger=document.querySelector(card.entry.target);}
      }else if(route==='map.html'&&id.startsWith('exp.')){
        trigger=document.querySelector('[data-e="'+CSS.escape(id.slice(4))+'"]');
      }else if(route==='observatory/'){
        const kind=id.slice(4);
        byId(kind==='path'?'nav-home':'nav-search').click();
        if(kind==='path')trigger=document.querySelector('.pathcard');
        else{
          const scope=byId('scope');scope.value=kind+'s';scope.dispatchEvent(new Event('change'));
          trigger=document.querySelector('#results button');
        }
      }else if(route==='national-readiness/institutional.html'&&id.startsWith('lens.')){
        const select=byId('f-left');select.value=id.slice(5);
        if(!select.value)return false;
        select.dispatchEvent(new Event('change',{bubbles:true}));continue;
      }else if(route==='creative-gallery.html'){
        const title=card.entry.target?.replace(/^manual:/,'');
        trigger=[...document.querySelectorAll('button')].find(el=>el.getAttribute('aria-label')==='افتح '+title);
      }
      if(trigger){trigger.click();continue}
      notice(step.startsWith('manual:')?value:card.title);return false;
    }
    if(step==='destination-only')continue;
    let node;
    if(action==='press')node=document.querySelectorAll('nav[aria-label="مستويات العرض"] button')[Number(value)-1];
    else if(action==='open'&&/^details @\d+$/.test(value))node=stationNode(id,{target:value});
    else if(action==='click'&&value.startsWith('['))node=document.querySelector(value);
    else node=byId(value.replace(/^#/,''));
    if(!node){notice('افتح الموضع بالعنوان: '+card.title);return false}
    if(action==='open'&&node.tagName==='DETAILS')node.open=true;
    else if((action==='click'||action==='press')&&node.matches('button,[role=tab]'))node.click();
    else if(action==='focus')node.scrollIntoView({block:'start'});
    else {notice('افتح الموضع بالعنوان: '+card.title);return false}
  }
  return true;
}
async function guideFollow(id,sideTrip=false){
  const info=guidanceManifest?.cardIndex[id];
  if(!info)return;
  const url=guideDestination({entry:{href:info.href}});
  if(!url){notice('هذا الموضع يحتاج فتحًا يدويًا بالعنوان: '+info.title);return}
  if(url.pathname!==location.pathname&&!tab&&!saved){
    if(!confirm('الرحلة مؤقتة هنا. هل تفتح الصفحة دون نقل الحوار؟'))return;
  }
  if(sideTrip&&current){
    const frame={key:current.key,point:framePoint(),goal:state.goal,dialogue:state.dialogue};
    await change(s=>{s.guidanceFrames=[...(s.guidanceFrames||[]),frame]});
  }
  await visit(true);
  if(info.page===guidePage()){
    if(url.hash&&location.hash!==url.hash){
      await new Promise(resolve=>{window.addEventListener('hashchange',resolve,{once:true});location.hash=url.hash});
    }
    await activateGuidance(id);
  }else{
    if(tab||saved)try{sessionStorage.setItem(storeKey+'.destination',JSON.stringify({id,journey:state.id}))}catch{}
    location.assign(url.href);
  }
}
function renderGuidance(){
  const area=ui('training');
  if(!area)return;
  if(ui('panel').hidden){area.hidden=true;return}
  const id=guideCardId();
  const keepLocalOpen=area.querySelector('.jr-component-itinerary')?.open||false;
  const keepGeneralOpen=area.querySelector('.jr-general-itinerary')?.open||false;
  const keepBranches=new Set([...area.querySelectorAll('.jr-external-branch[open]')].map(item=>item.dataset.external));
  if(area.dataset.card!==id){area.hidden=true;area.replaceChildren();area.dataset.card=id||''}
  if(!id){guideRender++;area.hidden=true;return}
  const hasReply=state.messages.some(m=>m.id===state.pending&&m.context===contextOf(current));
  const signature=JSON.stringify([id,contextOf(current),guideEntityId(),state.readingPath,state.guidanceFrames?.at(-1)?.key,trainingOpen,skippedGuidance,state.guidancePending?.token,state.guidanceResult?.at,state.dialogue,hasReply]);
  if(area.dataset.ready===signature&&!area.hidden)return;
  const nonce=++guideRender;
  delete area.dataset.ready;
  guideCard(id).then(async card=>{
    if(nonce!==guideRender||!card)return;
    area.hidden=false;
    const title=document.createElement('h3');title.textContent=card.title;
    const intro=document.createElement('p');intro.textContent=card.brief||card.aim;
    // Keep the station title; once dialogue starts, avoid showing the brief above every answer.
    intro.hidden=hasReply&&!trainingOpen;
    const source=document.createElement('p');source.className='excerpt';
    source.textContent=card.source?.[0]?.excerpt?.length>45?'فقرة مهمة من الوثيقة: '+card.source[0].excerpt+'…':'للفهم: '+repair(card);
    const row=document.createElement('div');row.className='row';
    if(guideDestination(card))row.append(guideButton('افتح الموضع',()=>guideFollow(id,false)));
    const start=guideButton('أجرّب',async()=>{
      if(nonce!==guideRender||contextOf(position())!==contextOf(current))return;
      trainingOpen=true;showCriterion=false;skippedGuidance=false;
      const token=uid();
      await change(s=>{s.guidanceResult=null;s.guidancePending={card:id,check:id,token,dialogue:s.dialogue,context:contextOf(current)}});
      ui('question').focus();
    });
    start.dataset.startPractice='1';row.append(start);
    const next=state.readingPath==='full'&&fullPath.includes('#'+id)?
      fullPath[fullPath.indexOf('#'+id)+1]?.slice(1):card.next;
    if(next&&!fullPath.includes(current?.key)&&guidanceManifest.cardIndex[next]&&'#'+next!==nextGuide().next&&id!=='cover')row.append(guideButton('متابعة: '+guidanceManifest.cardIndex[next].title,()=>guideFollow(next,false)));
    if(card.related&&card.related!==next&&id!=='cover'&&guidanceManifest.cardIndex[card.related])
      row.append(guideButton('صلة: '+guidanceManifest.cardIndex[card.related].title,()=>guideFollow(card.related,true)));
    const frame=state.guidanceFrames?.at(-1);
    if(frame)row.append(guideButton('عودة إلى '+label(frame.key),async()=>{
      await change(s=>{s.guidanceFrames?.pop()});
      const target=frame.point||{key:frame.key};
      const url=target.key.split('#')[0]===route?null:rootPath(target.key.split('#')[0]);
      if(url){
        returnTo({...target,status:statuses[0]});
        url.hash=target.hash||'';location.assign(url.href);
      }else resume(target);
    }));
    row.append(guideButton('سؤال المساعد',()=>handoff(card.ask||card.question||card.title)));
    const more=document.createElement('details');
    const summary=document.createElement('summary');summary.textContent='المزيد من خيارات القراءة';
    more.append(summary,row);
    const primary=document.createElement('div');primary.className='row';
    for(const action of [...row.children]){
      if(/^عودة إلى/.test(action.textContent))primary.append(action);
    }
    if(hasReply&&!trainingOpen&&intro.textContent){const overview=document.createElement('p');overview.textContent=intro.textContent;more.append(overview);}
    if(source.textContent)more.append(source);
    const localOpen=area.querySelector('.jr-component-itinerary')?.open??keepLocalOpen;
    const generalOpen=area.querySelector('.jr-general-itinerary')?.open??keepGeneralOpen;
    const general=itineraryPicker(keepBranches);general.classList.add('jr-general-itinerary');general.open=generalOpen;
    const local=!slot?componentPicker(id):null;if(local)local.open=localOpen;
    area.replaceChildren(title,intro,...(local?[local]:[]),general,primary,more);
    if(id==='kb.limits')intro.textContent='ما الذي يمنعنا هذا القيد من تعميمه؟ '+card.brief;
    if(/^sec-(?:[1-9]|1\d|2[01])$/.test(card.id))row.append(guideButton('سياق المصادر',async()=>{
      const item=(await guideFile('library.json')).find(x=>x.id===card.id);
      if(!item||nonce!==guideRender)return;
      const note=document.createElement('p');
      note.textContent='سياق للمقارنة، لا يغني عن الأصل: '+(item.synthesis||[]).join(' ')+' '+
        (item.sources||[]).slice(0,3).map(x=>x.label).join('؛ ');
      area.append(note);
    }));
    row.append(guideButton('مثال حواري',async()=>{
      const example=(await guideFile('dialogues.json')).find(x=>x.at===card.id);
      if(nonce!==guideRender)return;
      const note=document.createElement('p');
      note.textContent=example?'مثال للتدريب: '+example.user+' — '+example.reply:'لا يوجد مثال حواري مستقل لهذه البطاقة.';
      area.append(note);
    }));
    const entityId=guideEntityId();
    if(entityId){
      const entity=await guideEntity(entityId);
      if(nonce!==guideRender)return;
      if(entity){
        const detail=document.createElement('p');
        detail.textContent=[entity.title,entity.action&&'الإجراء: '+entity.action,entity.condition&&'الشرط: '+entity.condition,
          entity.evidence&&'الشاهد: '+entity.evidence,entity.mark&&'علامة التغير: '+entity.mark].filter(Boolean).join(' · ');
        area.append(detail);
      }
    }
    // Requests for concepts and movements use the conversation input.
    const result=state.guidanceResult;
    if(result?.card===card.id&&result.context===contextOf(current)&&!trainingOpen){const reply=document.createElement('p');reply.textContent=result.reply+' هذه نتيجة هذا المثال فقط.';area.append(reply)}
    if(trainingOpen&&!skippedGuidance){
      await renderTraining(area,card,nonce);
      if(nonce===guideRender&&area.querySelector('.jr-practice')&&!state.messages.find(m=>m.id===state.pending)?.optional)ui('scroll').scrollTop=area.querySelector('.jr-practice').offsetTop-area.offsetTop+area.getBoundingClientRect().top-ui('scroll').getBoundingClientRect().top+ui('scroll').scrollTop;
    }
    
    if((card.id==='sec-12'||card.id==='sec-13')&&slot){
      const [cw2,cw3]=await Promise.all([guideFile('cards-work-02.json').catch(()=>null),guideFile('cards-work-03.json').catch(()=>null)]);
      if(nonce===guideRender&&Array.isArray(cw2)){
        const list=cw2.filter(c=>c.docSection===card.id&&/^station\.\d+$/.test(c.id));
        const allC=cw2.concat(Array.isArray(cw3)?cw3:[]);const tries=new Map(allC.filter(c=>c.docSection===card.id&&/^station\.\d+\.try$/.test(c.id)).map(c=>[c.id,c]));
        if(list.length){
          const labelSource=href=>{
            const [p,h]=String(href||'').split('#');
            if(p==='explore.html')return 'مستكشف الحركات'+(h?' ('+decodeURIComponent(h.replace(/^move=/,''))+')':'');
            if(p==='case-route-12-13.html')return 'المسار التطبيقي'+(h?' ('+decodeURIComponent(h.replace(/^move=/,''))+')':'');
            if(p==='index.html'&&h&&h!==card.id)return 'الموضع في الوثيقة (#'+h+')';
            if(p==='index.html'&&h===card.id)return 'رأس '+(card.id==='sec-12'?'القسم 12':'القسم 13');
            return 'مصدر مرتبط';
          };
          const box=document.createElement('details');box.className='jr-stations-branch';
          const sum=document.createElement('summary');
          sum.textContent='محطات فهم '+(card.id==='sec-12'?'القسم 12 (7 محطات اختيارية)':'القسم 13 (7 محطات اختيارية)')+' — نصيًا دون صوت أو اتصال';
          box.append(sum);
          const retBar=document.createElement('p');retBar.className='jr-st-return';retBar.hidden=true;
          box.append(retBar);
          const focusDialogue=(st,tr,promptText)=>{
            const qEl=shadow.querySelector('#jr-question');
            if(qEl){qEl.value=promptText;qEl.focus();qEl.scrollIntoView({block:'center',behavior:'auto'});}
            const hpart=st.docAnchor?st.docAnchor.split('#')[1]:'';
            retBar.hidden=false;
            retBar.replaceChildren(document.createTextNode('سياق الحوار: '+st.id.replace('station.','محطة ')+' · '+st.title+(tr?' (تمرين اختياري)':'')+' — '));
            const rb=document.createElement('a');rb.href=hpart?'#'+hpart:'#'+card.id;rb.textContent='العودة إلى موضع المحطة ←';
            rb.addEventListener('click',()=>{box.open=true;});
            retBar.append(rb);
          };
          for(const st of list){
            const item=document.createElement('div');item.className='jr-station-item';item.dataset.stationId=st.id;
            const titleEl=document.createElement('strong');titleEl.textContent=st.id.replace('station.','محطة ')+' · '+st.title;
            const briefEl=document.createElement('p');briefEl.textContent=st.brief||'';
            item.append(titleEl,briefEl);
            if(st.fullText){
              const fullD=document.createElement('details');
              const fs=document.createElement('summary');fs.textContent='الشرح والأمثلة والحدود كاملة';
              const fp=document.createElement('p');fp.textContent=st.fullText;
              fullD.append(fs,fp);item.append(fullD);
            }
            const tr=tries.get(st.id+'.try');
            if(tr){
              const trD=document.createElement('details');
              const ts=document.createElement('summary');ts.textContent='تمرين اختياري (يمكن تخطّيه): '+tr.title;
              const tp=document.createElement('p');tp.textContent=tr.exerciseFull||tr.question||'';
              const tc=document.createElement('p');tc.textContent='معيار المراجعة: '+(tr.criterion||'');
              const trBtn=document.createElement('button');trBtn.type='button';trBtn.className='jr-st-btn';
              trBtn.textContent='أناقش هذا التمرين في الحوار (اختياري)';
              trBtn.addEventListener('click',()=>focusDialogue(st,tr,'أودّ تجربة التمرين الاختياري في '+st.id.replace('station.','محطة ')+' ('+tr.title+'): '+(tr.question||tr.title)));
              trD.append(ts,tp,tc,trBtn);item.append(trD);
            }
            const actRow=document.createElement('div');actRow.className='jr-st-actions';
            const askBtn=document.createElement('button');askBtn.type='button';askBtn.className='jr-st-btn';
            askBtn.textContent='اسألني عن هذه المحطة في الحوار';
            askBtn.addEventListener('click',()=>focusDialogue(st,null,'اشرح لي '+st.id.replace('station.','محطة ')+' ('+st.title+') وحدودها وما يمكن تطبيقه منها.'));
            actRow.append(askBtn);
            if(st.docAnchor){
              const la=document.createElement('a');
              const hpart=st.docAnchor.split('#')[1];
              la.href=hpart?'#'+hpart:st.docAnchor;
              la.textContent='اقرأ الموضع الأصلي في الوثيقة ←';
              actRow.append(la);
            }
            item.append(actRow);
            const links=Array.isArray(st.sourceLinks)?st.sourceLinks.filter(Boolean):[];
            if(links.length){
              const lr=document.createElement('div');lr.className='jr-st-links';
              const lt=document.createElement('small');lt.textContent='إحالات المحطة: ';lr.append(lt);
              for(const href of links){
                const a=document.createElement('a');
                const [lp,lh]=String(href).split('#');
                const isSameSec=lp==='index.html'&&slot;
                if(lp==='explore.html')a.href=rootPath('annex/index.html')+'#view=explore'+(lh?'&'+lh:'');
                else a.href=isSameSec&&lh?'#'+lh:rootPath(lp)+(lh?'#'+lh:'');
                a.textContent=labelSource(href);
                lr.append(a);
              }
              item.append(lr);
            }
            box.append(item);
          }
          const foot=document.createElement('p');foot.className='jr-st-foot';
          const fa=document.createElement('a');fa.href=rootPath('reading-12-13.html');
          fa.textContent='فتح صفحة رحلة الـ14 محطة كاملةً (اختياري) ←';
          foot.append(fa);box.append(foot);
          area.append(box);
        }
      }
    }
    if(nonce===guideRender)area.dataset.ready=signature;
  }).catch(()=>{if(nonce===guideRender){area.hidden=false;area.textContent='تعذّر تحميل التوجيه لهذه المحطة. يمكنك متابعة القراءة.'}});
}
async function renderTraining(area,card,nonce){
  const checks=await guideFile('checks.json');
  if(nonce!==guideRender)return;
  const check=checks[card.id];
  const box=document.createElement('div');box.className='jr-practice';
  const prompt=document.createElement('p');prompt.textContent=check?.prompt||card.question||card.prompt;
  box.append(prompt);
  const instruction=document.createElement('p');instruction.textContent='أجب بطريقتك في خانة الحوار أدناه، وسنناقش جوابك. يخضع جوابك لاختيارك في حفظ الرحلة. يمكنك تخطّي التمرين.';box.append(instruction);
  const choiceRow=document.createElement('div');choiceRow.className='row';
  const choices=document.createElement('details'),choicesTitle=document.createElement('summary');choicesTitle.textContent='خيارات التمرين والمعيار';choices.append(choicesTitle);
  if(check?.choices){
    const token=state.guidancePending?.card===card.id?state.guidancePending.token:null;
    if(!token)return;
    for(const [index,choice] of check.choices.entries())choiceRow.append(guideButton(choice.text,()=>{
      const pending=state.guidancePending;
      if(!trainingOpen||guideCardId()!==card.id||pending?.context!==contextOf(position())||pending?.card!==card.id||pending.token!==token||pending.dialogue!==state.dialogue){notice('انتهت صلاحية هذا السؤال؛ افتحه من جديد.');return}
      change(s=>{
        if(s.guidancePending?.token!==token||s.guidancePending?.card!==card.id)return;
        s.guidanceResult={context:contextOf(current),card:card.id,check:card.id,choice:index,grade:choice.grade,reply:choice.reply,at:Date.now()};
        s.guidancePending=null;
      });
      trainingOpen=false;renderGuidance();
    }));
  }
  choiceRow.append(guideButton('قارن بالمعيار',()=>{showCriterion=true;criterion.hidden=false}));
  choices.append(choiceRow);box.append(choices);
  box.append(guideButton('تخطّي',()=>{trainingOpen=false;skippedGuidance=true;change(s=>{s.guidancePending=null});renderGuidance()}));
  const criterion=document.createElement('p');criterion.hidden=!showCriterion;criterion.textContent='معيار للمقارنة الذاتية: '+card.criterion;choices.append(criterion)
  area.append(box);
}
let trailMark='',dialogueMark='';
// One actionable recommendation, not an assessment of the reader.
const partEntry={'#part-1':'#sec-1','#part-2':'#sec-7','#part-3':'#sec-14','#part-4':'#sec-18','#part-5':'#p-end','#part-6':'#sec-13'};
const sectionWhy=[
  '', 'لتمييز إنجاز المؤسسة عن التغيّر الذي يصل إلى الإنسان','لفهم أين تتعطل الاستفادة من الموارد الموجودة','لربط النجاح بحقوق الناس والغاية من المشروع','لفهم دور الإنسان والمؤسسات في التغيير','لتحديد موضع العائق قبل تنسيق عمل الجهات','لفهم المفاهيم بوصفها فرضيات قابلة للفحص','لتحديد القدرة الإنسانية ومجالات تطويرها','لربط القدرة بمجالات العمل المختلفة','لاختيار مدخل العمل بحسب توقيت القضية','لتحديد القيد الحاسم انطلاقًا من الواقع','لاختيار أصغر مجموعة من الحركات اللازمة','لتحديد حزمة مناسبة للحاجة الفعلية','لتحديد الجهة التي تستطيع البدء وحدود صلاحيتها','لفهم من يحمل العمل دون أن يحل محل صاحب القرار','لتحديد كيف نقيس النفع واستمراره','للاستفادة من وظائف التجارب العالمية مع مراعاة شروط انتقالها','لتمييز المتاح الآن عن النتائج المرتقبة','لمعرفة ما تثبته الأدلة وما لا تثبته','لاختيار خطوة تتناسب مع الإذن والدليل','لفهم مراحل نضج الفكرة','لتحديد ما بقي بحاجة إلى تحقق'
];
const routeWhy={'#idea':'للتعرف على الفكرة المركزية والسؤال الذي بدأ منه المشروع','#short':'لتكوين صورة مترابطة عن الوثيقة في وقت أقصر','#decision':'لربط الإمكانيات المتاحة بخيارات القرار','explore.html':'للعثور على حركة مناسبة لحاجتك بدل تصفح الحركات كلها','annex/':'لمراجعة شروط التنفيذ والعلاقات والشواهد','observatory/':'لمتابعة الأدلة والتحديثات التي يمكن أن تغيّر القرار','#wq-kb-fab':'لمراجعة المصادر المرتبطة بالوثيقة وحدود الاستدلال بها','national-readiness/lab.html':'لتجربة القرار على حالة افتراضية قبل التطبيق','#p-end':'لاستعادة الفكرة الجامعة قبل إنهاء القراءة'};
function recommendNext(s){
   const key=itineraryKey(current);
   const goal=s.goal||'learn';
   const at=itinerary.indexOf(key);
   const part=key==='#part-5'?'#sec-i1006':key==='#part-6'?'#sec-i1011':partEntry[key];
   const local=!slot&&itinerary.includes(route)?externalStations(route):[];
   const localId=local.includes(guideCardId())?guideCardId():local[0];
   const localNext=localId?local[local.indexOf(localId)+1]:null;
   const next=at>=0?itinerary[at+1]:part||itinerary[0];
   if(localNext)return {guided:true,answer:'أنت في «'+guidanceManifest.cardIndex[localId].title+'». الخطوة القادمة داخل التبويب «'+guidanceManifest.cardIndex[localNext].title+'».',nextLocal:localNext};
   if(!next)return {guided:true,answer:'وصلت إلى آخر محطة في الرحلة. يمكنك العودة إلى أي قسم أو مكوّن من قائمة رحلة القراءة.',next:null};
   const purpose=sectionWhy[fullPath.indexOf(next)+1]||routeWhy[next]||({
     '#sec-ob':'للتعرّف على بناء المشروع ومكوناته',
     'map.html':'لربط ما قرأته بتجارب العالم',
     'creative-gallery.html':'لمشاهدة نماذج من التجارب',
     'national-readiness/':'للتعرّف على الجاهزية وخيارات الاستثمار',
     'national-readiness/institutional.html':'لفهم التدريب واتخاذ القرار المؤسسي',
     'innovation/example.html':'لرؤية التحقق قبل التدخل في مثال عملي',
     'innovation/timing/':'لفهم علاقة الزمن بالقدرة',
     'reading-12-13.html':'لربط الحزم بنصيب الجهات',
     'case-route-12-13.html':'لتتبّع الحزم والجهات في حالة تطبيقية'
   })[next]||'لمتابعة بناء الفكرة';
   const prefix=goal==='apply'?'بما أنك تريد التطبيق، ':goal==='decide'?'بما أنك تريد اتخاذ قرار، ':goal==='research'?'بما أنك تريد التحقق من المصادر، ':'';
   return {guided:true,answer:prefix+'أنصحك بالانتقال إلى «'+itineraryTitle(next)+'» '+purpose+'.',next};
 }
 function nextGuide(){return recommendNext(state);}
 function render(){
  const key=current?.key;
  const selected=state.visits.find(v=>v.key===key);
  const trail=ui('trail');
  const mark=JSON.stringify([key,paused,removed,state.visits.map(v=>[v.key,v.status])]);
  if(mark!==trailMark){
    const focus=shadow.activeElement?.dataset.key;
    trail.replaceChildren();
    const trailAlias=k=>k==='#sec-i41'?'#idea':k==='#p-dec'?'#decision':k;
    const uniqueTrail=new Map();
    for(const v of state.visits)uniqueTrail.set(trailAlias(v.key),v);
    for(const v of uniqueTrail.values()){
      if(trail.childElementCount)trail.append('←');
      trail.append(station(v,trailAlias(v.key)===trailAlias(key)));
    }
    if(!selected && current && !removed && !paused)trail.append(station({...current,status:statuses[0]},true));
    if(focus)[...trail.children].find(a=>a.dataset.key===focus)?.focus({preventScroll:true});
    showCurrent();trailMark=mark;
  }
  const reported=evidence(state).get(key)?.value;
  ui('status').value=reported==='read'?'قرأت':reported==='understood'?'فهمت':reported==='review'?'أحتاج مراجعة':selected?.status||statuses[0];
  ui('status').disabled=!selected;
  ui('goal').value=state.goal;
  ui('remove').disabled=!selected;
  ui('save').hidden=saved||((temporary||tab)&&ui('options').hidden);
  ui('consent').hidden=saved||ui('options').hidden;
  ui('consent').classList.toggle('details',!ui('options').hidden);
  ui('tab').hidden=tab;
  ui('memory').textContent=saved?'تتزامن رحلتك بين تبويبات هذا المتصفح حتى تمسحها. الزيارة تُسجّل تلقائيًا، والقراءة والفهم تختارهما أنت.':tab?'تستمر الرحلة والحوار في هذا التبويب حتى إغلاقه.':routeActive?'تُحفظ محطات التنقل تلقائيًا في هذا التبويب حتى إغلاقه. الحوار لا ينتقل إلا بإذن الحفظ.':'محطات الرحلة تنتقل تلقائيًا عند اختيار الخطوة القادمة. الحوار مؤقت في هذه الصفحة.';
  ui('manage').textContent=saved?'رحلتي · متزامنة':tab||routeActive?'رحلتي · التبويب':'رحلتي';
  ui('free').hidden=!state.readingPath||state.readingPath==='free';
  ui('warning').textContent=storageWarning;
  const guide=nextGuide();
  const recent=state.visits.filter(v=>v.key!==key).sort((a,b)=>b.at-a.at)[0];
  const back=ui('resume');
  back.hidden=key!=='#cover' && !(saved && recent && !ui('options').hidden);
  back.replaceChildren();
  if(recent){
    const target=station(recent);
    target.textContent='تابع من آخر موضع · '+label(recent.key)+' ←';
    back.append(target);
  }
  const heading=document.createElement('strong');
  heading.textContent=slot?'خطوتك القادمة':guide.nextLocal?'المحطة التالية داخل التبويب':'استكمال الرحلة العامة';
  const here=document.createElement('span');here.className='jr-current-place';
  here.textContent='أنت الآن في: '+(!slot&&guideCardId()&&itinerary.includes(route)?guidanceManifest.cardIndex[guideCardId()]?.title:itineraryTitle(itineraryKey(current)||'#cover'));
  ui('hint').hidden=false;
  const target=guide.nextLocal?button('انتقل إلى '+guidanceManifest.cardIndex[guide.nextLocal].title+' ←',()=>followLocalStation(guide.nextLocal)):
    guide.next?itineraryLink(guide.next):null;
  if(target)target.classList.add('jr-next-cta');
  if(guide.nextLocal)target.dataset.nextLocal=guide.nextLocal;
  ui('hint').replaceChildren(here,heading,document.createTextNode(guide.answer),...(target?[target]:[]));
  ui('paths').hidden=true;
  const historyMark=JSON.stringify([contextOf(current),state.pending,state.messages.map(m=>m.id)]);
  if(historyMark!==dialogueMark){
    const history=document.createElement('details');
    const caption=document.createElement('summary');caption.textContent='الحوار السابق';
    history.append(caption);
    const latest=state.messages.at(-1);
    const context=contextOf(current);
    const here=latest&&latest.context===context&&latest.id===state.pending;
    const conversation=[];
    for(const m of state.messages){
      if(m.context===context)conversation.push(message(m,!(here&&m===latest),false));
      else history.append(message(m,true));
    }
    ui('dialogue').replaceChildren(...(history.childElementCount>1?[history]:[]),...conversation);
    dialogueMark=historyMark;
  }
  ui('question').placeholder=trainingOpen?'اكتب جوابك أو اسألني عن التمرين…':'اسألني أو ناقش معي ما تقرأ…';
  renderGuidance();
}
ui('manage').onclick=()=>{
  const options=ui('options');
  options.hidden=!options.hidden;
  ui('manage').setAttribute('aria-expanded',String(!options.hidden));
  render();
  if(!options.hidden)ui('scroll').scrollTop=0;
};
ui('save').onclick=async()=>{
  paused=false;
  await change(()=>{},'save');
  visit(true);
  if(saved)notice('');
  ui('question').focus();
};
ui('tab').onclick=async()=>{
  paused=false;
  await change(()=>{},'tab');
  if(tab){visit(true);notice('ستجد هدفك وحوارك عند التنقل في هذا التبويب.')}
};
ui('temporary').onclick=()=>{
  eliaaReplay=null;
  try{
    // This tab declines restoration. The flag contains no journey data.
    sessionStorage.setItem(tempKey,'1');
    sessionStorage.removeItem(tabKey);
    sessionStorage.removeItem(routeSessionKey);routeActive=false;routeOpenAt='';routePlaces={};routeRestoring=false;documentPlace=null;
    for(const k of [draftKey,pendingKey,openSourcesKey])sessionStorage.removeItem(k);
  }catch{notice('تعذّر تثبيت اختيار الخصوصية في هذا التبويب.');return}
  tab=false;temporary=true;storageWarning='';
  notice('يبقى الحوار في هذه الصفحة فقط.');
  render();ui('question').focus();
};
let goalRequest=0;
ui('goal').onchange=async e=>{
  const request=++goalRequest,goal=e.target.value,dialogue=state.dialogue,context=contextOf(current);
  notice('');
  if(!goal){await change(s=>{s.goal='';s.pending=null});return}
  await guidanceReady;
  const card=await guideCard(guideCardId()).catch(()=>null);
  const m=await goalResponse(goal,card);
  if(request!==goalRequest||state.dialogue!==dialogue||contextOf(current)!==context)return;
  stopVoice();
  await change(s=>{
    s.goal=goal;s.guidancePending=null;s.guidanceResult=null;trainingOpen=false;
    s.pending=uid();s.messages.push({...m,q:goals[goal],id:s.pending,at:Date.now(),context,place:card?.title||label(current.key)});
  });
  narrate(m.answer);
  ui('scroll').scrollTop=ui('scroll').scrollHeight;
};
ui('free').onclick=()=>{
  change(s=>{s.readingPath='free';s.pending=null});
  notice('المسار حر الآن. اختر اقتراح الرفيقة أو ارجع إلى موضع من رحلتك.');
};
ui('status').onchange=async e=>{
  const value=e.target.value,key=current.key;
  await change(s=>{const v=s.visits.find(p=>p.key===key);if(v){v.status=value;v.corrected=Date.now();s.pending=null}});
  scheduleStationVoice();
};
ui('remove').onclick=()=>{
  const key=current.key;
  removed=key;
  change(s=>{s.visits=s.visits.filter(v=>v.key!==key)});
  notice('حُذفت المحطة. ستعود إذا زرتها مجددًا.');
};
ui('clearChat').onclick=()=>{
  if(!confirm('مسح حوار الرفيق فقط؟'))return;
  stopVoice();
  lastHeard='';eliaaReplay=null;discardSummary();
  change(s=>{s.messages=[];s.pending=null;s.guidancePending=null;s.guidanceResult=null;s.guidanceFrames=[];trainingOpen=false;s.dialogue=uid()});
  notice('مُسح حوار الرفيق.');
};
ui('forget').onclick=()=>{
  if(confirm(saved?'مسح الرحلة والحوار من كل التبويبات المشتركة؟':'مسح الرحلة والحوار هنا؟'))change(()=>{},'forget');
};
function repair(card){
  if(card.id==='sec-1')return 'إنجاز الجهة هو ما فعلته المؤسسة، مثل إنهاء تدريب المعلمين. أما النتيجة فهي ما صار الطالب قادرًا على فعله بعد التدريب. افحص الاثنين، ثم ابحث عن شرط حال دون التطبيق.';
  if(card.id==='sec-2')return 'الموجود هو المورد المتاح، والممكن هو القدرة على استخدامه عند اكتمال الشروط، والنتيجة هي ما تحقق فعلًا. مثل القاعة: وجودها لا يكفي إذا فات موعدها العاملين. نغيّر الشرط، ثم نبحث عن شاهد على الانتفاع.';
  if(card.id==='sec-3')return 'سرعة الإجراء تقيس أداء المؤسسة، لكنها لا تكشف وحدها من انتفع ومن حُرم. نراجع وصول الناس وحفظ حقوقهم وما تغيّر لهم، لا المتوسط وحده.';
  if(card.id==='sec-4')return 'الإنسان ليس متلقيًا فقط، والمؤسسة ليست الغاية. مثلًا، يستطيع الطالب أن يعلّل جوابه، وتتيح له المدرسة بيئة تشجعه على ذلك؛ ويشارك هو في تحسين تجربته. نفحص قدرته والشرط المحيط بها معًا.';
  if(card.id==='sec-5')return 'نبدأ بمعرفة أين يقع العائق. إذا استطاعت الجهة المسؤولة تعديل موعد القاعة وحدها وكان ذلك كافيًا للانتفاع، فلا داعي لإضافة جهات. أما إذا كان الموعد مرتبطًا بقاعدة لدى جهة أخرى، فنختبر تلك العلاقة قبل اقتراح التنسيق.';
  if(card.id==='sec-6')return 'هذه المفاهيم طريقة مقترحة لفهم الواقع وليست قوانين مثبتة. مثلًا، لا يكفي أن نقول إن التناغم مفيد؛ نحدد أي علاقة بين الجهات ستتغير، وما النتيجة المتوقعة، وما الملاحظة التي قد تضعف تفسيرنا.';
  if(card.id==='sec-12')return 'الحزم تجمع مجالات عمل مرتبطة بقدرة الإنسان، لا أنشطة تُجمع لمجرد الجمع. لكل حزمة غاية وتغيير وطرف وعلامة على تحقق الانتفاع. ابدأ باختيار ما تعذر على الإنسان فعله، ثم انظر إلى الحزمة التي قد تساعده على ذلك.';
  if(card.id==='sec-13')return 'نصيب الجهة هو ما تستطيع المساهمة به ضمن صلاحيتها. تبدأ بالموارد القائمة، فإن احتاجت كلفة إضافية لا تملك اعتمادها، تثبت الحاجة وترفعها إلى المخوّل بدل أن تعد بما لا تملك.';
  if(card.id==='sec-14')return 'القدرة هنا ليست جهازًا جديدًا أو سلطة بديلة. هي عمل مهني ومنهجي قد يبدأ بشخص ثم فريق صغير يساعد صاحب القضية على فهمها وصوغ البدائل، ويبقى القرار عند صاحب الصلاحية.';
  const explanation=card.repair||card.brief||card.aim;
  return [explanation,card.criterion&&!normalize(explanation||'').includes(normalize(card.criterion))?'ولفحص الفكرة: '+card.criterion:null].filter(Boolean).join(' ');
}
function practiceFeedback(q,card,check,rawQuestion=q){
  const exact=check?.choices?.find(c=>normalize(c.text)===q);
  if(exact)return exact.reply;
  const words=new Set(questionWords(q));
  const overlap=[...new Set(questionWords(card.criterion||card.brief))].filter(w=>words.has(w));
  const quote=rawQuestion.trim().split(/\s+/).slice(0,14).join(' ')+(rawQuestion.trim().split(/\s+/).length>14?'…':'');
  let reflection='ما الشاهد الذي ستعتمد عليه في جوابك؟';
  if(card.id==='sec-2'&&/موعد|وقت|دوام|مساء|صباح/.test(q))reflection='إن كان اقتراحك تعديل الموعد، فكيف ستعرف بعد التعديل أن من فاتهم الانتفاع تمكنوا منه فعلًا؟';
  else if(card.id==='sec-1'&&/تدريب|معلم|دور[هة]/.test(q))reflection='إذا كان ما ذكرته إنجازًا للتدريب، فبأي مهمة جديدة ستعرف ما صار الطالب قادرًا على تطبيقه؟';
  else if(card.id==='sec-3'&&/سرع|وقت|متوسط/.test(q))reflection='كيف ستتحقق ممن لم تصل إليهم الخدمة، حتى لو تحسن المتوسط؟';
  else if(/شاهد|دليل|قياس|نتيج/.test(q))reflection='ما النتيجة التي لو ظهرت ستجعلك تراجع اقتراحك؟';
  const opener='قلت: «'+quote+'». '+(overlap.length?'في كلامك ألفاظ متصلة بمعيار هذه المحطة. ':'دعنا نربط اقتراحك بمعيار هذه المحطة. ');
  return opener+(card.criterion||card.brief||'نحتاج تحديد الشاهد من النص.')+' '+reflection+' لا أحكم على صحة الإجابة الحرة آليًا.';
}
async function openTrainingMove(){
  if(!saved&&!tab){
    if(!confirm('هل تحفظ الرحلة في هذا التبويب فقط للعودة إلى الفقرة بعد فتح تدريب المعلم؟'))return;
    await change(()=>{},'tab');
    if(!tab)return;
  }
  await visit(true);
  const point=framePoint();
  await change(s=>{
    const frame={key:point.key,point,goal:s.goal,dialogue:s.dialogue};
    s.guidanceFrames=[...(s.guidanceFrames||[]),frame];
  });
  returnTo({key:'annex/#ت3',status:statuses[0]});
  location.assign(rootPath('annex/#move=ت3'));
}
function matchAnswer(){
  const output=byId('match');
  if(!output?.getClientRects().length)return null;
  const text=normalize(output.innerText);
  const target=text.match(/الهدف\s*(\d+)/);
  const limit=text.match(/الحد الفني\s*(\d+)/);
  const value=output.querySelector('.num')?.textContent.trim();
  if(!target||!limit||!/^\d+$/.test(value))return null;
  const gap=Number(target[1])-Number(limit[1]);
  return gap>0?'في هذا المثال الهدف '+target[1]+' والحد الفني '+limit[1]+'، والفجوة '+gap+'. أي شرط يمكن تغييره قبل التعهّد؟':
    'في هذه الحالة تتيح الحزمة '+value+' مقابل هدف '+target[1]+'. '+(Number(value)>=Number(target[1])?'تبلغ الهدف ضمن قيود المثال.':'راجع شروط الحزمة المتاحة.');
}
function checkAnswer(q,card,check){
  const words=q.replace(/[،.؟!]/g,'').trim();
  const exact=check.choices.find(c=>normalize(c.text)===words);
  if(exact)return exact.reply;
  if(card.id==='sec-1'){
    const count=/عدد|كم واحد|كم شخص/.test(words);
    const training=/تدريب|متدرب|خلص|انهوا|اكمل/.test(words);
    if(count&&training&&!/(ما |لا |لم |ليس|غير|مو |تطبيق|\?|؟)/.test(q))return check.choices.find(c=>c.grade==='partial').reply;
    return 'هل تقصد عدد من أكمل التدريب، أم ما استطاع الطلاب تطبيقه بعده؟ يمكنك تخطّي السؤال.';
  }
  return 'للمقارنة الذاتية، '+repair(card);
}
function readerQuestion(q){
  return /[؟?]|^(?:هل|كيف|لماذا|ليش|ليه|ايش|شنو|شو (?:يعني|هو|هي|ال)|ما (?:معنى|هو|هي|الشرط|الشروط|الدليل|الشاهد|المصدر|المراجع|الفرق|المقصود)|ماذا|اين|وين|من (?:اين|وين)|اشرح|فسر|بسط|وضح|مصدر|مرجع|اعطيني|اعطني|حدثيني|احكي|احكيلي|اريد معرفة|بدي اعرف|عايز اعرف|ابغى اعرف|ابحث|استكشف)(?:\s|$|ها|لي)/.test(q);
}
function namedConditions(text){
  return (text||'').replace(/(^|[^\p{L}\p{N}]|و)([أابتجدخسشعغفمن]\d+)(?![\p{L}\p{N}])/gu,(all,prefix,id)=>{
    const title=guidanceManifest?.entityIndex['move-'+id]?.title;
    return title?prefix+'«'+title+'»':all;
  });
}
function explainEntity(subject){
  if(subject.id==='move-ت1')return 'نراجع أولًا ما تسأل عنه الاختبارات الآن. ثم نجرّب أسئلة تطلب من الطالب تعليل جوابه والمقارنة، ونضع معيارًا واضحًا للتصحيح. نبحث عن علامة مقترحة: هل يستطيع تعليل جوابه في حالة جديدة لم يتدرّب عليها؟';
  if(subject.id==='move-ت2')return 'في مثال تعليمي افتراضي، نقيس ما يستطيع الطالب فعله قبل التغيير، ثم في مهمة أخرى مماثلة في الصعوبة بعده. لا تكفي الدرجات الخام وحدها. نختبر صلاحية مؤشر التحسن، أي هل يقيس التغير المقصود فعلًا، قبل ربطه بتقييم المدرسة. ولا محاسبة قبل التأهيل.';
  return [subject.action,subject.condition&&'قبل البدء: '+namedConditions(subject.condition),subject.evidence&&'كيف نوثّق التنفيذ؟ '+subject.evidence,subject.mark&&'علامة التغير المقترحة: '+subject.mark+'؛ يلزم التحقق من وقوعها.'].filter(Boolean).join(' ');
}
function localAnswer(s,q,card,entity,check,rawQuestion=q){
  const id=card?.id;
  const reply=(answer,next=null,extra={})=>({guided:true,answer,next,...extra});
  const section=fullPath.includes(current?.key)?current.key:null;
  if(/^(?:تخط|اتخط|بلا سؤال|بدون (?:اختبار|اسئلة|اسئله)|لا اريد (?:اختبار|اسئلة|اسئله)|ما بدي (?:اسئلة|اسئله|اختبار)|مش عايز (?:اسئلة|اختبار))/.test(q)){
    trainingOpen=false;skippedGuidance=true;s.guidancePending=null;
    return reply('نتابع دون سؤال.',recommendNext(s).next);
  }
  if(/(?:اقرا|قراءة|بدي|اريد|اختار|ابدا|افتح).*(?:الوثيقة كاملة|الكامل)/.test(q)&&!/(?:لا |ما |لم |[؟?«»"])/.test(q)){
    s.readingPath='full';
    return reply('نبدأ بالفكرة في صفحة واحدة، ثم عرض المشروع، وبعدها نتابع الأقسام والمكونات المرتبطة بها.','#idea');
  }
  if(/(?:وين|اين).*(?:وقفت|وصلت|انا)|(?:كمل|تابع|اكمل).*(?:هون|هنا)/.test(q)){
    return reply('أنت في «'+(card?.title||label(current.key))+'». نكمل من هنا؟');
  }
  if(/(?:التالي|تابع|اكمل).*الكامل/.test(q)){
    return recommendNext(s);
  }
  if(!card)return null;
  const pending=s.guidancePending;
  const answering=trainingOpen&&pending?.card===id&&pending.dialogue===s.dialogue&&pending.context===contextOf(current);
  if(answering&&check?.choices?.some(c=>normalize(c.text)===q)){
    s.guidancePending=null;s.guidanceResult=null;trainingOpen=false;
    return reply(checkAnswer(q,card,check),null,{subject:id,practice:true,cue:'review'});
  }
  if(answering&&!readerQuestion(q)&&!/^(?:قرات|فهمت|تابع|كمل|التالي)/.test(q)){
    s.guidancePending=null;s.guidanceResult=null;trainingOpen=false;
    return reply(practiceFeedback(q,card,check,rawQuestion),null,{subject:id,practice:true,cue:'review'});
  }
  if(!answering&&/^(?:اجرب|جربيني|جربني|خلينا نجرب|خليني اجرب|خليني جرب|بدي اجرب|بدي جرب|اريد تمرين|اعطني تمرين|اعطيني تمرين|عطيني تمرين|تمرين)(?:\s|$|[؟?!])/.test(q)){
    trainingOpen=true;showCriterion=false;skippedGuidance=false;
    s.guidanceResult=null;s.guidancePending={card:id,check:id,token:uid(),dialogue:s.dialogue,context:contextOf(current)};
    return reply(check?.prompt||card.question||card.prompt||card.title,null,{subject:id,practice:true,cue:'review'});
  }
  if(id==='cover'&&/اول|دقايق|دقائق|استفيد|ابدا|فائدة|وقت/.test(q))
    return reply('يمكنك اكتشاف أين تتعطل الفائدة. أنهت المدرسة التدريب، فماذا صار الطالب قادرًا على فعله؟ نبدأ بالفكرة في صفحة؟','#idea');
  if(id==='sec-i41'&&/مدرس|مثال|كيف|جهة|طالب/.test(q))
    return reply('مثلًا، قد تُتمّ المدرسة التدريب بينما يكافئ الامتحان الحفظ. هل يستطيع الطالب تطبيق ما تعلّم في مسألة جديدة؟','#sec-1');
  if(section&&/(اطبق|تطبيق|اجرب|ارني|مثال عملي)/.test(q)&&(/مدرس|طالب|معلم/.test(q)||id==='sec-2')&&!/^قرات/.test(q))
    return reply('في مثال تعليمي افتراضي، جرّب مهمة جديدة واسأل الطالب عن دليله. هل غيّر الدليل حكم المصحّح؟',null,{move:true});
  if(entity?.mark&&/علام|تغير|دليل|شاهد|اثر|تاثير|اثبات|ثبت|شرط|كيف/.test(q)){
    const source='في حركة «'+entity.title+'» ';
    if(/شرط|شروط/.test(q))return reply(source+'الشروط المقترحة هي '+namedConditions(entity.condition)+'.',null,{subject:entity.id});
    const evidenceText=/دليل|شاهد|اثر|اثبات|ثبت/.test(q)?'شاهد التنفيذ المقترح هو '+entity.evidence+' ':'';
    return reply(source+evidenceText+'علامة التغيّر التي نبحث عنها هي أن '+entity.mark+' يلزم التحقق من وقوعها، ولا تثبت البطاقة أثرًا سببيًا.',null,{subject:entity.id});
  }
  if(id==='lab.2'&&/هدف|تعذر|مطابقة|اعتراف|حزمة|محدود|ما المتاح|كم متاح/.test(q))
    return reply(matchAnswer()||'اختر حالة المطابقة وأظهر نتيجتها لنراجع الهدف والمتاح.',null,{transient:true});
  if(id.startsWith('national.d')&&/كلفة|تكلفة|سقف|رفض|الوسطى|شو اعمل|ماذا افعل|اشرح|قرار/.test(q))return reply('في المثال المعروض، '+repair(card)+(id==='national.d2'?' من سيُبلغ المنتظرين؟':''),null,{transient:true});
  if(route==='national-readiness/'&&/كلفة|سقف|الوسطى|رفض/.test(q))return reply('افتح الحالة المقصودة أولًا. هل وافقت الجهة الوسطى أم رفضت؟');
  if(/[«»"]/.test(q)||/^(?:هل|كيف).*قرات/.test(q))return reply('هل تسأل عن العبارة أم تخبرني بما قرأت؟');
  if(/لم افهم|ما فهمت|مش فاهم|مو فاهم|لا افهم|اشرح|بسط|وضح|راجع معي|لم استوعب|صعب/.test(q)){
    const report=/لم افهم|ما فهمت|مش فاهم|مو فاهم|لا افهم|لم استوعب/.test(q);
    if(/القسم\s*\d+/.test(q)&&'#sec-'+q.match(/القسم\s*(\d+)/)[1]!==section)return reply('هل تقصد الفقرة الظاهرة أم قسمًا آخر؟');
    return reply(repair(card),null,{
      ...(report&&section&&'#'+id===section?{claims:{[section]:'review'}}:{}),subject:id,readReport:section&&/^قرات/.test(q)?section:null,cue:'review'
    });
  }
  if(section&&/^(قرات|انهيت|اطلعت|فهمت)/.test(q)&&('#'+id!==section||/لكن|لست|غير متاكد|ما فهمت|[؟?]/.test(q)))
    return reply('هل تقصد تسجيل القراءة للفقرة الظاهرة أم تريد توضيحًا؟');
  if(section&&/^(قرات|انهيت|اطلعت|فهمت)(?:\s|$)/.test(q)&&!/(وثيقة|[؟?]|لم |لكن|ما |غير | الا |قسم\s*\d)/.test(q)){
    const understood=q.startsWith('فهمت');
    const next=recommendNext(s).next;
    return reply('سجّلت أنك '+(understood?'فهمت':'قرأت')+' «'+card.title+'».'+(next?' نتابع؟':' وصلت إلى نهاية الأقسام.'),next,{
      claims:{[section]:understood?'understood':'read'},readReport:understood?null:section
    });
  }
  if(/^(التالي|تابع|كمل|اكمل|بعدها)(?:\s|$|[؟?!])/.test(q))return recommendNext(s);
  if(/فقرة|النص الاصلي|اقتباس/.test(q)){
    const excerpt=card.source?.find(item=>item.excerpt.length>55)?.excerpt;
    return reply(excerpt?'من «'+card.title+'» — «'+excerpt+'…»':'شرح مبسّط — '+repair(card));
  }
  if(answering)return null; // Questions during practice remain questions; keep the optional exercise open.

  return null;
}
// Retrieval only: never rewrite the reader's question or the approved source text.
const conversationalStopWords=new Set(['كيف','لماذا','ليش','ليه','يعني','ماذا','يمكن','اريد','عايز','عاوز','ابي','ابغى','الذي','التي','هذا','هذه','هناك','اشرح','وضح','فسر','بسط','مثال','عندي','بدي','اكثر','شو','ايش','شنو','عن','علي','ذلك','فهمت','فاهم','فهمان','قصدك','تقصد','مصدر','دليل','شاهد','شرط','شروط']);
const questionWords=text=>normalize(text||'').toLowerCase().replace(/ة/g,'ه').split(/[^\p{L}\p{N}]+/u)
  .map(word=>word.replace(/^(?:وال|بال|لل|ال)/,'')).filter(word=>word.length>2&&!conversationalStopWords.has(word));
const refersBack=q=>/^(?:طيب\s*)?(?:ما فهمت|لم افهم|مو فاهم|مش فاهم|مو فهمان|و?(?:شو|ايش|شنو) (?:دليلها|شرطها|يعني هاد)|و?(?:ما|شو|ايش) (?:الدليل|الشاهد|الشروط)|ومن وين|وماذا|ومتى|وكيف|ولماذا|واذا|وضح اكثر|فصل|اعطني مثال|اعطيني مثال|هات مثال|وما |وماهي|وماهو|اشرحها|وضحها|ما معنى (?:ذلك|هذا|هذه))|قصدك|تقصد|لها|عليها|لهذا/.test(q);
let documentRecords;
async function discuss(question,card,entity,previous){
  if(!card||!guidanceManifest)return null;
  const follow=refersBack(question)||/^(?:طيب\s*)?(?:الدليل|الشاهد|الشروط|المصدر|المراجع|مصدرها|دليلها|توسع|طبقه)[؟?\s]*$/.test(question);
  if(follow&&previous?.referral&&!previous.subject)return {guided:true,answer:'لم أستند إلى مصدر يجيب عن السؤال السابق. حدّد الفكرة التي تريد شاهدها، أو راجع السؤال مع المساعد.'};
  const fields=/شاهد|دليل|اثبات|مصدر/.test(question)?['evidence','source','criterion']:
    /شرط|شروط|متى|حدود/.test(question)?['condition','criterion','repair']:
    /علامه|علامة|اثر|نتيجه/.test(question)?['mark','criterion']:
    /تطبيق|اطبق|خطوه|خطوة|كيف/.test(question)?['action','repair','criterion']:['brief','action','aim','criterion'];
  if(!documentRecords){
    const files=[...new Set([...Object.values(guidanceManifest.cardIndex),...Object.values(guidanceManifest.entityIndex)].map(item=>item.shard).filter(Boolean))];
    documentRecords=Promise.all(files.map(guideFile)).then(groups=>groups.flat().map(record=>({
      record,title:new Set(questionWords(record.title)),body:new Set(questionWords([record.brief,record.repair,record.action,record.condition,record.mark,record.criterion,record.evidence,...(record.source||[]).map(item=>item.excerpt)].filter(Boolean).join(' ')))
    }))).catch(error=>{documentRecords=null;throw error});
  }
  const records=await documentRecords,words=[...new Set(questionWords(question))];
  const prior=records.find(item=>item.record.id===previous?.subject)?.record;
  const tokens=question.split(/[\s،؛؟?!«»]+/);
  const section=question.match(/(?:القسم|قسم)\s*(\d{1,2})(?!\d)/);
  const frequency=new Map();
  for(const {title,body} of records)for(const w of words)if(title.has(w)||body.has(w))frequency.set(w,(frequency.get(w)||0)+1);
  const ranked=records.map(({record,title,body})=>({record,matched:words.filter(w=>title.has(w)||body.has(w)).length,score:words.reduce((sum,w)=>sum+(title.has(w)?4:body.has(w)?1:0)*Math.log(1+records.length/(1+(frequency.get(w)||0))),0)+(words.length&&question.includes(normalize(record.title))?12:0)+(tokens.includes(normalize(record.id))||section&&record.id==='sec-'+section[1]?100:0)}))
    .sort((a,b)=>b.score-a.score||Number(!!b.record.action)-Number(!!a.record.action));
  const best=ranked[0];
  const named=!!best&&(question.includes(normalize(best.record.title))||tokens.includes(normalize(best.record.id))||section&&best.record.id==='sec-'+section[1]);
  const here=follow&&prior?prior:entity||card;
  const asksAboutHere=/هذه|هذا|هنا|هاد|اشرح|فسر|بسط|اعطيني مثال|اعطني مثال|هات مثال|قصدك|تقصد|وضح|بكلام ابسط|ما معنى|شو يعني|ايش يعني|شنو يعني|مو فاهم|مش فاهم/.test(question);
  // A new named topic wins over conversational words such as “what is its evidence”.
  // Require coverage, not one frequent word, before leaving the active topic.
  const confident=best?.score>=8&&best.matched>=Math.min(2,words.length)&&best.matched/Math.max(words.length,1)>=0.6;
  const explicit=!!(named||confident);
  const hereRecord=records.find(item=>item.record.id===here.id);
  const hereMatches=words.length>=2&&words.every(w=>hereRecord?.title.has(w)||hereRecord?.body.has(w));
  const subject=named?best.record:asksAboutHere&&hereMatches?here:confident?best.record:follow?here:asksAboutHere&&words.length<=1?here:null;
  if(!subject)return null;
  if(subject===best?.record&&ranked[1]?.score===best.score&&ranked[1].record.title!==subject.title&&!follow)
    return {guided:true,answer:'هل تقصد «'+subject.title+'» أم «'+ranked[1].record.title+'»؟'};
  if((previous?.practice||follow&&['sec-1','sec-2'].includes(subject.id))&&subject.id===previous?.subject&&/شاهد|دليل|قياس|نجاح|نتيج/.test(question)&&!(/مصدر|مرجع|مراجع/.test(question))){
    const example=subject.id==='sec-2'?'في مثال القاعة، إعلان الموعد الجديد ليس شاهدًا كافيًا. افحص هل تمكّن العاملون الذين فاتتهم الخدمة من الانتفاع بها بعد التعديل.':subject.id==='sec-1'?'قارن قدرة الطالب على تطبيق ما تعلمه في مهمة جديدة بإنجاز التدريب نفسه. لا يكفي عدد المتدربين.':subject.criterion;
    if(example)return {guided:true,explicit,subject:subject.id,answer:previous.practice?example+' ما الملاحظة التي ستجعلك تعيد النظر في اقتراحك؟':'هذا مثال على ما يمكن التحقق منه، وليس إثباتًا لنتيجة وقعت. '+example,cue:'review'};
  }
  if(/مصدر|مرجع|مراجع|استند|وسع|توسع|الاصل|اصلها|اصل المفهوم|من وين جاي/.test(question)||follow&&/دليل|شاهد/.test(question)&&!subject.evidence){
    const library=(await guideFile('library.json')).find(item=>item.id===subject.id);
    if(library?.synthesis?.length){
      const references=library.sources.map(item=>item.label).slice(0,2);
      const all=library.synthesis.join(' '),sentences=all.match(/[^.]+(?:\.|$)/g)||[all];
      const synthesis=previous?.subject===subject.id&&/توسع|اكثر/.test(question)?sentences.slice(3).join(' ')||all:sentences.slice(0,3).join(' ');
      return {guided:true,explicit,subject:subject.id,sources:true,answer:'في «'+subject.title+'»، '+synthesis+(references.length?' من المراجع المرتبطة بهذا القسم: '+references.join('، ')+'.':'')};
    }
    if(guidanceManifest.entityIndex[subject.id]&&subject.evidence)return {guided:true,explicit,subject:subject.id,openSubject:true,answer:'يمكنك فتح سجل «'+subject.title+'» وقراءة موضعه وشروطه. الشاهد المقترح للتنفيذ: '+subject.evidence+'؛ وجود السجل لا يثبت وقوع الأثر.'};
    if(/الاصل|اصلها|اصل المفهوم|من وين جاي/.test(question)&&subject.source?.length){const excerpt=subject.source.find(v=>v.excerpt?.length>45)?.excerpt;return {guided:true,explicit,subject:subject.id,openSubject:true,answer:'ارجع إلى موضع «'+subject.title+'» في الوثيقة.'+(excerpt?' ومن سياقه: «'+excerpt+'»':'')};}
  }
  if(/مثال|اجرب|تمرين/.test(question)&&subject.action){return {guided:true,explicit,subject:subject.id,answer:explainEntity(subject),cue:'review'};}
  if(/مثال/.test(question)&&!/(?:اجرب|تمرين)/.test(question)){
    return {guided:true,explicit,subject:subject.id,openSubject:true,answer:alternateReadingExamples[subject.id]||repair(subject),cue:'review'};
  }
  if(/اشرح|فسر|بسط|شو يعني|ايش يعني|شنو يعني|ما معنى|ماذا يعني|وضح|كيف افهم|ما فهمت|لم افهم|مو فاهم|مش فاهم|مو فهمان/.test(question)){
    const explanation=subject.action?explainEntity(subject):repair(subject);
    if(explanation)return {guided:true,explicit,subject:subject.id,answer:'المقصود بـ«'+subject.title+'»: '+explanation,cue:'review'};
  }
  const values=fields.map(field=>field==='source'?subject.source?.find(s=>s.excerpt?.length>45)?.excerpt:field==='condition'?namedConditions(subject[field]):subject[field]).filter(Boolean);
  const value=values.find(v=>!previous?.answer?.includes(v))||values[0]||subject.brief||subject.action;
  if(!value)return null;
  return {guided:true,subject:subject.id,explicit:explicit||confident,openSubject:true,answer:'في «'+subject.title+'»، '+value};
}
// Distinct goal guidance, grounded in existing cards and library records.
function goalIntent(q){
  q=q.replace(/[؟?!.]+$/,'').replace(/^(?:اريد|بدي)\s+(?:ان\s+)?/,'');
  const intents={'افهم الفكرة':'learn','افهم الفكرة اكثر':'learn','اطبقها':'apply','اطبق الفكرة':'apply','اتخذ قرارا':'decide','اتخذ قرار':'decide','اتحقق من المصادر':'research'};
  return Object.hasOwn(intents,q)?intents[q]:null;
}
async function goalResponse(goal,card){
  const atStart=!card||['cover','sec-i41'].includes(card.id);
  const m={guided:true,goal,subject:card?.id};
  if(goal==='research'){
    const item=card&&(await guideFile('library.json').catch(()=>[])).find(v=>v.id===card.id);
    const refs=(item?.sources||[]).map(v=>v.label).filter(Boolean).slice(0,2);
    return {...m,sources:true,answer:refs.length?'لهذا الموضع مراجع مرتبطة: '+refs.join('، ')+'. '+(item.synthesis||[]).join(' ')+' ارتباطها بالقسم لا يعني أنها تثبت كل مقترحاته.':'يمكننا البدء بمكتبة المصادر والعودة إلى موضع الفكرة. المرجع المرتبط ليس وحده إثباتًا لنتيجة التطبيق.'};
  }
  if(goal==='learn')return {...m,cue:'review',answer:atStart?'الفكرة أن نجاح المؤسسات في أعمالها لا يكفي وحده؛ المهم ما يصبح الإنسان قادرًا على فعله عندما تتكامل الشروط حوله. مثلًا، وجود قاعة للتعلم لا يعني أن الجميع يستطيعون استخدامها.':repair(card),...(atStart?{next:'#idea'}:{})};
  if(goal==='apply')return {...m,answer:card?.id==='sec-2'?'إذا كانت القاعة موجودة ولا يستطيع العاملون حضورها، ابدأ بملاءمة الموعد ثم لاحظ هل حضر من فاتهم الانتفاع فعلًا.':card?.id==='sec-1'?'في المدرسة، لا تكتفِ بعدد الدورات المنجزة؛ جرّب مهمة جديدة تقيس ما صار الطالب قادرًا على فعله.':atStart?'ابدأ بحاجة فعلية في واقعك وحدّد ما يمنع الإنسان من الانتفاع بالموارد الموجودة. الحزم السبع تساعد في تحديد مجال العمل، ثم نبحث عن الجهة والشرط المناسبين.':(card.action||card.criterion||card.brief||card.aim),...(atStart?{next:'#sec-12'}:{cue:'continue'})};
  return {...m,answer:card?.id==='sec-2'?'في مثال القاعة، قارن تغيير الموعد مع الإبقاء عليه. تحقّق من قدرة الجهة على التعديل ومن وصول الخدمة للعاملين قبل الحكم على جدوى الخيار.':card?.id==='sec-1'?'وازن بين الاكتفاء بتقرير إنجاز التدريب وبين قياس تطبيق الطالب بعده. لا تعتمد الإنجاز وحده دليلًا على تغيّر قدرته.':atStart?'في القرار، نميّز بين ما يمكن البدء به ضمن الصلاحيات القائمة، وما يحتاج موارد أو تفويضًا إضافيًا. ثم نحدد دليلًا يمكن مراجعة القرار على أساسه.':(card.condition?'قبل القرار: '+namedConditions(card.condition)+' '+(card.evidence||''):card.criterion||card.brief||card.aim),...(atStart?{next:'#decision'}:{cue:'continue'})};
}
function navigationIntent(q){
  const match=q.match(/^(?:افتح|خذني(?: الى)?|انقلني(?: الى)?|انتقل(?: الى)?|وديني(?: الى)?)\s+(.+?)[؟?!.]*$/);
  if(!match||!guidanceManifest)return null;
  const target=match[1].trim().replace(/^الى\s+/,'');
  const number=target.match(/^(?:القسم|قسم)\s*(\d{1,2})$/);
  if(number&&Number(number[1])>=1&&Number(number[1])<=21)return 'sec-'+Number(number[1]);
  const aliases={'الفكرة':'sec-i41','الفكرة في صفحة واحدة':'sec-i41','السؤال الام':'sec-2','الحزم':'sec-12','الحزم السبع':'sec-12',
    'الملحق التنفيذي':'annex','الملحق':'annex','مستكشف الحركات':'explore','المستكشف':'explore','المرصد':'obs.home',
    'الجاهزية الوطنية':'national','مختبر الجاهزية':'lab.1','الخريطة التفاعلية':'world.0','مكتبة الكتب':'books','سجل البناء':'record'};
  if(Object.hasOwn(aliases,target)&&Object.hasOwn(guidanceManifest.cardIndex,aliases[target]))return aliases[target];
  if(/^(?:مكتبة المصادر|المصادر|المراجع)$/.test(target))return 'library';
  return Object.entries(guidanceManifest.cardIndex).find(([id,v])=>/^sec-(?:[1-9]|1\d|2[01])$/.test(id)&&normalize(v.title)===target)?.[0]||null;
}
// Illustrative alternatives, not reported field outcomes. Reuse the same conceptual test in a new setting.
const alternateReadingExamples={
  'sec-1':'خلينا نأخذ مثالًا افتراضيًا مختلفًا. مؤسسة تصلح طريقًا: إتمام الإصلاح إنجاز للمؤسسة؛ أما النتيجة للإنسان فهي أن يستطيع الوصول إلى عمله أو مدرسته بصورة أسهل. قد ينجح الأول ولا نعرف الثاني إلا إذا لاحظنا ما تغيّر في حياة الناس.',
  'sec-2':'خلينا نجرّب مثالًا افتراضيًا من الصحة. وجود مركز صحي هو الموجود. قدرة مريض على الوصول إليه في الوقت المناسب هي الممكن. حصوله فعلًا على الرعاية هو النتيجة. إذا تعذّر الوصول، فوجود المركز وحده لا يكفي؛ نبحث عن الشرط الذي حال دون الانتفاع.'
};
function avoidRepeatedExplanation(m,card,entity,history,q,related){
  if(!m.guided||m.practice||m.sources||m.next||m.transient||m.navigation||m.claims&&Object.values(m.claims).some(v=>v!=='review'))return m;
  const seen=history.filter(v=>!v.practice&&(v.subject===m.subject||v.context===contextOf(current))).map(v=>normalize(v.answer||''));
  if(!seen.length)return m;
  const exact=seen.includes(normalize(m.answer));
  if(m.goal){
    if(exact&&m.goal==='apply')return {...m,answer:'يمكننا نقل الفكرة من المثال إلى واقعك. صف لي العائق أو المجال الذي تريد تطويره، وسأحاول ربطه بحركة أو حزمة مناسبة من الوثيقة.'};
    return m;
  }
  if(!(/اشرح|وضح|بسط|اكثر|ما معنى|شو يعني|ايش يعني|شنو يعني|فسر|لم افهم|ما فهمت|مش فاهم|مو فاهم|لا افهم|لم استوعب|صعب/.test(q)))return m;
  const previousWords=new Set(seen.flatMap(questionWords));
  const novel=value=>{
    if(typeof value!=='string'||value.length<20||seen.some(a=>a.includes(normalize(value))))return false;
    const words=[...new Set(questionWords(value))];
    const fresh=words.filter(w=>!previousWords.has(w));
    return fresh.length>=3&&fresh.length/Math.max(words.length,1)>=0.3;
  };
  const confusion=/لم افهم|ما فهمت|مش فاهم|مو فاهم|لا افهم|لم استوعب|صعب/.test(q);
  const example=alternateReadingExamples[m.subject];
  if(confusion&&example&&!seen.some(a=>a.includes(normalize(example))))return {...m,answer:example,cue:'clarify'};
  if(!exact&&novel(m.answer))return m;
  const subject=entity?.id===m.subject?entity:card?.id===m.subject?card:null;
  // Offer a complementary idea from a linked card, not a second wording of the original.
  const linked=subject===card?related.filter(Boolean).map(v=>({text:repair(v),id:v.id,title:v.title})):[];
  const next=linked.find(v=>novel(v.text));
  if(next)return {...m,answer:'ومن «'+next.title+'» يتضح جانب مكمّل: '+next.text,subject:m.subject};
  const alternatives=[subject?.condition,subject?.evidence,subject?.criterion].filter(v=>typeof v==='string');
  const unused=alternatives.find(novel);
  return {...m,answer:unused?'وهناك جانب آخر: '+unused:confusion?'خلينا نحدد الجزء الذي بقي غير واضح، حتى أشرح لك بطريقة مختلفة. أي عبارة أو فكرة أربكتك؟':'لا أملك إضافة دقيقة إلى هذا الشرح من الموضع الحالي. يمكنني أن أفتح لك موضع الفكرة أو مصادرها.',...(confusion&&!unused?{cue:'clarify'}:{})};
}

shadow.querySelector('form').onsubmit=async e=>{
  e.preventDefault();
  const question=ui('question').value.trim();
  if(!question)return;
  ++goalRequest;
  stopVoice();
  notice('');
  if(voiceMode)authorize();
  const request=voiceRequest;
  paused=false;
  const conversation=state.dialogue,submitted=contextOf(position()),caseId=byId('case')?.value;
  await visit();
  await guidanceReady;
  const context=contextOf(current),id=focusCard(),token=state.guidancePending?.token;
  const [card,entity,checks]=await Promise.all([guideCard(id),guideEntity(guideEntityId()),guideFile('checks.json')].map(p=>p.catch(()=>null)));
  const check=checks?.[id];
  const normalized=normalize(question);
  const previous=(refersBack(normalized)?state.messages:state.messages.filter(m=>m.context===context)).at(-1);
  const intent=goalIntent(normalized),destination=navigationIntent(normalized);
  const askNext=/^(?:وين (?:اروح|روح|اتجه|اكمل|كمل|نروح)|اين (?:اذهب|اتجه|اتابع)|شو (?:الخطوة|الخطوه|بعد|اعمل)|ما (?:الخطوة|الخطوه) التالية|ما هي الخطوة القادمة|ما الخطوة القادمة|الخطوة القادمة|خطوتي القادمة|انصحني وين|وين بتنصحني|وين تنصحني|كيف (?:اكمل|اتابع))(?:\s|$|[؟?!])/.test(normalized);
  const routeReply=askNext?recommendNext(state):null;
  const related=card&&previous&&/اشرح|وضح|بسط|اكثر|ما معنى|شو يعني|فسر|لم افهم|ما فهمت|مش فاهم|مو فاهم|لا افهم|لم استوعب|صعب/.test(normalized)?await Promise.all([...new Set([card.related,...(card.alternatives||[])])].filter(key=>key&&guidanceManifest?.cardIndex[key]&&key!=='library').slice(0,2).map(key=>guideCard(key).catch(()=>null))):[];
  const goalReply=intent?await goalResponse(intent,card):null;
  const navigationReply=destination?{guided:true,subject:destination,navigation:destination,answer:'سأفتح لك «'+(guidanceManifest.cardIndex[destination]?.title||'مكتبة المصادر')+'».',cue:destination==='library'?'sources':'continue'}:null;
  const discussion=goalReply||navigationReply||routeReply?null:await discuss(normalized,card,entity,previous).catch(()=>null);
  const discussedCard=discussion?.subject&&guidanceManifest?.cardIndex[discussion.subject]?await guideCard(discussion.subject).catch(()=>null):card;
  const discussedEntity=discussion?.subject&&guidanceManifest?.entityIndex[discussion.subject]?await guideEntity(discussion.subject).catch(()=>null):entity;
  await change(s=>{
    if(!current||submitted!==context||ui('question').value.trim()!==question||conversation!==s.dialogue||contextOf(position())!==context||id!==focusCard()||caseId!==byId('case')?.value||token!==s.guidancePending?.token){
      notice('تغيّر الموضع أو السؤال. راجع سؤالك هنا قبل الإرسال.');return;
    }
    const anchored=goalReply||navigationReply||routeReply||localAnswer(s,normalized,card,entity,check,question);
    if(goalReply||navigationReply){s.guidancePending=null;s.guidanceResult=null;trainingOpen=false;}
    const priorSubject=previous?.subject&&previous.subject!==id&&discussion?.subject===previous.subject;
    const crossTopic=(discussion?.explicit||priorSubject)&&discussion.subject!==id&&!anchored?.next&&!anchored?.transient&&!anchored?.claims&&!anchored?.practice&&(!trainingOpen||readerQuestion(normalized));
    const sourced=discussion?.sources&&!anchored?.next&&!anchored?.transient&&!anchored?.claims&&!anchored?.practice;
    const unresolved=readerQuestion(normalized)?{guided:true,referral:true,answer:'لم أجد في المعرفة المتاحة ما يسند جوابًا محددًا عن سؤالك. أي مفهوم أو حالة تقصد؟ ويمكنك نقل السؤال إلى المساعد بعد مراجعة مسودته.'}:null;
    const selected=(crossTopic||sourced?discussion:anchored)||discussion||unresolved||advise(s,question);
    const m=avoidRepeatedExplanation(selected,selected.subject===discussedCard?.id?discussedCard:card,selected.subject===discussedEntity?.id?discussedEntity:entity,s.messages,normalized,selected.subject===card?.id?related:[]);
    if(m.transient){
      s.pending=null;
      notice(m.answer);
      ui('question').value='';
      return;
    }
    if(m.readReport&&check&&m.claims?.[m.readReport]==='read'&&!skippedGuidance&&m.readReport===current.key){
      // No unsolicited exercise after a reading report.
      s.guidanceResult=null;s.guidancePending=null;
      trainingOpen=false; // Offer practice only; start it when the reader chooses.
    }
    ui('question').value='';
    s.pending=uid();
    s.messages.push({...m,q:question,id:s.pending,at:Date.now(),context,place:entity?.title||card?.title||label(current.key)});
    if(m.goal)s.goal=m.goal;
    if(m.popFrame)s.guidanceFrames?.pop();
    if(m.readReport)s.readReports={...s.readReports,[m.readReport]:Date.now()};
  });
  const reply=state.messages.at(-1);
  if(reply&&reply.id===state.pending&&reply.q===question&&state.dialogue===conversation){
    answerVoice(reply.answer,request);
    if(reply.navigation==='library'&&slot)openSourceLibrary();
    else if(reply.navigation)await guideFollow(reply.navigation,true);
  }
  ui('scroll').scrollTop=ui('scroll').scrollHeight;
  ui('question').focus({preventScroll:true});
};
function offerDraft(text){
  const opener=byId('tp-ask')||byId('ai-fab');
  if(!opener||!window.WQ){notice('انتظر اكتمال تحميل المساعد ثم حاول مجددًا.');return}
  const field=byId(window.WQ.live?'ai-q':'wq-q');
  if(!field)return;
  if(field.value&&field.value!==text&&!confirm('هل تستبدل مسودة سؤال المساعد بالسؤال المنقول؟'))return;
  if(!byId('ai').classList.contains('on'))opener.click();
  if(field.id==='wq-q'&&byId('wq-local').hidden)byId('wq-search-toggle').click();
  field.value=text;
  field.dispatchEvent(new Event('input',{bubbles:true}));
  field.focus();
}
async function handoff(q){
  const context=[goals[state.goal],current&&label(current.key)].filter(Boolean).join('، ');
  const related=state.messages.filter(m=>m.subject&&m.q===q).at(-1);
  const subject=related?.subject&&(guidanceManifest?.cardIndex[related.subject]||guidanceManifest?.entityIndex[related.subject]);
  const draft=prompt('راجع ما سينتقل إلى مسودة المساعد. يمكنك حذف السياق أو إلغاء النقل. الإرسال قرار منفصل.',
    q+(context?' — سياق القراءة: '+context+'.':'')+(subject?' الموضوع الذي نناقشه: '+subject.title+'.':'')+' أرجو توضيح الإجابة بشاهد واقتراح خطوة أراجعها مع رفيق القراءة.');
  if(!draft?.trim())return;
  if(byId('ai')){offerDraft(draft.trim());return}
  if(!tab&&!saved){notice('للانتقال بالسؤال إلى الوثيقة، اختر حفظ الرحلة في التبويب من «رحلتي».');return}
  try{
    if(current){
      const frame={key:current.key,point:framePoint(),goal:state.goal,dialogue:state.dialogue};
      await change(s=>{s.guidanceFrames=[...(s.guidanceFrames||[]),frame]});
    }
    sessionStorage.setItem(draftKey,JSON.stringify({id:state.id,text:draft.trim()}));
    location.href=rootPath('index.html#'+(state.readingPath==='full'?'full':state.readingPath==='short'?'short':'sec-i41'));
  }catch{notice('تعذّر نقل المسودة. يمكنك نسخ السؤال يدويًا.')}
}
function discardSummary(){
  ui('summary').value='';ui('review').hidden=true;
}
ui('decline').onclick=()=>{discardSummary();ui('question').focus()};
ui('accept').onclick=async()=>{
  const text=ui('summary').value.trim();
  if(!text)return;
  paused=false;
  discardSummary();
  const subject=topics.find(([pattern])=>pattern.test(normalize(text)))?.[1];
  const guidance=advise(state,subject?'افتح '+label(subject):'');
  const answer='دوّنت خلاصتك. '+(subject?'قارنها بما ورد في «'+label(subject)+'». ':'')+guidance.answer;
  await change(s=>{
    s.pending=uid();
    s.messages.push({id:s.pending,at:Date.now(),summary:true,context:contextOf(current),q:text,answer,next:guidance.next});
  });
  ui('scroll').scrollTop=ui('scroll').scrollHeight;
  narrate(answer);
};
document.addEventListener('wq-review-summary',event=>{
  if(typeof event.detail!=='string'||!event.detail.trim())return;
  if(ui('summary').value&&!confirm('هل تستبدل الخلاصة التي تراجعها؟'))return;
  toggle(true);
  ui('summary').value=event.detail.slice(0,800);
  ui('review').hidden=false;
  ui('scroll').scrollTop=0;ui('summary').focus({preventScroll:true});
});
function receiveDraft(){
  try{
    const draft=JSON.parse(sessionStorage.getItem(draftKey));
    sessionStorage.removeItem(draftKey);
    if((tab||saved)&&draft?.id===state.id)offerDraft(draft.text);
  }catch{}
}
if(slot){
  if(window.WQ?.assistantReady)receiveDraft();
  else document.addEventListener('wq-assistant-ready',receiveDraft,{once:true});
}

// Keep the mute preference separate from reading data, including page-only journeys.
let eliaaWorker=null,eliaaContext=null,eliaaSource=null,eliaaQueue=[],eliaaReplay=null,eliaaBusy=false;
const muteKey=storeKey+'.muted';
let voiceMode=true;

let mic, speech, playing, stationVoiceTimer, micTimer, voiceRequest=0;
function preference(key){
  try{return localStorage.getItem(key)}catch{return null}
}
function setMode(on){
  voiceMode=on;
  ui('enable').setAttribute('aria-pressed',String(on));
  ui('enable').textContent=on?'كتم الصوت':'شغّل الصوت';
  if(!on){
    stopVoice();
  }
}
function stopVoice(){
  ++voiceRequest;
  ++stationEpoch;autoPlace='';pendingAudio='';
  stopEliaa();
  clearTimeout(micTimer);
  clearTimeout(stationVoiceTimer);
  const old=mic;
  mic=null;
  try{old?.abort()}catch{}
  if(old)notice('');
  ui('voice').setAttribute('aria-pressed','false');
  if(speech){
    speech.pause();
    speech=null;
  }
  ui('stop').hidden=true;
  if(playing)playing.textContent=playing===ui('sample')?'استمع إلى العينة':playing.dataset.eliaa?'استمع إلى الرد':'استمع إلى توجيه قصير';
  playing=null;
}
function activePage(){
  return !document.hidden && document.hasFocus() && !ui('panel').hidden;
}
window.addEventListener('blur',()=>{
  // Native consent dialogs can deliver a delayed blur after focus has returned.
  if(!mic){if(!document.hasFocus())stopVoice();return}
  const recording=mic;
  setTimeout(()=>{
    if(mic===recording && !document.hasFocus()){stopVoice();notice('')}
  },100);
});
window.addEventListener('storage',e=>{
  if(e.key===muteKey || e.key===null)setMode(preference(muteKey)!=='1');
});
ui('voice').onclick=async()=>{
  if(mic){stopVoice();notice('');return}
  stopVoice();
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Recognition){notice('الإملاء غير متاح. اكتب سؤالك هنا.');return}
  const request=voiceRequest;
  let local=false;
  // Use only an already installed language pack; never download or switch to
  // network recognition silently. This capability is not universal on mobile.
  if(typeof Recognition.available==='function'){
    try{local=await Recognition.available({langs:['ar-SY'],processLocally:true})==='available'}catch{}
  }
  if(request!==voiceRequest||!activePage())return;
  if(!confirm(local?'سيحوّل المتصفح صوتك إلى نص على هذا الجهاز. راجع النص قبل إرساله. هل تبدأ؟':'الإملاء المحلي غير متاح هنا. قد يرسل المتصفح صوتك لخدمة خارجية لتحويله إلى نص. لا يحتفظ الرفيق بتسجيل. راجع النص قبل إرساله. هل تبدأ الإملاء الخارجي؟') || !activePage())return;
  try{
    const recording=mic=new Recognition();
    if(local)recording.processLocally=true;
    recording.lang='ar-SY';
    recording.interimResults=false;
    recording.continuous=false;
    recording.onresult=e=>{
      if(mic!==recording||!activePage())return;
      const transcript=e.results?.[0]?.[0]?.transcript;
      if(typeof transcript!=='string')return;
      ui('question').value=transcript.slice(0,800);
      ui('question').focus();stopVoice();notice('');
    };
    recording.onend=()=>{if(mic===recording){stopVoice();notice('')}};
    recording.onerror=()=>{
      if(mic!==recording)return;
      stopVoice();notice('تعذّر الإملاء. يمكنك كتابة السؤال.');
    };
    recording.start();
    micTimer=setTimeout(()=>{if(mic===recording){stopVoice();notice('توقف الإملاء. يمكنك مراجعة النص أو المحاولة مجددًا.')}},30000);
    ui('voice').setAttribute('aria-pressed','true');
    notice(local?'أستمع على جهازك… اضغط الميكروفون للإيقاف.':'أستمع عبر خدمة المتصفح… اضغط الميكروفون للإيقاف.');
  }catch{stopVoice();notice('تعذّر الإملاء. يمكنك كتابة السؤال.')}
};
// Only fixed, reviewed cue IDs can reach the same-origin audio directory.
const spokenSteps={
  '#idea':'idea','#full':'full','#short':'short','#sec-12':'bundles','#sec-13':'roles',
  'explore.html':'explore','annex/':'annex','observatory/':'monitor','#decision':'decision',
  'references/':'references','#wq-kb-fab':'sources','national-readiness/lab.html':'lab'
};
function voiceReply(m){
  if(m.guided){
    if(['review','clarify','assistant','back','summary','continue'].includes(m.cue))return m.cue;
    if(m.sources)return 'sources';
    if(m.next&&Object.hasOwn(spokenSteps,m.next))return spokenSteps[m.next];
    if(m.next||m.readReport||m.claims&&Object.keys(m.claims).length)return 'continue';
    return null; // A recording is never represented as the dynamic answer.
  }
  if(m.referral||m.answer.startsWith('أستطيع توجيه'))return 'assistant';
  if(m.summary)return 'summary';
  if(m.answer.startsWith('هل تخبرني'))return 'clarify';
  if(m.answer.startsWith('لنعد')||m.answer.startsWith('آخر موضع'))return 'back';
  if(m.answer.startsWith('لنراجع'))return 'review';
  return Object.hasOwn(spokenSteps,m.next)?spokenSteps[m.next]:'continue';
}
const consentKey=storeKey+'.eliaa-consent';
const localOptKey=storeKey+'.eliaa-local-optin';
let consent='',localOptIn=false,lastHeard='',pendingAudio='',autoPlace='',insightPlace='',stationEpoch=0;
let eliaaZeroAbort=null,eliaaZeroNodes=[],eliaaZeroManifest=null,eliaaZeroManifestPromise=null,eliaaZeroLastKeys=null,eliaaZeroLastNote='',eliaaZeroSynth=null;
let lastCoreText='';
try{consent=sessionStorage.getItem(consentKey)||''}catch{}
try{localOptIn=localStorage.getItem(localOptKey)==='1'}catch{}
if(ui('local-eliaa'))ui('local-eliaa').checked=localOptIn;
function authorize(retry=false){
  // Eliaa-Zero streams tiny real-Eliaa clips with zero model download.
  // Never show the legacy 344 MiB download dialog unless the user opted in.
  if(!localOptIn)return true;
  if(consent==='yes')return true;
  if(consent==='no'&&!retry)return false;
  consent=confirm('فعّلت محرك Eliaa المحلي للجمل الحرة. يحتاج إلى تنزيل نحو 344 MiB مرة واحدة على جهازك دون إرسال النص. هل تتابع؟')?'yes':'no';
  try{sessionStorage.setItem(consentKey,consent)}catch{}
  if(consent==='no')notice('تستمر القراءة نصيًا. يمكنك متابعة استعمال Eliaa-Zero دون تنزيل نموذج.');
  return consent==='yes';
}
function narrate(text,core=''){
  if(text&&voiceMode&&activePage())speakEliaa(text,null,'',core);
}
function focusCard(){
  if(!guidanceManifest)return null;
  if(route==='map.html'&&byId('modal')?.hidden===false){
    const titles=byId('mtitle')?.textContent.split(' · ').map(t=>t.trim());
    const id=Object.keys(guidanceManifest.cardIndex).find(k=>k.startsWith('exp.')&&titles?.includes(guidanceManifest.cardIndex[k].title));
    if(id)return id;
  }
  if(route==='national-readiness/institutional.html'&&byId('f-index')?.getClientRects().length&&(!current?.detail||byId('select')?.contains(lastDetail))){
    const cell='cell.'+byId('f-index').value;
    if(guidanceManifest.cardIndex[cell])return cell;
  }
  return guideCardId();
}
let sourceCard;
function readingFocus(){
  const id=focusCard(),entity=guideEntityId();
  const block=slot&&!current?.viewTab&&current?.block;
  const source=current?.key==='#wq-kb-fab'&&sourceCard?.isConnected?sourceCard:null;
  const record=source&&[source.dataset.section,source.dataset.kind,source.dataset.recordIndex];
  return {id,entity,block,source,key:JSON.stringify([id,entity,block,state.goal,record])};
}
// Persist only public guide identifiers for this journey. Prose stays in memory.
const explained=new Set(),recentIdeas=[];
function historyKey(){return storeKey+'.ideas.'+state.id}
function rememberPlace(key){
  explained.add(key);
  if((tab||saved)&&!temporary)try{sessionStorage.setItem(historyKey(),JSON.stringify([...explained].slice(-100)))}catch{}
}
function overlaps(text,other){
  const words=new Set(questionWords(text)),prior=new Set(questionWords(other));
  return [...words].filter(w=>prior.has(w)).length>=.66*Math.max(1,Math.min(words.size,prior.size));
}
async function insightFor({id,entity,block,source}){
  const [card,item]=await Promise.all([guideCard(id),guideEntity(entity)]);
  if(!card)return;
  const node=block&&document.querySelector('[data-reading-key="'+CSS.escape(block)+'"]');
  const passage=node&&!node.matches('.sec-open,.h2')&&!node.querySelector('button,a,nav,input')?
    node.innerText.trim().split('\n').filter(line=>!line.includes('داخل هذا القسم')).join('\n'):'';
  const subject=item||card;
  const explanation=/^sec-\d+$/.test(id)?repair(subject):subject.repair||subject.brief;
  const choices=[subject.condition,subject.evidence,subject.action,explanation,subject.brief,subject.criterion];
  if(source){
    const section=await guideCard('sec-'+source.dataset.section);
    if(section)choices.unshift(section.criterion||section.brief);
  }
  const favored={decide:subject.condition,apply:subject.action,research:subject.evidence,learn:subject.brief}[state.goal];
  const seen=recentIdeas.concat(state.messages.slice(-4).map(m=>m.answer));
  const terms=new Set(questionWords(passage));
  const rank=text=>questionWords(text).filter(w=>terms.has(w)).length+(text===favored?3:0);
  const ideas=choices.filter(v=>typeof v==='string'&&v.trim()).map(v=>v.replace(/^جرّب هذه القراءة\. /,''))
    .filter(v=>!seen.some(old=>overlaps(v,old))).sort((a,b)=>rank(b)-rank(a));
  const idea=ideas[0];
  if(!idea)return;
  const anchor=passage.split(/[.؟!\n]/).find(s=>s.length>=24&&s.length<110&&!overlaps(s,idea));
  const title=source?.querySelector('.wq-kb-cardtitle')?.textContent||subject.title||card.title;
  const text=(source?'عند مراجعة «'+title+'»، من المفيد فحص الفكرة في سياق القسم. ':anchor?'عند عبارة «'+anchor.trim()+'»، ':'في «'+title+'»، ')+idea;
  return {text,idea};
}
function scheduleStationVoice(){
  clearTimeout(stationVoiceTimer);
  ++stationEpoch;
  if(!current||ui('panel').hidden)return;
  const focus=readingFocus();
  if(autoPlace&&autoPlace!==focus.key)stopVoice();
  if(insightPlace!==focus.key)ui('insight').hidden=true;
  const epoch=stationEpoch;
  const ready=()=>epoch===stationEpoch&&activePage()&&!restoring&&!mic&&!speech&&!eliaaSource&&!eliaaBusy&&
    !ui('question').value.trim()&&readingFocus().key===focus.key;
  stationVoiceTimer=setTimeout(async()=>{
    await guidanceReady;
    if(!focus.id&&focusCard()){scheduleStationVoice();return}
    if(!ready()||!focus.id)return;
    if((tab||saved)&&!temporary&&!explained.size)try{for(const key of JSON.parse(sessionStorage.getItem(historyKey())||'[]'))explained.add(key)}catch{}
    if(explained.has(focus.key))return;
    const insight=await insightFor(focus).catch(()=>null);
    if(!insight||!ready())return;
    rememberPlace(focus.key);
    recentIdeas.push(insight.idea);
    if(recentIdeas.length>12)recentIdeas.shift();
    insightPlace=focus.key;
    ui('insight').textContent=insight.text;
    ui('insight').dataset.core=insight.idea||'';
    ui('insight').hidden=false;
    const scroll=ui('scroll');
    if(scroll.scrollTop&&ui('insight').getBoundingClientRect().bottom<scroll.getBoundingClientRect().top)
      scroll.scrollTop+=ui('insight').getBoundingClientRect().top-scroll.getBoundingClientRect().top;
    if(voiceMode&&activePage())speakEliaa(insight.text,null,focus.key,insight.idea||'');
  },1400);
}
function answerVoice(answer,request){
  if(request!==voiceRequest)return;
  rememberPlace(readingFocus().key);
  ui('insight').hidden=true;
  narrate(answer);
}
// Bound the PCM allocation to one engine request, including exceptionally long replies.
function* voiceParts(text){
  while(text.length>1600){
    const prefix=text.slice(0,1600);
    let cut=prefix.search(/[.؟!\n](?=[^.!؟\n]*$)/)+1;
    if(cut<800)cut=prefix.lastIndexOf(' ')+1;
    if(!cut)cut=/[\uD800-\uDBFF]$/.test(prefix)?1599:1600;
    yield text.slice(0,cut);
    text=text.slice(cut);
  }
  if(text.trim())yield text;
}
function speak(cue,control){
  if(!voiceMode){notice('الصوت مكتوم. شغّله للاستماع.');return}
  if(!['choice','idea','full','short','bundles','roles','explore','annex','monitor','decision','references','sources','lab','assistant','summary','clarify','back','review','continue'].includes(cue))return;
  if(speech&&control&&playing===control){stopVoice();return}
  stopVoice();
  const clip=new Audio();
  const audioPath='assets/site/reading-audio/'+cue;
  clip.src=new URL(audioPath+(clip.canPlayType('audio/flac')?'.flac':'.mp3'),base).href;
  clip.playbackRate=Number(ui('rate').value);
  speech=clip;
  playing=control;
  if(control)control.textContent='إيقاف';
  ui('stop').hidden=false;
  clip.onended=()=>{if(speech===clip)stopVoice()};
  clip.play().catch(error=>{
    if(speech!==clip)return;
    stopVoice();
    notice(error.name==='NotAllowedError'?'اضغط على التوجيه مجددًا لتشغيل التسجيل.':'تعذّر تشغيل التسجيل. يمكنك متابعة القراءة نصيًا.');
  });
}
// Eliaa-Zero v1: Zero-download real Eliaa voice streaming with deterministic Arabic
// normalization, gapless Web Audio scheduling, persistent Cache Storage, adaptive
// next-station prefetch, and honest tiered fallbacks. Zero text leaves the device.
const ezRoot=new URL('assets/site/eliaa-zero/',base);
const ezCacheName='wathiqa-eliaa-zero-v1';
const ezDigits={'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9'};
const ezOnes=['','واحد','اثنين','تلاتة','أربعة','خمسة','ستة','سبعة','تمانية','تسعة'];
const ezTeens=['عشرة','إحدعش','اتنعش','تلتعش','أربعتعش','خمستعش','ستعش','سبعتعش','تمنتعش','تسعتعش'];
const ezTens=['','عشرة','عشرين','تلاتين','أربعين','خمسين','ستين','سبعين','تمانين','تسعين'];
const ezHundreds=['','مية','ميتين','تلتمية','أربعمية','خمسمية','ستمية','سبعمية','تمنمية','تسعمية'];
const ezCodes={'س':'سين','ص':'صفحة','ف':'فاء','ب':'باء','ت':'تاء','ش':'شين','خ':'خاء','غ':'غين','د':'دال','ج':'جيم','ع':'عين','ن':'نون','م':'ميم','أ':'ألف','ا':'ألف','و':'واو','ل':'لام','ر':'راء'};
const ezLatin={'X-tee':'إكس تي','PR':'طلب','PDF':'بي دي إف','JSON':'جيسون','API':'إيه بي آي','CPU':'المعالج','GPU':'كرت الشاشة','MiB':'ميجابايت','MB':'ميجابايت','KB':'كيلوبايت','Eliaa':'إيليا','Sofelia':'صوفيليا','Wathiqa':'الوثيقة'};
function ezUnder1000(n){
  if(n===0)return 'صفر';
  const out=[],h=Math.floor(n/100),r=n%100;
  if(h)out.push(ezHundreds[h]);
  if(r>=10&&r<=19)out.push(ezTeens[r-10]);
  else{const o=r%10,t=Math.floor(r/10);if(o)out.push(ezOnes[o]);if(t)out.push(ezTens[t]);}
  return out.join(' و');
}
function ezNum(raw){
  const s=String(raw??'').replace(/[٠-٩]/g,c=>ezDigits[c]).replaceAll(',','').trim();
  if(!/^\d+$/.test(s))return raw;
  const n=Number(s);
  if(!Number.isSafeInteger(n)||n>999999999)return s.split('').map(d=>ezUnder1000(Number(d))).join(' ');
  if(n===0)return 'صفر';
  if(n<1000)return ezUnder1000(n);
  const p=[],m=Math.floor(n/1000000),k=Math.floor((n%1000000)/1000),r=n%1000;
  if(m)p.push(m===1?'مليون':m===2?'مليونين':`${ezUnder1000(m)} ${m<=10?'ملايين':'مليون'}`);
  if(k)p.push(k===1?'ألف':k===2?'ألفين':`${ezUnder1000(k)} ${k<=10?'آلاف':'ألف'}`);
  if(r)p.push(ezUnder1000(r));
  return p.join(' و');
}
function ezNormalize(input){
  if(typeof input!=='string')return '';
  let t=input.normalize('NFC').replace(/[٠-٩]/g,c=>ezDigits[c]);
  t=t.replace(/[«»""„‟•·]+/g,' ').replace(/\s*[—–]\s*/g,'، ');
  t=t.replace(/((?:و|ف|ب|ل|ك)?(?:ال)?محرّ?ك\s+)E0?(\d+)\b/gi,(_,pre,d)=>`${pre}${ezNum(d)}`);
  t=t.replace(/\bE0?(\d+)\b/g,(_,d)=>`المحرّك ${ezNum(d)}`);
  t=t.replace(/((?:و|ف|ب|ل|ك)?(?:ال)?حال[ةه]\s+)C0?(\d+)\b/gi,(_,pre,d)=>`${pre}${ezNum(d)}`);
  t=t.replace(/\bC0?(\d+)\b/g,(_,d)=>`الحالة ${ezNum(d)}`);
  t=t.replace(/((?:و|ف|ب|ل|ك)?(?:ال)?جسر\s+)B(\d+)\b/gi,(_,pre,d)=>`${pre}${ezNum(d)}`);
  t=t.replace(/\bB(\d+)\b/g,(_,d)=>`الجسر ${ezNum(d)}`);
  t=t.replace(/((?:و|ف|ب|ل|ك)?(?:ال)?طلب\s+)PR(\d+)\b/gi,(_,pre,d)=>`${pre}${ezNum(d)}`);
  t=t.replace(/\bPR(\d+)\b/gi,(_,d)=>`الطلب ${ezNum(d)}`);
  for(const [k,v] of Object.entries(ezLatin))t=t.replace(new RegExp(`\\b${k.replace('-','\\-')}\\b`,'g'),v);
  t=t.replace(/((?:و|ف|ب|ل|ك)?(?:ال)?قسم\s+)س(\d+)(?=$|[\s)،؛:.,!?؟])/gu,(_,pre,d)=>`${pre}${ezNum(d)}`);
  t=t.replace(/(^|[\s(،؛:.,!?؟])(و)?س(\d+)(?=$|[\s)،؛:.,!?؟])/gu,(_,pre,wa,d)=>`${pre}${wa?'و':''}القسم ${ezNum(d)}`);
  t=t.replace(/((?:و|ف|ب|ل|ك)?(?:ال)?صفح[ةه]\s+)ص(\d+)(?=$|[\s)،؛:.,!?؟])/gu,(_,pre,d)=>`${pre}${ezNum(d)}`);
  t=t.replace(/(^|[\s(،؛:.,!?؟])(و)?ص(\d+)(?=$|[\s)،؛:.,!?؟])/gu,(_,pre,wa,d)=>`${pre}${wa?'و':''}صفحة ${ezNum(d)}`);
  t=t.replace(/(^|[\s(،؛:.,!?؟])(و)?([أابجدسشفغخنتمعلور])(\d+)(?=$|[\s)،؛:.,!?؟])/gu,(_,pre,wa,ch,d)=>`${pre}${wa?'و':''}${ezCodes[ch]||ch} ${ezNum(d)}`);
  t=t.replace(/(\d+)\s*[-–/]\s*(\d+)/g,(_,a,b)=>`${ezNum(a)} إلى ${ezNum(b)}`);
  t=t.replace(/(\d+(?:\.\d+)?)\s*%/g,(_,n)=>{if(n.includes('.')){const [w,f]=n.split('.');return `${ezNum(w)} فاصلة ${ezNum(f)} بالمية`;}return `${ezNum(n)} بالمية`;});
  t=t.replace(/(\d+)\.(\d+)/g,(_,w,f)=>`${ezNum(w)} فاصلة ${ezNum(f)}`);
  t=t.replace(/\b\d+\b/g,d=>ezNum(d));
  return t.replace(/\s+/g,' ').replace(/\s+([،؛:.,!?؟])/g,'$1').trim();
}
function ezSplitUnits(text){
  const cleaned=String(text??'').replace(/\s+/g,' ').trim();
  if(!cleaned)return [];
  const sentences=cleaned.split(/(?<=[.!?؟!])\s+/u).map(s=>s.trim()).filter(Boolean);
  const out=[];
  for(const s of sentences){
    if(s.length<=150){out.push(s);continue;}
    const clauses=s.split(/(?<=[،؛;:])\s+/u).map(c=>c.trim()).filter(Boolean);
    let buf='';
    for(const c of clauses){
      if(buf&&buf.length+1+c.length>150){out.push(buf);buf=c;}
      else buf=buf?`${buf} ${c}`:c;
    }
    if(buf)out.push(buf);
  }
  return out;
}
async function ezKey(text){
  const norm=ezNormalize(text);
  const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(norm));
  const arr=new Uint8Array(buf);
  let hex='';for(let i=0;i<8;i++)hex+=arr[i].toString(16).padStart(2,'0');
  return {key:hex,norm};
}
function ezLoadManifest(){
  if(eliaaZeroManifest)return Promise.resolve(eliaaZeroManifest);
  if(!eliaaZeroManifestPromise){
    eliaaZeroManifestPromise=fetch(new URL('manifest.json',ezRoot),{credentials:'same-origin'})
      .then(r=>{if(!r.ok)throw Error('manifest');return r.json();})
      .then(m=>{if(m?.version===1&&m?.clips){eliaaZeroManifest=m;return m;}throw Error('manifest-v');})
      .catch(()=>{eliaaZeroManifestPromise=null;return null;});
  }
  return eliaaZeroManifestPromise;
}
async function ezFetchBytes(key,signal,priority='auto'){
  const url=new URL(`audio/${key}.mp3`,ezRoot).href;
  let cache=null;
  try{if('caches' in window)cache=await caches.open(ezCacheName);}catch{}
  if(cache){
    try{const hit=await cache.match(url);if(hit)return await hit.arrayBuffer();}catch{}
  }
  const resp=await fetch(url,{credentials:'same-origin',signal,priority});
  if(!resp.ok)throw Error('clip-http');
  const data=await resp.arrayBuffer();
  if(cache&&data.byteLength>0){
    try{await cache.put(url,new Response(data.slice(0),{headers:{'content-type':'audio/mpeg'}}));}catch{}
  }
  return data;
}
async function ezResolveKeys(text,core,manifest){
  const clips=manifest?.clips||{};
  const matchAll=async src=>{
    const parts=ezSplitUnits(src);
    if(!parts.length)return {all:[],matched:[],partial:false};
    const keys=[];let missed=false;
    for(const p of parts){
      const {key}=await ezKey(p);
      if(Object.hasOwn(clips,key))keys.push(key);
      else missed=true;
    }
    return {all:keys,matched:keys,partial:missed&&keys.length>0};
  };
  const full=await matchAll(text);
  if(full.all.length&&!full.partial)return {keys:full.all,note:'يقرأ بصوت Eliaa…'};
  if(core&&core.trim()&&core.trim()!==text.trim()){
    const cm=await matchAll(core);
    if(cm.all.length&&!cm.partial)return {keys:cm.all,note:'يقرأ بصوت Eliaa · خلاصة الشرح دون الاقتباس النصي…'};
  }
  // Strip common dynamic insight quote prefix ("عند عبارة «...»، ") or title prefix ("في «...»، ")
  const stripped=String(text||'').replace(/^(?:عند عبارة|في|عند مراجعة)\s*«[^»]+»،\s*(?:من المفيد فحص الفكرة في سياق القسم\.\s*)?/u,'').trim();
  if(stripped&&stripped!==text.trim()){
    const sm=await matchAll(stripped);
    if(sm.all.length&&!sm.partial)return {keys:sm.all,note:'يقرأ بصوت Eliaa · خلاصة الشرح دون الاقتباس النصي…'};
  }
  if(full.all.length)return {keys:full.all,note:'يقرأ بصوت Eliaa · المقاطع المتاحة من الرد…'};
  return {keys:[],note:''};
}
function ezPrefetchNextCard(){
  if(!voiceMode||!activePage()||!eliaaZeroManifest||!guidanceManifest)return;
  try{
    const id=focusCard(),nextId=id&&guidanceManifest.cardIndex[id]?.next;
    if(!nextId)return;
    guideCard(nextId).then(async card=>{
      if(!card||!voiceMode||!activePage())return;
      const sampleText=card.repair||card.brief||'';
      const first=ezSplitUnits(sampleText)[0];
      if(!first)return;
      const {key}=await ezKey(first);
      if(Object.hasOwn(eliaaZeroManifest.clips,key))ezFetchBytes(key,undefined,'low').catch(()=>{});
    }).catch(()=>{});
  }catch{}
}
function ezSetMediaSession(){
  try{
    if('mediaSession' in navigator&&typeof MediaMetadata==='function'){
      navigator.mediaSession.metadata=new MediaMetadata({title:'رفيق القراءة · الوثيقة الجامعة',artist:'صوت Eliaa'});
      navigator.mediaSession.setActionHandler('pause',()=>stopVoice());
      navigator.mediaSession.setActionHandler('stop',()=>stopVoice());
    }
  }catch{}
}
function ezPickLocalVoice(){
  try{
    if(!('speechSynthesis' in window))return null;
    const vs=window.speechSynthesis.getVoices()||[];
    return vs.find(v=>v.localService===true&&/^ar\b/i.test(v.lang||''))||null;
  }catch{return null;}
}
function ezSpeakLocalFallback(text,rate,tag,control,place){
  const v=ezPickLocalVoice();
  if(!v)return false;
  try{
    window.speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(ezNormalize(text));
    u.voice=v;u.lang=v.lang||'ar';u.rate=Math.max(0.7,Math.min(1.3,rate));
    eliaaZeroSynth=u;eliaaBusy=false;
    playing=control;if(control)control.textContent='إيقاف الصوت';ui('stop').hidden=false;
    u.onend=()=>{if(tag===voiceRequest&&eliaaZeroSynth===u)stopVoice();};
    u.onerror=()=>{if(tag===voiceRequest&&eliaaZeroSynth===u){stopVoice();notice('تعذّر صوت الجهاز المحلي. يمكنك متابعة القراءة نصيًا.');}};
    window.speechSynthesis.speak(u);
    lastHeard=text;autoPlace=place;
    notice('يقرأ بصوت الجهاز المحلي (ليس Eliaa)…');
    return true;
  }catch{return false;}
}
function stopEliaa(){
 if(eliaaZeroAbort){try{eliaaZeroAbort.abort()}catch{}eliaaZeroAbort=null;}
 for(const n of eliaaZeroNodes){try{n.onended=null;n.stop()}catch{}}
 eliaaZeroNodes=[];
 if(eliaaZeroSynth){eliaaZeroSynth=null;try{window.speechSynthesis?.cancel()}catch{}}
 if(eliaaBusy||eliaaSource)notice('');
 if(eliaaBusy){eliaaWorker?.terminate();eliaaWorker=null}
 eliaaBusy=false;eliaaQueue=[];
 if(eliaaSource){eliaaSource.onended=null;try{eliaaSource.stop()}catch{}eliaaSource=null}
 if(eliaaContext){const ctx=eliaaContext;eliaaContext=null;ctx.close().catch(()=>{})}
}
function speakLocalWasmEliaa(text,control,place,tag,rate){
 if(!authorize(true))return;
 if(!window.Worker||!window.AudioContext||!crypto.subtle){notice('الصوت غير متاح على هذا الجهاز. يمكنك متابعة القراءة نصيًا.');return}
 const parts=voiceParts(text);let part=parts.next().value;
 playing=control;if(control)control.textContent='إيقاف الصوت';ui('stop').hidden=false;
 eliaaBusy=true;eliaaQueue=[];
 notice('يجهّز صوت Eliaa المحلي على جهازك…');
 const fail=()=>{if(tag!==voiceRequest)return;stopVoice();notice('تعذّر الصوت المحلي على هذا الجهاز. يمكنك متابعة القراءة نصيًا.')};
 function play(audio){
  const src=eliaaContext.createBufferSource();
  eliaaSource=src;src.buffer=audio;src.playbackRate.value=Number(ui('rate').value)/rate;src.connect(eliaaContext.destination);
  src.onended=()=>{
    if(tag!==voiceRequest||eliaaSource!==src)return;
    const next=parts.next();if(next.done){stopVoice();return}
    part=next.value;expected=0;eliaaSource=null;eliaaBusy=true;notice('يحضّر رفيق القراءة بقية الرد…');
    try{eliaaWorker.postMessage({type:'speak',text:part,rate})}catch{fail()}
  };
  src.start();lastHeard=text;notice('يقرأ رفيق القراءة الرد…');
 }
 let expected=0;
 function receive(data){
  if(!Number.isInteger(data.total)||data.total<1||data.index!==eliaaQueue.length||(expected&&expected!==data.total)||data.index>=data.total)throw Error('segment order');
  expected=data.total;const samples=new Float32Array(data.samples);if(!samples.length||!samples.every(Number.isFinite))throw Error('empty audio');eliaaQueue.push(samples);
 }
 function complete(){
  if(!expected||expected!==eliaaQueue.length)throw Error('incomplete audio');
  const length=eliaaQueue.reduce((s,a)=>s+a.length,0),audio=eliaaContext.createBuffer(1,length,24000);
  let offset=0;for(const s of eliaaQueue){audio.copyToChannel(s,0,offset);offset+=s.length;}
  eliaaQueue=[];eliaaBusy=false;eliaaReplay={text:part,rate,audio};play(audio);
 }
 try{
  eliaaContext=new AudioContext();
  const blocked=()=>{if(tag!==voiceRequest)return;stopVoice();pendingAudio=text;autoPlace=place;notice('يتطلب المتصفح تفاعلًا. اضغط «استمع مجددًا» لسماع النص.');};
  const timeout=setTimeout(blocked,2500);
  eliaaContext.resume().then(()=>{
   clearTimeout(timeout);if(tag!==voiceRequest)return;
   if(eliaaReplay?.text===text&&eliaaReplay.rate===rate){eliaaBusy=false;play(eliaaReplay.audio);return;}
   eliaaReplay=null;
   eliaaWorker=eliaaWorker||new Worker(new URL('assets/site/eliaa/eliaa-worker.mjs?v=phrases3',base),{type:'module'});
   eliaaWorker.onerror=fail;
   eliaaWorker.onmessage=({data})=>{
    if(tag!==voiceRequest)return;
    try{
     if(data.type==='status')notice(data.message);
     else if(data.type==='storage'&&!data.cached)notice('لم يسمح جهازك بحفظ النموذج محليًا.');
     else if(data.type==='generating'&&!eliaaSource)notice('يحضّر رفيق القراءة الرد كاملًا · '+(data.paired?'المقطعان '+(data.index+1)+' و'+(data.index+2):'المقطع '+(data.index+1))+' من '+data.total+'…');
     else if(data.type==='segment')receive(data);
     else if(data.type==='done')complete();
     else if(data.type==='error')fail();
    }catch{fail()}
   };
   eliaaWorker.postMessage({type:'speak',text:part,rate});
  },blocked).catch(fail);
 }catch{fail()}
}
const liveConsentKey=storeKey+'.eliaa-live-v1';
const ezDynCacheName='wathiqa-eliaa-dyn-v1';
const ezDynCacheMax=30;
let liveConsent='';
try{liveConsent=sessionStorage.getItem(liveConsentKey)||''}catch{}
function ezWarmEdge(){
  try{
    const ep=ezDynamicEndpoint();
    if(!ep||liveConsent!=='yes')return;
    fetch(ep+'/health',{method:'GET',credentials:'omit',cache:'no-store'}).catch(()=>{});
  }catch{}
}
function setLiveConsent(allowed){
  liveConsent=allowed?'yes':'no';
  ui('live-eliaa').checked=allowed;
  try{sessionStorage.setItem(liveConsentKey,liveConsent)}catch{}
  if(allowed)ezWarmEdge();
}
ui('live-eliaa').checked=liveConsent==='yes';
ui('live-eliaa').onchange=event=>{
  setLiveConsent(event.target.checked);
  if(liveConsent==='no')stopVoice();
};
function ezDynamicEndpoint(){
  return 'https://wathiqa-eliaa-edge-cache.dbyan5919.workers.dev';
}
function allowLiveSpeech(){
  if(!liveConsent)setLiveConsent(confirm('هل تسمح بإرسال نص الرد غير المسجّل إلى Cloudflare وRailway لنطقه بصوت Eliaa في هذا التبويب؟ قد يتضمن الرد تفاصيل من سؤالك. يمكنك سحب موافقتك من ضبط الصوت، وتبقى المقاطع الجاهزة والنص متاحين عند الرفض.'));
  return liveConsent==='yes';
}
async function ezDynCacheKey(text,rate){
  const norm=ezNormalize(text);
  const raw=new TextEncoder().encode(`${rate.toFixed(2)}|${norm}`);
  const hash=await crypto.subtle.digest('SHA-256',raw);
  const hex=[...new Uint8Array(hash)].map(b=>b.toString(16).padStart(2,'0')).join('');
  return `https://eliaa-dyn.local/v1/${hex}.json`;
}
async function ezDynCacheGet(text,rate){
  try{
    if(!('caches' in window)||!crypto?.subtle)return null;
    const cache=await caches.open(ezDynCacheName);
    const hit=await cache.match(await ezDynCacheKey(text,rate));
    if(!hit)return null;
    const chunks=await hit.json();
    return Array.isArray(chunks)&&chunks.length?chunks:null;
  }catch{return null;}
}
async function ezDynCachePut(text,rate,chunks){
  try{
    if(!('caches' in window)||!crypto?.subtle||!chunks?.length)return;
    const cache=await caches.open(ezDynCacheName);
    const key=await ezDynCacheKey(text,rate);
    await cache.put(key,new Response(JSON.stringify(chunks),{headers:{'Content-Type':'application/json'}}));
    const keys=await cache.keys();
    if(keys.length>ezDynCacheMax){
      for(let i=0;i<keys.length-ezDynCacheMax;i++)await cache.delete(keys[i]);
    }
  }catch{}
}
function ezDynamicProtocol(endpoint,manifest){
  const meta=document.querySelector('meta[name="eliaa-protocol"]')?.content?.trim().toLowerCase();
  if(meta==='gradio'||meta==='ndjson')return meta;
  const mp=String(manifest?.dynamicProtocol||'').trim().toLowerCase();
  if(mp==='gradio'||mp==='ndjson')return mp;
  try{
    const h=new URL(endpoint).hostname.toLowerCase();
    if(h.endsWith('.hf.space'))return 'gradio';
  }catch{}
  return 'ndjson';
}
function ezIsExternalEndpoint(endpoint){
  try{
    const h=new URL(endpoint).hostname.toLowerCase();
    return h!=='127.0.0.1'&&h!=='localhost';
  }catch{return true;}
}
function ezB64ToBytes(b64){
  const bin=atob(b64),out=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);
  return out.buffer;
}
function ezScheduleBuffer(ctx,buffer,nextStart,rate,onEnd){
  const src=ctx.createBufferSource();
  src.buffer=buffer;src.playbackRate.value=rate;
  const gain=ctx.createGain();
  const startAt=Math.max(nextStart,ctx.currentTime+0.01);
  const dur=buffer.duration/rate;
  const fade=Math.min(0.01,dur*0.25);
  gain.gain.setValueAtTime(0.0001,startAt);
  gain.gain.linearRampToValueAtTime(1,startAt+fade);
  gain.gain.setValueAtTime(1,Math.max(startAt+fade,startAt+dur-fade));
  gain.gain.linearRampToValueAtTime(0.0001,startAt+dur);
  src.connect(gain);gain.connect(ctx.destination);
  eliaaZeroNodes.push(src);
  if(onEnd)src.onended=onEnd;
  src.start(startAt);
  return startAt+dur+0.18;
}
async function ezStreamDynamic(endpoint,text,rate,ctx,abort,tag,control,place,manifest){
  const proto=ezDynamicProtocol(endpoint,manifest);
  const external=ezIsExternalEndpoint(endpoint);
  notice(external?'يولّد صوت Eliaa للرد الجديد عبر خدمة خارجية…':'يولّد صوت Eliaa للرد الجديد…');
  let nextStart=ctx.currentTime+0.02,started=0,expected=0,doneSeen=false,lastNode=null;
  const liveBuffers=[],savedChunks=[],seenIndices=new Set();
  const waitFinish=node=>{
    if(!node){stopVoice();return;}
    node.onended=()=>{
      if(tag!==voiceRequest)return;
      if(expected&&started<expected)notice('انتهى البث قبل اكتمال جميع المقاطع. يمكنك المتابعة نصيًا.');
      stopVoice();
      ezPrefetchNextCard();
    };
  };
  const handleMsg=async msg=>{
    if(!msg||typeof msg!=='object'||tag!==voiceRequest)return;
    if(msg.type==='meta'){expected=Number(msg.total)||0;return;}
    if(msg.type==='error')throw Error(msg.error||'dynamic-err');
    if(msg.type==='done'){
      doneSeen=true;
      const doneTotal=Number(msg.total)||0;
      if(doneTotal&&!expected)expected=doneTotal;
      if(expected&&started!==expected)throw Error('incomplete-stream');
      return;
    }
    if(msg.type==='chunk'&&msg.audio_b64){
      const cIdx=Number.isFinite(Number(msg.index))?Number(msg.index):started;
      if(seenIndices.has(cIdx))return;
      seenIndices.add(cIdx);
      if(Number(msg.total)&&!expected)expected=Number(msg.total);
      const raw=ezB64ToBytes(msg.audio_b64);
      const audio=await ctx.decodeAudioData(raw);
      if(tag!==voiceRequest)return;
      liveBuffers.push(audio);
      savedChunks.push({duration:Number(msg.duration)||audio.duration,audio_b64:msg.audio_b64});
      nextStart=ezScheduleBuffer(ctx,audio,nextStart,1);
      lastNode=eliaaZeroNodes[eliaaZeroNodes.length-1]||null;
      started++;
      if(started===1){
        eliaaBusy=false;
        ezSetMediaSession();
        lastHeard=text;
        notice(external?'يقرأ بصوت Eliaa (توليد مباشر — خدمة خارجية)…':'يقرأ بصوت Eliaa (توليد مباشر)…');
      }
    }
  };
  if(proto==='gradio'){
    const startResp=await fetch(endpoint+'/gradio_api/call/synthesize',{
      method:'POST',
      credentials:'omit',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({data:[text,rate]}),
      signal:abort.signal,
      cache:'no-store',
    });
    if(!startResp.ok)throw Error('gradio-start-http');
    const startedJson=await startResp.json();
    const eventId=String(startedJson?.event_id||'').trim();
    if(!eventId)throw Error('gradio-no-event-id');
    const sseResp=await fetch(endpoint+'/gradio_api/call/synthesize/'+encodeURIComponent(eventId),{
      method:'GET',
      credentials:'omit',
      headers:{Accept:'text/event-stream'},
      signal:abort.signal,
      cache:'no-store',
    });
    if(!sseResp.ok||!sseResp.body)throw Error('gradio-sse-http');
    const reader=sseResp.body.getReader();
    const decoder=new TextDecoder();
    let sseBuf='',curEvent='';
    const processEvent=async(evName,rawData)=>{
      if(!rawData||evName==='heartbeat')return;
      if(evName==='error'){
        const errMsg=typeof rawData==='string'?rawData:JSON.stringify(rawData);
        if(/quota|limit/i.test(errMsg))throw Error('zerogpu-quota');
        throw Error('gradio-err');
      }
      let parsed=null;
      try{parsed=JSON.parse(rawData);}catch{return;}
      const item=Array.isArray(parsed)?parsed[0]:parsed;
      const obj=typeof item==='string'?JSON.parse(item):item;
      if(obj&&typeof obj==='object')await handleMsg(obj);
    };
    const flushLines=async chunk=>{
      sseBuf+=chunk;
      let nl;
      while((nl=sseBuf.indexOf('\n'))>=0){
        const line=sseBuf.slice(0,nl).replace(/\r$/,'');sseBuf=sseBuf.slice(nl+1);
        if(line.startsWith('event:')){curEvent=line.slice(6).trim();}
        else if(line.startsWith('data:')){
          const dataStr=line.slice(5).trim();
          await processEvent(curEvent,dataStr);
        }else if(line===''){curEvent='';}
      }
    };
    while(true){
      const {value,done}=await reader.read();
      if(tag!==voiceRequest){try{reader.cancel()}catch{}return;}
      if(done)break;
      await flushLines(decoder.decode(value,{stream:true}));
    }
    const tail=decoder.decode();
    if(tail)await flushLines(tail+'\n');
  }else{
    for(const part of voiceParts(text)){
    if(tag!==voiceRequest||abort.signal.aborted||liveConsent!=='yes')return;
    let resp=null;
    for(let attempt=0;attempt<2;attempt++){
      resp=await fetch(endpoint+'/speech',{
        method:'POST',
        credentials:'omit',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({text:part,rate}),
        signal:abort.signal,
        cache:'no-store',
      });
      if(resp.status===503&&attempt===0&&tag===voiceRequest&&!abort.signal.aborted){
        const raSec=Number(resp.headers.get('Retry-After'));
        const waitMs=Math.min(4000,Math.max(1000,Number.isFinite(raSec)&&raSec>0?raSec*1000:1800));
        notice('خدمة Eliaa مشغولة أو تستيقظ الآن… سيعيد المحاولة تلقائيًا.');
        await new Promise(r=>{const tm=setTimeout(r,waitMs);abort.signal.addEventListener('abort',()=>{clearTimeout(tm);r();},{once:true});});
        if(tag!==voiceRequest||abort.signal.aborted||liveConsent!=='yes')return;
        continue;
      }
      break;
    }
    if(resp.status===429)throw Error('voice-quota');
    if(resp.status===503)throw Error('voice-busy');
    if(!resp.ok||!resp.body||!resp.headers.get('Content-Type')?.startsWith('application/x-ndjson'))throw Error('dynamic-http');
    const reader=resp.body.getReader();
    const decoder=new TextDecoder();
    let buf='';
    let count=0,total=0,ended=false;
    const handleLine=async line=>{
      if(!line.trim())return;
      const msg=JSON.parse(line);
      if(ended)throw Error('after-done');
      if(!total){
        if(msg.type!=='meta'||!Number.isInteger(msg.total)||msg.total<1||msg.total>80)throw Error('meta');
        total=msg.total;expected+=total;
      }else if(msg.type==='chunk'&&msg.total===total&&msg.index===count&&count<total&&msg.audio_b64){
        await handleMsg({...msg,index:started});count++;
      }else if(msg.type==='done'&&msg.total===total&&count===total)ended=true;
      else throw Error('segment-order');
    };
    while(true){
      const {value,done}=await reader.read();
      if(tag!==voiceRequest){try{reader.cancel()}catch{}return;}
      if(done)break;
      buf+=decoder.decode(value,{stream:true});
      let nl;
      while((nl=buf.indexOf('\n'))>=0){
        const line=buf.slice(0,nl);buf=buf.slice(nl+1);
        await handleLine(line);
      }
    }
    buf+=decoder.decode();
    if(buf.trim())await handleLine(buf);
    if(!ended)throw Error('incomplete-stream');
    }
    doneSeen=true;
  }
  if(!started||(!doneSeen&&expected&&started<expected))throw Error('dynamic-incomplete');
  // Retain decoded dynamic audio in memory and Cache API for instant replay without re-spending quota.
  if(liveBuffers.length){
    const totalLen=liveBuffers.reduce((s,b)=>s+b.length+Math.floor(b.sampleRate*0.18),0);
    const merged=ctx.createBuffer(1,totalLen,liveBuffers[0].sampleRate);
    let off=0;
    for(const b of liveBuffers){merged.copyToChannel(b.getChannelData(0),0,off);off+=b.length+Math.floor(b.sampleRate*0.18);}
    eliaaReplay={text,rate,audio:merged};
    if(savedChunks.length&&savedChunks.length<=40)ezDynCachePut(text,rate,savedChunks);
  }
  waitFinish(lastNode);
}
function speakEliaa(text,control=null,place='',core=''){
 if(!voiceMode){notice('الصوت مكتوم. شغّله للاستماع.');return}
 if(control&&playing===control){stopVoice();return}
 if(!text?.trim())return;
 if(!window.AudioContext||!crypto.subtle){
   if(!ezSpeakLocalFallback(text,Number(ui('rate').value),voiceRequest,control,place))notice('الصوت غير متاح على هذا الجهاز. يمكنك متابعة القراءة نصيًا.');
   return;
 }
 stopVoice();
 const tag=voiceRequest,rate=Number(ui('rate').value)||1;
 autoPlace=place;lastCoreText=core||'';
 playing=control;if(control)control.textContent='إيقاف الصوت';ui('stop').hidden=false;
 eliaaBusy=true;
 const abort=new AbortController();eliaaZeroAbort=abort;
 notice('يحضّر مقطع Eliaa…');
 (async()=>{
  const manifest=await ezLoadManifest();
  if(tag!==voiceRequest)return;
  const endpoint=ezDynamicEndpoint(manifest);
  // Instant memory replay for the last completed dynamic reply
  if(eliaaReplay?.text===text&&eliaaReplay.rate===rate&&eliaaReplay.audio){
    const ctx=new AudioContext();eliaaContext=ctx;
    try{await ctx.resume();}catch{stopVoice();return;}
    if(tag!==voiceRequest)return;
    const src=ctx.createBufferSource();src.buffer=eliaaReplay.audio;src.playbackRate.value=Number(ui('rate').value)/rate;
    src.connect(ctx.destination);eliaaZeroNodes.push(src);eliaaBusy=false;
    src.onended=()=>{if(tag===voiceRequest)stopVoice();};
    src.start();lastHeard=text;notice('يقرأ بصوت Eliaa (إعادة فورية)…');
    return;
  }
  const resolved=manifest?await ezResolveKeys(text,core,manifest):{keys:[],note:''};
  if(tag!==voiceRequest)return;
  const isFullStatic=resolved.keys.length>0&&resolved.note==='يقرأ بصوت Eliaa…';
  // Check local Cache API for previously streamed dynamic Eliaa reply before calling the network.
  if(!isFullStatic&&!localOptIn){
    const cachedChunks=await ezDynCacheGet(text,rate);
    if(tag!==voiceRequest)return;
    if(cachedChunks&&cachedChunks.length){
      const ctx=new AudioContext();eliaaContext=ctx;
      const blocked=()=>{if(tag!==voiceRequest)return;stopVoice();pendingAudio=text;lastCoreText=core||'';autoPlace=place;notice('يتطلب المتصفح تفاعلًا. اضغط «استمع مجددًا» لسماع النص.');};
      const resumeTimer=setTimeout(blocked,2500);
      try{await ctx.resume();}catch{clearTimeout(resumeTimer);blocked();return;}
      clearTimeout(resumeTimer);
      if(tag!==voiceRequest)return;
      let nextStart=ctx.currentTime+0.02;
      const liveBuffers=[];
      ezSetMediaSession();lastHeard=text;
      for(let i=0;i<cachedChunks.length;i++){
        const raw=ezB64ToBytes(cachedChunks[i].audio_b64);
        const buf=await ctx.decodeAudioData(raw);
        if(tag!==voiceRequest)return;
        liveBuffers.push(buf);
        nextStart=ezScheduleBuffer(ctx,buf,nextStart,1,i===cachedChunks.length-1?()=>{if(tag!==voiceRequest)return;stopVoice();ezPrefetchNextCard();}:null);
        if(i===0){eliaaBusy=false;notice('يقرأ بصوت Eliaa (من الذاكرة المحلية)…');}
      }
      if(liveBuffers.length){
        const totalLen=liveBuffers.reduce((s,b)=>s+b.length+Math.floor(b.sampleRate*0.18),0);
        const merged=ctx.createBuffer(1,totalLen,liveBuffers[0].sampleRate);
        let off=0;for(const b of liveBuffers){merged.copyToChannel(b.getChannelData(0),0,off);off+=b.length+Math.floor(b.sampleRate*0.18);}
        eliaaReplay={text,rate,audio:merged};
      }
      return;
    }
  }
  // If NOT a full static match and a live off-browser dynamic endpoint is configured, stream true Eliaa!
  // Ask consent BEFORE creating AudioContext so confirm() never expires the gesture timer.
  if(!isFullStatic&&endpoint&&!localOptIn){
    const allowed=allowLiveSpeech();
    if(tag!==voiceRequest||!voiceMode||abort.signal.aborted)return;
    if(allowed){
      const ctx=new AudioContext();eliaaContext=ctx;
      const blocked=()=>{if(tag!==voiceRequest)return;stopVoice();pendingAudio=text;lastCoreText=core||'';autoPlace=place;notice('يتطلب المتصفح تفاعلًا. اضغط «استمع مجددًا» لسماع النص.');};
      const resumeTimer=setTimeout(blocked,2500);
      try{await ctx.resume();}catch{clearTimeout(resumeTimer);blocked();return;}
      clearTimeout(resumeTimer);
      if(tag!==voiceRequest)return;
      try{
        await ezStreamDynamic(endpoint,text,rate,ctx,abort,tag,control,place,manifest);
        return;
      }catch(err){
        if(tag!==voiceRequest)return;
        if(eliaaZeroNodes.length){
          stopVoice();notice('انقطع الصوت قبل نهاية الرد. النص الكامل متاح للقراءة.');return;
        }
        if(!resolved.keys.length){
          if(localOptIn){speakLocalWasmEliaa(text,control,place,tag,rate);return;}
          stopVoice();lastHeard=text;lastCoreText=core||'';
          const code=err?String(err.message||''):'';
          if(code==='voice-quota')notice('بلغت خدمة Eliaa حدّ الاستخدام المؤقت حاليًا. يمكنك المحاولة لاحقًا أو المتابعة نصيًا.');
          else if(code==='voice-busy')notice('خدمة Eliaa مشغولة بطلب آخر الآن. انتظر ثوانٍ ثم اضغط «استمع مجددًا».');
          else notice('تعذّر الاتصال بخدمة Eliaa المباشرة الآن. يمكنك الضغط على «استمع مجددًا» أو المتابعة نصيًا.');
          return;
        }
        // Fall through cleanly to matched static real-Eliaa clips below.
      }
    }else if(!resolved.keys.length){
      stopVoice();lastHeard=text;lastCoreText=core||'';
      notice('النطق المباشر بصوت Eliaa غير مفعّل في هذا التبويب. فعّل «إرسال الرد غير المسجّل» من «ضبط الصوت» لسماع الرد بصوت Eliaa.');
      return;
    }
  }
  if(!resolved.keys.length){
    eliaaBusy=false;eliaaZeroAbort=null;
    if(localOptIn){speakLocalWasmEliaa(text,control,place,tag,rate);return;}
    stopVoice();lastHeard=text;lastCoreText=core||'';
    notice('لا يتوفر مقطع صوتي جاهز لهذه الجملة الحرة. يمكنك المتابعة نصيًا أو تفعيل البث المباشر من «ضبط الصوت».');
    return;
  }
  const ctx=eliaaContext||new AudioContext();eliaaContext=ctx;
  const blocked=()=>{if(tag!==voiceRequest)return;stopVoice();pendingAudio=text;lastCoreText=core||'';autoPlace=place;notice('يتطلب المتصفح تفاعلًا. اضغط «استمع مجددًا» لسماع النص.');};
  if(ctx.state!=='running'){
    const resumeTimer=setTimeout(blocked,2500);
    try{await ctx.resume();}catch{clearTimeout(resumeTimer);blocked();return;}
    clearTimeout(resumeTimer);
    if(tag!==voiceRequest)return;
  }
  const keys=resolved.keys;
  const bytePromises=new Array(keys.length);
  bytePromises[0]=ezFetchBytes(keys[0],abort.signal,'high');
  for(let i=1;i<keys.length;i++)bytePromises[i]=ezFetchBytes(keys[i],abort.signal,'auto');
  let nextStart=ctx.currentTime+0.02;
  ezSetMediaSession();
  lastHeard=text;eliaaZeroLastKeys=keys;eliaaZeroLastNote=resolved.note;
  for(let i=0;i<keys.length;i++){
    const raw=await bytePromises[i];
    if(tag!==voiceRequest)return;
    const buffer=await ctx.decodeAudioData(raw.slice(0));
    if(tag!==voiceRequest)return;
    nextStart=ezScheduleBuffer(ctx,buffer,nextStart,rate,i===keys.length-1?()=>{if(tag!==voiceRequest)return;stopVoice();ezPrefetchNextCard();}:null);
    if(i===0){eliaaBusy=false;notice(resolved.note||'يقرأ بصوت Eliaa…');}
  }
 })().catch(()=>{
  if(tag!==voiceRequest)return;
  stopVoice();
  notice('تعذّر بث صوت Eliaa حاليًا. يمكنك المحاولة مجددًا أو متابعة القراءة نصيًا.');
 });
}

ui('sample').onclick=()=>speak('idea',ui('sample'));
ui('rate').onchange=()=>{
  if(speech)speech.playbackRate=Number(ui('rate').value);
  if(eliaaSource&&eliaaReplay)eliaaSource.playbackRate.value=Number(ui('rate').value)/eliaaReplay.rate;
};
if(ui('local-eliaa'))ui('local-eliaa').onchange=e=>{
  localOptIn=Boolean(e.currentTarget.checked);
  try{localStorage.setItem(localOptKey,localOptIn?'1':'0')}catch{}
  notice(localOptIn?'فُعّل محرك Eliaa المحلي للجمل الحرة (عند الطلب فقط).':'أُلغي تفعيل المحرك المحلي. يعمل Eliaa-Zero دون تنزيل نموذج.');
};
ui('question').addEventListener('input',()=>{if(autoPlace)stopVoice()});
shadow.addEventListener('click',event=>{
  if(!event.isTrusted||event.target.closest('button,a,select,input,label')||!activePage()||!voiceMode)return;
  if(pendingAudio)speakEliaa(pendingAudio,null,autoPlace,lastCoreText);
});
ui('stop').onclick=stopVoice;
ui('enable').onclick=()=>{
  stopVoice();setMode(!voiceMode);
  try{localStorage.setItem(muteKey,voiceMode?'0':'1')}
  catch{notice('تعذّر حفظ اختيار الكتم على الجهاز.')}
  if(voiceMode){
    const answer=state.messages.at(-1);
    if(!ui('insight').hidden)speakEliaa(ui('insight').textContent,null,insightPlace,ui('insight').dataset.core||'');
    else if(answer?.id===state.pending&&answer?.context===contextOf(current))narrate(answer.answer);
    else scheduleStationVoice();
  }
};
ui('settings').onclick=()=>{
  const section=ui('sounds');
  section.hidden=!section.hidden;
  ui('settings').setAttribute('aria-expanded',String(!section.hidden));
  if(!section.hidden)section.scrollIntoView({block:'nearest'});
};
ui('replay').onclick=()=>{
  if(!voiceMode){notice('الصوت مكتوم. شغّله لإعادة الاستماع.');return}
  const text=pendingAudio||lastHeard||(!ui('insight').hidden&&ui('insight').textContent);
  const core=pendingAudio?lastCoreText:lastHeard?lastCoreText:(!ui('insight').hidden&&ui('insight').dataset.core||'');
  if(text)speakEliaa(text,null,pendingAudio?autoPlace:'',core);else notice('لا يوجد شرح سابق لإعادته.');
};
setMode(preference(muteKey)!=='1');

function installGuide(){
  const guide=document.querySelector('body > .wq-tour-reopen');
  const bar=document.querySelector('.wq-top,header.bar .bar-row');
  if(!guide||!bar)return;
  guide.textContent='دليل الاستخدام';
  bar.append(guide);
}
installGuide();
window.addEventListener('load',installGuide);
if(byId('ai'))new MutationObserver(syncCoexist).observe(byId('ai'),{attributes:true,attributeFilter:['class']});
// A native interaction supersedes the explicitly selected guidance card.
for(const type of ['click','change']){
  document.addEventListener(type,event=>{
    const source=event.target.closest('.wq-kb-card');
    if(source&&source.closest('#wq-kb-panel')){sourceCard=source;schedule()}
    if(!slot&&manualCard&&event.isTrusted&&event.target!==container&&
       event.target.closest('button,summary,select,input,a,[role=tab]')){
      manualCard='';schedule();
    }
  },true);
}
document.addEventListener('toggle',event=>{
  if(event.target.tagName!=='DETAILS'||slot)return;
  if(event.target.open)lastDetail=event.target;
  visit(true);
},true);
document.addEventListener('change',event=>{
  if(event.target.id==='f-index')schedule();
  if(event.target.id==='case'){
    notice('');
    trainingOpen=false;
    stopVoice();
    change(s=>{s.guidanceResult=null;s.guidancePending=null;s.pending=null});
  }
});
window.addEventListener('scroll',schedule,{passive:true});
window.addEventListener('resize',schedule);
// Reject a stale action during the scroll debounce, including keyboard activation.
shadow.addEventListener('click',event=>{
  if(!event.target.closest('#jr-hint a,#jr-dialogue>article a,#jr-training button,#jr-dialogue>article>button'))return;
  if(event.target.closest('[data-local-station],[data-next-local]'))return;
  if(restoring||contextOf(position())!==contextOf(current)){
    event.preventDefault();event.stopImmediatePropagation();visit(true);
  }
},true);
window.addEventListener('hashchange',()=>{
  if(slot && location.hash==='#wq-kb-fab')openSourceLibrary();
  if(!restoring)visit(true);
  schedule();
});
document.addEventListener('click',e=>{
  if(e.target!==container){schedule();if(e.target.closest?.('[role=tab],nav button,summary'))requestAnimationFrame(()=>visit(true))}
  // Keep internal discovery cards in the opted-in tab. Respect modified clicks.
  if(!(tab||routeActive)||e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  const card=e.target.closest?.('a.gn-card[target="_blank"]');
  if(!card||card.origin!==base.origin||!card.pathname.startsWith(base.pathname))return;
  if(!Object.hasOwn(pages,card.pathname.slice(base.pathname.length)))return;
  e.preventDefault();
  location.assign(card.href);
});
document.querySelector('.vw-stage')?.addEventListener('scroll',schedule,{passive:true});
// When the mobile header grows beyond the viewport, keep both floating controls
// below it until scrolling brings the body back into view.
function placeTools(){
  const bottom=slot.closest('header').getBoundingClientRect().bottom;
  const shift=Math.max(0,Math.ceil(bottom-innerHeight+94));
  document.documentElement.style.setProperty('--reader-fab-shift',shift+'px');
}
if(slot)window.addEventListener('scroll',placeTools,{passive:true});
if(route==='map.html'&&byId('modal'))new MutationObserver(schedule).observe(byId('modal'),{attributes:true,attributeFilter:['hidden']});
if(slot&&byId('wq-kb-panel')){
  new MutationObserver(()=>visit(true)).observe(byId('wq-kb-panel'),{subtree:true,attributes:true,attributeFilter:['hidden','aria-selected']});
}
if(slot)new ResizeObserver(()=>{
  placeTools();
  document.documentElement.style.setProperty('--vw-bar-h',slot.closest('header').offsetHeight+'px');
}).observe(slot.closest('header'));
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    stopVoice();
    // Tab switches can precede the scroll debounce. Record only a changed position.
    if(saved && current)visit(false,true);
  }else{
    sync();
    schedule();
  }
});
window.addEventListener('pagehide',()=>{
  eliaaReplay=null;
  stopVoice();clearTimeout(timer);
  if(!saved&&!tab){
    if(routeActive&&!temporary&&!paused){current=position()||current;saveRouteProgress();}
    return;
  }
  const point=position()||current;
  if(point&&!removed){
    // Match the history entry to a visit without putting dialogue in the URL or history.
    history.replaceState({...history.state,journeyPosition:{id:state.id,point}},'');
  }
});
window.addEventListener('pageshow',e=>{
  if(e.persisted){
    setMode(preference(muteKey)!=='1');
    sync();
    toggle(!!slot&&!!history.state?.journeyOpen);
  }
  const back=history.state?.journeyPosition;
  if((e.persisted||performance.getEntriesByType('navigation')[0]?.type==='back_forward')&&
      (saved||tab)&&back?.id===state.id&&state.visits.some(v=>v.key===back.point.key)){
    current=back.point;resume(current);render();
  }
  schedule();
});
let returning;
try{
  const request=JSON.parse(sessionStorage.getItem(pendingKey));
  if(request?.id===state.id){
    returning=state.visits.find(v=>v.key===request.key&&v.key.split('#')[0]===route);
    if(returning&&request.point?.key===returning.key&&request.point.edition===edition)returning=request.point;
    if((request.open || request.voice) && request.key.split('#')[0]===route){
      window.addEventListener('load',()=>{
        if(request.id!==state.id || wantSources)return;
        const rate=request.rate||request.voice?.rate;
        if([...ui('rate').options].some(o=>o.value===rate))ui('rate').value=rate;
        toggle(true);

      },{once:true});
    }
    sessionStorage.removeItem(pendingKey);
  }
}catch{}
let wantSources=location.hash==='#wq-kb-fab';
if(slot){
  try{
    if(sessionStorage.getItem(openSourcesKey)==='1'){
      wantSources=true;
      sessionStorage.removeItem(openSourcesKey);
    }
  }catch{}
}
if(slot && wantSources){
  toggle(false);
  openSourceLibrary(true);
  setTimeout(()=>openSourceLibrary(true),0);
  window.addEventListener('load',()=>openSourceLibrary(true),{once:true});
}else{
  const arrives=routeOpenAt&&(routeOpenAt.startsWith('#')?!!slot:routeOpenAt===route);
  if(arrives){if(!incomingDocumentPlace)alignStation(routeOpenAt);routeOpenAt='';saveRouteProgress();}
  toggle(!!arrives||!!slot&&(!!history.state?.journeyOpen||!!returning));
}
// Preserve a saved checkpoint when the same component is opened in another tab.
// An explicit deep link or a browser history return takes precedence.
if(!returning && saved && !wantSources && !location.search &&
   performance.getEntriesByType('navigation')[0]?.type!=='back_forward'){
  const point=position();
  const match=point && state.visits.find(v=>v.key===point.key && v.edition===edition);
  if(match && (!location.hash || location.hash.slice(1)===match.hash))returning=match;
}
guidanceReady.then(async()=>{
  let request;
  try{request=JSON.parse(sessionStorage.getItem(storeKey+'.destination'));sessionStorage.removeItem(storeKey+'.destination')}catch{}
  try{
    const explicit=(tab||saved)&&request?.journey===state.id?request.id:null;
    const candidate=explicit||(routeRestoring?routeRestore.card:routeArrival?externalStations(route)[0]:null);
    if(candidate&&guidanceManifest?.cardIndex[candidate]?.page===guidePage())await followLocalStation(candidate);
  }finally{routeRestoring=false;saveRouteProgress();render();}
});
if(!returning&&incomingDocumentPlace)returning={...incomingDocumentPlace,hash:incomingDocumentPlace.key.slice(1)};
if(returning){current=returning;resume(returning)}
else visit();
render();
})();
