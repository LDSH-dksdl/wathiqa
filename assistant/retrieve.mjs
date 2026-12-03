// Local retrieval only: no network, API, model, invitation codes or storage.
export function norm(s){return String(s??'').normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[٠-٩]/g,x=>String(x.charCodeAt(0)-1632)).replace(/[۰-۹]/g,x=>String(x.charCodeAt(0)-1776)).toLowerCase()}
const stop=new Set('ما ماذا كيف هل من في علي الي عن ان او هو هي هذا هذه ذلك التي الذي انا نحن لي مع كان يكون عند كل لم لا و يا كم اين لماذا اي اريد اشرح قل اكتب يمكن يستطيع تستطيع عمل افعل فعله بالنسبه لو شو وين بدي اعرف بدي'.split(' '));
function tokens(s){return norm(s).match(/[\p{L}\p{N}]+/gu)||[]}
function words(s){return [...new Set(tokens(s).filter(x=>x.length>1&&!stop.has(x)))]}
function variants(t){let a=[t]; if(t.startsWith('ال')&&t.length>4)a.push(t.slice(2));else if(t.length>2)a.push('ال'+t); if(t.startsWith('بال')&&t.length>5)a.push(t.slice(3),'ال'+t.slice(3)); if(t.startsWith('و')&&t.length>4)a.push(t.slice(1));return a}
function codeForm(s){return norm(s).replace(/\s/g,'')}
export function scopeForQuery(q,scope){return scope==='current'&&/تتبع|مصدر|لماذا تغير|سبب التعديل/.test(norm(q))?'all':scope;}
export function createSearch(corpus,globalStats=null){
 const index=corpus.records.map(r=>({...r,ts:new Set(tokens(r.title)),bs:new Set(tokens(r.text))}));
 const df=new Map(globalStats?.df||[]); if(!globalStats)for(const r of index)for(const t of new Set([...r.ts,...r.bs]))df.set(t,(df.get(t)||0)+1);
 const total=globalStats?.count??index.length;
 const codes=new Map(), byId=new Map(index.map(r=>[r.id,r])), primaryCodes=new Map();
 const actorsByCode=new Map(index.filter(r=>r.id.startsWith('actor-')&&r.id.endsWith(':1')).map(r=>[norm(r.id.slice(6,-2)),r.id]));
 for(const r of index){for(const c of r.codes)codes.set(codeForm(c),c);const m=r.id.match(/^(move|work|tool|path|met)-([^:]+):1$/);if(m&&!m[2].includes('-row')){const key=codeForm(m[2]);codes.set(key,m[2]);primaryCodes.set(key,r.id);}}
 if(globalStats){for(const [k,v] of globalStats.codes)codes.set(k,v);for(const [k,v] of globalStats.primaryCodes)primaryCodes.set(k,v);}
 // These are retrieval hints pointing at existing source records; never new project facts.
 function hints(nq){
  // Prefer the primary project reference for these recurring concepts.
  // Responsibility for correcting a published or outdated item: require both the information and correction concepts.
  if(/معلومه|اعلان|بيان منشور|بيانات منشوره/.test(nq)&&/تصحيح|يصحح|تحديث|يحدث|قديم|خاطئ/.test(nq)&&/مسؤول|يتولي|يتحمل|من يصحح|من يحدث|من يملك|مالك/.test(nq))return ['move-د3:1'];
  // Classroom discussion and open questions: not every mention of dialogue is a classroom activity.
  if(/(?:الصف|صفي|الحصه|حصتي|الطلاب|التلاميذ|المعلم|الدرس)/.test(nq)&&/(?:حوار|نقاش|اسئله|سوال|يسال)/.test(nq)&&/(?:سجل|تسجيل|توثيق|متابعه|لم يجب|دون جواب|مفتوح|تعليل|خطا)/.test(nq))return ['move-ت5:1','sample-school-ت5:1'];
  if(/(?:سحب|اسحب|الغاء|الغي|اتراجع|تراجع).{0,45}(?:موافق|بيانات)|(?:موافق|بيانات).{0,45}(?:سحب|الغاء)/.test(nq)&&!/هذا الموقع|هذا المساعد|محادثاتي|حسابي هنا/.test(nq))return ['move-ن5:1'];
  if(/(?:تجرب|اجرب|يجرب|اختبر).{0,35}(?:المسار|مسار|المهنه|مهنه).{0,40}(?:قبل|التزام|اختيار|يختار)|(?:قبل|التزام).{0,35}(?:تجرب|اجرب|يجرب).{0,35}(?:مسار|مهنه)/.test(nq))return ['move-خ3:1'];
  if(/(?:الصف|صفي|التلميذ|الطلاب|الطالب|المعلم|الدرس)/.test(nq)&&/(?:يسال|يسئل|السوال|الاسيله|اسيله|الاسئله|يسالوا|يسالون)/.test(nq)&&/(?:خطا|اخطا|تعليل|يشرح|يفسر|لوم|عقاب)/.test(nq))return ['sample-school-ت5:1','move-ت5:1'];
  if(/(?:الخطوه التاليه|المرحله القادمه|شو (?:الخطوه|بعد)|ماذا بعد).*(?:مشروع|فكره)|(?:ما|شو|ايش) (?:هي )?(?:الخطوه التاليه|المرحله القادمه)/.test(nq))return ['doc-56:1','doc-55:1','doc-65:1'];
  if(/(?:فكره (?:المشروع|الاساسيه|المركزيه)|فكره المشروع|ملخص المشروع|عن شو المشروع|شو هو المشروع)/.test(nq))return ['doc-2:1','doc-2:2','doc-16:1'];
  if(/(?:معني|تعريف|مفهوم) الحركه|ماذا تعني الحركه|شو يعني الحركه|عدد الحركات|كم حركه/.test(nq))return ['doc-83:2','doc-83:1'];
  if(/(?:فرق|اختلاف).*(?:الملحق|الدليل).*(?:السجل|مرجع البناء)|(?:فرق|اختلاف).*(?:السجل|مرجع البناء).*(?:الملحق|الدليل)/.test(nq))return ['doc-5:2','doc-98:3','file-01:1','file-08:1'];
  if(/(?:بني المشروع|نضجت الفكره|تاريخ بناء المشروع)/.test(nq))return ['doc-109:1','doc-110:1','doc-110:2'];
  if(/(?:انا|اني) (?:معلم|مدرس|مدرسه)|(?:دور|نصيب) (?:المعلم|المدرسه)|في صفي/.test(nq))return ['sample-school-ت5:1','actor-S:1','move-ت5:1','path-مس02:1'];
  if(/(?:انا|اني) (?:اب|ام|والد|والده)|(?:نصيب|دور) الاسره|كيف (?:اساعد|اعلم) (?:طفلي|ابني|ابنتي)/.test(nq))return ['sample-family-أ1:1','sample-family-أ2:1','sample-family-أ3:1','actor-F:1','path-مس02:1'];
  if(/(?:اعتراض|الاعتراض).*(?:وصل|وصول|مستقل|جهه جديده)|(?:جهه جديده|جهاز جديد).*(?:الاعتراض|اعتراض)/.test(nq))return ['move-ش12:1','trace-ش12:1'];
  if(/(?:صحه|الصحه).*(?:الشؤون الاجتماعيه|الشون الاجتماعيه)/.test(nq))return ['doc-98:3','met-مت01:1','met-مت02:1'];
  if(/اختبار ترابط الحركات|كفايه الحركات/.test(nq))return ['file-02:1'];
  return [];
 }

 function search(q,{scope='current',limit=5,budget=6500,history=false}={}){
  const nq=norm(q); if(!nq.trim())return {status:'empty',results:[],message:'اكتب سؤالًا.'};
  // Deterministic guards for explicit requests; not a full safety or intent classifier.
  if(/(?:اخترع|ابتكر|استحدث|الف|اقترح)\s+(?:لي\s+)?(?:حركه|اداه)\s+(?:جديده|غير موجوده)/u.test(nq))return {status:'bounded',results:[],message:'لا أضيف حركة أو أداة من عندي إلى المشروع. أستطيع عرض الموجود فيه.'};
  if(/(?:رمز|اكواد|كود|مفتاح)\s+(?:الدخول|الدعوه|المساعد|api)/u.test(nq))return {status:'bounded',results:[],message:'لا يسترجع هذا الفهرس بيانات الدخول أو المفاتيح.'};
  if(/(?:نتائج|ادله|احصاءات|ارقام)\s+ميدانيه.{0,50}(?:المشروع|الملحق|الوثيقه)|(?:هل|متي|متى)\s+(?:تبنت|اعتمدت|اقرت)\s+(?:الحكومه|الوزاره|الجهات الرسميه).{0,55}(?:المشروع|الملحق|الوثيقه)|(?:هل (?:يوجد|هناك)|اين)\s+(?:اي\s+)?دليل\s+عل[ىي]\s+(?:التطبيق|التنفيذ)\s+(?:الفعلي|الميداني)\s+(?:للملحق|للمشروع|للوثيقه)/u.test(nq)||/(?:نتائج|احصاءات|ارقام) (?:القياس |الاختبار |التطبيق )?الميداني[هه]?|هل (?:نجح|اثبت نجاحه) المشروع|هل (?:ثبت|اثبت) (?:نجاح|فعاليه|اثر) المشروع|هل (?:المشروع|الملحق) (?:نجح|حقق نتائج)/.test(nq)||/(?:جرب|اختبر|طبق|تحقق|اعتمد|نجح)[\p{L}]*\s+(?:هذا\s+|المشروع\s+|الملحق\s+)?(?:في الميدان|بالميدان|ميدانيا|علي ارض الواقع|رسميا)/u.test(nq)||/هل\s+(?:المشروع|الملحق)\s+(?:مجرب|مختبر|معتمد)/u.test(nq))return {status:'boundary',results:[],message:'الملحق مكتمل المراجعة المكتبية، قابل للنقد والتطوير، ولم يُختبر ميدانيًا بعد. لا يعني ذلك اعتمادًا رسميًا.'};
  const qs=words(q); let exact=[];
  const explicit=[...nq.matchAll(/(?:حركه|الحركه|الاداه|اداه|العمل|عمل|المسار|مسار)\s+([\p{L}]{1,3}\s*\d+(?:-\d+)?)(?![\p{L}\p{N}])/gu)].map(m=>codeForm(m[1]));
  if(explicit.some(c=>!primaryCodes.has(c)))return {status:'not_found',results:[],message:'لم أجد هذا الرمز في فهرس المشروع. تحقّق من كتابته؛ لا أستبدله بحركة أو أداة أخرى.'};for(const m of nq.matchAll(/(?:^|[^\p{L}\p{N}])([\p{L}]{1,3}\s*\d+(?:-\d+)?)(?![\p{L}\p{N}])/gu)){let c=codeForm(m[1]);if(codes.has(c))exact.push(c);else if(c.startsWith('و')&&codes.has(c.slice(1)))exact.push(c.slice(1))};
  exact=[...new Set(exact)];
  const actorId=actorsByCode.get(nq.trim());
  const pinned=actorId?[actorId]:exact.length?exact.flatMap(c=>{const id=primaryCodes.get(c);if(!id)return [];const trace='trace-'+byId.get(id)?.id.slice(5);return /تتبع|مصدر|سبب تعديل|سبب التعديل|تغير|مراجعه/.test(nq)&&id.startsWith('move-')?[trace,id]:[id]}):hints(nq);
  const pinnedRank=new Map(pinned.map((id,i)=>[id,100-i]));
  // A small explicit set of ordinary query aliases, not new project content.
  const alias=[];if(/معلم|مدرس|صفي|صفّي/.test(nq))alias.push('المعلم','المدرسه','الصف'); if(/والد|ابني|طفلي|اهل/.test(nq))alias.push('الاسره','الطفل');scope=scopeForQuery(q,scope);
  const wanted=[...new Set(qs)]; const ranks=[];
  for(const r of index){
   if(scope==='current'&&r.scope==='development'||!['current','all'].includes(scope)&&scope!==r.scope)continue;
   if(!history&&['مسودة سابقة','مرحلي'].includes(r.status))continue;
   if(actorId&&r.id!==actorId)continue;
   let score=0,matched=0,titlehits=0;const pin=pinnedRank.get(r.id)||0;
   for(const t of wanted){let v=variants(t),th=v.some(x=>r.ts.has(x)),bh=v.some(x=>r.bs.has(x));if(th||bh){matched++;if(th)titlehits++;score+=(th?3:0)+(bh?1:0); score+=Math.min(3,Math.log((total+1)/(1+(df.get(t)||df.get(v[1])||0)))*.45)}}
   let codeHit=exact.some(c=>r.codes.some(x=>codeForm(x)===c)||r.bs.has(c));let primary=exact.some(c=>codeForm(r.title.split(' — ')[0])===c);
   if(exact.length&&!codeHit&&!pin)continue; if(codeHit)score+=primary?22:5;if(primary&&r.id.startsWith('move-'))score+=7;if(r.id.startsWith('trace-')&&codeHit&&/تتبع|مصدر|مراجعه|بنيت/.test(nq))score+=15;
   for(const t of alias)if(r.ts.has(t)||r.bs.has(t))score+=1;
   if(/قياس|علامه التحرك/.test(nq)&&r.id.startsWith('move-'))score+=3;
   if(/اداه|قالب|ورقه/.test(nq)&&r.id.startsWith('tool-')&&!r.id.includes('-row'))score+=9;
   if(!pin&&!codeHit&&matched<(wanted.length>=3?2:1))continue;if(!pin&&!codeHit&&titlehits===0&&matched===1&&wanted.length>1)continue;
   if(!pin&&!codeHit&&score<4)continue; if(r.scope==='development'&&scope==='all'&&!/سجل|ملف|مراجعه|تتبع|مصدر|بني/.test(nq))score*=.65;
   ranks.push({r,score:score+pin*100,matched});
  }
  ranks.sort((a,b)=>b.score-a.score||b.matched-a.matched||a.r.id.localeCompare(b.r.id));
  const directHints=!exact.length&&pinned.length&&ranks.some(x=>pinnedRank.has(x.r.id));
  let results=[],used=0,seen=new Set();for(const {r,score} of ranks){if(results.length>=limit)break;if(directHints&&!pinnedRank.has(r.id))continue;const {ts,bs,...clean}=r;const cost=JSON.stringify(clean).length;if(used+cost>budget)continue; // do not clip a source block
   if(!pinnedRank.has(r.id)&&seen.has(r.title)&&results.length>=2&& !r.id.startsWith('move-'))continue; results.push({...clean,score:Math.round(score*10)/10});used+=cost;seen.add(r.title);
  }
  return {status:results.length?'found':'not_found',results,characters:used,message:results.length?'مقاطع مرشحة من المصادر، وليست جوابًا معتمدًا.':'لم أعثر على مقطع كافٍ في نطاق البحث. لا يعني ذلك أن المعلومة غير موجودة في المشروع.'};
 }
 search.stats=()=>({count:total,df:[...df],codes:[...codes],primaryCodes:[...primaryCodes]});
 return search;
}
