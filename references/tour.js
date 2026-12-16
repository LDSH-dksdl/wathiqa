(function(){'use strict';
 const d=document.getElementById('explorer-tour'),op=document.getElementById('tour-open'),v=document.getElementById('tour-video'),voice=document.querySelector('.tour-primary-voice video'),originalDetails=document.querySelector('.tour-original-preview'),close=document.getElementById('tour-close'),start=document.getElementById('tour-start'),example=document.getElementById('tour-example');
 if(!d||!op||typeof d.showModal!=='function')return;
 if(voice&&v){voice.addEventListener('play',()=>v.pause());v.addEventListener('play',()=>voice.pause())}originalDetails?.addEventListener('toggle',()=>{if(!originalDetails.open)v.pause()})
 let prior=null,next=null;
 function open(){if(d.open)return;prior=document.activeElement;d.showModal();document.documentElement.classList.add('tour-lock');close.focus({preventScroll:true})}
 function stopPlayback(){v?.pause();voice?.pause()}
 function finish(action){next=action;stopPlayback();d.close()}
 op.addEventListener('click',open);close.addEventListener('click',()=>finish('return'));start.addEventListener('click',()=>finish('search'));example.addEventListener('click',()=>finish('example'));
 d.addEventListener('cancel',e=>{e.preventDefault();finish('return')});
 d.addEventListener('close',()=>{stopPlayback();document.documentElement.classList.remove('tour-lock');const action=next;next=null;if(action==='example'){const q=document.getElementById('gd-q');if(q)q.value='ما يطلبه إعلان الوظيفة';location.hash='q='+encodeURIComponent('ما يطلبه إعلان الوظيفة');requestAnimationFrame(()=>q?.focus());}else if(action==='search'){const q=document.getElementById('gd-q');(q&&q.getClientRects().length?q:op).focus()}else{const target=prior&&prior!==document.body&&prior.isConnected?prior:op;target.focus({preventScroll:true})}});
 op.hidden=false;
 // A deep link or restored hash/query must never be covered by introductory content.
 if(!location.hash&&!location.search)open();
})();

