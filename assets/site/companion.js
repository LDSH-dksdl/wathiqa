/* Shared across the reader and its tools. No network, account or assistant storage. */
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
const sections = ['','من أين بدأ المشروع','السؤال الأم','الغاية والمرجعية','الإنسان والمجتمع',
  'الفكرة المركزية','المفاهيم التأسيسية','خريطة الإمكان الإنساني','الجدول الأم','ثلاثة مسارات للعمل',
  'قراءة الواقع','أصغر حزمة كافية','الحزم السبع','الجهات ونصيب كل جهة','القدرة',
  'القياس والتعلّم','تجارب العالم','ما ينتجه المشروع','أين يقف المشروع','الخطوة التالية','نضج الفكرة','أسئلة مفتوحة'];
const modes = {short:'المسار القصير',decision:'القرار',idea:'الفكرة في صفحة', 'sec-toc':'الفهرس', cover:'الغلاف'};
const rootPath = path => new URL(path || 'index.html', base);
const label = key => {
  const [path,id] = key.split('#');
  if (path) return pages[path] || 'الوثيقة';
  return modes[id] || sections[Number(id?.slice(4))] || 'الوثيقة';
};
const arabic = n => Number(n).toLocaleString('ar-EG');
const uid = () => crypto.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
const storeKey='wathiqa.reading-journey';
const pendingKey=storeKey+'.return';
const tempKey=storeKey+'.temporary';
const edition='2026.12';
const fresh=()=>({version:1,id:uid(),dialogue:uid(),goal:'',visits:[],messages:[]});
const statuses=['زرت','قرأت','فهمت','أحتاج مراجعة'];
let state=fresh(), saved=false, storageWarning='', paused=false;
const valid = s => s && s.version===1 && typeof s.id==='string' && Array.isArray(s.visits)
  && s.visits.every(v=>v && typeof v.key==='string' && Object.hasOwn(pages,v.key.split('#')[0])
    && typeof v.hash==='string' && statuses.includes(v.status)) && Array.isArray(s.messages)
  && s.messages.every(m=>m && typeof m.q==='string' && typeof m.answer==='string');
function read(){
  const raw=localStorage.getItem(storeKey);
  if (!raw) return null;
  const data=JSON.parse(raw);
  if (!valid(data)) throw Error('version');
  return data;
}
function unavailable(error){
  saved=false;
  storageWarning=error.message==='version'?'نسخة محفوظة غير متوافقة. لن نكتب فوقها.':
    'تعذّر الحفظ على المتصفح. يمكنك متابعة الرحلة مؤقتًا هنا.';
}
try {
  if (!sessionStorage.getItem(tempKey)) {
    const data=read();
    if(data){state=data;saved=true}
  }
} catch(e){unavailable(e)}
// Read under the same lock as the write. A stale tab must never recreate a cleared journey.
function change(edit, action='edit'){
  const id=state.id;
  const run=()=>{
    if(id!==state.id) return;
    if(action==='forget'){
      try {localStorage.removeItem(storeKey)}
      catch(e){storageWarning='تعذّر المسح. راجع تخزين الموقع في المتصفح.';render();return}
      reset();
      return;
    }
    const saving=action==='save';
    if(saved || saving){
      try {
        const previous=read();
        if(saving && previous){
          state=previous;saved=true;
        }else if(!saving && previous?.id!==id){
          reset();return;
        }else if(previous) state=previous;
        edit(state);
        localStorage.setItem(storeKey,JSON.stringify(state));
        saved=true;storageWarning='';
        if(saving)sessionStorage.removeItem(tempKey);
      } catch(e){
        if(!saved || e.name!=='QuotaExceededError') {
          if(e.message!=='version' && e.name!=='QuotaExceededError')edit(state);
        }
        unavailable(e);
      }
    }else edit(state);
    render();
  };
  if((saved||action!=='edit') && navigator.locks) return navigator.locks.request(storeKey,run);
  run();
}
function reset(){
  state=fresh(); saved=false; paused=true; storageWarning='';
  stopVoice();
  ui('question').value='';
  ui('options').hidden=true;
  ui('notice').textContent='مُسحت الرحلة والحوار.';
  try{sessionStorage.removeItem(pendingKey)}catch{}
  render();
}
function sync(){
  if(!saved)return;
  try{
    const data=read();
    if(data?.id!==state.id)reset();
    else {state=data;render()}
  }catch(e){unavailable(e);render()}
}
window.addEventListener('storage',e=>{
  if(e.key===storeKey||e.key===null)sync();
});

