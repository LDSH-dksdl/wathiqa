(function(){
(function(){
'use strict';
var $=function(s){return document.querySelector(s)};
var fab=$('#ai-fab'),panel=$('#ai'),gate=$('#ai-gate'),chat=$('#ai-chat'),body=$('#ai-body'),form=$('#ai-form'),q=$('#ai-q'),send=$('#ai-send'),where=$('#ai-where'),btnNew=$('#ai-new');
var mic=$('#ai-mic'),wave=$('#ai-wave'),spk=$('#ai-spk'),wt=$('#ai-wt');
fab.hidden=false;if($("#ai-tools"))$("#ai-tools").hidden=false;
var verified=false,hist=[],busy=false,ctl=null;
var questionGeneration=0,pendingNodes=null,retryUntil=0;
function cancelQuestion(){
  questionGeneration++;
  ctl?.abort();ctl=null;
  if(pendingNodes){pendingNodes.user.remove();pendingNodes.answer.remove();pendingNodes=null}
  busy=false;send.disabled=false;
}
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
function curPage(){
  var host=$('#pages');if(!host)return null;
  var mid=window.innerHeight/2,best=null,bd=1e9;
  Array.prototype.forEach.call(host.children,function(el){
    if(el.hidden)return;var r=el.getBoundingClientRect();if(!r.height)return;
    var d=(r.top<=mid&&r.bottom>=mid)?0:Math.min(Math.abs(r.top-mid),Math.abs(r.bottom-mid));
    if(d<bd){bd=d;best=el}});
  return best;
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
    else if(b.trim()){out+='<p>'+lines.map(function(line){var m=line.match(/^(\[م\d+\]\s*.*?)\s*\[ref:([^\]\r\n]*)\]\s*$/);if(!m)return inline(line.replace(/\[ref:[^\]\r\n]*\]/g,''));try{var id=decodeURIComponent(m[2]);var href=window.WQ.referenceHref&&window.WQ.referenceHref(id);if(!href)return inline(m[1])+' <span class="wq-citation-unavailable">المصدر غير متاح للرابط</span>';return inline(m[1])+' <a class="wq-citation-link" href="'+esc(href).replace(/"/g,'&quot;')+'" target="_blank" rel="noopener noreferrer">افتح المصدر</a>'}catch(e){return inline(m[1])}}).join('<br>')+'</p>'}});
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
  var pageContext=window.WQ?.where?.();wt.textContent=cp?('أنت الآن في: ص '+pageNo(cp)+(title(cp)?' — '+title(cp):'')):(pageContext?'أنت الآن في: '+pageContext:'');
}
var assistantOpener=null, sourceOnly=null;
// The launcher takes focus before its click event. Remember the last reader
// interaction, but discard off-screen items after the user scrolls away.
const pagesHost = $('#pages');
let lastReaderItem, origin, pendingReturn;
const origins = new Map();
const returnHighlights = new WeakMap();
function rememberItem(event) {
  const item = event.target.closest('button,a,[tabindex],p,li,td,blockquote,h1,h2,h3');
  if (item && pagesHost.contains(item)) lastReaderItem = item;
}
function readingOrigin() {
  const page = curPage();
  if (!page) return null;
  const onscreen = el => {
    if (!el || !page.contains(el) || !canRestoreFocus(el)) return false;
    const r = el.getBoundingClientRect();
    return r.bottom > 0 && r.top < innerHeight;
  };
  const middle = innerHeight / 2;
  const distance = el => Math.abs(el.getBoundingClientRect().top - middle);
  const target = onscreen(lastReaderItem) ? lastReaderItem :
    Array.from(page.querySelectorAll('.pc p,.pc li,.pc h2,.pc h3,.op,h1,h2,h3'))
      .filter(onscreen).sort((a,b) => distance(a) - distance(b))[0] || page;
  return {target, url:location.href, x:scrollX, top:target.getBoundingClientRect().top};
}
function saveOrigin() {
  if (!origin || origin.url !== location.href) return;
  const key = crypto.randomUUID();
  history.replaceState({...history.state, wqReaderOrigin:key}, '', location.href);
  origins.set(key, origin);
  // Keep the origin laid out while the browser skips distant reader sheets.
  origin.target.closest('.page').classList.add('wq-reader-origin');
  if (origins.size > 12) {
    const oldest = origins.keys().next().value;
    origins.get(oldest).target.closest('.page')?.classList.remove('wq-reader-origin');
    origins.delete(oldest);
  }
}
function restoreOrigin() {
  const saved = pendingReturn;
  if (!saved || saved.url !== location.href) return;
  pendingReturn = null;
  const {target, url, x, top} = saved;
  const page = target.closest('.page');
  // Skipped sheets above the reader can change height after hash navigation.
  // Align the actual element, then remeasure as those sheets enter layout.
  const inputs = ['wheel','touchstart','pointerdown','keydown','popstate','hashchange'];
  let frame, attempts = 0, stable = 0;
  function stop() {
    cancelAnimationFrame(frame);
    inputs.forEach(type => window.removeEventListener(type,stop,true));
    page?.classList.remove('wq-reader-origin');
  }
  function align() {
    if (location.href !== url || !canRestoreFocus(target) || panel.classList.contains('on')) return stop();
    const delta = target.getBoundingClientRect().top - top;
    if (Math.abs(delta) > 0.5 || scrollX !== x) {
      window.scrollTo({left:x, top:scrollY + delta, behavior:'instant'});
      stable = 0;
    } else {
      stable++;
    }
    if (++attempts < 24 && stable < 4) {
      frame = requestAnimationFrame(align);
      return;
    }
    stop();
    if (target.tabIndex < 0 && !target.hasAttribute('tabindex')) {
      target.setAttribute('tabindex','-1');
      target.addEventListener('blur', () => target.removeAttribute('tabindex'), {once:true});
    }
    target.focus({preventScroll:true});
    if (document.activeElement === target) {
      target.classList.add('wq-reader-return');
      // A quick second return must not inherit the previous highlight deadline.
      clearTimeout(returnHighlights.get(target));
      returnHighlights.set(target, setTimeout(() => {
        target.classList.remove('wq-reader-return');
        returnHighlights.delete(target);
      }, 1800));
    }
  }
  inputs.forEach(type => window.addEventListener(type,stop,{capture:true, passive:true}));
  frame = requestAnimationFrame(align);
}
if (pagesHost && window.WQ.toolScope === 'document') {
  pagesHost.addEventListener('focusin',rememberItem);
  pagesHost.addEventListener('pointerdown',rememberItem,true);
  window.addEventListener('popstate',event => {
    pendingReturn = origins.get(event.state?.wqReaderOrigin);
  });
  window.addEventListener('hashchange',restoreOrigin);
}

function leaveSourceOnly(){
  if(!sourceOnly)return;
  panel.classList.remove('wq-source-only');
  panel.setAttribute('aria-label',sourceOnly.label);
  sourceOnly.heading.textContent=sourceOnly.title;
  window.WQ.fold(sourceOnly.folded);
  sourceOnly=null;
}
function open(trigger){
  leaveSourceOnly();
  origin=readingOrigin();
  assistantOpener=trigger;
  panel.classList.add('on');document.body.classList.add('ai-open');
  if(window.WQ.live){showChat();return}
  showGate();
  if(!window.WQ.live){window.WQ.fold(false);const search=$('#wq-q');if(canRestoreFocus(search)){search.focus({preventScroll:true});const local=$('#wq-local');if(local){const field=search.getBoundingClientRect(),box=local.getBoundingClientRect();const inset=6;if(field.bottom>box.bottom-inset)local.scrollTop+=field.bottom-box.bottom+inset;else if(field.top<box.top+inset)local.scrollTop+=field.top-box.top-inset;}}else{const toggle=$('#wq-search-toggle');if(canRestoreFocus(toggle))toggle.focus({preventScroll:true});}}
}
function canRestoreFocus(el){
  return el && el.isConnected && !el.disabled && !el.closest('[hidden],[inert]') &&
    el.getClientRects().length>0 && getComputedStyle(el).visibility==='visible';
}
function close(){
  if(sourceOnly){
    leaveSourceOnly();
    panel.classList.remove('on');document.body.classList.remove('ai-open');
    var target=[assistantOpener,aiTbtn,fab].find(canRestoreFocus);
    assistantOpener=null;
    if(target)target.focus({preventScroll:true});
    return;
  }
  resetVoice();
  panel.classList.remove('on');document.body.classList.remove('ai-open');
  cancelQuestion();showList(false);
  if(store&&!store.saving){
    q.value='';verified=false;hist=[];body.replaceChildren();
    store.discardTemporary();
  }
  var target=[assistantOpener,aiTbtn,fab].find(canRestoreFocus);
  assistantOpener=null;
  if(target)target.focus({preventScroll:true});
}
function showGate(){gate.hidden=false;chat.style.display='none';btnNew.hidden=true;listBtn.hidden=true}
var listBtn=$('#ai-list'),list=$('#ai-convs'),store=null,curId=null,revision=0;
var changing=false,notice=null,saveToggle=null;
function control(label,handler,cls){
  var button=document.createElement('button');
  button.type='button';button.textContent=label;
  if(cls)button.className=cls;
  button.addEventListener('click',handler);
  return button;
}
function initHistory(){
  // Access to localStorage itself can throw (for example if blocked in settings).
  store=window.WQ.createConversationStore({
    getItem:key=>window.localStorage.getItem(key),
    setItem:(key,value)=>window.localStorage.setItem(key,value),
    removeItem:key=>window.localStorage.removeItem(key)
  },window.WQ.toolScope);
  var controls=document.createElement('div');
  controls.className='wq-chat-privacy wq-history-controls';
  saveToggle=control('استخدام دون حفظ',()=>handleChange(async ()=>{
    await store.setSaving(!store.saving);
    q.value='';q.style.height='auto';
  }));
  notice=document.createElement('span');
  notice.setAttribute('role','status');
  controls.append(saveToggle,notice);
  chat.insertBefore(controls,$('#ai-body'));
  window.addEventListener('storage',e=>{
    if(!store.saving||e.key!==store.key&&e.key!==null||!panel.classList.contains('on'))return;
    if(!busy&&!changing)refresh();
    if(!list.hidden)showList(true);
  });
}
function explain(error){
  if(error?.message==='missing'||error?.message==='conflict')return 'تغيّرت المحادثة في تبويب آخر. راجع السجل ثم أرسل سؤالك مجددًا.';
  if(error?.message==='limit')return 'وصلت إلى حد 50 محادثة في هذا المساعد. احذف محادثة أو استخدم الوضع دون حفظ.';
  if(error?.message==='full')return 'وصلت هذه المحادثة إلى حد الرسائل. ابدأ محادثة جديدة.';
  return 'تعذّر الوصول إلى سجل المتصفح أو حفظ التغيير. يمكنك المتابعة دون حفظ.';
}
function updateNotice(message){
  saveToggle.textContent=store.saving?'استخدام دون حفظ':'العودة إلى الحفظ';
  saveToggle.setAttribute('aria-pressed',String(!store.saving));
  notice.textContent=message||'';
  saveToggle.title=store.saving?'يُحفظ الحوار على هذا المتصفح':'يُمسح الحوار المؤقت عند الإغلاق';
}
function paintHist(){
  body.replaceChildren();
  if(!hist.length){bubble('ai-a','<p>أهلًا بك. اسألني عن المشروع ومصادره.</p>');chips()}
  let question='';
  for(const entry of hist){
    if(entry.role==='assistant'){
      const answer=bubble('ai-a',render(entry.content));
      if(question)window.WQ.offerReadingStep(answer,question,entry.content);
      continue;
    }
    question=entry.content;
    const node=document.createElement('div');node.className='ai-m ai-u';
    node.textContent=entry.content;body.appendChild(node);
  }
  body.scrollTop=body.scrollHeight;
}
function refresh(force){
  try{
    const state=store.snapshot();
    const selected=state.conversations.find(c=>c.id===state.current);
    const id=selected?.id||null, rev=selected?.revision??0;
    if(force||id!==curId||rev!==revision){
      curId=id;revision=rev;hist=selected?.messages||[];paintHist();
    }
    updateNotice();
    return true;
  }catch(error){updateNotice(explain(error));return false}
}
async function handleChange(action,{keepList=false,focus=false}={}){
  if(changing)return;
  changing=true;
  resetVoice();cancelQuestion();
  try{
    await action();
    if(panel.classList.contains('on')){
      refresh(true);showList(keepList);
      if(focus)q.focus();
    }
  }catch(error){updateNotice(explain(error))}
  finally{changing=false}
}
function showChat(){
  if(!store)initHistory();
  verified=true;gate.hidden=true;chat.style.display='flex';
  btnNew.hidden=false;listBtn.hidden=false;window.WQ.fold(true);
  refresh(true);
  const oldNotice=store.error;
  if(oldNotice)updateNotice(explain(Error(oldNotice)));
  window.WQ.retrieve().then(()=>{
    if(verified&&!busy&&panel.classList.contains('on'))paintHist();
  }).catch(()=>{});
  if(!body.children.length)paintHist();
  showWhere();q.focus({preventScroll:true});
}
function newConv(){
  q.value='';
  return handleChange(()=>store.select(null),{focus:true});
}
function showList(on=list.hidden){
  if(!on){list.hidden=true;listBtn.setAttribute('aria-expanded','false');return}
  list.replaceChildren();list.hidden=false;listBtn.setAttribute('aria-expanded','true');
  let conversations;
  try {conversations=store.snapshot().conversations.sort((a,b)=>b.updated-a.updated)}
  catch(error){
    list.append(control('حذف جميع المحادثات لهذا المساعد',clearHistory));
    updateNotice(explain(error));
    return;
  }
  if(!conversations.length){
    const empty=document.createElement('p');empty.className='ai-note';
    empty.textContent='لا توجد محادثات في الوضع الحالي.';list.append(empty);return;
  }
  list.append(control('حذف جميع المحادثات لهذا المساعد',clearHistory));
  for(const item of conversations){
    const row=document.createElement('div');row.className='ai-cv'+(item.id===curId?' on':'');
    const select=control(item.title,()=>handleChange(()=>store.select(item.id),{focus:true}),'ai-cv-open');
    const del=control('حذف',()=>{if(confirm('حذف هذه المحادثة؟')) handleChange(()=>store.remove(item.id),{keepList:true})});
    del.setAttribute('aria-label','حذف المحادثة: '+item.title);
    row.append(select,del);list.append(row);
  }
}
function clearHistory(){
  if(confirm('حذف جميع المحادثات لهذا المساعد في الوضع الحالي؟'))handleChange(()=>store.clear(),{keepList:true});
}
listBtn.addEventListener('click',()=>showList());
listBtn.setAttribute('aria-controls','ai-convs');
listBtn.setAttribute('aria-expanded','false');

var aiTbtn=$('#ai-tbtn'),aiTpanel=$('#ai-tpanel');
var tour=$('#tp-tour');if(tour)tour.addEventListener('click',function(){if(aiTpanel)aiTpanel.hidden=true;if(window.openTour)window.openTour()});
var tpAsk=$('#tp-ask');
if(tpAsk)tpAsk.addEventListener('click',function(){
  if(aiTpanel)aiTpanel.hidden=true;
  if(aiTbtn)aiTbtn.setAttribute('aria-expanded','false');
  open(tpAsk);
});
if(aiTbtn)aiTbtn.addEventListener('click',function(){if(!aiTpanel)return;aiTpanel.hidden=!aiTpanel.hidden;this.setAttribute('aria-expanded',String(!aiTpanel.hidden))});
// A separate local-search entry point; no chat initialization, history or model request.
function installSourceSearch(){
  var menu=$('#dt-panel')||aiTpanel, anchor=$('#ai-fbtn');
  var local=$('#wq-local'), field=$('#wq-q'), heading=panel.querySelector('.ai-h b');
  if(!menu||!anchor||!menu.contains(anchor)||!local||!field||!heading||$('#wq-source-tool'))return;
  var button=document.createElement('button');
  button.type='button';button.id='wq-source-tool';button.className=anchor.className;
  button.setAttribute('aria-controls','ai');button.setAttribute('aria-haspopup','dialog');
  button.innerHTML='<svg class="dt-ii" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg><span class="dt-tx"><span class="dt-l">البحث في مصادر الوثيقة</span><span class="dt-d">بحث محلي دون استهلاك حصة المحاورة</span></span>';
  anchor.before(button);
  var style=document.createElement('style');
  style.textContent='#ai.wq-source-only #ai-chat,#ai.wq-source-only #ai-gate,#ai.wq-source-only #ai-list,#ai.wq-source-only #ai-new,#ai.wq-source-only #wq-search-toggle{display:none!important}#ai.wq-source-only #wq-local{flex:1;min-height:0;max-height:none}';
  document.head.append(style);
  button.addEventListener('click',function(){
    menu.hidden=true;if(aiTbtn)aiTbtn.setAttribute('aria-expanded','false');
    // Keep an already-open conversation intact; otherwise open only the local-search view.
    if(!panel.classList.contains('on')){
      sourceOnly={label:panel.getAttribute('aria-label')||'مساعد القراءة',heading:heading,title:heading.textContent,folded:local.hidden};
      origin=readingOrigin();
      assistantOpener=button;
      panel.classList.add('on','wq-source-only');document.body.classList.add('ai-open');
      panel.setAttribute('aria-label','البحث في مصادر الوثيقة');heading.textContent='البحث في مصادر الوثيقة';
    }
    window.WQ.fold(false);
    field.focus({preventScroll:true});
    field.scrollIntoView({block:'nearest'});
  });
}
installSourceSearch();
const feedback=$('#ai-fbtn'),feedbackBox=$('#fb-box'),feedbackText=$('#fb-text'),feedbackMsg=$('#fb-msg'),feedbackCancel=$('#fb-cancel'),feedbackSend=$('#fb-send');
const feedbackCodeId='wq-feedback-code';
const feedbackCodeLabel=document.createElement('label');
const feedbackCodeInput=document.createElement('input');
feedbackCodeLabel.htmlFor=feedbackCodeId;
feedbackCodeLabel.textContent='رمز الدعوة';
feedbackCodeInput.id=feedbackCodeId;feedbackCodeInput.type='password';
feedbackCodeInput.autocomplete='off';feedbackCodeInput.autocapitalize='off';
feedbackCodeInput.spellcheck=false;feedbackCodeInput.placeholder='أدخل رمز الدعوة';
feedbackCodeInput.setAttribute('aria-label','رمز الدعوة لإرسال المقترح');
feedbackCodeInput.style.cssText='display:block;width:100%;margin:12px 0;padding:10px;border:1px solid #9aabaa;border-radius:8px;font:inherit';
if(feedbackText&&feedbackText.parentNode){feedbackText.parentNode.insertBefore(feedbackCodeLabel,feedbackText);feedbackText.parentNode.insertBefore(feedbackCodeInput,feedbackText)}
const feedbackEndpoint='https://wathiqa-assistant.dbyan5919.workers.dev';
let feedbackGeneration=0,feedbackController=null,feedbackPhase='idle';
async function feedbackRequest(payload,signal){
  const response=await fetch(feedbackEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),credentials:'omit',cache:'no-store',redirect:'error',signal});
  const data=await response.json().catch(()=>({}));
  return {response,data};
}
function openFeedback(){
  if(aiTpanel)aiTpanel.hidden=true;
  if(aiTbtn)aiTbtn.setAttribute('aria-expanded','false');
  if(feedbackBox){
    feedbackBox.hidden=false;
    if(feedbackMsg)feedbackMsg.textContent=window.WQ.release?'أدخل رمز الدعوة لإرسال فكرتك. تحفظ الخدمة النص واسم صاحب الرمز ووقت الإرسال. لا تضع معلومات سرية.':'الإرسال متاح من الوثيقة المنشورة فقط.';
    if(feedbackSend)feedbackSend.disabled=!window.WQ.release||feedbackPhase!=='idle';
    if(feedbackText)feedbackText.focus();
  }
  window.WQ.fold(false);
}
function closeFeedback(){
  if(feedbackPhase==='sending'){
    if(feedbackMsg)feedbackMsg.textContent='بدأ الإرسال. انتظر تأكيد الاستلام أو انتهاء المحاولة.';
    return;
  }
  feedbackGeneration++;
  feedbackController?.abort();feedbackController=null;feedbackPhase='idle';
  if(feedbackBox)feedbackBox.hidden=true;
  if(feedbackMsg)feedbackMsg.textContent='';
  feedbackCodeInput.value='';
  if(feedbackSend)feedbackSend.disabled=!window.WQ.release;
  if(feedbackCancel)feedbackCancel.disabled=false;
  var target=[feedback,aiTbtn,fab].find(canRestoreFocus);if(target)target.focus({preventScroll:true});
}
if(feedback)feedback.addEventListener('click',openFeedback);
if(feedbackCancel)feedbackCancel.addEventListener('click',closeFeedback);
if(feedbackSend)feedbackSend.addEventListener('click',async function(e){
  e.preventDefault();
  if(feedbackPhase!=='idle')return;
  if(!window.WQ.release){if(feedbackMsg)feedbackMsg.textContent='الإرسال متاح من الوثيقة المنشورة فقط.';return}
  const text=(feedbackText?.value||'').trim(),code=feedbackCodeInput.value.trim();
  if(!text){if(feedbackMsg)feedbackMsg.textContent='اكتب الفكرة أولًا.';return}
  if(!code){if(feedbackMsg)feedbackMsg.textContent='أدخل رمز الدعوة أولًا.';feedbackCodeInput.focus();return}
  const generation=++feedbackGeneration,controller=new AbortController();
  feedbackController=controller;feedbackPhase='checking';feedbackSend.disabled=true;
  const timeout=setTimeout(()=>controller.abort(),15000);
  if(feedbackMsg)feedbackMsg.textContent='جارٍ التحقق من الرمز…';
  try{
    const auth=await feedbackRequest({check:true,code},controller.signal);
    if(generation!==feedbackGeneration||controller.signal.aborted)return;
    if(!auth.response.ok||!auth.data?.ok){
      if(feedbackMsg)feedbackMsg.textContent=auth.data?.error==='off'?'هذا الرمز موقوف.':'الرمز غير صحيح أو تعذّر التحقق منه.';
      feedbackCodeInput.focus();return;
    }
    feedbackPhase='sending';
    if(feedbackCancel)feedbackCancel.disabled=true;
    if(feedbackMsg)feedbackMsg.textContent='جارٍ إرسال الفكرة…';
    const sent=await feedbackRequest({code,fb:true,text},controller.signal);
    if(generation!==feedbackGeneration)return;
    if(sent.response.ok&&sent.data?.ok){
      if(feedbackText)feedbackText.value='';
      feedbackCodeInput.value='';
      if(feedbackMsg)feedbackMsg.textContent='شكرًا، وصلت فكرتك.';
      setTimeout(()=>{if(generation===feedbackGeneration&&feedbackBox){feedbackBox.hidden=true}},1200);
    }else if(feedbackMsg)feedbackMsg.textContent=sent.data?.error==='code'?'انتهت صلاحية الرمز. أدخله من جديد.':'تعذّر تأكيد الاستلام. تحقق قبل إعادة الإرسال.';
  }catch(error){
    if(generation===feedbackGeneration&&feedbackMsg)feedbackMsg.textContent=feedbackPhase==='sending'?'تعذّر تأكيد الاستلام. قد تكون الفكرة وصلت، تحقق قبل إعادة الإرسال.':'تعذّر التحقق من الرمز، بقي النص في النموذج.';
  }finally{
    clearTimeout(timeout);
    if(generation===feedbackGeneration){
      feedbackController=null;feedbackPhase='idle';feedbackSend.disabled=!window.WQ.release;
      if(feedbackCancel)feedbackCancel.disabled=false;
    }
  }
});
function post(messages,signal){
  if(!window.WQ.live||!verified)return Promise.reject({error:'pending'});
  const payload={protocol:3,scope:window.WQ.toolScope,messages};
  if(window.WQ.toolScope==='document')payload.order=window.WQ.readerOrder?.()||'end';
  return fetch(window.WQ.endpoint,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),
    signal,credentials:'omit',cache:'no-store',redirect:'error'
  });
}
var HELLO_SET={'الو':1,'الوو':1,'الوه':1,'هلو':1,'هلا':1,'مرحبا':1,'سمعني':1,'سمعاني':1,'سامعني':1,'سامعاني':1,'تسمعني':1,'تسمعيني':1,'تسمعوني':1,'سامعيني':1,'سامعين':1,'تسمعين':1,'الوي':1};
function isHello(t){var k=norm(t).replace(/[^ء-ي\s]/g,'').replace(/\s+/g,'').trim();return !!HELLO_SET[k]}
function ask(text,viaVoice){
  text=(text||'').trim();if(!text||busy||changing||!window.WQ.live||!verified)return Promise.resolve('');
  if(Date.now()<retryUntil){bubble('ai-err','انتظر حتى تنتهي مهلة إعادة المحاولة.');return Promise.resolve('');}
  if(Array.from(text).length>2500){bubble('ai-err','السؤال أطول من 2500 محرف. اختصره ثم أعد إرساله.');return Promise.resolve('');}
  if(!refresh()){bubble('ai-err','اختر الوضع دون حفظ للمتابعة.');return Promise.resolve('')}
  var c=$('#ai-chips');if(c)c.remove();
  busy=true;send.disabled=true;q.value='';q.style.height='auto';
  var ub=document.createElement('div');ub.className='ai-m ai-u';ub.textContent=text;body.appendChild(ub);
  var ab=bubble('ai-a','<span class="ai-dots"><span></span><span></span><span></span></span>');
  var msgs=hist.slice(-11).concat([{role:'user',content:text}]);
  var acc='',id=curId,rev=revision,question=++questionGeneration;
  pendingNodes={user:ub,answer:ab};ctl=new AbortController();var signal=ctl.signal;
  var run=Promise.resolve().then(function(){
    if(signal.aborted)throw {name:'AbortError'};
    if(text.length<=30&&isHello(text)){
      acc='نعم، أسمعك بوضوح. تفضّل، اسألني عن الوثيقة.';
      return null;
    }
    var remaining=4500;
    msgs=msgs.slice().reverse().map(function(m){
      var content=m.content.slice(0,Math.min(2500,remaining));
      remaining-=content.length;return {role:m.role,content};
    }).filter(function(m){return m.content.trim()}).reverse();
    return window.WQ.pageAnswer(text).then(function(answer){
      if(signal.aborted)throw {name:'AbortError'};
      if(answer!==null){acc=answer;return null}
      return post(msgs,signal);
    });
  }).then(function(r){if(!r)return;
    if(!r.ok||!r.body){return r.json().catch(function(){return {}}).then(function(j){throw Object.assign({},j||{},{retryAfter:r.headers.get('Retry-After')})})}
    var quotaRemaining=r.headers.get('X-WQ-Quota-Remaining'),quotaReset=r.headers.get('X-WQ-Quota-Reset');
    if(quotaRemaining!==null&&quotaReset){
      var resetLabel=quotaResetLabel(Number(quotaReset));
      status('بقي لك '+quotaRemaining+' من 12 سؤالًا اليوم؛ تتجدد الحصة '+(resetLabel?'الساعة '+resetLabel:'عند منتصف الليل UTC')+'.');
    }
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
  return run.then(async function(){
    if(question!==questionGeneration||!verified||signal.aborted)return '';
    if(!acc){ab.className='ai-m ai-err';ab.textContent='لم يصلني جواب. حاول مرة أخرى.';return ''}
    await window.WQ.retrieve().catch(()=>{});
    if(question!==questionGeneration||signal.aborted)return '';
    try{
      const savedId=await store.saveTurn(id,rev,text,acc);
      if(question!==questionGeneration||signal.aborted)return '';
      await store.select(savedId);
      if(question!==questionGeneration||signal.aborted)return '';
      refresh(true);
    }catch(error){
      if(question!==questionGeneration||signal.aborted)return '';
      ab.innerHTML=render(acc);
      window.WQ.offerReadingStep(ab,text,acc);
      bubble('ai-err',esc('لم يُحفظ هذا الرد. '+explain(error)));
    }
    if(!conv&&speakOn)speakP(acc);
  }).catch(function(j){
    if(question!==questionGeneration||!verified||signal.aborted||j&&j.name==='AbortError')return;
    var m='تعذّر الاتصال بالمساعد الآن. حاول بعد قليل.';
    if(j&&j.error==='cap'){m='انتهت حصتك اليومية ('+(j.limit||12)+' سؤالًا). تتجدد '+(quotaResetLabel(j.resetAt)?'الساعة '+quotaResetLabel(j.resetAt):'عند منتصف الليل UTC')+'.';}
    else if(j&&j.error==='rate'){m='طلبات كثيرة. انتظر قبل إعادة المحاولة يدويًا.'}
    else if(j&&j.error==='global_cap'){m='اكتملت الحصة اليومية المشتركة للمساعد. تتجدد '+(quotaResetLabel(j.resetAt)?'الساعة '+quotaResetLabel(j.resetAt):'عند منتصف الليل UTC')+'.';}
    else if(j&&j.error==='store'){m='تعذّر التحقق من حد الاستخدام أو التخزين؛ لم يُشغّل الذكاء الاصطناعي. حاول لاحقًا.'}
    else if(j&&j.error==='off'){m='المساعد متوقف مؤقتًا. يمكنك البحث في المصادر.'}
    else if(j&&j.error==='upgrade'){m='هذه النسخة قديمة. حدّث الصفحة ثم حاول مجددًا.'}
    else if(j&&j.error==='size'){m='السؤال أو المقاطع أطول من الحد المتاح. جرّب سؤالًا أقصر.'}
    else if(j&&j.error==='provider_quota'){m='استُنفدت الحصة المجانية اليومية لمزوّد الذكاء الاصطناعي. تتجدد '+(quotaResetLabel(j.resetAt)?'الساعة '+quotaResetLabel(j.resetAt):'عند منتصف الليل UTC')+'.';}
    else if(j&&j.error==='busy'){m='المساعد غير متاح الآن. جرّب لاحقًا أو ابحث في المصادر.'}
    else if(j&&j.error==='empty_model'){m='لم يُرجع النموذج جوابًا نصيًا. يمكنك البحث في المصادر دون استهلاك محاولة جديدة.'}
    else if(j&&j.error==='incomplete_model'){m='توقفت الإجابة قبل اكتمالها؛ لم تُعرض. يمكنك البحث في المصادر.'}
    else if(j&&j.error==='source'){m='تعذّر التحقق من المصدر؛ لم تُولّد إجابة.'}
    else if(j&&j.error==='unverified'){m='لم أستطع إسناد الإجابة إلى مصدر؛ جرّب البحث في المصادر.'}
    else if(j&&j.error==='configuration'){m='ربط الذكاء الاصطناعي غير متاح.'}
    if(j&&j.retryAfter){var wait=Number(j.retryAfter);if(!Number.isFinite(wait))wait=(Date.parse(j.retryAfter)-Date.now())/1000;if(Number.isFinite(wait)&&wait>0){retryUntil=Math.max(retryUntil,Date.now()+wait*1000);m+=' مدة الانتظار: '+Math.ceil(wait)+' ثانية.';}}
    acc='';ab.className='ai-m ai-err';ab.textContent=m;
  }).then(function(){if(question!==questionGeneration)return '';pendingNodes=null;ctl=null;busy=false;send.disabled=false;body.scrollTop=body.scrollHeight;showWhere();return acc});
}
/* ——— الصوت: إملاء + محاورة متواصلة ——— */
var conv=false,empty=0,listening=false,speakOn=false,V={dict:null,tts:null,cb:null,rec:null,barge:null,speaking:false};var voiceEpoch=0,voiceAllowed=false,externalReadAllowed=false,speechEpoch=0,speechDone=null;
// Speech is opt-in in each page session; never resume automatically from an old preference.
function WS(){return window.SpeechRecognition||window.webkitSpeechRecognition}
function canListen(){return !!(V.dict||WS())}
function canSpeak(){return !!(V.tts||window.speechSynthesis)}
// Never let the browser choose an unspecified/default voice. localService is only a browser claim.
function arabicVoices(){try{return Array.from(window.speechSynthesis.getVoices()).filter(function(v){return /^ar(?:[-_]|$)/i.test(v.lang||'')})}catch(e){return []}}
function readRoute(){var vs=arabicVoices(),local=vs.find(function(v){return v.localService===true});if(local)return {voice:local,external:false};if(vs.length)return {voice:vs[0],external:true};if(V.tts)return {tts:V.tts,external:true};var dv=(window.speechSynthesis&&window.speechSynthesis.getVoices&&window.speechSynthesis.getVoices()[0])||null;if(dv)return {voice:dv,external:true,fallback:true};return null}
function readConsent(){var route=readRoute();if(!route){status('لا يتوفر صوت عربي محدد الآن. يمكنك متابعة القراءة نصيًا.');return false}if(!route.external||externalReadAllowed)return true;externalReadAllowed=confirm('القراءة الصوتية ترسل نص الإجابة فقط إلى خدمة النطق في متصفحك، وقد تكون خارجية. هذه موافقة منفصلة عن الميكروفون، ويمكنك رفضها ومتابعة القراءة نصيًا. هل توافق على القراءة الصوتية؟');if(!externalReadAllowed)status('القراءة النصية متاحة؛ لم تُفعّل القراءة الصوتية.');return externalReadAllowed}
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
function quotaResetLabel(value){
  var d=typeof value==='number'?new Date(value*1000):new Date(value);
  return Number.isNaN(d.getTime())?'':d.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
}
function initVoice(){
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
      var u=new SpeechSynthesisUtterance(t);u.lang='ar-SA';u.voice=route.voice;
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
/* على الجوال تتعارض المقاطعة (ميكروفون ثانٍ أثناء الكلام) مع الاستماع الأساسي: يتكلم المساعد ثم يصغي */
function isTouchDevice(){try{return !!(window.matchMedia&&window.matchMedia('(pointer:coarse)').matches)||/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent||'')}catch(e){return false}}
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
    var bw=(V.dict||isTouchDevice())?null:bargeWatch();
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
function voiceConsent(){if(voiceAllowed)return true;voiceAllowed=confirm('المحاورة الصوتية تستعمل التعرّف على الكلام في متصفحك، وقد يرسل المتصفح الصوت إلى خدمته. عند إرسال السؤال أو في المحاورة المتواصلة، يُرسل النص المفرغ والسياق اللازم للحوار إلى خدمة المساعد لمعالجة الإجابة. لا تذكر بيانات شخصية أو سرية. هل توافق على تشغيل الميكروفون؟');return voiceAllowed;}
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
form.addEventListener('submit',function(e){e.preventDefault();ask(q.value)});
q.addEventListener('keydown',function(e){if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask(q.value)}});
q.addEventListener('input',function(){q.style.height='auto';q.style.height=Math.min(120,q.scrollHeight)+'px'});
btnNew.addEventListener('click',newConv);
body.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.ai-pg');if(b)goPage(+b.dataset.pg)});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&panel.classList.contains('on'))close()});
window.addEventListener('scroll',function(){if(panel.classList.contains('on')&&!gate.hidden===false){}if(panel.classList.contains('on'))showWhere()},{passive:true});
/* Navigate document citations inside the reader already open. */
document.addEventListener('click',function(e){
  if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||window.WQ?.toolScope!=='document')return;
  var a=e.target.closest&&e.target.closest('a.wq-citation-link, #wq-results a, #wq-status a');
  if(!a)return;
  var u;try{u=new URL(a.href,location.href)}catch(_){return}
  var root=function(p){return p.replace(/index\.html$/,'').replace(/\/$/,'')};
  var pageMatch=/^#page=([1-9]\d{0,2})(?:&order=(end|ip))?$/.exec(u.hash);
  // Only the new order-qualified reader links opt out of legacy in-tab navigation.
  // Semantic #wq-reader-* links are outside the numeric route by design.
  if(a.target==='_blank'&&(pageMatch?.[2]||a.closest('#wq-results')))return;
  if(u.origin!==location.origin||root(u.pathname)!==root(location.pathname)||!pageMatch)return;
  var n=Number(pageMatch[1]);if(n<1||n>118)return;
  e.preventDefault();
  if(location.hash!==u.hash)saveOrigin();
  close();
  if(location.hash===u.hash){
    history.replaceState(null,'',location.pathname+location.search);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  }
  location.hash=u.hash;
},true);

})();
})();
