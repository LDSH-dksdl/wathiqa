(()=>{
const chapters=[
 ['ما هذا السجل؟',['هنا نرى ملفات بناء المشروع ومراجعاته ومصادره.','المواد المكتبية لا تعني اعتمادًا رسميًا أو تحققًا ميدانيًا.'],0.94],
 ['كيف أقرأ مراحل البناء؟',['تُرتّب البطاقات طريق القراءة من الحركات والقدرات إلى المخرجات.','هذا ترتيب لفهم الأدلة، وليس جدولًا زمنيًا للتطبيق.'],15.32],
 ['كيف أجد ملفًا؟',['ابدأ بسؤالك أو ابحث بالاسم وصنّف النتائج.','يمكن توسيع البحث إلى داخل المحتوى عند الحاجة.'],34.45],
 ['ماذا أفتح في بطاقة الملف؟',['استعراض المحتوى يفتح مواضع الملف نفسها.','علاقته بالمشروع تشرح موضعه في البناء.'],52.71],
 ['كيف ترتبط الملفات بالمشروع؟',['انتقل من مصدر العمل إلى ما يقابله حين يقدم السجل رابطًا مباشرًا.','قراءة الملف جزء من تتبع الدليل.'],70.56],
 ['كيف أتتبع حركة؟',['في مثال ت5 نرى النص الأصلي والملفات ومواضع الورود.','ورود الرمز لا يثبت تعديله، واختلاف حقل لا يثبت وحده سبب التغيير.'],89.88],
 ['أين المراجعات والنسخ؟',['تفيد سجلات المراجعة في فحص ما وُثّق.','تُقرأ النسخ المرحلية مع المرجع الأحدث.'],123.45],
 ['كيف أصل إلى المصدر؟',['يمكن قراءة موضع الملف داخل السجل أو تنزيل نسخته.','ارجع إلى الموضع نفسه وإلى الوثيقة والملحق المنشورين عند الاستشهاد.'],140.15]
];
const dialog=document.createElement('dialog');dialog.className='wq-tour-open';dialog.setAttribute('aria-label','دليل سجل بناء المشروع');dialog.setAttribute('dir','rtl');
dialog.innerHTML='<header><strong>دليل سجل بناء المشروع</strong><button type="button" data-close>تجاوز الشرح</button></header><main><aside><h2>فصول الدليل</h2><nav data-chapters></nav></aside><section class="stage"><div class="screen"><video controls playsinline preload="metadata" poster="tour/poster.jpg" aria-label="شرح مسجل من سجل بناء المشروع"><source src="tour/development-tour.mp4" type="video/mp4"></video></div><div class="caption" aria-live="polite"><h2 data-title></h2><p data-description></p><span class="note">ورود الرمز لا يثبت تعديله، واختلاف الحقول لا يثبت وحده سبب التغيير.</span><p class="note"><a href="../audio-preview/development-narrated-preview.mp4">معاينة مستقلة بالتعليق الصوتي</a> · <a href="tour/development-tour.mp4">الفيديو الأصلي</a></p></div></section></main>';
const reopen=document.createElement('button');reopen.className='wq-tour-reopen';reopen.type='button';reopen.textContent='شاهد دليل الاستخدام';document.body.append(dialog,reopen);
const video=dialog.querySelector('video'),nav=dialog.querySelector('[data-chapters]'),title=dialog.querySelector('[data-title]'),description=dialog.querySelector('[data-description]');let lastFocus=null;
const fmt=t=>`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;
function render(){const t=video.currentTime||0,i=Math.max(0,chapters.findLastIndex(c=>c[2]<=t)),next=chapters[i+1]?.[2]??(video.duration||160.12),part=t-chapters[i][2]<(next-chapters[i][2])*.53?0:1;[...nav.children].forEach((b,j)=>b.classList.toggle('active',i===j));title.textContent=chapters[i][0];description.textContent=chapters[i][1][part]}
function close(){video.pause();dialog.close();lastFocus?.focus?.({preventScroll:true})}
function open(){lastFocus=document.activeElement;dialog.showModal();dialog.querySelector('[data-close]').focus();render()}
chapters.forEach(c=>{const b=document.createElement('button');b.type='button';b.textContent=`${c[0]} · ${fmt(c[2])}`;b.onclick=()=>{const seek=()=>{video.currentTime=c[2];render();video.play().catch(()=>{description.textContent='اضغط تشغيل في الفيديو للمتابعة.'})};if(video.readyState===0)video.addEventListener('loadedmetadata',seek,{once:true});else seek()};nav.append(b)});
dialog.querySelector('[data-close]').onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close()});reopen.onclick=open;video.addEventListener('timeupdate',render);const mediaError=()=>{description.textContent='تعذر تحميل التسجيل. يمكنك تجاوز الشرح واستخدام السجل دون عائق.'};video.addEventListener('error',mediaError);video.querySelector('source').addEventListener('error',mediaError);
const deep=!!location.hash||!!location.search;if(!deep)open();
})();
