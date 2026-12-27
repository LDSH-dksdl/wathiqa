import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const BASE=process.env.BASE_URL||'http://127.0.0.1:8765';
const out='artifacts/';
await mkdir(out,{recursive:true});
const json=async path=>JSON.parse(await readFile(path,'utf8'));
const previous=process.env.PLANNING_BASELINE ? await json(process.env.PLANNING_BASELINE) : null;
const baseline='99aabab22c9dbac582802fde7179d3e2a76515d7';
if(previous)assert.equal(previous.commit,baseline);
const browser=await chromium.launch({channel:'chromium'});
const context=await browser.newContext({viewport:{width:1366,height:900}});
context.setDefaultTimeout(4500);
const errors=[], report={commit:process.env.GITHUB_SHA,errors};
if(previous)report.baseline={commit:baseline,run:52159300308,artifact:17996385719,
 retained:['templates','return 68','ip 66','ip 87','ip 88','ip 89','Explorer clicks','Trace observations']};
report.toursClosed=0;
context.on('page',p=>p.on('pageerror',e=>errors.push(String(e))));
async function check(name,fn){
 try{await fn();console.log(name,'OK')}catch(e){errors.push([name,String(e),e.stack?.split('\n').slice(1,4)]);console.error(name,String(e).slice(0,480))}
}
const frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))));
async function reader(p,hash){
 await p.goto(BASE+'/#'+hash);
 await p.waitForSelector('#wq-source-tool',{state:'attached'});
 const tour=p.locator('#document-tour-auto[open]');
 if(await tour.isVisible()){
  await tour.getByRole('button',{name:'تجاوز الشرح'}).click();
  await tour.waitFor({state:'hidden'});
  report.toursClosed++;
 }
 await p.evaluate(()=>document.fonts.ready);
 await frames(p);
}
async function locate(p,n){
 const pg=p.locator('#pages > .page:not([hidden])').filter({has:p.locator('footer .pg').filter({hasText:new RegExp('ص\\s*'+n+'\\s*·')})});
 await pg.waitFor({state:'visible'});
 await frames(p);
 const info=await pg.evaluate(el=>({id:el.id,section:el.dataset.sec,footer:el.querySelector('footer .pg').innerText,title:(el.querySelector('h1,h2,h3,h4,h5,h6')||el.querySelector('.loc2 b'))?.textContent.trim(),top:el.getBoundingClientRect().top,markers:el.querySelectorAll('.wq-link-mark').length}));
 assert.ok(info.top>=-120&&info.top<200,JSON.stringify(info));
 return {pg,info};
}
async function lookup(p,n){
 await p.locator('#ai-tbtn').click();
 await p.locator('#wq-source-tool').click();
 await p.locator('#wq-q').fill('ص '+n);
 await p.locator('#wq-q').press('Enter');
 const link=p.locator('#wq-results article a');
 await link.waitFor();
 const card=await link.evaluate(a=>({title:a.closest('article').querySelector('b').textContent,href:a.href,target:a.target}));
 await link.click();
 if(!card.target)await p.waitForURL(u=>u.hash===new URL(card.href).hash);
 return card;
}
// Compare the same node in viewport coordinates. Its document offset can
// change when Chromium replaces a distant sheet's intrinsic placeholder.
const position=el=>({id:el.id,tag:el.tagName,top:el.getBoundingClientRect().top,y:scrollY,
 pageTop:el.closest('.page').getBoundingClientRect().top,
 exact:document.activeElement===el,focus:document.activeElement.id,
 visible:el.getBoundingClientRect().bottom>0&&el.getBoundingClientRect().top<innerHeight,
 highlight:el.classList.contains('wq-reader-return'),zoom:document.querySelector('#pages').style.getPropertyValue('--z')});
function checkReturn(before,after){
 assert.ok(after.exact&&after.highlight&&after.visible&&after.tag!=='BODY',JSON.stringify(after));
 assert.equal(after.focus,before.id);
 assert.equal(after.zoom,before.zoom);
 assert.ok(Math.abs(after.top-before.top)<=2&&Math.abs(after.pageTop-before.pageTop)<=2,
  JSON.stringify({before,after}));
}
async function roundtrip(p,n){
 await reader(p,'page=87');
 const item=p.locator('#pages #s12-package-2-end');
 await item.click();
 await frames(p);
 const handle=await item.elementHandle();
 const before=await handle.evaluate(position);
 await p.screenshot({path:out+'before-'+n+'.png'});
 const card=await lookup(p,n);
 const {info}=await locate(p,n);
 assert.equal(new URL(card.href).hash,'#page='+n);
 assert.equal(card.title,'ص '+n+' — '+info.title);
 await p.screenshot({path:out+'destination-'+n+'.png'});
 await p.goBack();
 await p.waitForURL('**/#page=87');
 await p.waitForFunction(el=>document.activeElement===el,handle);
 await p.waitForTimeout(550);
 await p.screenshot({path:out+'return-'+n+'.png'});
 const after=await handle.evaluate(position);
 report.assistant.push({before,card,info,after});
 checkReturn(before,after);
}
report.assistant=previous ? previous.assistant.filter(r=>new URL(r.card.href).hash==='#page=68')
 .map(r=>({...r,retainedFrom:baseline})) : [];