/* Chapter timing is generated from the recorded interaction sequence, not guessed. */
(function(){'use strict';
 const data={"chapters":[{"title":"البداية","desc":"تعرّف على المستكشف، وابدأ بالبحث أو بأحد أبواب المعرفة الثمانية.","start":0.0,"end":10.52},{"title":"البحث","desc":"ابحث بعنوان أو كلمة، ثم اختر نوع المعرفة لتضييق النتائج.","start":10.52,"end":23.08},{"title":"التصفية","desc":"اختر القدرة والحزمة والطرف ومسار الحياة وفق الحاجة؛ امسح التصفية للعودة.","start":23.08,"end":36.96},{"title":"جزر المعرفة","desc":"افتح خريطة العلاقات، واختر مجموعة، ثم انتقل إلى معرفة مرتبطة وارجع.","start":36.96,"end":57.44},{"title":"المصادر","desc":"افتح تفاصيل المعرفة، وتعرّف على الموضع الأصلي وسجل البناء والكتاب والإحالة.","start":57.44,"end":67.84},{"title":"القدرات والحزم","desc":"استكشف مصفوفة القدرات الخمس والحزم السبع، واضغط خلية لتعرض حركاتها.","start":67.84,"end":76.28},{"title":"صفحة الكتاب","desc":"اختر أحد الكتب الثلاثة ورقم الصفحة، واعرض مداخلها وروابطها.","start":76.28,"end":86.92},{"title":"اكتمال الصلات","desc":"اعرف ما هو مرتبط وما ينقصه ارتباط مسجل، دون اعتبار العدد دليلًا على الفاعلية.","start":86.92,"end":98.16},{"title":"حفظ النتائج","desc":"احفظ نتائج البحث محليًا، أو انسخ الإحالة من بطاقة المعرفة للرجوع إليها.","start":98.16,"end":114.52}],"cues":[{"time":0.0,"text":"ابدأ من البحث أو من أحد أبواب المعرفة."},{"time":3.0,"text":"ثمانية أبواب تربط المعارف بالوثيقة والملحق وسجل البناء."},{"time":6.6,"text":"اختر باب الحركات."},{"time":7.32,"text":"تظهر الحركات بأسمائها ومواضعها وعلاقاتها."},{"time":10.52,"text":"اضغط على البحث."},{"time":11.24,"text":"يمكنك الكتابة بلغة طبيعية دون حفظ الرموز."},{"time":13.04,"text":"اكتب المعلم لتجد المعارف المطابقة عبر الفئات."},{"time":16.64,"text":"اختر الأطراف من مرشحات النتائج."},{"time":17.36,"text":"تظهر الأطراف المطابقة فقط."},{"time":20.36,"text":"اضغط مسح كل شيء."},{"time":21.08,"text":"يعود المستكشف إلى أبواب المعرفة."},{"time":23.08,"text":"افتح التصفية المتقدمة."},{"time":23.8,"text":"تستطيع الجمع بين القدرة والحزمة والطرف والمسار."},{"time":26.8,"text":"اختر قدرة الإنسان."},{"time":27.52,"text":"تظهر الحركات المرتبطة بالقدرة المختارة."},{"time":30.52,"text":"أضف الحزمة المناسبة."},{"time":31.24,"text":"تضيق النتائج وفق الشرطين معًا."},{"time":34.24,"text":"امسح التصفية."},{"time":34.96,"text":"يمكنك بدء استكشاف جديد في أي وقت."},{"time":36.96,"text":"ابحث باسم المعرفة التي تهمك."},{"time":39.36,"text":"اضغط خريطة العلاقات بجانب النتيجة."},{"time":40.08,"text":"تظهر الجزر من العلاقات المسجلة فعلًا."},{"time":43.68,"text":"اختر جزيرة «تعتمد على»."},{"time":44.4,"text":"تظهر المعارف التي تعتمد عليها الحركة."},{"time":47.4,"text":"اختر الاختبار العملي."},{"time":48.12,"text":"تتغير الخريطة بحسب المعرفة الجديدة."},{"time":51.32,"text":"الرجوع يعيدك إلى المعرفة السابقة."},{"time":54.32,"text":"ارجع إلى التفاصيل."},{"time":55.04,"text":"العرض النصي يبقى متاحًا أيضًا."},{"time":57.44,"text":"زر افتح الموضع يقودك إلى النص الأصلي في الملحق."},{"time":61.04,"text":"كيف بُني يربط المعرفة بموضعها في سجل البناء."},{"time":64.24,"text":"مواضع الكتب تربطك بصفحة المعرفة في نسخة المراجعة."},{"time":67.84,"text":"افتح القدرات × الحزم."},{"time":68.56,"text":"كل خلية تعرض عدد الحركات في تقاطع قدرة وحزمة."},{"time":72.16,"text":"اضغط خلية فيها حركات."},{"time":72.88,"text":"تنتقل إلى الحركات المطابقة لذلك التقاطع."},{"time":76.28,"text":"افتح من صفحة الكتاب."},{"time":77.0,"text":"اختر الكتاب الذي تقرأه ثم اكتب رقم الصفحة."},{"time":80.2,"text":"مثال: الصفحة ٢٠ من الوثيقة الجامعة."},{"time":82.6,"text":"اضغط اعرض."},{"time":83.32,"text":"تظهر المداخل، مع رابط الصفحة في الكتاب."},{"time":86.92,"text":"افتح اكتمال الصلات."},{"time":87.64,"text":"جدول يوضح الصلات المسجلة وما ينقص منها."},{"time":91.04,"text":"الاكتمال هنا عدّ للإحالات، لا حكم على صحة المعرفة."},{"time":94.44,"text":"اضغط اعرض الباقي."},{"time":95.16,"text":"تظهر الحركات التي ينقصها الارتباط المحدد."},{"time":98.16,"text":"يمكن تنزيل النتائج المطابقة في ملف CSV."},{"time":100.96,"text":"اضغط تنزيل النتائج."},{"time":101.68,"text":"يُنشأ ملف النتائج محليًا دون إرسال البحث."},{"time":104.48,"text":"افتح تفاصيل المعرفة."},{"time":105.2,"text":"تستطيع نسخ الرابط أو الإحالة المرجعية."},{"time":107.8,"text":"اضغط نسخ الإحالة."},{"time":108.52,"text":"إن منع المتصفح النسخ، يظهر حقل للنسخ اليدوي."},{"time":111.52,"text":"الآن تابع استكشافك بنفسك، بطريقتك."}]};
 const v=document.getElementById('tour-video'),strip=document.getElementById('tour-chapters'),title=document.getElementById('tour-chapter-title'),desc=document.getElementById('tour-chapter-desc'),step=document.getElementById('tour-step-text'),err=document.getElementById('tour-playback-error');
 if(!v||!strip||!title||!desc||!step||!err)return;
 let pending=null,active=-1,lastCue=-1;
 function time(s){let n=Math.floor(s);return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')}
 const buttons=data.chapters.map((c,i)=>{const b=document.createElement('button');b.type='button';b.dataset.chapter=String(i);b.setAttribute('aria-label','شغّل فصل '+c.title+' عند '+time(c.start));const label=document.createElement('span');label.textContent=c.title;const stamp=document.createElement('small');stamp.textContent=time(c.start);b.append(label,stamp);b.addEventListener('click',()=>select(i));strip.append(b);return b});
 function paint(t){
  let i=0,k=0;for(let j=0;j<data.chapters.length;j++)if(data.chapters[j].start<=t+.018)i=j;for(let j=0;j<data.cues.length;j++)if(data.cues[j].time<=t+.018)k=j;
  if(i!==active){active=i;buttons.forEach((b,j)=>{if(j===i)b.setAttribute('aria-current','true');else b.removeAttribute('aria-current')});title.textContent=data.chapters[i].title;desc.textContent=data.chapters[i].desc}
  if(k!==lastCue){lastCue=k;step.textContent=data.cues[k].text}
 }
 function seek(t){try{v.currentTime=Math.max(0,Math.min(t,Number.isFinite(v.duration)?v.duration:t));return true}catch(e){return false}}
 function select(i){const c=data.chapters[i];if(!c)return;err.hidden=true;pending=c.start+.04;paint(pending);
  if(v.readyState>=1&&seek(pending))pending=null;
  // Play is called in the click handler, so no autoplay is requested on arrival.
  const p=v.play();if(p&&p.catch)p.catch(()=>{err.hidden=false});
 }
 v.addEventListener('loadedmetadata',()=>{if(pending!==null&&seek(pending)){paint(pending);pending=null}else paint(v.currentTime)});
 for(const name of ['timeupdate','seeked','seeking','ended'])v.addEventListener(name,()=>{if(pending===null)paint(v.currentTime)});
 v.addEventListener('playing',()=>{err.hidden=true});v.addEventListener('error',()=>{err.hidden=false;pending=null});
 strip.addEventListener('keydown',e=>{const i=buttons.indexOf(document.activeElement);if(i<0)return;let n=i;if(e.key==='ArrowLeft')n=Math.min(buttons.length-1,i+1);else if(e.key==='ArrowRight')n=Math.max(0,i-1);else if(e.key==='Home')n=0;else if(e.key==='End')n=buttons.length-1;else return;e.preventDefault();buttons[n].focus()});
 paint(0);
})();


/* Mirror the existing chapter buttons on the visual timeline; one timing source. */
(function(){'use strict';
 const source=document.getElementById('tour-chapters'),timeline=document.getElementById('tour-timeline'),panel=document.querySelector('.tour-now');
 if(!source||!timeline||!panel)return;
 const originals=Array.from(source.querySelectorAll('button[data-chapter]'));
 if(originals.length!==9)return;
 const copies=originals.map(b=>{const c=b.cloneNode(true);c.addEventListener('click',()=>b.click());timeline.append(c);return c});
 function sync(){originals.forEach((b,i)=>{const a=b.getAttribute('aria-current')==='true';if(a){copies[i].setAttribute('aria-current','true');panel.dataset.chapter=b.dataset.chapter}else copies[i].removeAttribute('aria-current')})}
 const ob=new MutationObserver(sync);ob.observe(source,{subtree:true,attributes:true,attributeFilter:['aria-current']});sync();
 timeline.addEventListener('keydown',e=>{const i=copies.indexOf(document.activeElement);if(i<0)return;let n=i;if(e.key==='ArrowLeft')n=Math.min(copies.length-1,i+1);else if(e.key==='ArrowRight')n=Math.max(0,i-1);else if(e.key==='Home')n=0;else if(e.key==='End')n=copies.length-1;else return;e.preventDefault();copies[n].focus()});
})();
