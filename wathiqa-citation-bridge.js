/* Source-library round trip. Only existing anchors, numbered citations and
   unique explicitly quoted original text qualify as a precise destination. */
(() => {
  'use strict';
  const lib=window.wqLibrary, pages=document.getElementById('pages'), results=document.getElementById('wq-kb-results');
  if(!lib||!pages||!results)return;
  const kinds=['sources','evidence','limits','notes','comparisons','contributions','text',"alternatives","applications","validation"];
  const labels=['مراجع وروابط','مواد للاستدلال','شواهد مخالفة وحدود','ملاحظات توثيقية','مقارنات ونظريات','إضافات مقترحة','نص مقترح',"البدائل والحلول","التطبيقات والنماذج العملية","الاختبارات والتحقق والنتائج"];
  // Original citation-marker palette, not the unrelated card-border palette.
  const tones=['#07545a','#277985','#3f7e73','#82642f','#ead9a5','#84aaa2','#bfdcd7',"#694878","#315f96","#9b4c35"];
  const inks=['#ffffff','#ffffff','#ffffff','#ffffff','#163f43','#123f42','#0c4549','#ffffff','#ffffff','#ffffff'];
  const kindOf=k=>k==='source'?'sources':k, tone=k=>tones[kinds.indexOf(k)]||tones[0], ink=k=>inks[kinds.indexOf(k)]||inks[0];
  const icon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A3.5 3.5 0 0 1 7.5 2H20v17H7.5A3.5 3.5 0 0 0 4 22z"></path><path d="M4 5.5v13A3.5 3.5 0 0 1 7.5 15H20M8 6h8M8 9h8"></path></svg>';
  const style=document.createElement('style');style.textContent=
    '.wq-link-mark{font:inherit;line-height:1;min-width:20px;max-width:28px;min-height:18px;padding:1px 3px;white-space:nowrap;vertical-align:baseline;box-shadow:none!important}'+
    '.wq-link-mark svg{width:13px;height:13px;pointer-events:none}.wq-link-mark:focus-visible{outline:2px solid #c8a951;outline-offset:2px}'+
    '.wq-link-general{position:absolute!important;inset-inline-start:8px;top:6px;bottom:auto;margin:0!important;z-index:3}'+
    '.wq-link-menu{display:flex;flex-wrap:wrap;gap:5px;padding:7px;border:1px solid #b6ceca;border-radius:8px;margin:6px 0;background:white}'+
    '.wq-link-menu p{flex-basis:100%;margin:0;font-size:12px}.wq-link-menu button{border:1px solid #b6ceca;border-radius:6px;padding:5px 7px;font:inherit;cursor:pointer}'+
    '.wq-link-menu button[aria-pressed=true]{outline:2px solid #c8a951}.wq-link-location{margin-inline-end:5px}.wq-link-card-selected{outline:2px solid var(--wq-link-tone);outline-offset:1px;border-color:var(--wq-link-tone)!important;border-inline-start-color:var(--wq-link-tone)!important;background:color-mix(in srgb,var(--wq-link-tone) 10%,#fff)!important}'+
    '.wq-link-flash{outline:2px solid var(--wq-link-tone,#c5a145)!important;outline-offset:3px;background-color:color-mix(in srgb,var(--wq-link-tone,#c5a145) 15%,#fff)!important}.wq-link-flash:has(>.wq-link-general){background-color:#0b4f5c!important}';
  document.head.append(style);
  const groups=new Map(), locations=new Map(), rows=new Map(), markerGroup=new WeakMap();
  let selected=null, menu=null, frame=0, flashTimer=0, flashed=null, stamp='', libraryReturn=null;
  const key=(sec,kind,index)=>sec+':'+kind+':'+index;
  const norm=s=>String(s||'').normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const secPages=sec=>Array.from(pages.querySelectorAll('.page[data-sec="sec-'+sec+'"]')).filter(p=>p.getClientRects().length&&getComputedStyle(p).visibility!=='hidden');
  const bodyTarget=e=>e?.closest('p,li,td,blockquote')||e;
  const ids=x=>String(x||'').split(',').map(x=>x.trim()).filter(Boolean);
  function json(x){try{return JSON.parse(x||'[]')}catch{return[]}}
  function add(row,target,reason){
    if(!target||target.closest('#pages')!==pages)return;
    const k=key(row.sec,row.kind,row.index);
    let list=locations.get(k);if(!list)locations.set(k,list=[]);
    if(list.some(x=>x.target===target))return;
    list.push({target,reason});
    let g=groups.get(target);if(!g)groups.set(target,g={target,sec:row.sec,byKind:new Map(),general:reason==='section'});
    if(!g.byKind.has(row.kind))g.byKind.set(row.kind,[]);
    g.byKind.get(row.kind).push(k);
  }
  function exactQuote(row,ps){
    // A proposed replacement is not an existing citation. Only an explicit
    // "current/original text" quotation counts, with unique literal match.
    const re=/(?:النص الحالي|النص الأصلي|عبارة الأصل|العبارة الحالية|نص الأصل)[^«"\n]{0,80}[«"]([^»"\n]{35,500})[»"]/u;
    const m=String(row.item.excerpt||'').match(re);if(!m)return null;
    const q=norm(m[1]);if(q.length<35)return null;
    const candidates=ps.flatMap(p=>Array.from(p.querySelectorAll('p,li,td,blockquote'))).filter(t=>norm(t.textContent).includes(q));
    const smallest=candidates.filter(t=>!candidates.some(x=>x!==t&&t.contains(x)));
    return smallest.length===1?smallest[0]:null;
  }
  function rebuild(){
    const visible=Array.from(pages.querySelectorAll('.page[data-sec]'));
    // Route switches toggle hidden on existing pages; include that state in the stamp.
    // Rebuild on page replacement/reordering or route visibility changes, not marker insertion.
    const current=visible.map(p=>p.dataset.sec+':'+(p.hidden?'hidden':'shown'));
    if(stamp===current.join('|')&&visible.every(p=>p.dataset.wqRoundtrip==='1'))return;
    stamp=current.join('|');groups.clear();locations.clear();rows.clear();
    pages.querySelectorAll('[data-wq-link-generated]').forEach(x=>x.remove());
    pages.querySelectorAll('[data-wq-link-original]').forEach(x=>{x.hidden=false;x.style.removeProperty('display');x.removeAttribute('data-wq-link-original')});
    for(const p of visible)p.dataset.wqRoundtrip='1';
    for(const s of lib.data){
      const ps=secPages(s.id);
      const sectionOpen=ps.map(p=>p.querySelector('.sec-open .op')).find(Boolean)||ps[0]?.querySelector('.op,.pc')||ps[0];
      const byId=new Map(), byNumber=new Map(), byURL=new Map();
      for(const p of ps){
        for(const e of p.querySelectorAll('[id]')){const a=byId.get(e.id)||[];a.push(bodyTarget(e));byId.set(e.id,a)}
        for(const e of p.querySelectorAll('[data-cite-ids]'))for(const n of ids(e.dataset.citeIds)){const a=byNumber.get(n)||[];a.push(bodyTarget(e));byNumber.set(n,a)}
      }
      for(const e of pages.querySelectorAll('[data-wq-cite-section="'+s.id+'"][data-wq-cite-urls]'))if(e.closest('.page')?.getClientRects().length)for(const url of json(e.dataset.wqCiteUrls)){const a=byURL.get(url)||[];a.push(bodyTarget(e));byURL.set(url,a)}
      for(const kind of kinds)lib.recordsFor(s,kind).forEach((item,index)=>{
        const row={sec:s.id,kind,index,item};const k=key(s.id,kind,index);rows.set(k,row);
        for(const id of item.locationIds||[]){
          const targets=typeof id==='number'||/^\d+$/.test(String(id))?byNumber.get(String(id)):byId.get(String(id));
          for(const t of targets||[])add(row,t,'anchor');
        }
        // Public original numbered source references are not artificial IDs;
        // the phase-one allowlist intentionally omitted numeric identifiers.
        if(kind==='sources'){
          const original=s.sources[item.sourceIndex-1];
          for(const id of original?.locationIds||[])if(/^\d+$/.test(String(id)))for(const t of byNumber.get(String(id))||[])add(row,t,'numbered');
          for(const t of byURL.get(item.url)||[])add(row,t,'url');
        }
        if(!locations.has(k)){const q=exactQuote(row,ps);if(q)add(row,q,'quoted-original')}
        if(!locations.has(k)&&kind!=='sources'){
          // Explicit URL-level relation, not a direct citation of the note or proposal.
          // Reuse only a source card with a real destination in the same section.
          const links=new Set((item.links||[]).map(l=>l.url).filter(Boolean));
          if(links.size)lib.recordsFor(s,'sources').forEach((source,si)=>{
            if(links.has(source.url))for(const loc of locations.get(key(s.id,'sources',si))||[])
              if(loc.reason!=='section')add(row,loc.target,'related-reference');
          });
        }
        if(!locations.has(k))add(row,sectionOpen,'section');
      });
    }
    for(const g of groups.values()){
      const keys=kinds.filter(k=>g.byKind.has(k));
      const b=document.createElement('button');b.type='button';b.className='sentence-source-mark wq-link-mark'+(g.general?' wq-link-general':'');
      b.dataset.wqLinkGenerated='1';b.dataset.wqLinkScope=g.general?'section':'precise';
      b.dataset.wqLinkKinds=keys.join(',');b.dataset.wqLinkSection=String(g.sec);
      b.setAttribute('aria-label',(g.general?'مواد مرتبطة بالقسم عمومًا: ':'مواد مرتبطة بهذا الموضع: ')+keys.map(k=>labels[kinds.indexOf(k)]+' ('+g.byKind.get(k).length+')').join('، '));
      b.title=b.getAttribute('aria-label');b.innerHTML=icon;
      if(keys.length===1){b.style.background=tone(keys[0]);b.style.color=ink(keys[0]);b.style.borderColor=tone(keys[0])}
      else{b.style.background='linear-gradient(90deg,'+keys.map((k,i)=>tone(k)+' '+100*i/keys.length+'% '+100*(i+1)/keys.length+'%').join(',')+')';b.style.color='#fff';b.style.borderColor=tone(keys[0])}
      markerGroup.set(b,g);g.marker=b;
      // Preserve source anchors; replace their visible icons with one group.
      const legacy=[...new Set([...g.target.querySelectorAll('.sentence-source-mark,[data-wq-cite-section],[data-cite-ids]')].flatMap(e=>e.matches('sup > a[data-wq-cite-section]')?[e,...e.parentElement.querySelectorAll('a')]:[e]))].filter(e=>!e.closest('[data-wq-link-generated]'));
      if(!g.general&&legacy.length){legacy[0].before(b);for(const l of legacy){l.hidden=true;l.dataset.wqLinkOriginal='1';l.style.setProperty('display','none','important')}}
      else if(g.general){if(getComputedStyle(g.target).position==='static')g.target.style.position='relative';g.target.append(b)}
      else g.target.append(b);
      b.addEventListener('click',()=>openGroup(g,keys[0]));
    }
    paint();
  }
  function clear(){window.wqLibraryPin=null;selected=null;menu?.remove();menu=null;for(const c of results.querySelectorAll('.wq-link-card-selected')){c.classList.remove('wq-link-card-selected');c.removeAttribute('aria-current')}}
  function openGroup(g,kind,focusKey=null){
    if(g?.marker)libraryReturn={marker:g.marker,scrollY:window.scrollY};
    selected={g,kind,focusKey};lib.openAt(g.sec,kind);window.wqLibraryPin=g.sec;renderMenu();paint();
    requestAnimationFrame(()=>{const first=results.querySelector('.wq-link-card-selected');if(first){const body=document.querySelector('#wq-kb-panel .wq-kb-body');if(body)body.scrollTop+=first.getBoundingClientRect().top-body.getBoundingClientRect().top-10}})
  }
  function renderMenu(){
    menu?.remove();menu=null;if(!selected)return;
    const {g,kind}=selected;menu=document.createElement('div');menu.className='wq-link-menu';
    const p=document.createElement('p');p.textContent=g.general?'مواد تخص القسم عمومًا — ليس موضع استدلال محددًا':'المواد المرتبطة بهذا الموضع أو بمرجع ظاهر فيه — لا حكم على الإسناد';menu.append(p);
    for(const k of kinds.filter(k=>g.byKind.has(k))){const b=document.createElement('button');b.type='button';b.textContent=labels[kinds.indexOf(k)]+' ('+g.byKind.get(k).length+')';b.style.background=tone(k);b.style.color=ink(k);b.setAttribute('aria-pressed',String(k===kind));b.addEventListener('click',()=>openGroup(g,k));menu.append(b)}
    const reset=document.createElement('button');reset.type='button';reset.textContent='عرض مواد القسم دون تحديد';reset.addEventListener('click',()=>{clear();lib.openAt(g.sec,kind)});menu.append(reset);results.before(menu)
  }
  function clearFlash(){clearTimeout(flashTimer);if(flashed){flashed.classList.remove('wq-link-flash');flashed.style.removeProperty('--wq-link-tone');delete flashed.dataset.wqFlashKey;flashed=null}}
  function illuminate(target,kind,k){
    clearFlash();flashed=target;target.style.setProperty('--wq-link-tone',tone(kind));target.dataset.wqFlashKey=k;target.classList.add('wq-link-flash');
    flashTimer=setTimeout(clearFlash,1800);
  }
  async function go(k,ordinal){
    const row=rows.get(k);let destinations=locations.get(k);
    const visible=t=>t?.isConnected&&t.closest('.page')?.getClientRects().length&&t.getClientRects().length&&getComputedStyle(t).visibility!=='hidden';
    // The marker that opened the card identifies the reader's actual route.
    // A catalog location can point to the parallel, currently hidden full page.
    const origin=selected?.g;
    const fromMarker=origin?.byKind.get(row?.kind)?.includes(k)&&visible(origin.target)
      ?{target:origin.target,reason:'opened-marker'}:null;
    // Honor an explicitly chosen visible numbered destination. The opening
    // marker substitutes only when that requested destination is hidden.
    const requested=destinations?.[ordinal];
    let dest=visible(requested?.target)?requested:fromMarker||destinations?.find(d=>visible(d.target));
    if(!dest){
      document.querySelector('.vw-btn[data-m="full"]')?.click();
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));stamp='';rebuild();destinations=locations.get(k);
      dest=destinations?.find(d=>visible(d.target));
    }
    if(!dest)return;
    const g=groups.get(dest.target), kind=row?.kind||kindOf(k.split(':')[1]);
    const returnMarker=g?.marker;
    lib.close();clear();clearFlash();
    if(returnMarker){returnMarker.style.background=tone(kind);returnMarker.style.color=ink(kind);returnMarker.style.borderColor=tone(kind);returnMarker.dataset.wqPreferredKind=kind;returnMarker.dataset.wqPreferredKey=k}
    requestAnimationFrame(()=>{dest.target.scrollIntoView({block:'center',behavior:'instant'});illuminate(dest.target,kind,k);requestAnimationFrame(()=>{const liveMarker=groups.get(dest.target)?.marker;const marker=liveMarker?.isConnected?liveMarker:returnMarker;if(marker?.isConnected&&!marker.disabled){marker.focus({preventScroll:true});if(document.activeElement!==marker){marker.setAttribute('tabindex','0');marker.focus({preventScroll:true})}}})})
  }
  function paint(){
    for(const c of results.querySelectorAll('.wq-kb-card')){
      const k=key(c.dataset.section,kindOf(c.dataset.kind),c.dataset.recordIndex);
      const li=locations.get(k)||[];
      if(c.dataset.kind==='source'&&li.some(d=>d.reason!=='section')){
        const label=c.querySelector('.wq-kb-kind');
        if(label)label.textContent=label.textContent.replace('ارتباط بالقسم فقط؛ لا إحالة دقيقة مثبتة','موضع إحالة موجود؛ ليس حكمًا على الإسناد');
      }
      const isSelected=!!selected&&selected.g.sec===Number(c.dataset.section)&&(selected.focusKey===k||(!selected.focusKey&&selected.g.byKind.get(kindOf(c.dataset.kind))?.includes(k)));
      c.classList.toggle('wq-link-card-selected',isSelected);if(isSelected){c.setAttribute('aria-current','true');c.style.setProperty('--wq-link-tone',tone(kindOf(c.dataset.kind)))}else c.removeAttribute('aria-current');
      const sig=li.map(x=>x.reason).join('|')||'unseen';
      if(c.dataset.wqLinkSignature===sig)continue;c.dataset.wqLinkSignature=sig;
      c.querySelectorAll('.wq-link-location').forEach(e=>e.remove());
      const ds=li.length?li:[{reason:'unseen'}];
      ds.forEach((d,i)=>{const b=document.createElement('button');b.type='button';b.className='wq-kb-citation-location wq-link-location';b.dataset.wqLinkKey=k;b.dataset.wqLinkOrdinal=String(i);b.dataset.wqLinkReason=d.reason;
        b.textContent=d.reason==='section'?'الانتقال إلى القسم (ارتباط عام)':d.reason==='unseen'?'إظهار موضع المادة في الوثيقة':(d.reason==='quoted-original'?'الانتقال إلى النص الأصلي المطابق':d.reason==='related-reference'?'موضع المرجع المرتبط (إحالة غير مباشرة)':'الانتقال إلى موضع الإحالة')+(ds.length>1?' '+(i+1):'');
        b.addEventListener('click',()=>go(k,i));c.append(b)})
    }
  }
  const scheduled=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(rebuild)};
  new MutationObserver(scheduled).observe(pages,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  new MutationObserver(paint).observe(results,{childList:true});
  const libraryClose=document.getElementById('wq-kb-close');
  libraryClose?.addEventListener('click',()=>{
    const saved=libraryReturn;libraryReturn=null;
    if(!saved?.marker)return;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const panel=document.getElementById('wq-kb-panel'),marker=saved.marker;
      if(!panel?.hidden||!marker.isConnected||marker.disabled)return;
      window.scrollTo({top:saved.scrollY,behavior:'instant'});
      marker.focus({preventScroll:true});
    }));
  },true);
  libraryClose?.addEventListener('click',clear);
  document.getElementById('wq-kb-section')?.addEventListener('change',clear);
  document.getElementById('wq-kb-scope-select')?.addEventListener('change',clear);
  document.getElementById('wq-kb-search')?.addEventListener('input',clear);
  // Respect exact category after a card-to-document hop.
  pages.addEventListener('click',e=>{const b=e.target.closest('[data-wq-link-generated]');if(!b)return;const g=markerGroup.get(b);if(g&&b.dataset.wqPreferredKind){e.stopImmediatePropagation();const k=b.dataset.wqPreferredKind;const focus=b.dataset.wqPreferredKey;delete b.dataset.wqPreferredKind;delete b.dataset.wqPreferredKey;openGroup(g,k,focus)}},true);
  document.getElementById('wq-kb-tabs')?.addEventListener('click',e=>{const t=e.target.closest('[data-kind]');if(selected&&t){selected.kind=t.dataset.kind;selected.focusKey=null;renderMenu();paint()}});
  document.addEventListener('click',e=>{
    const old=e.target.closest('#pages [data-wq-cite-section],#pages [data-cite-ids]');
    if(!old||old.hidden)return;
    const sec=Number(old.dataset.wqCiteSection||old.closest('.page')?.dataset.sec?.replace('sec-',''));
    if(!lib.data.some(s=>s.id===sec))return;
    e.preventDefault();e.stopImmediatePropagation();
    const urls=json(old.dataset.wqCiteUrls), ns=ids(old.dataset.citeIds);
    const matches=lib.recordsFor(lib.data.find(s=>s.id===sec),'sources').map((item,i)=>({item,i})).filter(({item})=>urls.includes(item.url)||ns.includes(String(item.sourceIndex)));
    const target=bodyTarget(old), g={target,sec,marker:old,byKind:new Map([['sources',matches.map(({i})=>key(sec,'sources',i))]]),general:!matches.length};
    openGroup(g,'sources');
  },true);
  rebuild();window.addEventListener('load',scheduled,{once:true});
})();
