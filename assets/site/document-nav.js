/* Keep the reader's existing click handlers, links, zoom and print behavior. */
(function(){
 function init(){
  var menu=document.querySelector('#app .vw-bar .gn-more');
  if(!menu)return;
  var summary=menu.querySelector('summary');
  function close(focus){if(!menu.open)return;menu.open=false;if(focus)summary.focus({preventScroll:true});}
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&menu.open){close(true);}});
  document.addEventListener('click',function(e){if(!menu.contains(e.target))close(false);});
  menu.addEventListener('click',function(e){if(e.target.closest('.gn-card'))close(false);});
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