for(const n of previous?[84,83]:[84,83,68])await check('return '+n,async()=>{
 const p=await context.newPage();
 try{await roundtrip(p,n)}finally{await p.close()}
});
if(previous)report.pages=previous.pages;
else await check('templates',async()=>{
 const p=await context.newPage();
 report.pages={};
 for(const order of ['end','ip']){
  await reader(p,order==='ip'?'full-inplace':'full');
  report.pages[order]=await p.evaluate(()=>[...document.querySelectorAll('#pages > .page:not([hidden])')].map(el=>({
   n:+el.querySelector('footer .pg')?.textContent.match(/ص\s*(\d+)\s*·/)?.[1],section:el.dataset.sec,id:el.id,
   title:(el.querySelector('h1,h2,h3,h4,h5,h6')||el.querySelector('.loc2 b'))?.textContent.trim(),
   markers:el.querySelectorAll('.wq-link-mark').length,items:el.querySelectorAll('[data-cite-ids],[data-wq-cite-section]').length
  })));
 }
 await p.close();
});
const pageMap=await json('books/page-map.json'),directory=await json('references/directory.json');
report.traceResolution='Unresolved: the build record owner must supply the approved trace identifier mapping.';
if(previous){
 report.pdf=previous.pdf;
 report.trace=previous.trace;
} else {
report.pdf=[];
await check('Explorer',async()=>{
 const p=await context.newPage();
 await p.goto(BASE+'/references/#v=print&bk=document&pg=84');
 const pdf=pageMap.filter(x=>x.print.book==='document'&&+x.code>=84);
 assert.equal(pdf.length,35);
 assert.equal(new Set(pdf.map(x=>x.print.route)).size,35);
 for(const r of pdf){
  const field=p.locator('#gd-pg');
  await field.fill(r.code);
  await field.press('Enter');
  const a=p.locator('#gd-print-res .gd-ph a[data-pdf-book=document][data-pdf-logical-page="'+r.code+'"]');
  const row=await a.evaluate(a=>({...a.dataset,href:a.href,target:a.target}));
  report.pdf.push(row);
  assert.equal(row.href,BASE+'/'+r.print.route);
  assert.equal(row.pdfTitle,r.title);
  assert.equal(row.pdfPage,row.href.split('=')[1]);
  assert.equal(directory.find(x=>x.category===r.category&&x.code===r.code).print.route,r.print.route);
  const response=p.waitForResponse(r=>r.url().includes('wathiqa.pdf')&&r.status()===200);
  await a.click();
  const res=await response;
  row.mime=res.headers()['content-type'];
  assert.equal(row.mime,'application/pdf');
  await p.waitForURL(row.href,{waitUntil:'commit'});
  row.opened=p.url();
  await p.goBack({waitUntil:'domcontentloaded'});
  await a.waitFor();
 }
 await p.close();
});
report.trace=[];
await check('Trace',async()=>{
 const p=await context.newPage();
 for(const [i,r] of directory.entries()){
  if(!r.route.includes('#trace='))continue;
  const res=await p.goto(BASE+'/'+r.route);
  const state=await p.locator('#detail-status').innerText();
  const hash=new URL(p.url()).hash;
  report.trace.push({n:report.trace.length+1,source:'references/directory.json['+i+']',route:r.route,url:r.url,code:r.code,title:r.title,status:res?.status()||'fragment',state,owner:'مالك سجل البناء والنشر',reason:state.includes('اختر معرّفًا')?'لم تحدد الواجهة سجلًا بهذا المعرّف':'يتطلب تحققًا'});
  assert.equal(decodeURIComponent(hash.slice(7)),r.code);
 }
 assert.equal(report.trace.length,178);
 assert.equal(new Set(report.trace.map(r=>r.route)).size,178);
 await p.close();
});
}
if(previous)await check('PDF visual evidence and retained routes',async()=>{
 const visual=await json('tests/planning-pdf-visual.json');
 assert.equal((await json('books/editions.json')).document.sha256,visual.edition);
 assert.equal(report.pdf.length,35);
 assert.equal(new Set(report.pdf.map(row=>row.pdfLogicalPage)).size,35);
 for(const row of report.pdf){
  const n=+row.pdfLogicalPage;
  const [physical,footer,headingAt,title]=visual.pages[n-84];
  const entry=pageMap.find(r=>r.print.book==='document'&&+r.code===n);
  assert.deepEqual([+row.pdfPage,row.pdfEdition,row.pdfTitle,entry.title,n],
                   [physical,visual.edition,title,title,footer]);
  assert.equal(row.opened,row.href);
  assert.equal(row.mime,'application/pdf');
  assert.equal(new URL(row.opened).hash,'#page='+physical);
  assert.equal(entry.print.route,'wathiqa.pdf#page='+physical);
  assert.equal(directory.find(r=>r.category===entry.category&&+r.code===n).print.route,entry.print.route);
  row.retainedFrom=baseline;
  row.visual={footer,headingAt,note:visual.notes[n]||null};
 }
 assert.deepEqual(directory.filter(r=>r.route.includes('#trace=')).map(r=>[r.code,r.route,r.url]),
                  report.trace.map(r=>[r.code,r.route,r.url]));
 assert.equal(report.trace.length,178);
 await writeFile(out+'pdf-visual.json',JSON.stringify(visual,null,2));
});
const inplace=[115,116,null,15,16,17,18,19,20,21,28,29,30,36,37,38,39,40,41,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,87,88,81,82,83,84,85,86,98,99,100,101,104,105,106,107,108,109];
report.routes=[];
// Normalize display whitespace only. Record keys and characters must still match.
const displayTitle=s=>s.normalize('NFC').trim().replace(/\s+/gu,' ');
async function library(p,marker,row){
 const handle=await marker.elementHandle();
 await marker.click();
 const active=p.locator('#wq-kb-results .wq-link-card-selected[aria-current=true]').first();
 await active.waitFor();
 const card=await active.evaluate(el=>{
  const {section,kind,recordIndex}=el.dataset;
  const k=kind==='source'?'sources':kind;
  const lib=window.wqLibrary;
  const item=lib.recordsFor(lib.data.find(s=>s.id===+section),k)[+recordIndex];
  return {section,k,recordIndex,title:el.querySelector('h3')?.textContent,expected:item?.title,key:el.querySelector('.wq-link-location')?.dataset.wqLinkKey};
 });
 row.cards.push(card);
 const mark=await handle.evaluate(m=>({...m.dataset}));
 await p.locator('#wq-kb-close').click();
 await frames(p);
 card.returned=await handle.evaluate(m=>document.activeElement===m);
 assert.equal(card.section,mark.wqLinkSection);
 assert.ok(mark.wqLinkKinds.split(',').includes(card.k));
 assert.equal(card.key,[card.section,card.k,card.recordIndex].join(':'));
 assert.ok(card.returned&&card.expected);
 assert.equal(displayTitle(card.title),displayTitle(card.expected));
}
for(const order of ['end','ip']){
 let p;
 const start=order==='ip'?'full-inplace':'full';
 for(let n=64;n<=118;n++){
  const accepted=previous?.routes.find(r=>r.order===order&&r.n===n&&!r.error);
  if(accepted){
   report.routes.push({...accepted,retainedFrom:baseline});
   continue;
  }
  const row={n,order,expected:order==='end'?n:inplace[n-64],cards:[]};
  report.routes.push(row);
  await check(order+' '+n,async()=>{
   try{
    if(!p){p=await context.newPage();await reader(p,start)}
    const item=p.locator('#pages #s12-package-2-'+order);
    await item.click();
    await frames(p);
    const origin=await item.elementHandle();
    row.before=await origin.evaluate(position);
    const popup=!row.expected?p.waitForEvent('popup'):null;
    row.card=await lookup(p,n);
    const dest=popup?await popup:p;
    if(popup)await dest.waitForLoadState();
    const num=row.expected||n;
    const {info,pg}=await locate(dest,num);
    row.actual=info;
    assert.equal(new URL(dest.url()).hash,'#page='+num+(order==='ip'&&row.expected?'&order=ip':''));
    const original=report.pages.end.find(e=>e.n===n);
    assert.deepEqual([info.title,info.section],[original.title,original.section]);
    assert.ok(info.title);
    assert.equal(info.markers,original.markers);
    for(let i=0;i<info.markers;i++)await library(dest,pg.locator('.wq-link-mark').nth(i),row);
    if(popup){await dest.close();await p.locator('#ai-close').click();row.exception='end only';return}
    await p.goBack();
    await p.waitForURL('**/#'+start);
    await p.waitForFunction(m=>m===document.activeElement,origin);
    await frames(p);
    row.after=await origin.evaluate(position);
    checkReturn(row.before,row.after);
   }catch(e){row.error=String(e).slice(0,320);await p?.close();p=null;throw e}
  });
 }
 await p?.close();
}
await browser.close();
await check('complete coverage',async()=>{
 assert.equal(report.assistant.length,3);
 assert.equal(report.routes.length,110);
 assert.ok(report.toursClosed>0);
 if(previous)assert.deepEqual(report.routes.filter(r=>r.retainedFrom).map(r=>[r.order,r.n]),
  [['ip',66],['ip',87],['ip',88],['ip',89]]);
});
await writeFile(out+'interactions.json',JSON.stringify(report,null,2));
assert.deepEqual(errors,[]);
