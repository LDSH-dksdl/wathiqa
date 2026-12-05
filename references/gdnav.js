/* شريط صفحة الدليل: يغلق القوائم بـ Escape والضغط خارجها ويعيد التركيز، ولا يحرّك الوثيقة. */
(function(){
 var root=document.documentElement;root.setAttribute('data-gdnav','');
 function ready(f){if(document.readyState!=='loading')f();else document.addEventListener('DOMContentLoaded',f);}
 ready(function(){
  var nav=document.querySelector('.gn-nav');if(!nav)return;
  var ds=[].slice.call(nav.querySelectorAll('details'));
  function closeAll(except,focus){ds.forEach(function(d){if(d!==except&&d.open){d.open=false;if(focus)d.querySelector('summary').focus();}});}
  ds.forEach(function(d){d.addEventListener('toggle',function(){if(d.open)closeAll(d,false);});});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'){var o=ds.filter(function(d){return d.open;})[0];if(o){o.open=false;o.querySelector('summary').focus();}}});
  document.addEventListener('click',function(e){if(!nav.contains(e.target))closeAll(null,false);});
  var f=nav.querySelector('.gn-find');
  if(f)f.addEventListener('click',function(e){var q=document.getElementById('gd-q');if(q){e.preventDefault();var tab=document.getElementById('t-browse');if(tab&&tab.getAttribute('aria-selected')!=='true')tab.click();q.focus({preventScroll:false});}});
 });
})();
