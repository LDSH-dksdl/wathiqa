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