(()=>{
const chapters=[
 ['البداية','ابدأ من مسار الإنسان أو دورك، أو افتح أي حركة مباشرة.',2.78],
 ['الحلقات والحزم','تجمع الحلقات قدرات الإنسان الخمس، وتُظهر الحزم مواضع الحركات.',7.98],
 ['الطرف ومسار الحياة','اختر المدارس والمعلمين ومسار طفل يتعلم أن يفهم ويختار، ثم اعرض ما يتصل بهما.',14.22],
 ['الحركات والعلاقات','افتح ت1 لتقرأ ما يلزم معها، ثم افحص إحدى إحالات الاحتياج.',24.47],
 ['العمل والأداة والمصدر','انتقل من بطاقة ت1 إلى العمل و01-01 والأداة تخ02، وافتح رابط التتبع في سجل البناء.',40.27],
 ['التطبيق والقياس','راجع شروط البدء وعلامة التحرك؛ جرّب القالب ببيانات غير شخصية واحفظه على جهازك. القياس عند الاختبار.',55.72]
];
const dialog=document.createElement('dialog');dialog.className='wq-tour-open';dialog.setAttribute('aria-label','دليل الملحق التنفيذي');dialog.setAttribute('dir','rtl');
dialog.innerHTML='<header><strong>دليل الملحق التنفيذي</strong><button type="button" data-close>تجاوز الشرح</button></header><main><aside><h2>فصول الدليل</h2><nav data-chapters></nav></aside><section class="stage"><div class="screen"><video controls playsinline preload="metadata" poster="tour/poster.jpg" aria-label="شرح مسجل من الملحق التنفيذي"><source src="tour/annex-tour.mp4" type="video/mp4"></video></div><div class="caption" aria-live="polite"><h2 data-title></h2><p data-description></p><span class="note">القياس يُفعّل عند الاختبار. لا تمثل المراجعة المكتبية تحققًا ميدانيًا.</span><details class="narrated-preview" style="margin:.75rem 0;padding:.6rem .8rem;border:1px solid currentColor;border-radius:.6rem"><summary style="cursor:pointer;font-weight:700">تشغيل الجولة الصوتية داخل دليل الملحق</summary><video controls playsinline preload="none" style="display:block;width:100%;max-height:45vh;margin:.6rem 0" aria-label="الجولة الصوتية للملحق التنفيذي"><source src="../audio-preview/annex-narrated-preview.mp4" type="video/mp4">متصفحك لا يدعم عرض الفيديو.</video><a href="../audio-preview/annex-narrated-preview.mp4">فتح الفيديو الصوتي مباشرة</a></details><p class="note"><a href="tour/annex-tour.mp4">الفيديو الأصلي</a></p></div></section></main>';
const reopen=document.createElement('button');reopen.className='wq-tour-reopen';reopen.type='button';reopen.textContent='شاهد دليل الاستخدام';document.body.append(dialog,reopen);
const video=dialog.querySelector('video'),nav=dialog.querySelector('[data-chapters]'),title=dialog.querySelector('[data-title]'),description=dialog.querySelector('[data-description]'),narrated=dialog.querySelector('.narrated-preview video');
const fmt=t=>`${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;let lastFocus=null;
function render(){const i=Math.max(0,chapters.findLastIndex(c=>c[2]<=video.currentTime));[...nav.children].forEach((b,j)=>b.classList.toggle('active',i===j));title.textContent=chapters[i][0];description.textContent=chapters[i][1]}
function close(){video.pause();narrated?.pause();dialog.close();lastFocus?.focus?.({preventScroll:true})}
function open(){lastFocus=document.activeElement;dialog.showModal();dialog.querySelector('[data-close]').focus();render()}
chapters.forEach((c,i)=>{const b=document.createElement('button');b.type='button';b.textContent=`${c[0]} · ${fmt(c[2])}`;b.onclick=()=>{const seek=()=>{video.currentTime=c[2];render();video.play().catch(()=>{description.textContent='اضغط تشغيل في الفيديو للمتابعة.'})};if(video.readyState===0)video.addEventListener('loadedmetadata',seek,{once:true});else seek()};nav.append(b)});
dialog.querySelector('[data-close]').onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close()});reopen.onclick=open;video.addEventListener('timeupdate',render);if(narrated){narrated.addEventListener('play',()=>video.pause());video.addEventListener('play',()=>narrated.pause())}const mediaError=()=>{description.textContent='تعذر تحميل التسجيل. يمكنك تجاوز الشرح واستخدام الملحق دون عائق.'};video.addEventListener('error',mediaError);video.querySelector('source').addEventListener('error',mediaError);
const deep=!!location.hash||!!location.search||!!document.querySelector('#card:not([hidden]), #viewer[open]');if(!deep)open();
})();
