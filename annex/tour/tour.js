(()=>{
if(document.querySelector('dialog.wq-tour-open'))return;
const dialog=document.createElement('dialog');
dialog.className='wq-tour-open';
dialog.setAttribute('aria-label','دليل الملحق التنفيذي');
dialog.setAttribute('dir','rtl');
dialog.innerHTML=`<header><strong>دليل الملحق التنفيذي</strong><button type="button" data-close>تجاوز الشرح</button></header>
<main><section class="stage narrated-primary"><div class="screen"><video class="primary-narrated-video" controls playsinline preload="none" aria-label="الجولة الصوتية المشكّلة والمصححة للملحق التنفيذي"><source src="../audio-preview/annex-narrated-preview.mp4" type="video/mp4">متصفحك لا يدعم عرض الفيديو.</video></div><div class="caption"><h2>الجولة الصوتية المشكّلة والمصححة</h2><p>يبدأ التشغيل بطلبك.</p><p><a href="../audio-preview/annex-narrated-preview.mp4">فتح الجولة الصوتية مباشرة</a></p><p data-media-status role="status" hidden></p></div></section></main>`;
const reopen=document.createElement('button');
reopen.className='wq-tour-reopen';reopen.type='button';reopen.textContent='شاهد دليل الاستخدام';
document.body.append(dialog,reopen);
const video=dialog.querySelector('video'),status=dialog.querySelector('[data-media-status]');
let lastFocus=null;
function close(){video.pause();if(dialog.open)dialog.close();lastFocus?.focus?.({preventScroll:true})}
function open(){if(dialog.open)return;lastFocus=document.activeElement;dialog.showModal();dialog.querySelector('[data-close]').focus()}
dialog.querySelector('[data-close]').onclick=close;
dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
dialog.addEventListener('close',()=>{if(!dialog.open)video.pause()});
reopen.onclick=open;
video.addEventListener('loadedmetadata',()=>{
  if(video.videoWidth&&video.videoHeight)dialog.style.setProperty('--tour-ratio',String(video.videoWidth/video.videoHeight));
  status.hidden=true;
});
const mediaError=()=>{status.textContent='تعذر تحميل التسجيل. يمكنك فتح الجولة مباشرة أو تجاوز الشرح.';status.hidden=false};
video.addEventListener('error',mediaError);
video.querySelector('source').addEventListener('error',mediaError);
// Keep the contextual entry and its direct link, but use the same modal player.
for(const entry of document.querySelectorAll('details.wq-tour-entry')){
  const embedded=entry.querySelector('video');
  const source=embedded?.querySelector('source');
  if(!source||source.src!==video.querySelector('source').src)continue;
  const launch=document.createElement('button');
  launch.type='button';launch.className='wq-tour-entry-launch';launch.textContent='تشغيل الجولة الصوتية';
  launch.addEventListener('click',open);
  embedded.pause();embedded.replaceWith(launch);
}
const deep=!!location.hash||!!location.search||!!document.querySelector('#card:not([hidden]), #viewer[open]');
if(!deep)open();
})();
