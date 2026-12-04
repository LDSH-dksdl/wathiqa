(function(){
(function(){
'use strict';
var URL_='https://wathiqa-assistant-test.dbyan5919.workers.dev/'; // local review only
if(!URL_||URL_.indexOf('@@')===0)return;
var SAMPLE=URL_==='claude-sample',SYS='@@SYSTEM@@';
/* تعليمات إضافية تُرسل مع كل سؤال (تعدّلها هنا دون لمس الوسيط) */
var EXTRA='';
var PAGE_T0=Date.now();
function extraNow(){
  var mins=Math.max(1,Math.round((Date.now()-PAGE_T0)/60000));
  var base=(window.WATHIQA_PAGE&&window.WATHIQA_PAGE.extra)||EXTRA;
  return base+'\n\nمدة بقاء القارئ في هذه الصفحة منذ فتحها حتى الآن: '+mins+' دقيقة. إن سأل عن الوقت الذي قضاه فأجبه بهذا الرقم.';
}
var $=function(s){return document.querySelector(s)};
var fab=$('#ai-fab'),panel=$('#ai'),gate=$('#ai-gate'),chat=$('#ai-chat'),body=$('#ai-body'),form=$('#ai-form'),q=$('#ai-q'),send=$('#ai-send'),where=$('#ai-where'),codeIn=$('#ai-code'),gerr=$('#ai-gerr'),btnNew=$('#ai-new');
var mic=$('#ai-mic'),wave=$('#ai-wave'),spk=$('#ai-spk'),wt=$('#ai-wt');
fab.hidden=false;if($("#ai-tools"))$("#ai-tools").hidden=false;
var historyStoreKey='wq-ai-tab-v2'+(window.WQ.toolScope?':'+window.WQ.toolScope:'');
var verified=false,code='',hist=[],busy=false,idx=null,ctl=null,histLoaded=false;
var questionGeneration=0,pendingNodes=null,retryUntil=0;
function cancelQuestion(){questionGeneration++;if(ctl){try{ctl.abort()}catch(e){}}ctl=null;if(pendingNodes){pendingNodes.user.remove();pendingNodes.answer.remove();pendingNodes=null}busy=false;send.disabled=false;}
// Keep the invitation only for the current tab; do not persist it on disk via localStorage.
function forgetCode(){try{sessionStorage.removeItem('wq-ai-code');for(const key of ['wq-ai-tab-v2','wq-ai-tab-v2:annex','wq-ai-tab-v2:development','wq-ai-tab-v2:books','wq-ai-tab-v2:explorer','wq-ai-tab-v2:observatory'])sessionStorage.removeItem(key);localStorage.removeItem('ai-code')}catch(e){}}
try{if(window.WQ.live)code=sessionStorage.getItem('wq-ai-code')||'';localStorage.removeItem('ai-code');if(!window.WQ.live){sessionStorage.removeItem('wq-ai-code');sessionStorage.removeItem(historyStoreKey)}}catch(e){}

/* ——— فهرس الوثيقة للبحث الداخلي ——— */
function norm(s){return String(s).replace(/[ً-ْـ]/g,'').replace(/[إأآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')}
function toks(s){
  var out=[],w=norm(s).split(/[^ء-ي0-9]+/);
  for(var i=0;i<w.length;i++){var t=w[i];if(t.length<3)continue;
    t=t.replace(/^(وال|بال|لل|فال|كال|ال)/,'');
    if(t.length>4)t=t.replace(/^[وفبل](?=.{4})/,'');
    if(t.length<3)continue;out.push(t.slice(0,4));}
  return out}
function pageNo(el){var t=(el.textContent||'').slice(-160),m=t.match(/ص\s*(\d+)\s*·/)||t.match(/(\d+)\s*إعداد/);return m?+m[1]:0}
function title(el){var h=el.querySelector('h1,h2,h3')||el.querySelector('.loc2 b');return h?h.textContent.replace(/\s+/g,' ').trim().slice(0,70):''}
function clean(el){return (el.textContent||'').replace(/\s+/g,' ').trim()}
function build(){
  if(idx)return idx;
  var t=document.getElementById('tpl-end'),pages=[];
  if(!t)return (idx={pages:[],df:{}});
  var list=t.content.querySelectorAll('.page'),df={};
  for(var i=0;i<list.length;i++){var el=list[i],tx=clean(el),tk=toks(tx),tf={};
    for(var j=0;j<tk.length;j++)tf[tk[j]]=(tf[tk[j]]||0)+1;
    for(var k in tf)df[k]=(df[k]||0)+1;
    pages.push({n:pageNo(el)||i+1,h:title(el),tx:tx,tf:tf,sec:el.dataset.sec||''});}
  return (idx={pages:pages,df:df});
}
function rank(query,skipN,k){
  var I=build(),N=I.pages.length||1,qt=toks(query),sc=[];
  if(!qt.length)return [];
  I.pages.forEach(function(p){
    if(p.n===skipN||p.sec==='toc'||p.sec==='sec-toc')return;
    var s=0;qt.forEach(function(w){var f=p.tf[w];if(f)s+=Math.log(1+N/(I.df[w]||1))*(1+Math.log(f))});
    if(s>0)sc.push([s,p]);});
  sc.sort(function(a,b){return b[0]-a[0]});
  return sc.slice(0,k).map(function(x){return x[1]});
}
function curPage(){
  var host=$('#pages');if(!host)return null;
  var mid=window.innerHeight/2,best=null,bd=1e9;
  Array.prototype.forEach.call(host.children,function(el){
    if(el.hidden)return;var r=el.getBoundingClientRect();if(!r.height)return;
    var d=(r.top<=mid&&r.bottom>=mid)?0:Math.min(Math.abs(r.top-mid),Math.abs(r.bottom-mid));
    if(d<bd){bd=d;best=el}});
  return best;
}
function trim(s,n){return s.length>n?s.slice(0,n)+' …':s}
function context(question){
  var cp=curPage(),parts=[],seen={},I=build();
  function add(n,h,tx,tag){if(seen[n])return;seen[n]=1;parts.push('[ص '+n+(h?' — '+h:'')+(tag?' — '+tag:'')+']\n'+trim(tx,3600))}
  var cn=0;
  if(cp){cn=pageNo(cp);add(cn,title(cp),clean(cp),'الصفحة المفتوحة أمام القارئ الآن')}
  var qs=question;
  for(var i=hist.length-1;i>=0&&toks(qs).length<4;i--){if(hist[i].role==='user'&&hist[i].content!==question){qs+=' '+hist[i].content;break}}
  rank(qs,cn,7).forEach(function(p){add(p.n,p.h,p.tx,'')});
  I.pages.some(function(p){if(p.sec==='sec-i41'){add(p.n,p.h,p.tx,'ملخص الفكرة كلها');return true}});
  return {text:parts.join('\n\n'),n:cn,h:cp?title(cp):''};
}

/* ——— الواجهة ——— */
function esc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function inline(s){
  s=esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
  return s;
}
function render(txt){
  var out='',blocks=txt.replace(/\r/g,'').split(/\n{2,}/);
  blocks.forEach(function(b){
    var lines=b.split('\n'),isList=lines.every(function(l){return /^\s*([-•*]|\d+[.)])\s+/.test(l)});
    if(isList&&lines.length){out+='<ul>'+lines.map(function(l){return '<li>'+inline(l.replace(/^\s*([-•*]|\d+[.)])\s+/,''))+'</li>'}).join('')+'</ul>'}
    else if(b.trim()){out+='<p>'+lines.map(function(line){var m=line.match(/^(\[م\d+\] .+) \[ref:([A-Za-z0-9_%:.-]+)\]$/);if(!m||!window.WQ.referenceHref)return inline(line);try{var id=decodeURIComponent(m[2]);var href=window.WQ.referenceHref(id);if(!href)return inline(line);return inline(m[1])+' <a class="wq-citation-link" href="'+esc(href).replace(/"/g,'&quot;')+'" target="_blank" rel="noopener">افتح المصدر</a>'}catch(e){return inline(line)}}).join('<br>')+'</p>'}});
  return out;
}
function bubble(cls,html){var d=document.createElement('div');d.className='ai-m '+cls;d.innerHTML=html;body.appendChild(d);body.scrollTop=body.scrollHeight;return d}
function chips(){
  var cp=curPage(),h=cp?title(cp):'';
  var w=document.createElement('div');w.className='ai-chips';w.id='ai-chips';
  window.WQ.questions.map(function(x){return [x]}).forEach(function(c){
    var b=document.createElement('button');b.type='button';b.textContent=c[0];b.onclick=function(){ask(c[0])};w.appendChild(b)});
  body.appendChild(w);
}
function showWhere(){
  if(conv)return;
  var cp=curPage();
  wt.textContent=cp?('أنت الآن في: ص '+pageNo(cp)+(title(cp)?' — '+title(cp):'')):'';
}
var assistantOpener=null;
function open(trigger){
  assistantOpener=trigger;
  panel.classList.add('on');document.body.classList.add('ai-open');
  showGate(); if(window.WQ.live&&code){verify(code,true)}
  if(!window.WQ.live){window.WQ.fold(false);const search=$('#wq-q');if(canRestoreFocus(search)){search.focus({preventScroll:true});const local=$('#wq-local');if(local){const field=search.getBoundingClientRect(),box=local.getBoundingClientRect();const inset=6;if(field.bottom>box.bottom-inset)local.scrollTop+=field.bottom-box.bottom+inset;else if(field.top<box.top+inset)local.scrollTop+=field.top-box.top-inset;}}else{const toggle=$('#wq-search-toggle');if(canRestoreFocus(toggle))toggle.focus({preventScroll:true});}}
}
function canRestoreFocus(el){
  return el && el.isConnected && !el.disabled && !el.closest('[hidden],[inert]') &&
    el.getClientRects().length>0 && getComputedStyle(el).visibility==='visible';
}
function close(){
  resetVoice();
  panel.classList.remove('on');document.body.classList.remove('ai-open');
  cancelQuestion();
  var target=[assistantOpener,aiTbtn,fab].find(canRestoreFocus);
  assistantOpener=null;
  if(target)target.focus({preventScroll:true});
}
function showGate(){if(logoutBtn)logoutBtn.hidden=true;gate.hidden=false;chat.style.display='none';btnNew.hidden=true;listBtn.hidden=true; if(window.WQ.live)setTimeout(function(){codeIn.focus()},60)}
/* ——— المحادثات في جلسة التبويب فقط؛ لا طلبات hist/save ——— */
var convs=[],curId=null,listBtn=$('#ai-list');
var logoutBtn=document.createElement('button');logoutBtn.id='wq-logout';logoutBtn.type='button';logoutBtn.textContent='خروج';logoutBtn.title='تسجيل الخروج ومسح محادثات جلسة التبويب';logoutBtn.hidden=true;listBtn.insertAdjacentElement('afterend',logoutBtn);
logoutBtn.addEventListener('click',function(){authGeneration++;verified=false;resetVoice();cancelQuestion();code='';forgetCode();codeIn.value='';q.value='';if(fbText)fbText.value='';gerr.textContent='';hist=[];convs=[];curId=null;histLoaded=false;busy=false;send.disabled=false;body.replaceChildren();showList(false);if(fbBox)fbBox.hidden=true;showGate();window.WQ.fold(false)});
function nid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6)}
function cur(){for(var i=0;i<convs.length;i++)if(convs[i].id===curId)return convs[i];return null}
function titleOf(c){if(c.title)return c.title;var f=(c.messages||[]).filter(function(m){return m.role==='user'})[0];return f?f.content.slice(0,40):'محادثة جديدة'}
function fmtDate(t){try{return new Date(t).toLocaleDateString('ar',{day:'numeric',month:'short'})}catch(e){return ''}}
function persist(){if(!code||!verified||!window.WQ.live)return;try{sessionStorage.setItem(historyStoreKey,JSON.stringify({version:window.WQ.version,curId:curId,convs:convs.slice(0,10)}))}catch(e){wt.textContent='تعذر حفظ جلسة التبويب؛ تبقى المحادثة في الصفحة الحالية فقط.'}}
function paintHist(){
  body.innerHTML='';
  if(!hist.length){bubble('ai-a','<p>أهلًا بك. اسألني عن المشروع ومصادره. أجيب من المقاطع المرجعية المتاحة.</p>');chips()}
  else hist.forEach(function(x){
    if(x.role==='user'){var u=document.createElement('div');u.className='ai-m ai-u';u.textContent=x.content;body.appendChild(u)}
    else bubble('ai-a',render(x.content));
  });
  body.scrollTop=body.scrollHeight;
}
function saveHist(){
  if(!hist.length)return;
  var c=cur();
  if(!c){c={id:nid(),title:'',updated:0,messages:[]};convs.unshift(c);curId=c.id}
  c.messages=hist.slice(-20);c.updated=Date.now();
  convs.sort(function(a,b){return b.updated-a.updated});
  convs=convs.slice(0,10);
  persist();
}
function loadHist(){
 histLoaded=true;try{var v=JSON.parse(sessionStorage.getItem(historyStoreKey)||'null');if(!v||v.version!==window.WQ.version||!Array.isArray(v.convs))return;
 convs=v.convs.filter(function(c){return c&&typeof c.id==='string'&&Array.isArray(c.messages)&&c.messages.every(function(m){return m&&['user','assistant'].includes(m.role)&&typeof m.content==='string'})}).slice(0,10);
 curId=convs.some(function(c){return c.id===v.curId})?v.curId:null;hist=cur()?cur().messages.slice(-20):[];paintHist();showList(false);
 }catch(e){convs=[];curId=null;hist=[];}
}
function showChat(){
  logoutBtn.hidden=false;gate.hidden=true;chat.style.display='flex';btnNew.hidden=false;listBtn.hidden=false;showWhere();
  if(!histLoaded&&!SAMPLE)loadHist();
  if(!body.children.length)paintHist();
  setTimeout(function(){q.focus()},60);
}
function newConv(){
  endConv();stopListen();stopSpeak();cancelQuestion();
  curId=null;hist=[];persist();
  paintHist();showList(false);
}
function switchConv(id){
  if(id===curId){showList(false);return}
  endConv();stopListen();stopSpeak();cancelQuestion();
  var c=null;convs.forEach(function(x){if(x.id===id)c=x});if(!c)return;
  curId=id;hist=(c.messages||[]).slice(0);persist();paintHist();showList(false);
}
function deleteConv(id){
  if(!confirm('هل تريد إزالة هذه المحادثة من جلسة التبويب؟'))return;
  convs=convs.filter(function(x){return x.id!==id});
  if(id===curId){endConv();stopListen();stopSpeak();cancelQuestion();curId=null;hist=[];if(convs.length){curId=convs[0].id;hist=(convs[0].messages||[]).slice(0)}paintHist()}
  persist();showList(true);
}
function renameConv(id){
  var c=null;convs.forEach(function(x){if(x.id===id)c=x});if(!c)return;
  var t=prompt('اسم المحادثة',titleOf(c));
  if(t&&t.trim()){c.title=t.trim().slice(0,60);persist();showList(true)}
}
function showList(on){
  var box=$('#ai-convs');if(!box)return;
  if(on===undefined)on=box.hidden;
  if(!on){box.hidden=true;return}
  box.innerHTML='';box.hidden=false;
  if(!convs.length){var e=document.createElement('p');e.className='ai-note';e.textContent='لا توجد محادثات في هذه الجلسة بعد.';box.appendChild(e);return}
  convs.forEach(function(c){
    var row=document.createElement('div');row.className='ai-cv'+(c.id===curId?' on':'');
    var a=document.createElement('button');a.type='button';a.className='ai-cv-open';a.textContent=titleOf(c);a.title=fmtDate(c.updated);
    a.addEventListener('click',function(){switchConv(c.id)});
    var r=document.createElement('button');r.type='button';r.textContent='تسمية';r.setAttribute('aria-label','تسمية المحادثة');r.addEventListener('click',function(){renameConv(c.id)});
    var d=document.createElement('button');d.type='button';d.textContent='حذف';d.setAttribute('aria-label','حذف المحادثة');d.addEventListener('click',function(){deleteConv(c.id)});
    row.appendChild(a);row.appendChild(r);row.appendChild(d);box.appendChild(row);
  });
}
listBtn.addEventListener('click',function(){showList()});
var tools=$('#ai-tools'),fbBox=$('#fb-box'),fbText=$('#fb-text'),fbMsg=$('#fb-msg');
// أدوات الصفحة اختيارية في نسخة الخريطة؛ غيابها يجب ألا يوقف تهيئة المساعد.
var tpAsk=$('#tp-ask'),aiTbtn=$('#ai-tbtn'),aiFbtn=$('#ai-fbtn'),aiTpanel=$('#ai-tpanel');
var tour=$('#tp-tour');if(tour)tour.addEventListener('click',function(){if(aiTpanel)aiTpanel.hidden=true;if(window.openTour)window.openTour()});
if(tpAsk)tpAsk.addEventListener('click',function(){
  if(aiTpanel)aiTpanel.hidden=true;
  if(aiTbtn)aiTbtn.setAttribute('aria-expanded','false');
  open(tpAsk);
});
if(aiTbtn)aiTbtn.addEventListener('click',function(){if(!aiTpanel)return;aiTpanel.hidden=!aiTpanel.hidden;this.setAttribute('aria-expanded',String(!aiTpanel.hidden))});
if(aiFbtn)aiFbtn.addEventListener('click',function(){if(aiTpanel)aiTpanel.hidden=true;
  if(!code||!verified||!window.WQ.live){if(aiTbtn)aiTbtn.setAttribute('aria-expanded','false');open(aiFbtn);return}
  if(fbBox)fbBox.hidden=false;if(fbMsg)fbMsg.textContent='';if(fbText)fbText.focus();
});
if($('#fb-cancel'))$('#fb-cancel').addEventListener('click',function(){if(fbBox)fbBox.hidden=true});
if($('#fb-send'))$('#fb-send').addEventListener('click',function(){
  var t=fbText?fbText.value.trim():'';
  if(!t){if(fbMsg)fbMsg.textContent='اكتب الفكرة أولًا.';return}
  if(fbMsg)fbMsg.textContent='جارٍ الإرسال…';
  var fbOwner=code,fbAttempt=authGeneration;
  function feedbackCurrent(){return verified&&code===fbOwner&&authGeneration===fbAttempt;}
  post({code:fbOwner,fb:true,text:t}).then(function(r){return r.json().catch(function(){return {}})}).then(function(j){
    if(!feedbackCurrent())return;
    if(j&&j.ok){if(fbText)fbText.value='';if(fbMsg)fbMsg.textContent='شكرًا، وصلت فكرتك.';setTimeout(function(){if(feedbackCurrent()&&fbBox)fbBox.hidden=true},1200)}
    else if(j&&j.error==='code'){logoutBtn.click();gerr.textContent='الرمز لم يعد صالحًا، أدخله من جديد.'}
    else if(fbMsg)fbMsg.textContent='تعذّر الإرسال، حاول مرة أخرى.';
  }).catch(function(){if(feedbackCurrent()&&fbMsg)fbMsg.textContent='تعذّر الاتصال، حاول لاحقًا.'});
});
/* ——— في صفحة غير الوثيقة: نحمل فصول الوثيقة من ملفها ليجيب المساعد منها ——— */


function post(payload,signal){
  if((location.origin!=='http://127.0.0.1:8765'&&!(location.origin==='https://ldsh-dksdl.github.io'&&window.WQ.release===true))||!window.WQ.live||payload.hist||payload.save||(!payload.check&&!verified))return Promise.reject({error:'pending'});if(window.WQ.toolScope){if(payload.fb)return Promise.reject({error:'pending'});payload={...payload,protocol:2,version:window.WQ.version,toolScope:window.WQ.toolScope};delete payload.refs;delete payload.where;}return fetch(URL_,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:signal,credentials:'omit',cache:'no-store',redirect:'error'});
}
var authGeneration=0;
function verify(c,stored){
 var attempt=++authGeneration;
 if(!window.WQ.live)return;resetVoice();verified=false;gerr.textContent='جارٍ التحقق…';
 post({check:true,code:c}).then(function(r){return r.json()}).then(function(j){
 if(attempt!==authGeneration)return;
 if(j&&j.role==='admin'){logoutBtn.click();gerr.textContent='رمز الإدارة غير مخصص لواجهة القارئ.';return;}
 if(j.ok&&j.protocol===2&&j.version===window.WQ.version&&j.historyMode==='tab'&&(!window.WQ.toolScope||j.toolScope===window.WQ.toolScope)){if(code!==c){forgetCode();convs=[];curId=null;hist=[];histLoaded=false;body.replaceChildren()}verified=true;code=c;try{sessionStorage.setItem('wq-ai-code',c);localStorage.removeItem('ai-code')}catch(e){};codeIn.value='';gerr.textContent='';showChat();window.WQ.fold(true)}
 else {gerr.textContent=j.ok?'المساعد والمصادر من إصدارين مختلفين؛ البحث المحلي متاح.':j.error==='off'?'هذا الرمز موقوف.':'تعذّر التحقق من الرمز.';{code='';forgetCode();hist=[];convs=[];curId=null;histLoaded=false;body.replaceChildren()}}
 }).catch(function(){if(attempt===authGeneration)gerr.textContent='تعذّر الاتصال. البحث في المصادر متاح دون رمز.'});
}
function enter(){var c=codeIn.value.trim();if(c)verify(c,false)}
var HELLO_SET={'الو':1,'الوو':1,'الوه':1,'هلو':1,'هلا':1,'مرحبا':1,'سمعني':1,'سمعاني':1,'سامعني':1,'سامعاني':1,'تسمعني':1,'تسمعيني':1,'تسمعوني':1,'سامعيني':1,'سامعين':1,'تسمعين':1,'الوي':1};
function isHello(t){var k=norm(t).replace(/[^ء-ي\s]/g,'').replace(/\s+/g,'').trim();return !!HELLO_SET[k]}
function ask(text,viaVoice){
  text=(text||'').trim();if(!text||busy||!window.WQ.live||!code||!verified)return Promise.resolve('');
  if(Date.now()<retryUntil){bubble('ai-err','انتظر حتى تنتهي مهلة إعادة المحاولة.');return Promise.resolve('');}
  if(Array.from(text).length>2500){bubble('ai-err','السؤال أطول من 2500 محرف. اختصره ثم أعد إرساله.');return Promise.resolve('');}
  if(text.length<=30&&isHello(text)){
    var rep='نعم، أسمعك بوضوح. تفضّل، اسألني عن الوثيقة أو عن الصفحة التي أمامك.';
    var c0=$('#ai-chips');if(c0)c0.remove();
    var ub0=document.createElement('div');ub0.className='ai-m ai-u';ub0.textContent=text;body.appendChild(ub0);
    bubble('ai-a','<p>'+esc(rep)+'</p>');
    hist.push({role:'user',content:text},{role:'assistant',content:rep});saveHist();
    return Promise.resolve(rep);
  }
  var c=$('#ai-chips');if(c)c.remove();
  busy=true;send.disabled=true;q.value='';q.style.height='auto';
  var ub=document.createElement('div');ub.className='ai-m ai-u';ub.textContent=text;body.appendChild(ub);
  var ab=bubble('ai-a','<span class="ai-dots"><span></span><span></span><span></span></span>');
  var msgs=hist.slice(-5).concat([{role:'user',content:text}]);
  var acc='',attempt=authGeneration,owner=code,question=++questionGeneration;pendingNodes={user:ub,answer:ab};ctl=new AbortController();var signal=ctl.signal;
  var run=window.WQ.retrieve(text,hist).then(function(result){
    if(signal.aborted)throw {name:'AbortError'};
    if(result.status!=='found'){acc=result.message;ab.innerHTML=render(acc);return null;}
    if(!window.WQ.toolScope&&(!Array.isArray(result.refs)||result.refs.length<1||result.refs.length>5||!result.refs.every(function(n){return Number.isInteger(n)&&n>=0&&n<=10271})||new Set(result.refs).size!==result.refs.length))throw {error:'unverified'};
    var remaining=4000;msgs=msgs.slice().reverse().map(function(m){var c=Array.from(m.content).slice(0,Math.min(2500,remaining)).join('');remaining-=Array.from(c).length;return {role:m.role,content:c}}).filter(function(m){return m.content.trim()}).reverse();
    return post({code:code,messages:msgs,protocol:2,version:window.WQ.version,refs:result.refs,where:window.WQ.where()},signal);
  }).then(function(r){if(!r)return;
    if(!r.ok||!r.body){return r.json().catch(function(){return {}}).then(function(j){throw Object.assign({},j||{},{retryAfter:r.headers.get('Retry-After')})})}
    if(!/^text\/event-stream(?:;|$)/i.test(r.headers.get('Content-Type')||''))throw {error:'incomplete_model'};
    var rd=r.body.getReader(),dec=new TextDecoder('utf-8'),buf='',doneMarker=false;
    function pump(){return rd.read().then(function(x){
      if(x.done){if(!doneMarker||buf.trim())throw {error:'incomplete_model'};return;}
      buf+=dec.decode(x.value,{stream:true});
      var parts=buf.split('\n');buf=parts.pop();
      parts.forEach(function(l){
        if(l.indexOf('data:')!==0)return;
        var d=l.slice(5).trim();if(!d)return;if(doneMarker)throw {error:'incomplete_model'};if(d==='[DONE]'){doneMarker=true;return;}
        var e;try{e=JSON.parse(d)}catch(er){throw {error:'incomplete_model'}}
        if(e&&e.type==='content_block_delta'&&e.delta&&e.delta.type==='text_delta'&&typeof e.delta.text==='string'){acc+=e.delta.text}
        else if(e&&e.type==='error'){throw {error:'api'}}
        else throw {error:'incomplete_model'};});
      return pump()})}
    return pump();
  });
  return run.then(function(){
    if(question!==questionGeneration||attempt!==authGeneration||owner!==code||!verified||signal.aborted)return;
    if(!acc){ab.className='ai-m ai-err';ab.textContent='لم يصلني جواب. حاول مرة أخرى.'}
    else{ab.innerHTML=render(acc);hist.push({role:'user',content:text},{role:'assistant',content:acc});saveHist();if(!conv&&speakOn)speakP(acc)}
  }).catch(function(j){
    if(question!==questionGeneration||attempt!==authGeneration||owner!==code||!verified||signal.aborted||j&&j.name==='AbortError')return;
    var m='تعذّر الاتصال بالمساعد الآن. حاول بعد قليل.';
    if(j&&j.error==='code'){m='الرمز لم يعد صالحًا.';forgetCode();verified=false;resetVoice();code='';hist=[];convs=[];curId=null;histLoaded=false;busy=false;send.disabled=false;body.replaceChildren();showGate();window.WQ.fold(false);gerr.textContent=m}
    else if(j&&j.error==='cap'){m='بلغتَ حدّ الأسئلة لهذا اليوم. البحث في المصادر متاح دون رمز.'}
    else if(j&&j.error==='rate'){m='طلبات كثيرة. انتظر قبل إعادة المحاولة يدويًا.'}
    else if(j&&j.error==='global_cap'){m='بلغ المساعد الحدّ اليومي المشترك. البحث في المصادر متاح دون رمز.'}
    else if(j&&j.error==='store'){m='تعذّر التحقق من حد الاستخدام أو التخزين؛ لم يُشغّل الذكاء الاصطناعي. حاول لاحقًا.'}
    else if(j&&j.error==='upgrade'){m='هذه النسخة قديمة. حدّث الصفحة ثم حاول مجددًا.'}
    else if(j&&j.error==='size'){m='السؤال أو المقاطع أطول من الحد المتاح. جرّب سؤالًا أقصر.'}
    else if(j&&j.error==='busy'){m='المساعد غير متاح الآن، وقد تكون الحصة اليومية قد انتهت. البحث في المصادر متاح.'}
    else if(j&&j.error==='empty_model'){m='لم يُرجع النموذج جوابًا نصيًا. يمكنك البحث في المصادر دون استهلاك محاولة جديدة.'}
    else if(j&&j.error==='incomplete_model'){m='توقفت الإجابة قبل اكتمالها؛ لم تُعرض. يمكنك البحث في المصادر.'}
    else if(j&&j.error==='source'){m='تعذّر التحقق من المصدر؛ لم تُولّد إجابة.'}
    else if(j&&j.error==='unverified'){m='لم أستطع إسناد الإجابة إلى مصدر؛ جرّب البحث في المصادر.'}
    else if(j&&j.error==='configuration'){m='ربط الذكاء الاصطناعي غير متاح.'}
    if(j&&j.retryAfter){var wait=Number(j.retryAfter);if(!Number.isFinite(wait))wait=(Date.parse(j.retryAfter)-Date.now())/1000;if(Number.isFinite(wait)&&wait>0){retryUntil=Math.max(retryUntil,Date.now()+wait*1000);m+=' مدة الانتظار: '+Math.ceil(wait)+' ثانية.';}}
    acc='';ab.className='ai-m ai-err';ab.textContent=m;
  }).then(function(){if(question!==questionGeneration||attempt!==authGeneration||owner!==code)return '';pendingNodes=null;ctl=null;busy=false;send.disabled=false;body.scrollTop=body.scrollHeight;showWhere();return acc});
}
/* ——— الصوت: إملاء + محاورة متواصلة ——— */
var conv=false,empty=0,listening=false,speakOn=false,V={dict:null,tts:null,cb:null,rec:null,barge:null,speaking:false};var voiceEpoch=0,voiceAllowed=false,externalReadAllowed=false,speechEpoch=0,speechDone=null;
// Speech is opt-in in each page session; never resume automatically from an old preference.
function WS(){return window.SpeechRecognition||window.webkitSpeechRecognition}
function canListen(){return !!(V.dict||WS())}
function canSpeak(){return !!(V.tts||window.speechSynthesis)}
// Never let the browser choose an unspecified/default voice. localService is only a browser claim.
function arabicVoices(){try{return Array.from(window.speechSynthesis.getVoices()).filter(function(v){return /^ar(?:[-_]|$)/i.test(v.lang||'')})}catch(e){return []}}
function readRoute(){var vs=arabicVoices(),local=vs.find(function(v){return v.localService===true});if(local)return {voice:local,external:false};if(vs.length)return {voice:vs[0],external:true};if(V.tts)return {tts:V.tts,external:true};return null}
function readConsent(){var route=readRoute();if(!route){status('لا يتوفر صوت عربي محدد الآن. يمكنك متابعة القراءة نصيًا.');return false}if(!route.external||externalReadAllowed)return true;externalReadAllowed=confirm('لا يتوفر صوت عربي يعرّفه المتصفح بأنه محلي. قد يُرسل نص الإجابة إلى خدمة قراءة صوتية خارجية. هذه موافقة منفصلة عن الإملاء، ويمكنك رفضها ومتابعة القراءة نصيًا. هل تسمح بذلك في هذه الجلسة؟');if(!externalReadAllowed)status('القراءة النصية متاحة؛ لم تُفعّل القراءة الخارجية.');return externalReadAllowed}
function resetVoice(){voiceAllowed=false;externalReadAllowed=false;speakOn=false;endConv()}

function plain(t){return t.replace(/\(?ص\s*\d{1,3}\)?/g,'').replace(/\*\*/g,'').replace(/^\s*([-•*]|\d+[.)])\s+/gm,'').replace(/\s+/g,' ').trim().slice(0,1900)}
function voiceUI(){
  mic.hidden=!canListen();wave.hidden=!(canListen()&&canSpeak());
  spk.hidden=!canSpeak();
  spk.setAttribute('aria-pressed',String(speakOn||V.speaking));mic.setAttribute('aria-pressed',String(listening&&!conv));wave.setAttribute('aria-pressed',String(conv));
  spk.textContent=V.speaking?'أوقف القراءة':(speakOn?'القراءة بصوت: تعمل':'القراءة بصوت: متوقفة');
  mic.classList.toggle('on',listening&&!conv);wave.classList.toggle('on',conv);
  q.placeholder=listening?'أصغي إليك… تكلّم الآن':'اكتب سؤالك أو تكلّم';
}
function status(t){wt.textContent=t}
function initVoice(){
  if(SAMPLE&&window.claude&&window.claude.use){
    window.claude.use('dictation').then(function(d){if(!d)return;V.dict=d;
      d.onPartial(function(o){if(V.cb)V.cb.partial(o.text)});
      d.onFinal(function(o){if(V.cb)V.cb.final(o.text)});
      d.onState(function(o){if(o.state==='idle'&&V.cb)V.cb.end()});voiceUI()}).catch(function(){});
    window.claude.use('tts').then(function(t){if(t){V.tts=t;voiceUI()}}).catch(function(){});
  }
  if(window.speechSynthesis&&window.speechSynthesis.getVoices)window.speechSynthesis.getVoices();
  voiceUI();
}
/* يصغي مرة واحدة ويعيد النص (فارغًا إن لم يسمع شيئًا) أو يرفض بخطأ الإذن */
function listenOnce(){
  return new Promise(function(res,rej){
    var got='',epoch=voiceEpoch;listening=true;voiceUI();
    function done(t){if(epoch!==voiceEpoch){res('');return}listening=false;V.cb=null;V.rec=null;voiceUI();res((t||'').trim())}
    if(V.dict){
      V.cb={partial:function(t){q.value=got+(got?' ':'')+t},final:function(t){got+=(got?' ':'')+t;q.value=got},end:function(){done(got)}};
      V.dict.start().catch(function(e){listening=false;V.cb=null;voiceUI();rej({error:'mic'})});
    }else{
      var R=WS(),r=new R();r.lang='ar-SA';r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
      var txt='',fin=false;
      r.onresult=function(e){if(epoch!==voiceEpoch)return;var t='';for(var i=0;i<e.results.length;i++)t+=e.results[i][0].transcript;txt=t;q.value=t};
      r.onerror=function(e){if(epoch!==voiceEpoch){res('');return}var er=e&&e.error;if(er==='no-speech'||er==='aborted')return;fin=true;listening=false;V.rec=null;voiceUI();rej({error:(er==='not-allowed'||er==='service-not-allowed')?'mic':(er||'mic')})};
      r.onend=function(){if(!fin){fin=true;done(txt)}};
      V.rec=r;try{r.start()}catch(e){listening=false;voiceUI();rej({error:'mic'})}
    }
  });
}
function stopListen(){
  voiceEpoch++;listening=false;
  try{if(V.dict&&V.cb)V.dict.stop()}catch(e){}
  try{if(V.rec)V.rec.abort()}catch(e){}
  try{if(V.barge)V.barge.abort()}catch(e){}
  V.rec=null;V.barge=null;V.cb=null;voiceUI();
}
function speakP(text){
  var t=plain(text);if(!t||!verified||!panel.classList.contains('on')||!window.WQ.live)return Promise.resolve(false);
  var route=readRoute();if(!route||(route.external&&!externalReadAllowed)){speakOn=false;voiceUI();status('القراءة الصوتية غير متاحة دون اختيار صوت عربي وموافقة القراءة الخارجية عند الحاجة. النص متاح.');return Promise.resolve(false)}
  stopSpeak();var epoch=++speechEpoch;V.speaking=true;voiceUI();
  return new Promise(function(res){
    function finish(ok){if(epoch!==speechEpoch)return; speechDone=null;V.speaking=false;voiceUI();res(ok)}
    speechDone=function(){res(false)};
    try{if(route.tts){Promise.resolve(route.tts.speak(t,{language:'ar'})).then(function(){finish(true)},function(){finish(false)});return}
      var u=new SpeechSynthesisUtterance(t);u.lang=route.voice.lang;u.voice=route.voice;
      u.onend=function(){finish(true)};u.onerror=function(){finish(false)};window.speechSynthesis.speak(u);
    }catch(e){finish(false)}
  });
}
function stopSpeak(){
  speechEpoch++;var done=speechDone;speechDone=null;if(done)done();
  try{if(V.tts)V.tts.stop()}catch(e){}
  try{if(window.speechSynthesis)window.speechSynthesis.cancel()}catch(e){}
  V.speaking=false;voiceUI();
}
function micDenied(e){
  var er=e&&e.error,m='لم يُسمح باستعمال المايكروفون هنا. اسمح به من إعدادات المتصفح للموقع، أو اكتب سؤالك.';
  if(er==='network')m='تعذّر الوصول إلى خدمة تحويل الصوت إلى نص. قد تحجبها الشبكة أو برنامج الاتصال عندك. جرّب من الجوال، أو اكتب سؤالك.';
  else if(er==='audio-capture')m='لم أجد مايكروفونًا يعمل في هذا الجهاز. تأكد من توصيله واختياره في إعدادات النظام.';
  else if(er==='language-not-supported')m='هذا المتصفح لا يدعم تحويل الكلام العربي إلى نص.';
  bubble('ai-err',m);
}
function dictate(){
  if(conv||!verified||!panel.classList.contains('on'))return;
  if(listening){stopListen();return}
  if(!voiceConsent())return;stopSpeak();
  var epoch=voiceEpoch;listenOnce().then(function(t){if(t&&epoch===voiceEpoch&&verified&&panel.classList.contains('on')){q.value=t;q.focus();q.style.height='auto';q.style.height=Math.min(120,q.scrollHeight)+'px'}}).catch(micDenied);
}
function bargeWatch(){
  var txt='',r=null,epoch=voiceEpoch;
  try{var R=WS();r=new R();r.lang='ar-SA';r.interimResults=true;r.continuous=true;r.maxAlternatives=1;
    r.onresult=function(e){if(epoch!==voiceEpoch||!conv)return;var t='';for(var i=0;i<e.results.length;i++)t+=e.results[i][0].transcript;t=t.trim();
      if(t.length>=2){txt=t;if(V.speaking)stopSpeak()}};
    r.onerror=function(){};r.onend=function(){};V.barge=r;r.start();
  }catch(e){r=null}
  return {done:function(){try{if(r)r.abort()}catch(e){}if(V.barge===r)V.barge=null;return Promise.resolve(epoch===voiceEpoch?txt:'')}};
}
function answerAndSpeak(t){
  var epoch=voiceEpoch;return ask(t,true).then(function(ans){
    if(!conv||epoch!==voiceEpoch)return;
    if(!ans){endConv();return}
    status('أتكلم…');
    var route=readRoute();if(!route||(route.external&&!externalReadAllowed)){endConv('القراءة الصوتية غير متاحة؛ يمكنك متابعة الإجابة نصيًا.');return}
    var bw=V.dict?null:bargeWatch();
    return speakP(ans).then(function(ok){return (bw?bw.done():Promise.resolve('')).then(function(heard){return {ok:ok,heard:heard}})}).then(function(result){
      if(!conv||epoch!==voiceEpoch)return;var heard=result.heard;if(!result.ok&&!heard){endConv('توقفت القراءة الصوتية؛ يمكنك متابعة الإجابة نصيًا.');return}
      if(heard)return answerAndSpeak(heard);
      return convLoop();
    });
  });
}
function convLoop(){
  if(!conv)return;
  var epoch=voiceEpoch;status('أصغي إليك…');voiceUI();
  listenOnce().then(function(t){
    if(!conv||epoch!==voiceEpoch)return;
    if(!t){if(++empty>=2){endConv('لم أسمع شيئًا فأوقفت المحاورة. اضغط الزر لتبدأ من جديد.');return}return convLoop()}
    empty=0;status('أفكّر…');
    return answerAndSpeak(t);
  }).catch(function(e){if(conv&&epoch===voiceEpoch){endConv();micDenied(e)}});
}
function voiceConsent(){if(voiceAllowed)return true;voiceAllowed=confirm('قد يستخدم متصفحك خدمة خارجية لتحويل الصوت إلى نص. لا تذكر بيانات شخصية أو سرية. هل تريد تشغيل الصوت؟');return voiceAllowed;}
function startConv(){
  if(conv){endConv();return}
  if(!verified||!panel.classList.contains('on')||!readConsent()||!voiceConsent())return;stopSpeak();var c=$('#ai-chips');if(c)c.remove();
  conv=true;empty=0;voiceUI();convLoop();
}
function endConv(msg){
  var was=conv;conv=false;stopListen();stopSpeak();voiceUI();
  if(was){showWhere();if(msg)bubble('ai-a','<p>'+esc(msg)+'</p>')}
}
mic.addEventListener('click',dictate);
wave.addEventListener('click',startConv);
spk.addEventListener('click',function(){
  if(!verified||!panel.classList.contains('on')||!window.WQ.live)return;
  if(V.speaking||speakOn||conv){speakOn=false;externalReadAllowed=false;endConv();return}
  if(!readConsent())return;speakOn=true;voiceUI();
});
initVoice();

function goPage(n){
  var full=document.querySelector('.vw-tabs .vw-btn[data-m="full"]');
  function find(){var host=$('#pages'),r=null;if(!host)return null;Array.prototype.forEach.call(host.children,function(el){if(!r&&pageNo(el)===n)r=el});return r}
  var el=find();
  if(!el||el.hidden){if(full)full.click();el=find()}
  if(el){if(window.innerWidth<=640)close();setTimeout(function(){el.scrollIntoView({behavior:'smooth',block:'start'})},60)}
}
fab.addEventListener('click',function(){open(fab)});
$('#ai-close').addEventListener('click',close);
$('#ai-enter').addEventListener('click',enter);
codeIn.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();enter()}});
form.addEventListener('submit',function(e){e.preventDefault();ask(q.value)});
q.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask(q.value)}});
q.addEventListener('input',function(){q.style.height='auto';q.style.height=Math.min(120,q.scrollHeight)+'px'});
btnNew.addEventListener('click',newConv);
body.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.ai-pg');if(b)goPage(+b.dataset.pg)});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&panel.classList.contains('on'))close()});
window.addEventListener('scroll',function(){if(panel.classList.contains('on')&&!gate.hidden===false){}if(panel.classList.contains('on'))showWhere()},{passive:true});
})();
})();