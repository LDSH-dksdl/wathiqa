/* Isolated preview of the experiment narration controls. */
(function(){
'use strict';
var base='bayan-v4/media/';
var active=null;
function pause(){
  document.querySelectorAll('.bayan-media').forEach(function(m){m.pause();});
}
function media(kind,src){
  var el=document.createElement(kind);
  el.className='bayan-media'; el.controls=true; el.preload='none'; el.src=base+src;
  if(kind==='video') el.playsInline=true;
  el.addEventListener('play',function(){
    document.querySelectorAll('.bayan-media').forEach(function(m){if(m!==el)m.pause();});
  });
  return el;
}
function make(tag,cls,txt){
  var el=document.createElement(tag); if(cls)el.className=cls;
  if(txt)el.textContent=txt; return el;
}
function button(txt,fn){
  var b=make('button','bayan-action',txt);b.type='button';b.addEventListener('click',fn);return b;
}
var dialog=make('dialog','bayan-dialog');
dialog.setAttribute('dir','rtl');dialog.setAttribute('aria-label','شرح التجارب');
document.body.appendChild(dialog);
function show(mode){
  pause(); dialog.replaceChildren();
  var close=button('إغلاق ×',function(){dialog.close();});
  dialog.appendChild(close);
  if(mode==='video'){
    dialog.appendChild(make('h2','','شرح التجارب على الخريطة'));
    dialog.appendChild(media('video','main.mp4'));
  }else{
    dialog.appendChild(make('h2','','جرّب أنت'));
    dialog.appendChild(make('p','','اختر تدفق المعلومات، ثم افتح بطاقة دولة. قارن ما حدث وما أخذناه وحدود التوثيق، ثم جرّب بطاقة أخرى.'));
    dialog.appendChild(media('audio','summary.mp3'));
    dialog.appendChild(button('ابدأ من تدفق المعلومات',function(){
      dialog.close();location.hash='#s1';
      var sheet=document.getElementById('sheet'); if(sheet)sheet.scrollIntoView({block:'start'});
    }));
  }
  dialog.showModal();
}
dialog.addEventListener('close',pause);
document.getElementById('bayan-video').addEventListener('click',function(){show('video');});
document.getElementById('bayan-try').addEventListener('click',function(){show('try');});
window.BayanExperiments={
  mount:function(id,box){
    pause();
    if(!/^e(?:[0-9]|1[0-7])$/.test(id))return;
    var area=make('div','bayan-controls');
    var panel=make('div','bayan-inline');panel.hidden=true;
    function open(which){
      pause();panel.replaceChildren();panel.hidden=false;
      if(which==='detail'){
        panel.appendChild(make('b','','استمع إلى شرح التجربة'));
        panel.appendChild(media('audio',id+'.mp3'));
      }else{
        panel.appendChild(make('b','','موجز جرّب أنت'));
        panel.appendChild(make('p','','اقرأ ما أخذناه وحدوده في البطاقة، ثم قارنها بتجربة دولة أخرى في الخطوة نفسها.'));
        panel.appendChild(media('audio','summary.mp3'));
      }
    }
    area.appendChild(button('التجربة مفصّلة',function(){open('detail');}));
    area.appendChild(button('جرّب أنت · موجز',function(){open('try');}));
    area.appendChild(panel);
    var where=box.querySelector('.where');if(where)where.after(area);else box.appendChild(area);
    var close=box.querySelector('.mclose');if(close)close.addEventListener('click',pause);
  }
};
document.addEventListener('click',function(e){
  if(e.target.id==='modal')pause();
});
document.addEventListener('keydown',function(e){if(e.key==='Escape')pause();});
})();