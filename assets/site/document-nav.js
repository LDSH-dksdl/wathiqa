/* Keep the reader's existing click handlers, links, zoom and print behavior. */
(function(){
 function init(){
  var menu=document.querySelector('#app .vw-bar .gn-more');
  if(!menu)return;
  var summary=menu.querySelector('summary');
  const bar=menu.closest('.vw-bar');
  // Limit scroll anchoring suppression to disclosure reflow. Keep it enabled
  // on links so lazy reader pages can settle around deep section targets.
  let resizeFrame;
  function keepLine(e){
    const target=e.composedPath()[0];
    if(target.closest?.('a'))return;
    if(!menu.contains(e.target) && !e.target.closest('#journey-slot,.dt-btn'))return;
    cancelAnimationFrame(resizeFrame);
    document.documentElement.classList.add('reader-resizing');
    resizeFrame=requestAnimationFrame(()=>{
      resizeFrame=requestAnimationFrame(()=>document.documentElement.classList.remove('reader-resizing'));
    });
  }
  bar.addEventListener('click',keepLine,true);
  const reserve=new ResizeObserver(entries=>{
   for(const {target} of entries){
    bar.style.setProperty(target.matches('.gn-panel')?'--menu-space':'--tools-space',target.offsetHeight+'px');
   }
  });
  reserve.observe(menu.querySelector('.gn-panel'));
  reserve.observe(bar.querySelector('.dt-panel'));
  window.addEventListener('pageshow',()=>{
    if(!history.state?.returnMenu)return;
    const restore=()=>summary.focus({preventScroll:true});
    const dialog=document.querySelector('dialog[open]');
    if(dialog)dialog.addEventListener('close',restore,{once:true});
    else restore();
    history.replaceState({...history.state,returnMenu:false},'');
  });
  function close(focus){if(!menu.open)return;menu.open=false;if(focus)summary.focus({preventScroll:true});}
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&menu.open){close(true);}});
  document.addEventListener('click',function(e){if(!menu.contains(e.target))close(false);});
  menu.addEventListener('click',function(e){if(e.target.closest('.gn-card')){
    history.replaceState({...history.state,returnMenu:true},'');
    close(true);
  }});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
