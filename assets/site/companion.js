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
    if(action==='forget' && !saved && !storageWarning){reset();return}
    if(action==='forget'){
      try {localStorage.removeItem(storeKey)}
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
          if(state.messages.length && !confirm('توجد رحلة محفوظة. هل تفتحها وتترك الحوار المؤقت؟'))return;
          state=previous;
        }else if(!saving && previous?.id!==id){
          reset();return;
        }else if(previous && !saving)state=previous;
        edit(state);
        edited=true;
        localStorage.setItem(storeKey,JSON.stringify(state));
        saved=true;storageWarning='';
        if(saving)sessionStorage.removeItem(tempKey);
      } catch(e){
        if(!edited)edit(state);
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
  ui('manage').setAttribute('aria-expanded','false');
  ui('notice').textContent='مُسحت الرحلة والحوار.';
  try{sessionStorage.removeItem(pendingKey)}catch{}
  render();
}
function sync(){
  if(temporary||paused)return;
  try{
    const data=read();
    if(!saved){
      if(data && !state.messages.length){state=data;saved=true;visit(true);render()}
      return;
    }
    if(data?.id!==state.id)reset();
    else {
      if(current && state.visits.some(v=>v.key===current.key)&&!data.visits.some(v=>v.key===current.key))removed=current.key;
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
let removed,current,last='',timer,restoring=false,cancelReturn;
function visit(force=false){
  if(restoring||document.hidden)return;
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
    const page=block?.closest('.page') || [...nav.children].find(p=>!p.hidden && p.dataset.sourceIndex===v.source);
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
  [/المسار القصير|المختصر/,'#short'],[/الحزم|حزمة|القسم 12/,'#sec-12'],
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
  return {q:question,goal,next,claims,answer};

}

const container=document.createElement('div');
container.id='wq-journey';
container.dir='rtl';
const shadow=container.attachShadow({mode:'open'});
const ui=id=>shadow.getElementById('jr-'+id);
const sheet=new CSSStyleSheet();
sheet.replaceSync(`
:host{display:block;position:relative;min-width:0;max-width:100%;color:#fff;font:500 14px/1.65 "Noto Sans Arabic","Tajawal",Tahoma,Arial,sans-serif;letter-spacing:normal;white-space:normal;text-align:right;--gold:#ffdf99;--muted:#c0dddb;--line:#ffffff2e}
*{box-sizing:border-box}
[hidden]{display:none!important}
:host(.floating){position:fixed;right:max(8px,env(safe-area-inset-right));bottom:24dvh;z-index:61;width:max-content;max-width:calc(100vw - 16px)}
:host(.floating.open){width:376px;bottom:max(90px,15dvh)}
#jr-card{background:linear-gradient(112deg,#06343b,#0d5156);border:1px solid #dcb77185;border-radius:16px;box-shadow:0 3px 9px #001c2722;overflow:hidden}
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
#jr-trail a{white-space:nowrap;min-height:30px;font-size:13px;border:1px solid var(--line);border-radius:18px;text-decoration:none;padding:2px 10px;color:#fff}
#jr-trail a[aria-current]{background:#ffdf99;color:#103d40;border-color:#ffe8b7;font-weight:700}
#jr-trail a[aria-current]:before{content:'';border-radius:50%;background:#126464;width:7px;height:7px}
#jr-panel{border-top:1px solid var(--line);max-height:var(--journey-height,min(53dvh,460px));display:flex;flex-direction:column;min-height:0}
:host(.floating) #jr-panel{max-height:58dvh}
#jr-scroll{overflow:auto;overscroll-behavior:contain;padding:10px 12px;scrollbar-width:thin;scrollbar-color:#82b0ae transparent}
#jr-options,#jr-dialogue article{padding:9px 0;border-top:1px solid var(--line);margin-top:8px}
#jr-options .row{margin-top:7px}
#jr-manage{background:#ffdf99;color:#06343b;border:2px solid #fff0c8;font-weight:800;box-shadow:0 0 0 1px #07383d}
#jr-dialogue .assistant-handoff{background:#ffdf99;color:#07383d;border:2px solid #fff0c8;font-weight:800;padding:7px 12px}
#jr-preferences{justify-content:space-between;font-size:13px}
#jr-preferences select{max-width:100%}
#jr-preferences button{margin-inline-start:auto}
#jr-hint{margin-top:8px;padding:8px 11px;background:#082f3666;border-inline-start:2px solid var(--gold);border-radius:9px}
#jr-resume a,#jr-hint a,article a{color:var(--gold);font-weight:bold;text-decoration:underline;text-underline-offset:4px}
#jr-hint a:hover,article a:hover{text-decoration:none}
#jr-dialogue{overflow-wrap:anywhere}
article p{margin:4px 0 7px}
article .question{background:#e2f5ef;color:#143f42;border-radius:12px 12px 2px 12px;padding:6px 10px;width:fit-content;max-width:95%;white-space:pre-wrap}
article .row{font-size:13px}
article button:last-child{margin-inline-start:auto}
form{padding:8px;border-top:1px solid var(--line);background:#042f36}
input{flex:1;width:0;min-width:0;color:#153a40;background:#fff;border:1px solid #fff;padding:6px 9px;min-height:39px;font-size:16px}
input:focus-visible{outline:3px solid #d39f44}
form button{height:39px;min-width:38px;justify-content:center}
.gold{background:var(--gold);color:#163b3f;font-weight:700}
.gold:hover{background:#ffedc5}
#jr-voice[aria-pressed=true]{background:#9e4935}
small,#jr-notice,#jr-warning{color:var(--muted);font-size:13px;display:block}
#jr-notice:not(:empty),#jr-warning:not(:empty){padding:4px 10px;color:#ffdf99}
#jr-consent{margin:9px 0 0}
#jr-consent small{margin-bottom:5px}
@media(max-width:480px){#jr-top{padding:3px 6px}#jr-toggle{font-size:13px}#jr-trail a{font-size:12px;padding:3px 8px}#jr-scroll{padding:7px 9px}#jr-panel{max-height:var(--journey-height,54dvh)}}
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
   <div id="jr-preferences" class="row">
    <select aria-label="هدفي" id="jr-goal"><option value="">هدفي…</option></select>
    <select aria-label="حالتي في هذه المحطة" id="jr-status"></select>
    <button id="jr-manage" aria-expanded="false" aria-controls="jr-options">رحلتي</button>
   </div>
   <div id="jr-options" hidden>
    <small id="jr-memory"></small>
    <div class="row"><button id="jr-remove">احذف محطتي</button><button id="jr-clearChat">امسح الحوار</button><button id="jr-forget">امسح الكل</button></div>
   </div>
   <div id="jr-consent"><small>هل أحفظ رحلتك وحوارك في هذا المتصفح حتى تمسحهما؟ قد يمحوهما المتصفح، خصوصًا في التصفح الخاص.</small>
    <div class="row"><button id="jr-save" class="gold">احفظ هنا</button><button id="jr-temporary">لهذه الصفحة فقط</button></div>
   </div>
   <div id="jr-resume"></div>
   <div id="jr-hint"></div>
   <div id="jr-dialogue" aria-live="polite"></div>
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
let temporary=false;
try{temporary=!!sessionStorage.getItem(tempKey)}catch{}
const notice=msg=>{ui('notice').textContent=msg};
function toggle(open){
  container.classList.toggle('open',open);
  ui('panel').hidden=!open;
  ui('toggle').setAttribute('aria-expanded',String(open));
  ui('name').textContent=slot?'رفيق القراءة':open?'رفيقي · إغلاق':'رفيقي';
  ui('trail').hidden=!slot&&!open;
  if(!open)stopVoice();
  if(slot)history.replaceState({...history.state,journeyOpen:open},'');
  if(open){
    if(byId('ai')?.classList.contains('on'))byId('ai-close')?.click();
    render();
    showCurrent();
    if(saved||temporary)ui('scroll').scrollTop=ui('scroll').scrollHeight;
  }
}
ui('toggle').onclick=()=>toggle(ui('panel').hidden);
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
    const target=state.visits.find(p=>p.key===v.key);
    if(!target){e.preventDefault();return}
    if(target.key.split('#')[0]===route)e.preventDefault();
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
  if(old)return station(old);
  const a=document.createElement('a');
  const [path,id]=key.split('#');
  a.textContent='انتقل إلى '+label(key)+' ←';
  a.href=!path&&slot?'#'+id:rootPath(path)+(id?'#'+id:'');
  if(key==='#wq-kb-fab'){
    if(slot)a.onclick=event=>{event.preventDefault();openSourceLibrary()};
    else a.onclick=async event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button)return;
      event.preventDefault();
      try{sessionStorage.setItem(openSourcesKey,'1')}catch{}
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
  row.append(button('استمع',e=>speak(m.answer,e.currentTarget)));
  if(byId('ai')&&byId('wq-q')){const handoffButton=button('انقل السؤال للمساعد',()=>handoff(m.q));handoffButton.className='assistant-handoff';row.append(handoffButton);}
  row.append(button('حذف',()=>{
    stopVoice();
    change(s=>{s.messages=s.messages.filter(x=>x.id!==m.id)});
    ui('question').focus();
  }));
  article.append(row);
  return article;
}
let trailMark='',dialogueMark='';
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
  ui('consent').hidden=saved||temporary;
  ui('memory').textContent=saved?'الحفظ مفعّل في هذا المتصفح. الزيارة تُسجّل تلقائيًا، والقراءة والفهم تختارهما أنت.':'الرحلة مؤقتة في هذه الصفحة.';
  ui('manage').textContent=saved?'رحلتي · محفوظة':'رحلتي';
  ui('warning').textContent=storageWarning;
  const guide=advise(state,'');
  const recent=state.visits.filter(v=>v.key!==key).sort((a,b)=>b.at-a.at)[0];
  const back=ui('resume');
  back.hidden=key!=='#cover';
  back.replaceChildren();
  if(recent){
    const target=station(recent);
    target.textContent='تابع من آخر موضع · '+label(recent.key)+' ←';
    back.append(target);
  }
  ui('hint').replaceChildren('خطوتك المقترحة · '+guide.answer,link(guide.next));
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
  if(!saved)ui('consent').hidden=options.hidden&&temporary;
};
ui('save').onclick=async()=>{
  temporary=false;paused=false;
  await change(()=>{},'save');
  visit(true);
  if(saved)notice('حُفظت الرحلة والحوار على هذا المتصفح.');
  ui('question').focus();
};
ui('temporary').onclick=()=>{
  temporary=true;
  try{sessionStorage.setItem(tempKey,'1')}catch{}
  render();ui('question').focus();
};
ui('goal').onchange=e=>{
  const goal=e.target.value;
  change(s=>{s.goal=goal});
};
ui('status').onchange=e=>{
  const value=e.target.value,key=current.key;
  change(s=>{const v=s.visits.find(p=>p.key===key);if(v){v.status=value;v.corrected=Date.now()}});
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
  change(s=>{s.messages=[];s.dialogue=uid()});
  notice('مُسح حوار الرفيق.');
};
ui('forget').onclick=()=>{
  if(confirm('مسح رحلة الرفيق وحواره على هذا المتصفح؟'))change(()=>{},'forget');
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
    s.messages.push({...m,id:uid(),at:Date.now()});
    if(m.goal)s.goal=m.goal;
  });
  ui('scroll').scrollTop=ui('scroll').scrollHeight;
  ui('question').focus({preventScroll:true});
};
function handoff(q){
  const opener=byId('tp-ask')||byId('ai-fab');
  if(!opener)return;
  toggle(false);
  if(!byId('ai').classList.contains('on'))opener.click();
  const field=byId('ai').classList.contains('wq-pending')?byId('wq-q'):byId('ai-q');
  if(!field)return;
  if(field.id==='wq-q'&&byId('wq-local').hidden)byId('wq-search-toggle').click();
  if(!field.value||field.value===q||confirm('هل تستبدل مسودة سؤال المساعد بالسؤال المنقول؟'))field.value=q;
  field.focus();
}

// Voice belongs to this page only. Ignore any callback after stop or navigation.
let mic,speech,playing;
function stopVoice(){
  const old=mic;
  mic=null;
  try{old?.abort()}catch{}
  ui('voice').setAttribute('aria-pressed','false');
  if(speech){
    speech=null;
    speechSynthesis.cancel();
    playing.textContent='استمع';
  }
  notice('');
}
ui('voice').onclick=()=>{
  if(mic){stopVoice();return}
  stopVoice();
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Recognition){notice('الإملاء غير متاح. اكتب سؤالك هنا.');return}
  if(!confirm('قد يرسل المتصفح صوتك لخدمة خارجية لتحويله إلى نص. لا يحتفظ الرفيق بتسجيل. هل تبدأ الإملاء؟'))return;
  try{
    const recording=mic=new Recognition();
    recording.lang='ar-SA';
    recording.interimResults=false;
    recording.continuous=false;
    recording.onresult=e=>{
      if(mic!==recording||document.hidden)return;
      ui('question').value=e.results[0][0].transcript.slice(0,800);
      ui('question').focus();stopVoice();
    };
    recording.onend=()=>{if(mic===recording)stopVoice()};
    recording.onerror=()=>{
      if(mic!==recording)return;
      stopVoice();notice('تعذّر الإملاء. يمكنك كتابة السؤال.');
    };
    recording.start();
    ui('voice').setAttribute('aria-pressed','true');
    notice('أستمع… اضغط الميكروفون للإيقاف.');
  }catch{stopVoice();notice('تعذّر الإملاء. يمكنك كتابة السؤال.')}
};
function speak(text,control){
  if(speech&&playing===control){stopVoice();return}
  stopVoice();
  const fallback=()=>notice('تعذّر النطق بالعربية. الإجابة متاحة للقراءة.');
  try{
    const list=speechSynthesis.getVoices().filter(v=>/^ar(\b|_)/i.test(v.lang));
    const voice=list.find(v=>v.localService)||list[0];
    if(!voice)return fallback();
    if(!voice.localService&&!confirm('قد يرسل المتصفح نص الإجابة إلى خدمة نطق خارجية. هل تتابع؟'))return;
    const line=speech=new SpeechSynthesisUtterance(text);
    line.voice=voice;line.lang=voice.lang;
    playing=control;playing.textContent='إيقاف';
    line.onend=()=>{if(speech===line){speech=null;control.textContent='استمع'}};
    line.onerror=()=>{if(speech===line){line.onend();fallback()}};
    speechSynthesis.speak(line);
  }catch{stopVoice();fallback()}
}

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
document.addEventListener('click',e=>{if(e.target!==container)schedule()});
document.querySelector('.vw-stage')?.addEventListener('scroll',schedule,{passive:true});
// When the mobile header grows beyond the viewport, keep both floating controls
// below it until scrolling brings the body back into view.
function placeTools(){
  const bottom=slot.closest('header').getBoundingClientRect().bottom;
  const shift=Math.max(0,Math.ceil(bottom-innerHeight+94));
  document.documentElement.style.setProperty('--reader-fab-shift',shift+'px');
}
if(slot)window.addEventListener('scroll',placeTools,{passive:true});
if(slot)new ResizeObserver(()=>{
  placeTools();
  document.documentElement.style.setProperty('--vw-bar-h',slot.closest('header').offsetHeight+'px');
}).observe(slot.closest('header'));
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)stopVoice();
  else sync();
});
window.addEventListener('pagehide',()=>{stopVoice();clearTimeout(timer);visit()});
window.addEventListener('pageshow',e=>{
  if(e.persisted){sync();toggle(!!slot&&!!history.state?.journeyOpen)}
  schedule();
});
let returning;
try{
  const request=JSON.parse(sessionStorage.getItem(pendingKey));
  if(request?.id===state.id){
    returning=state.visits.find(v=>v.key===request.key&&v.key.split('#')[0]===route);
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
  toggle(!!slot&&!!history.state?.journeyOpen);
}
if(returning){current=returning;resume(returning)}
else visit();
render();
})();
