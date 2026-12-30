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
  'part-1':'الأساس','part-2':'الطريقة','part-3':'الحامل والقياس','part-4':'أين نقف','part-5':'الختام','part-6':'الملاحق',short:'المسار القصير',decision:'القرار',idea:'الفكرة في صفحة', 'sec-toc':'الفهرس', cover:'الغلاف'};
const rootPath = path => new URL(path || 'index.html', base);
const label = key => {
  const [path,id] = key.split('#');
  if (id==='wq-kb-fab') return 'مكتبة المصادر';
  if (path) return (pages[path] || 'الوثيقة')+(id?' · '+id:'');
  return modes[id] || sections[Number(id?.slice(4))] || 'الوثيقة';
};
const arabic = n => Number(n).toLocaleString('ar-EG');
const uid = () => crypto.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
const storeKey='wathiqa.reading-journey';
const pendingKey=storeKey+'.return';
const openSourcesKey=storeKey+'.openSources';
const tempKey=storeKey+'.temporary';
const tabKey=storeKey+'.tab';
const draftKey=storeKey+'.assistantDraft';
let tab=false,temporary=false;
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
  if(window.opener && history.length===1 && sessionStorage.getItem(tabKey) &&
     performance.getEntriesByType('navigation')[0]?.type==='navigate'){
    sessionStorage.setItem(tempKey,'1');
    for(const k of [tabKey,pendingKey,draftKey,openSourcesKey])sessionStorage.removeItem(k);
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
      try {if(saved && read()?.id===id)localStorage.removeItem(storeKey);
        sessionStorage.removeItem(tabKey)}
      catch(e){storageWarning='تعذّر المسح. راجع تخزين الموقع في المتصفح.';render();return}
      reset();
      return;
    }
    const saving=action==='save';
    if(saved || saving){
      let edited=false;
      try {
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
    render();
  };
  if((saved||action==='save') && navigator.locks) return navigator.locks.request(storeKey,run);
  run();
}
function reset(){
  state=fresh(); saved=false; tab=false;paused=true; storageWarning='';
  stopVoice();
  ui('question').value='';
  ui('options').hidden=true;
  ui('manage').setAttribute('aria-expanded','false');
  ui('notice').textContent='مُسحت الرحلة والحوار.';
  try{
    for(const k of [pendingKey,draftKey,openSourcesKey])sessionStorage.removeItem(k);
  }catch{}
  lastSpoken='';
  ui('review').hidden=true;
  ui('summary').value='';
  externalVoice=null;
  render();
}
function hasProgress(){
  return state.goal || state.messages.length || state.visits.some(v=>v.corrected || v.status!==statuses[0]);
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
        lastSpoken='';
        if(data.dialogue!==state.dialogue)discardSummary();
      }
      state=data;render();
    }
  }catch(e){unavailable(e);render()}
}
window.addEventListener('storage',e=>{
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
    if(route==='national-readiness/lab.html')point.stage=[...document.querySelectorAll('nav button')].findIndex(x=>x.ariaPressed==='true');
    if(route==='observatory/')point.view=document.querySelector('[data-nav][aria-pressed=true]')?.dataset.nav;
    const move=new URLSearchParams(point.hash).get('move');
    if(move && /^(?:[ء-ي]\d{1,3})$/.test(move))point.key+='#'+move;
    return point;
  }
  if(byId('wq-kb-panel')?.hidden===false)return {...point,key:'#wq-kb-fab',hash:'wq-kb-fab'};
  const host=byId('pages');
  const edge=topEdge()+18;
  const page=Array.from(host.children).find(p=>!p.hidden && p.getBoundingClientRect().bottom>edge);
  if(!page)return null;
  const sec=page.dataset.sec;
  const m=host.dataset.mode;
  const key=m==='full'?(page.id==='cover'?'cover':sec):m==='home'?'cover':m;
  if(!key)return null;
  const rect=page.getBoundingClientRect();
  const block=[...page.querySelectorAll('[data-reading-key]')].find(n=>n.getBoundingClientRect().bottom>edge);
  // One source page can occupy several sheets in landscape.
  const sheets=[...host.children].filter(p=>!p.hidden&&p.dataset.sourceIndex===page.dataset.sourceIndex);
  Object.assign(point,{sheet:sheets.indexOf(page),key:'#'+key, hash:key, mode:m, order:host.dataset.order, orientation:host.dataset.orientation,
    source:page.dataset.sourceIndex, block:block?.dataset.readingKey, zoom:host.dataset.zoom,
    offset:Math.round((edge-rect.top)/Math.max(1,rect.height)*10000)/10000,
    x:document.querySelector('.vw-stage').scrollLeft});
  return point;
}
let removed,current,last='',timer,restoring=false,cancelReturn;
function visit(force=false,leaving=false){
  if(restoring || (document.hidden && !leaving))return;
  const point=position();
  if(!point)return;
  current=point;
  const mark=JSON.stringify(point);
  if(!force && mark===last)return;
  last=mark;
  if(removed!==point.key)removed=null;
  if(paused||removed){render();return}
  return change(s=>{
    const found=s.visits.find(v=>v.key===point.key);
    point.at=Date.now();
    if(found) Object.assign(found,point);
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
function resume(v){
  cancelReturn?.();
  restoring=true;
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
      if(voiceMode||v.status)sessionStorage.setItem(pendingKey,JSON.stringify(request));
    }catch{}
  }
}

// A small, editable route graph. Evidence comes only from reader statements.
// Each step pairs an actual destination with something the reader can try there.
const steps = {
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
const paths={
  learn:['#short','#sec-12','#sec-13','explore.html','annex/','observatory/'],
  apply:['#sec-12','#sec-13','explore.html','annex/','national-readiness/lab.html','#decision'],
  decide:['#short','#sec-13','annex/','#decision'],
  research:['#wq-kb-fab','observatory/']
};
const goals={learn:'أفهم الفكرة',apply:'أطبّقها',decide:'أتخذ قرارًا',research:'أتحقق من المصادر'};
const normalize=text=>text.replace(/[\u064b-\u065fـ]/g,'').replace(/[إأآ]/g,'ا').replace(/[٠-٩]/g,n=>'٠١٢٣٤٥٦٧٨٩'.indexOf(n));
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
  const q=normalize(question);
  const goal=/اطبق|تطبيق|انفذ/.test(q)?'apply':/اتخذ قرار|اصنع قرار/.test(q)?'decide':
    /اتحقق|اوثق/.test(q)?'research':/اريد ان افهم/.test(q)?'learn':s.goal||'learn';
  const path=paths[goal];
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
:host{display:block;position:relative;min-width:0;max-width:100%;color:#fff;font:500 16px/1.68 "Journey Arabic","IBM Plex Sans Arabic",Tahoma,Arial,sans-serif;letter-spacing:normal;white-space:normal;text-align:right;--gold:#ffdf99;--muted:#c0dddb;--line:#ffffff2e}
*{box-sizing:border-box}
[hidden]{display:none!important}
:host(.floating){position:fixed;right:max(8px,env(safe-area-inset-right));bottom:24dvh;z-index:61;width:max-content;max-width:calc(100vw - 16px)}
:host(.floating.open){width:458px;bottom:max(84px,13dvh)}
#jr-card{background:radial-gradient(ellipse at 92% 0%,#155c61,transparent 58%),linear-gradient(120deg,#062f39,#083f45);border:1px solid #cfad70;border-radius:17px;box-shadow:0 7px 22px #052d3926,inset 0 1px #fff2;overflow:hidden}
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
#jr-panel{border-top:1px solid var(--line);max-height:var(--journey-height,min(53dvh,460px));display:flex;flex-direction:column;min-height:0}
:host(.floating) #jr-panel{max-height:58dvh}
#jr-scroll{overflow:auto;overscroll-behavior:contain;padding:10px 12px;scrollbar-width:thin;scrollbar-color:#82b0ae transparent}
#jr-options,#jr-dialogue article{padding:9px 0;border-top:1px solid var(--line);margin-top:8px}
#jr-options .row{margin-top:7px}
#jr-manage{background:#ffdf99;color:#06343b;border:2px solid #fff0c8;font-weight:800;box-shadow:0 0 0 1px #07383d}
#jr-dialogue .assistant-handoff{background:#ffdf99;color:#07383d;border:2px solid #fff0c8;font-weight:800;padding:7px 12px}
#jr-preferences{justify-content:space-between;font-size:16px}
#jr-preferences select{max-width:100%}
#jr-preferences button{margin-inline-start:auto}
#jr-hint{margin:12px 0 5px;padding:12px 16px;background:linear-gradient(110deg,#fffcf2,#f4ead2);border-inline-start:4px solid #dfb360;border-radius:12px;color:#143f43;font-size:16px;line-height:1.65;box-shadow:0 4px 12px #00212829}
#jr-hint strong{display:block;color:#805117;font-size:15px;font-weight:700}
#jr-card #jr-hint a{color:#07545b;width:fit-content;font-size:16px;min-height:30px}
#jr-name,#jr-hint strong{font-family:"Noto Kufi Arabic","Journey Arabic","IBM Plex Sans Arabic",Tahoma,sans-serif}
#jr-name{font-size:16px}
#jr-audio{font-size:15px;padding:5px 10px 0;gap:5px}
#jr-audio button{padding:3px 9px}
#jr-enable[aria-pressed=true]{color:var(--gold);border-color:#f6cb77}
#jr-settings{margin-inline-start:auto}
#jr-sounds,#jr-review{margin:9px 0;background:#002a3459;border-radius:12px;padding:10px;font-size:15px}
#jr-sounds select{max-width:100%;min-width:0}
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
@media(max-width:480px){#jr-top{padding:3px 6px}#jr-trail a{font-size:14px;padding:3px 8px}#jr-audio{font-size:14px;padding-inline:6px;gap:4px}#jr-audio button{padding-inline:6px}#jr-name{font-size:15px}#jr-scroll{padding:7px 9px}#jr-panel{max-height:var(--journey-height,54dvh)}}
@media(max-height:500px){:host(.floating.open){bottom:6px}#jr-panel,:host(.floating) #jr-panel{max-height:63dvh}#jr-top{padding:1px 5px}}
@media print{:host{display:none!important}}
`);
shadow.adoptedStyleSheets=[sheet];
const icon=d=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+d+'"/></svg>';
shadow.innerHTML=`
<section id="jr-card" aria-label="رفيق رحلة القراءة">
 <div id="jr-top">
  <button id="jr-toggle" aria-expanded="false" aria-controls="jr-panel">
   <svg class="seal" aria-hidden="true" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" stroke-width="1"/><path d="M16 1v4m0 22v4M1 16h4m22 0h4M22 9l-3 10-10 4 4-10z"/><path fill="currentColor" d="M22 9l-6 7-3-3z"/></svg>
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
    <select aria-label="هدفي" id="jr-goal"><option value="">هدفي…</option></select>
    <select aria-label="حالتي في هذه المحطة" id="jr-status"></select>
    <button id="jr-manage" aria-expanded="false" aria-controls="jr-options">رحلتي</button>
   </div>
   <div id="jr-options" hidden>
    <small id="jr-memory"></small>
    <div class="row"><button id="jr-remove">احذف محطتي</button><button id="jr-clearChat">امسح الحوار</button><button id="jr-forget">امسح الكل</button></div>
   </div>
   <div id="jr-resume"></div>
   <div id="jr-consent"><small>لمتابعة هدفك وحوارك ومواضع القراءة بين التبويبات، احفظها في هذا المتصفح حتى تمسحها.</small>
    <div class="row"><button id="jr-save" class="gold">احفظ عبر التبويبات</button><button id="jr-tab">في هذا التبويب فقط</button><button id="jr-temporary">هذه الصفحة فقط</button></div>
   </div>
   <div id="jr-hint"></div>
   <div id="jr-sounds" hidden>
    <small id="jr-voiceInfo"></small>
    <div class="row"><select id="jr-speaker" aria-label="الصوت العربي"></select>
     <select id="jr-rate" aria-label="سرعة النطق"><option value="0.82">متمهّل</option><option value="0.96" selected>معتدل</option><option value="1.12">سريع</option></select>
     <button id="jr-sample">جرّب الصوت</button></div>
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
for(const value of statuses)ui('status').add(new Option(value,value));
const notice=msg=>{ui('notice').textContent=msg};
function toggle(open){
  container.classList.toggle('open',open);
  ui('panel').hidden=!open;
  ui('toggle').setAttribute('aria-expanded',String(open));
  ui('name').textContent=slot?'رفيق القراءة':open?'رفيقي · إغلاق':'رفيقي';
  ui('trail').hidden=!slot&&!open;
  if(!open){stopVoice();externalVoice=null;notice('')}
  if(slot)history.replaceState({...history.state,journeyOpen:open},'');
  if(open){
    if(byId('ai')?.classList.contains('on'))byId('ai-close')?.click();
    render();
    showCurrent();
    if(state.messages.length)ui('scroll').scrollTop=ui('scroll').scrollHeight;
  }
}
ui('toggle').onclick=()=>{
  const opening=ui('panel').hidden;
  toggle(opening);
  if(opening)announce('أهلين فيك. '+guideText());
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
  a.textContent=label(v.key);
  a.href=visitURL(v);
  a.dataset.key=v.key;
  a.title=v.status+' · '+a.textContent;
  if(active)a.setAttribute('aria-current','location');
  a.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button)return;
    visit(true);
    const target=state.visits.find(p=>p.key===v.key);
    if(!target){e.preventDefault();return}
    if(target.key.split('#')[0]===route){
      e.preventDefault();
      announce('منرجع سوا على '+label(target.key)+'.');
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
    if(!ui('panel').hidden)toggle(false);
    fab.click();
  }
  return !panel.hidden;
}
function link(key){
  const old=state.visits.find(v=>v.key===key);
  if(old&&key!=='#wq-kb-fab')return station(old);
  const a=document.createElement('a');
  const [path,id]=key.split('#');
  a.textContent='انتقل إلى '+label(key)+' ←';
  a.href=!path&&slot?'#'+id:rootPath(path)+(id?'#'+id:'');
  a.onclick=event=>{
    if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button)return;
    // Flush the position even when navigation beats the scroll debounce.
    visit(true);
    if(path!==route)returnTo({key});
    else if(steps[key])announce(spokenSteps[key]);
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
function message(m){
  const article=document.createElement('article');
  const q=document.createElement('p'),a=document.createElement('p'),row=document.createElement('div');
  row.className='row';q.className='question';q.textContent=m.q;a.textContent=m.answer;
  article.append(q,a);
  if(steps[m.next]||state.visits.some(v=>v.key===m.next))article.append(link(m.next));
  row.append(button('استمع',e=>speak(voiceReply(m),e.currentTarget)));
  if(!m.summary){const handoffButton=button('انقل السؤال للمساعد',()=>handoff(m.q));handoffButton.className='assistant-handoff';row.append(handoffButton);}
  row.append(button('حذف',()=>{
    stopVoice();
    lastSpoken='';
    change(s=>{s.messages=s.messages.filter(x=>x.id!==m.id);if(s.pending===m.id)s.pending=null});
    ui('question').focus();
  }));
  article.append(row);
  return article;
}
let trailMark='',dialogueMark='';
function nextGuide(){
  const pending=state.messages.find(m=>m.id===state.pending);
  if(pending && pending.next!==current?.key && steps[pending.next] && !pending.referral)return pending;
  return advise(state,'');
}
function render(){
  const key=current?.key;
  const selected=state.visits.find(v=>v.key===key);
  const trail=ui('trail');
  const mark=JSON.stringify([key,paused,removed,state.visits.map(v=>[v.key,v.status])]);
  if(mark!==trailMark){
    const focus=shadow.activeElement?.dataset.key;
    trail.replaceChildren();
    for(const v of state.visits){
      if(trail.childElementCount)trail.append('←');
      trail.append(station(v,v.key===key));
    }
    if(!selected && current && !removed && !paused)trail.append(station({...current,status:statuses[0]},true));
    if(focus)[...trail.children].find(a=>a.dataset.key===focus)?.focus({preventScroll:true});
    showCurrent();trailMark=mark;
  }
  ui('status').value=selected?.status||statuses[0];
  ui('status').disabled=!selected;
  ui('goal').value=state.goal;
  ui('remove').disabled=!selected;
  ui('consent').hidden=saved||((temporary||tab)&&ui('options').hidden);
  ui('tab').hidden=tab;
  ui('memory').textContent=saved?'تتزامن رحلتك بين تبويبات هذا المتصفح حتى تمسحها. الزيارة تُسجّل تلقائيًا، والقراءة والفهم تختارهما أنت.':tab?'تستمر الرحلة والحوار في هذا التبويب حتى إغلاقه.':'الرحلة مؤقتة في هذه الصفحة.';
  ui('manage').textContent=saved?'رحلتي · متزامنة':tab?'رحلتي · التبويب':'رحلتي';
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
  heading.textContent='خطوتك القادمة';
  ui('hint').replaceChildren(heading,document.createTextNode(guide.answer),link(guide.next));
  const historyMark=JSON.stringify(state.messages.map(m=>m.id));
  if(historyMark!==dialogueMark){
    ui('dialogue').replaceChildren(...state.messages.map(message));
    dialogueMark=historyMark;
  }
}
ui('manage').onclick=()=>{
  const options=ui('options');
  options.hidden=!options.hidden;
  ui('manage').setAttribute('aria-expanded',String(!options.hidden));
  render();
  if(!saved){
    ui('consent').hidden=options.hidden&&(temporary||tab);
    if(!options.hidden)ui('scroll').scrollTop=0;
  }
};
ui('save').onclick=async()=>{
  paused=false;
  await change(()=>{},'save');
  visit(true);
  if(saved)notice('ستجد رحلتك في تبويبات هذا المتصفح.');
  ui('question').focus();
};
ui('tab').onclick=async()=>{
  paused=false;
  await change(()=>{},'tab');
  if(tab){visit(true);notice('ستجد هدفك وحوارك عند التنقل في هذا التبويب.')}
};
ui('temporary').onclick=()=>{
  try{
    // This tab declines restoration. The flag contains no journey data.
    sessionStorage.setItem(tempKey,'1');
    sessionStorage.removeItem(tabKey);
    for(const k of [draftKey,pendingKey,openSourcesKey])sessionStorage.removeItem(k);
  }catch{notice('تعذّر تثبيت اختيار الخصوصية في هذا التبويب.');return}
  tab=false;temporary=true;storageWarning='';
  notice('يبقى الحوار في هذه الصفحة فقط.');
  render();ui('question').focus();
};
ui('goal').onchange=async e=>{
  const goal=e.target.value;
  notice('');
  await change(s=>{s.goal=goal;s.pending=null});
  if(goal)announce(guideText());
};
ui('status').onchange=async e=>{
  const value=e.target.value,key=current.key;
  await change(s=>{const v=s.visits.find(p=>p.key===key);if(v){v.status=value;v.corrected=Date.now();s.pending=null}});
  announceGuide();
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
  lastSpoken='';discardSummary();
  change(s=>{s.messages=[];s.pending=null;s.dialogue=uid()});
  notice('مُسح حوار الرفيق.');
};
ui('forget').onclick=()=>{
  if(confirm(saved?'مسح الرحلة والحوار من كل التبويبات المشتركة؟':'مسح الرحلة والحوار هنا؟'))change(()=>{},'forget');
};
shadow.querySelector('form').onsubmit=async e=>{
  e.preventDefault();
  const question=ui('question').value.trim();
  if(!question)return;
  stopVoice();
  ui('question').value='';
  notice('');
  paused=false;
  const conversation=state.dialogue;
  await change(s=>{
    if(conversation!==s.dialogue)return;
    const m=advise(s,question);
    s.pending=uid();
    s.messages.push({...m,id:s.pending,at:Date.now()});
    if(m.goal)s.goal=m.goal;
  });
  if(state.dialogue===conversation){
    const reply=state.messages.at(-1);
    if(reply)announce(voiceReply(reply));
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
  toggle(false);
  if(!byId('ai').classList.contains('on'))opener.click();
  if(field.id==='wq-q'&&byId('wq-local').hidden)byId('wq-search-toggle').click();
  field.value=text;
  field.dispatchEvent(new Event('input',{bubbles:true}));
  field.focus();
}
function handoff(q){
  const context=[goals[state.goal],current&&label(current.key)].filter(Boolean).join('، ');
  const draft=prompt('راجع ما سينتقل إلى مسودة المساعد. يمكنك حذف السياق أو إلغاء النقل. الإرسال قرار منفصل.',
    q+(context?' — سياق القراءة: '+context+'.':'')+' أرجو توضيح الإجابة بشاهد واقتراح خطوة أراجعها مع رفيق القراءة.');
  if(!draft?.trim())return;
  if(byId('ai')){offerDraft(draft.trim());return}
  if(!tab&&!saved){notice('للانتقال بالسؤال إلى الوثيقة، اختر حفظ الرحلة في التبويب من «رحلتي».');return}
  try{
    sessionStorage.setItem(draftKey,JSON.stringify({id:state.id,text:draft.trim()}));
    location.href=rootPath('index.html#short');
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
    s.messages.push({id:s.pending,at:Date.now(),summary:true,q:text,answer,next:guidance.next});
  });
  ui('scroll').scrollTop=ui('scroll').scrollHeight;
  announce('حفظت خلاصتك. '+guideText());
};
document.addEventListener('wq-review-summary',event=>{
  if(typeof event.detail!=='string'||!event.detail.trim())return;
  if(ui('summary').value&&!confirm('هل تستبدل الخلاصة التي تراجعها؟'))return;
  byId('ai-close')?.click();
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
const muteKey=storeKey+'.muted';
const speakerKey=storeKey+'.localVoice';
let voices=[], voiceMode=true, lastSpoken='', externalVoice=null, awaitInteraction=false;
let mic, speech, playing, requestNumber=0, releaseVoice;
function preference(key){
  try{return localStorage.getItem(key)}catch{return null}
}
function setMode(on){
  voiceMode=on;
  ui('enable').setAttribute('aria-pressed',String(on));
  ui('enable').textContent=on?'كتم الصوت':'شغّل الصوت';
  if(!on){
    stopVoice();
    externalVoice=null;
  }
}
function stopVoice(){
  requestNumber++;
  awaitInteraction=false;
  const old=mic;
  mic=null;
  try{old?.abort()}catch{}
  if(old)notice('');
  ui('voice').setAttribute('aria-pressed','false');
  if(speech){
    speech=null;
    try{speechSynthesis.cancel()}catch{}
  }
  releaseVoice?.();
  releaseVoice=null;
  ui('stop').hidden=true;
  if(playing)playing.textContent='استمع';
  playing=null;
}
function activePage(){
  return !document.hidden && document.hasFocus() && !ui('panel').hidden;
}
window.addEventListener('blur',()=>{
  // Native consent dialogs can deliver a delayed blur after focus has returned.
  if(!mic){stopVoice();return}
  const recording=mic;
  setTimeout(()=>{
    if(mic===recording && !document.hasFocus()){stopVoice();notice('')}
  },100);
});
window.addEventListener('storage',e=>{
  if(e.key===muteKey || e.key===null)setMode(preference(muteKey)!=='1');
  if(e.key===speakerKey)refreshVoices(true);
});
ui('voice').onclick=()=>{
  if(mic){stopVoice();notice('');return}
  stopVoice();
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Recognition){notice('الإملاء غير متاح. اكتب سؤالك هنا.');return}
  if(!confirm('قد يرسل المتصفح صوتك لخدمة خارجية لتحويله إلى نص. لا يحتفظ الرفيق بتسجيل. هل تبدأ الإملاء؟') || !activePage())return;
  try{
    const recording=mic=new Recognition();
    recording.lang='ar-SY';
    recording.interimResults=false;
    recording.continuous=false;
    recording.onresult=e=>{
      if(mic!==recording||!activePage())return;
      ui('question').value=e.results[0][0].transcript.slice(0,800);
      ui('question').focus();stopVoice();notice('');
    };
    recording.onend=()=>{if(mic===recording){stopVoice();notice('')}};
    recording.onerror=()=>{
      if(mic!==recording)return;
      stopVoice();notice('تعذّر الإملاء. يمكنك كتابة السؤال.');
    };
    recording.start();
    ui('voice').setAttribute('aria-pressed','true');
    notice('أستمع… اضغط الميكروفون للإيقاف.');
  }catch{stopVoice();notice('تعذّر الإملاء. يمكنك كتابة السؤال.')}
};
// Web Speech exposes no gender field. Automatically use only a known or explicitly
// labelled female voice. A locale by itself is never evidence of a speaker's identity.
function suggested(v){
  return v.localService && /Amany|أماني|أنثى|أنثوي|\bfemale\b|Laila|ليلى|Salma|سلمى|Majedah|Mariam|مريم/i.test(v.name)
    && !/espeak|robot|compact/i.test(v.name);
}
function rank(v){
  const syrian=/^ar[-_]SY(?:$|[-_])/i.test(v.lang);
  const enhanced=/premium|enhanced|neural|natural|محسن|طبيعي/i.test(v.name);
  return (v.localService?8:0)+(suggested(v)?4:0)+(syrian?2:0)+(enhanced?1:0);
}
function selectedVoice(){
  return voices.find(v=>v.voiceURI===ui('speaker').value);
}
function refreshVoices(preferSaved=false){
  const select=ui('speaker');
  const old=select.value;
  const preferred=preference(speakerKey);
  voices=Array.from(window.speechSynthesis?.getVoices()||[]).filter(v=>v.voiceURI && /^ar(?:[-_]|$)/i.test(v.lang))
    .sort((a,b)=>rank(b)-rank(a));
  const local=voices.find(v=>v.localService && v.voiceURI===preferred);
  const choice=(!preferSaved && voices.find(v=>v.voiceURI===old)) || local || voices.find(suggested);
  select.replaceChildren(new Option(voices.length?'اختر صوتًا للتجربة':'لا صوت عربي متاح على هذا الجهاز',''));
  for(const v of voices){
    select.add(new Option(v.name+' · '+v.lang+' · '+(v.localService?'محلي':'خارجي'),v.voiceURI));
  }
  select.value=choice?.voiceURI||'';
  ui('sample').disabled=!choice;
  ui('voiceInfo').textContent=choice?'جرّب النبرة قبل متابعة القراءة.':
    voices.length?'اختر صوتًا من القائمة وجرّبه.':'ثبّت صوتًا عربيًا ضمن أصوات الجهاز ثم أعد فتح ضبط الصوت.';
}
function spokenText(text){
  return String(text||'').normalize('NFKC')
    .replace(/\[ref:[^\]]*\]|https?:\/\/\S+|#[\w-]+/gi,' ')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06EDـ]/g,'')
    .replace(/[^\p{Script=Arabic}\s،.!؟]/gu,' ')
    .replace(/\s+/g,' ').trim();
}
const spokenSteps={
  '#short':'خلينا نبلش بالفكرة الأساسية. شو السؤال اللي ببالك؟',
  '#sec-12':'تعال نتعرف على الحزم السبع. أي حزمة أقرب لسؤالك؟',
  '#sec-13':'هلق مين بيقدر يبلش؟ خلينا نختار جهة ونشوف شو بإيدها تعمل.',
  'explore.html':'خلينا نفتح المستكشف. اختار حركة وشوف شو بتحتاج معها.',
  'annex/':'من الملحق، اختار أول خطوة. شو لازم يتوفر حتى تنجح؟',
  'observatory/':'خلينا نشوف بالمرصد شو تغير. أي دليل ممكن يغير رأيك؟',
  '#decision':'خلينا نحدد مين رح يبلش، وإيمتى منراجع النتيجة.',
  'references/':'خلينا نلاقي الفكرة بالفهرس ونرجع لمكانها بالوثيقة.',
  '#wq-kb-fab':'من مكتبة المصادر، اختار إحالة. شو بيقول المصدر نفسه؟',
  'national-readiness/lab.html':'خلينا نجرب بالمختبر. شو بيصير لو غيرنا شرط واحد؟'
};
function voiceReply(m){
  if(m.referral)return 'بدك شرح أكتر؟ فيك تنقل سؤالك لمساعد الوثيقة وتشوف الدليل.';
  if(m.answer.startsWith('هل تخبرني'))return 'قصدك إنك قرأت هالجزء، أو بدك تعرف من وين تبلش؟';
  if(m.next && (m.answer.startsWith('لنعد')||m.answer.startsWith('آخر موضع')))return 'منرجع سوا على '+label(m.next)+'.';
  if(m.next && m.answer.startsWith('لنراجع'))return 'خد وقتك، منراجع سوا '+label(m.next)+'.';
  if(m.answer.startsWith('أستطيع توجيه'))return 'فيني ساعدك تختار خطوتك الجاية. وللشرح اسأل مساعد الوثيقة.';
  const step=spokenSteps[m.next]||'خلينا نكمل من هون.';
  return m.summary?'حفظت خلاصتك. '+step:step;
}
function guideText(){
  return voiceReply(nextGuide());
}
function announce(text){
  if(voiceMode && !mic && activePage())speak(text,null,true);
}
function announceGuide(){
  const text=guideText();
  if(text!==lastSpoken)announce(text);
}
function speak(text,control,automatic=false){
  if(!activePage() || mic)return;
  if(speech && control && playing===control){stopVoice();return}
  const phrase=spokenText(text);
  if(!phrase || (speech && automatic && speech.text===phrase))return;
  stopVoice();
  if(!voices.length)refreshVoices();
  const voice=selectedVoice();
  if(!voice){
    awaitInteraction=automatic;
    notice(voices.length?'اختر نبرة تناسبك من «ضبط الصوت».':'لم يظهر صوت عربي على جهازك. راجع «ضبط الصوت».');
    return;
  }
  if(!voice.localService && externalVoice!==voice.voiceURI){
    if(automatic)return;
    if(!confirm('هذا الصوت خارجي. هل تسمح بإرسال عبارة النطق إلى خدمته '+(voiceMode?'حتى الكتم أو إغلاق الرفيق؟':'لهذه المرة؟')) || !activePage())return;
    if(voiceMode)externalVoice=voice.voiceURI;
  }
  notice('');
  const ticket=requestNumber;
  const start=()=>{
    if(ticket!==requestNumber || !activePage() || mic || (automatic&&!voiceMode))return;
    return new Promise(resolve=>{
      releaseVoice=resolve;
      try{
        const line=speech=new SpeechSynthesisUtterance(phrase);
        line.voice=voice;line.lang=voice.lang;line.rate=Number(ui('rate').value);
        ui('stop').hidden=false;
        playing=control;
        if(control)control.textContent='إيقاف';
        line.onstart=()=>{if(speech===line)lastSpoken=text};
        line.onend=()=>{
          if(speech!==line)return;
          speech=null;
          stopVoice();
        };
        line.onerror=e=>{
          if(speech!==line)return;
          line.onend();
          awaitInteraction=automatic && e.error==='not-allowed';
          if(!awaitInteraction)notice('تعذّر تشغيل هذا الصوت. جرّب صوتًا آخر من ضبط الصوت.');
        };
        speechSynthesis.speak(line);
      }catch{
        stopVoice();notice('تعذّر بدء النطق في هذا المتصفح.');
      }
    });
  };
  if(navigator.locks){
    navigator.locks.request(storeKey+'.speaking',{ifAvailable:true},lock=>lock && start())
      .catch(()=>{if(ticket===requestNumber)stopVoice()});
  }else start();
}
ui('stop').onclick=stopVoice;
ui('enable').onclick=()=>{
  stopVoice();setMode(!voiceMode);
  try{localStorage.setItem(muteKey,voiceMode?'0':'1')}
  catch{notice('تعذّر حفظ اختيار الكتم على الجهاز.')}
  if(voiceMode)announce(guideText());
};
ui('settings').onclick=()=>{
  const section=ui('sounds');
  section.hidden=!section.hidden;
  ui('settings').setAttribute('aria-expanded',String(!section.hidden));
  if(!section.hidden){refreshVoices();section.scrollIntoView({block:'nearest'})}
};
ui('speaker').onchange=()=>{
  stopVoice();externalVoice=null;
  const v=selectedVoice();
  ui('sample').disabled=!v;
  try{
    if(v?.localService)localStorage.setItem(speakerKey,v.voiceURI);
    else localStorage.removeItem(speakerKey);
  }catch{}
  ui('voiceInfo').textContent=v?.localService?'سيُستخدم هذا الصوت المحلي في زياراتك التالية.':'جرّب الصوت قبل المتابعة.';
};
ui('sample').onclick=()=>speak('أهلين فيك. أنا رفيقتك بالقراءة. شو رأيك نبلش سوا؟');
ui('replay').onclick=()=>speak(lastSpoken||guideText());
shadow.addEventListener('click',e=>{
  if(awaitInteraction && [ui('question'),ui('manage'),ui('save'),ui('tab')].includes(e.target))announce(guideText());
});
window.speechSynthesis?.addEventListener?.('voiceschanged',()=>{
  refreshVoices();
  if(awaitInteraction && selectedVoice()?.localService && navigator.userActivation?.isActive)announce(guideText());
});
setMode(preference(muteKey)!=='1');
refreshVoices();

function installGuide(){
  const guide=document.querySelector('body > .wq-tour-reopen');
  const bar=document.querySelector('.wq-top,header.bar .bar-row');
  if(!guide||!bar)return;
  guide.textContent='دليل الاستخدام';
  bar.append(guide);
}
installGuide();
window.addEventListener('load',installGuide);
if(byId('ai'))new MutationObserver(()=>{
  if(byId('ai').classList.contains('on')&&!ui('panel').hidden)toggle(false);
}).observe(byId('ai'),{attributes:true,attributeFilter:['class']});
window.addEventListener('scroll',schedule,{passive:true});
window.addEventListener('resize',schedule);
window.addEventListener('hashchange',()=>{
  if(slot && location.hash==='#wq-kb-fab')openSourceLibrary();
  schedule();
});
document.addEventListener('click',e=>{
  if(e.target!==container)schedule();
  // Keep internal discovery cards in the opted-in tab. Respect modified clicks.
  if(!tab||e.defaultPrevented||e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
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
if(slot&&byId('wq-kb-panel')){
  new MutationObserver(schedule).observe(byId('wq-kb-panel'),{attributes:true,attributeFilter:['hidden']});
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
  stopVoice();clearTimeout(timer);
  if(!saved&&!tab)return;
  const point=position()||current;
  if(point&&!removed){
    // Match the history entry to a visit without putting dialogue in the URL or history.
    history.replaceState({...history.state,journeyPosition:{id:state.id,point}},'');
  }
});
window.addEventListener('pageshow',e=>{
  if(e.persisted){
    setMode(preference(muteKey)!=='1');
    refreshVoices(true);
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
    if((request.open || request.voice) && request.key.split('#')[0]===route){
      window.addEventListener('load',()=>{
        if(request.id!==state.id || wantSources)return;
        const rate=request.rate||request.voice?.rate;
        if([...ui('rate').options].some(o=>o.value===rate))ui('rate').value=rate;
        toggle(true);
        // Wait for a real interaction on this page before speaking.
        awaitInteraction=voiceMode;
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
  toggle(!!slot&&(!!history.state?.journeyOpen||!!returning));
}
// Preserve a saved checkpoint when the same component is opened in another tab.
// An explicit deep link or a browser history return takes precedence.
if(!returning && saved && !wantSources && !location.search &&
   performance.getEntriesByType('navigation')[0]?.type!=='back_forward'){
  const point=position();
  const match=point && state.visits.find(v=>v.key===point.key && v.edition===edition);
  if(match && (!location.hash || location.hash.slice(1)===match.hash))returning=match;
}
if(returning){current=returning;resume(returning)}
else visit();
render();
})();