/* wathiqa-cover-experiences-fix: keep the strip outside the five-card grid, in both reader orders. */
(function(){
 function fixCover(cover){
  var section=cover.querySelector('.home-more');
  if(!section)return;
  var grid=section.querySelector('.home-more-grid');
  if(!grid)return;
  var strip=section.querySelector('.home-experiences');
  if(!strip){
   strip=document.createElement('a');
   strip.className='home-experiences';
   strip.href='map.html';
   strip.innerHTML='<span class="he-copy"><b>التجارب الحية</b><span>عِش بعض معاني الوثيقة من خلال قصص ومحاكاة واختيارات تفاعلية.</span></span><span class="he-btn">استكشف التجارب ›</span>';
  }
  if(strip.parentElement!==section||grid.nextElementSibling!==strip)grid.after(strip);
 }
 function init(){
  ['tpl-end','tpl-ip'].forEach(function(id){
   var t=document.getElementById(id);
   if(t&&t.content){var cover=t.content.querySelector('.page.front');if(cover)fixCover(cover);}
  });
  document.querySelectorAll('#pages > .page.front').forEach(fixCover);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

/* أدوات الوثيقة: قائمة الشريط العلوي. إفصاح بسيط (زر + لوحة) لا role=menu: Tab بين العناصر، Escape يغلق ويعيد التركيز، والنقر خارجها يغلقها. */
(function(){
 function showIntro(force){
  var incomingHash=window.location.hash.slice(1);
  if(!force&&incomingHash&&incomingHash!=='full')return;
  if(!document.getElementById('pages')||document.getElementById('document-tour-auto'))return;
  var dialog=document.createElement('dialog');
  dialog.id='document-tour-auto';
  dialog.className='document-tour-auto';
  dialog.setAttribute('aria-labelledby','document-tour-auto-title');
  dialog.setAttribute('aria-describedby','document-tour-auto-description');
  dialog.setAttribute('dir','rtl');
  var card=document.createElement('div');card.className='document-tour-auto-card';
  var top=document.createElement('div');top.className='document-tour-auto-top';
  var label=document.createElement('span');label.textContent='الوثيقة الجامعة · جولة تعريفية';
  var skip=document.createElement('button');skip.type='button';skip.className='document-tour-auto-skip';skip.textContent='تجاوز الشرح ←';skip.setAttribute('autofocus','');
  top.append(label,skip);
  var title=document.createElement('h2');title.id='document-tour-auto-title';title.textContent='أهلًا بك في الوثيقة الجامعة';
  var description=document.createElement('p');description.id='document-tour-auto-description';description.textContent='شرح مرئي قصير للواجهة، والمساعد، والاستكشاف والمراجع.';
  var video=document.createElement('video');video.className='document-tour-auto-video';video.controls=true;video.playsInline=true;video.preload='none';video.setAttribute('aria-label','الجولة التعريفية بالوثيقة الجامعة');
  var source=document.createElement('source');source.src=new URL('audio-preview/document-tour-sources-narrated.mp4',document.baseURI).href;source.type='video/mp4';
  video.appendChild(source);
  video.appendChild(document.createTextNode('المتصفح لا يدعم تشغيل الفيديو.'));
  var done=document.createElement('button');done.type='button';done.className='document-tour-auto-skip document-tour-auto-return';done.textContent='العودة إلى الوثيقة';
  card.append(top,title,description,video,done);dialog.appendChild(card);document.body.appendChild(dialog);
  function close(){if(typeof dialog.close==='function'&&dialog.open)dialog.close();else {dialog.removeAttribute('open');dialog.remove();}video.pause();}
  skip.addEventListener('click',close);
  dialog.addEventListener('click',function(e){if(e.target===dialog)close();});
  dialog.addEventListener('close',function(){video.pause();dialog.remove();});
  done.addEventListener('click',function(){close();if(!dialog.open)dialog.remove();});
  if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
 }
 function init(){
  var legacy=document.getElementById('tour');if(legacy)legacy.remove();
  window.openTour=function(){};
  var wrap=document.getElementById('dt');if(!wrap)return;
  var btn=wrap.querySelector('.dt-btn'),panel=wrap.querySelector('.dt-panel');
  if(!btn||!panel)return;
  function isOpen(){return !panel.hidden}
  function set(open,focusBtn){
   panel.hidden=!open;btn.setAttribute('aria-expanded',String(open));
   if(!open&&focusBtn)btn.focus({preventScroll:true});
  }
  btn.addEventListener('click',function(){
   if(!isOpen()){var m=document.querySelector('#app .vw-bar .gn-more[open]');if(m)m.open=false;}
   set(!isOpen(),false);
  });
  panel.addEventListener('click',function(e){
   var it=e.target.closest('.dt-it');if(!it)return;
   if(it.id==='tp-tour'){
    set(false,false);
    showIntro(true);
    return;
   }
   set(false,it.tagName==='A');
  });
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&isOpen()){e.preventDefault();set(false,true);}});
  document.addEventListener('click',function(e){if(isOpen()&&!wrap.contains(e.target))set(false,false);});
  wrap.addEventListener('focusout',function(e){if(isOpen()&&e.relatedTarget&&!wrap.contains(e.relatedTarget))set(false,false);});
  showIntro();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

/* Reading journey belongs to sections 12 and 13, not the global navigation. */
(function(){
 function removeGlobalJourney(){
  document.querySelectorAll('#app .vw-bar .vw-tabs > a.vw-btn[href="reading-12-13.html"]').forEach(function(link){link.remove();});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',removeGlobalJourney,{once:true});else removeGlobalJourney();
})();

/* Independent entry for national readiness. */
(function(){
 function addReadiness(){
  var tabs=document.querySelector('#app .vw-bar .vw-tabs');
  if(!tabs||tabs.querySelector('a[href="national-readiness/"]'))return;
  var a=document.createElement('a');
  a.className='vw-btn';a.href='national-readiness/';a.textContent='ماذا أجرّب؟';a.title='الجاهزية الوطنية';a.setAttribute('aria-label','ماذا أجرّب؟ · الجاهزية الوطنية');
  tabs.insertBefore(a,tabs.querySelector(':scope > .gn-more'));
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addReadiness,{once:true});else addReadiness();
})();