// Only known anchors and structured choices travel. Omit search text, forms and URL queries.
function componentHash(){
  const raw=location.hash.slice(1);
  if(/^[a-z][\w-]{0,62}$/i.test(raw) && (byId(raw)||/^s\d+$/.test(raw)))return raw;
  const allow=['move','actor','path','fn','scope','ref','tool','work','capacity','bundle','group-select',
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
  Object.assign(point,{key:'#'+key, hash:key, mode:m, order:host.dataset.order, orientation:host.dataset.orientation,
    source:page.dataset.sourceIndex, block:block?.dataset.readingKey, zoom:host.dataset.zoom,
    offset:Math.round((edge-rect.top)/Math.max(1,rect.height)*10000)/10000,
    x:document.querySelector('.vw-stage').scrollLeft});
  return point;
}
let current, last='', timer, restoring=false;
function visit(force=false){
  if(restoring||document.hidden)return;
  const point=position();
  if(!point)return;
  current=point;
  const mark=JSON.stringify(point);
  if(!force && mark===last)return;
  last=mark;
  if(paused){render();return}
  change(s=>{
    const found=s.visits.find(v=>v.key===point.key);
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
    const page=block?.closest('.page') || [...nav.children].find(p=>!p.hidden && p.dataset.sourceIndex===v.source);
    if(page && !page.hidden){
      const r=page.getBoundingClientRect();
      scrollTo(0,scrollY+r.top+(v.offset||0)*r.height-topEdge()-18);
      document.querySelector('.vw-stage').scrollLeft=v.x||0;
    }
  }
  function finish(){restoring=false;schedule()}
  for(const e of ['pointerdown','wheel','keydown'])window.addEventListener(e,finish,{once:true,passive:true});
  requestAnimationFrame(()=>requestAnimationFrame(align));
  setTimeout(align,230);
  setTimeout(()=>{align();finish()},550);
}
function returnTo(v){
  const path=v.key.split('#')[0];
  if(path===route){
    if(!slot)location.hash=v.hash;
    resume(v);
  }else if(saved){
    try{sessionStorage.setItem(pendingKey,JSON.stringify({id:state.id,key:v.key}))}catch{}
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
  'references/':['ارجع إلى أصل الفكرة وتحقق من سندها.','ميّز بين ما يقوله المصدر وما استنتجته أنت.'],
  'national-readiness/lab.html':['جرّب القرار على حالة واقعية.','سمِّ عائقًا قد يغيّر أولوية التدخل.']
};
const paths={
  learn:['#short','#sec-12','#sec-13','explore.html','annex/','observatory/'],
  apply:['#sec-12','#sec-13','explore.html','annex/','national-readiness/lab.html','#decision'],
  decide:['#short','#sec-13','annex/','#decision'],
  research:['#short','references/','observatory/']
};
const goals={learn:'أفهم الفكرة',apply:'أطبّقها',decide:'أتخذ قرارًا',research:'أتحقق من المصادر'};
const normalize=text=>text.replace(/[\u064b-\u065fـ]/g,'').replace(/[إأآ]/g,'ا').replace(/[٠-٩]/g,n=>'٠١٢٣٤٥٦٧٨٩'.indexOf(n));
const topics=[
  [/المسار القصير|المختصر/,'#short'],[/الحزم|حزمة|القسم 12/,'#sec-12'],
  [/الجهات|نصيب|القسم 13/,'#sec-13'],[/المستكشف|الحركات/,'explore.html'],
  [/الملحق/,'annex/'],[/المرصد/,'observatory/'],[/المراجع|المصادر/,'references/'],
  [/المختبر/,'national-readiness/lab.html'],[/صفحة القرار/,'#decision']
];
function advise(s,question){
  const q=normalize(question);
  const goal=/اطبق|تطبيق|انفذ/.test(q)?'apply':/اتخذ قرار|اصنع قرار/.test(q)?'decide':
    /اتحقق|اوثق/.test(q)?'research':/اريد ان افهم/.test(q)?'learn':s.goal||'learn';
  const path=paths[goal];
  const mentioned=topics.map(([re,k])=>[q.search(re),k]).filter(([i])=>i>=0).sort((a,b)=>a[0]-b[0]);
  const reported=new Set(),review=new Set();
  let prev=0,claim='';
  for(const [i,key] of mentioned){
    const part=q.slice(prev,i);
    if(/لم |ما فهمت|صعب|اراجع|اشرح|راجع/.test(part))claim='review';
    else if(/قرات|فهمت|انهيت|اطلعت/.test(part))claim='reported';
    else if(/[؟.]/.test(part))claim='';
    if(claim==='reported')reported.add(key);
    if(claim==='review')review.add(key);
    prev=i;
  }
  const done=new Set(s.visits.filter(v=>[statuses[1],statuses[2]].includes(v.status)).map(v=>v.key));
  for(const key of reported)done.add(key);
  const previous=s.messages.at(-1);
  const here=current?.key;
  const follow=previous && /ثم ماذا|بعدها|بعد ذلك|التالي|وبعد/.test(q);
  const focus=mentioned.at(-1)?.[1] || (follow?previous.next:here);
  const start=Math.max(0,path.indexOf(focus)+1);
  const pending=path.find(k=>s.visits.some(v=>v.key===k && v.status===statuses[3])&&!reported.has(k));
  let next=[...review][0] || pending || path.slice(start).find(k=>!done.has(k)) || path.find(k=>!done.has(k));
  if(/اين كنت|اين توقفت|ارجع|اعود/.test(q)){
    const last=s.visits.filter(v=>v.key!==here).sort((a,b)=>b.at-a.at)[0];
    if(last)return {q:question,answer:'آخر موضع سابق لك في «'+label(last.key)+'». يمكنك العودة إليه من المسار.',next:last.key};
  }
  if(/لماذا|كيف اختبر/.test(q)&&!mentioned.length&&steps[previous?.next])next=previous.next;
  if(!next)next=goal==='research'?'references/':'national-readiness/lab.html';
  const reason=review.size||pending?'لنراجع هذه المحطة. ':reported.size?'بناءً على ما أخبرتني به، ':
    done.size?'بحسب ما سجّلته، ':s.visits.length>1?'الزيارة وحدها لا تثبت الفهم. ':'';
  const check=/تمكن|ينقص|يكف|اتقن|اختبر/.test(q)?' لاختبار فهمك، جرّب دون الرجوع إلى النص. ':' ';
  return {q:question,goal,next,answer:reason+steps[next][0]+check+steps[next][1]};
}
