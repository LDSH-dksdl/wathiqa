import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const BASE=process.env.BASE_URL||'http://127.0.0.1:8765';
const out='artifacts/';
await mkdir(out,{recursive:true});
const json=async path=>JSON.parse(await readFile(path,'utf8'));
const browser=await chromium.launch({channel:'chromium'});
const context=await browser.newContext({viewport:{width:1366,height:900}});
context.setDefaultTimeout(4500);
const errors=[], report={commit:process.env.GITHUB_SHA,errors};
context.on('page',p=>p.on('pageerror',e=>errors.push(String(e))));
async function check(name,fn){
 try{await fn();console.log(name,'OK')}catch(e){errors.push([name,String(e),e.stack?.split('\n').slice(1,4)]);console.error(name,String(e).slice(0,480))}
}
const frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))));
async function reader(p,hash){
 await p.goto(BASE+'/#'+hash);
 await p.waitForSelector('#wq-source-tool',{state:'attached'});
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
async function roundtrip(p,n){
 await reader(p,'page=87');
 const item=p.locator('#pages #s12-package-2-end');
 await item.click();
 await frames(p);
 const handle=await item.elementHandle();
 const before=await handle.evaluate(el=>({id:el.id,pageTop:el.closest('.page').getBoundingClientRect().top,height:document.body.scrollHeight,top:el.getBoundingClientRect().top,y:scrollY,text:el.innerText,zoom:document.querySelector('#pages').style.getPropertyValue('--z')}));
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
 const after=await handle.evaluate(el=>({id:document.activeElement.id,pageTop:el.closest('.page').getBoundingClientRect().top,height:document.body.scrollHeight,exact:document.activeElement===el,tag:document.activeElement.tagName,highlight:el.classList.contains('wq-reader-return'),top:el.getBoundingClientRect().top,y:scrollY,zoom:document.querySelector('#pages').style.getPropertyValue('--z')}));
 report.assistant.push({before,card,info,after});
 console.log(JSON.stringify({n,before,after}));
 assert.ok(after.exact&&after.highlight&&after.tag!=='BODY');
 assert.equal(after.zoom,before.zoom);
 assert.ok(Math.abs(after.y-before.y)<=2&&Math.abs(after.top-before.top)<=2);
 await p.screenshot({path:out+'back-'+n+'.png'});
}
report.assistant=[];
for(const n of [84,83,68])await check('return '+n,async()=>{
 const p=await context.newPage();
 try{await roundtrip(p,n)}finally{await p.close()}
});
await check('templates',async()=>{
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
const inplace=[115,116,null,15,16,17,18,19,20,21,28,29,30,36,37,38,39,40,41,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,87,88,81,82,83,84,85,86,98,99,100,101,104,105,106,107,108,109];
report.routes=[];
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
 assert.ok(card.returned&&card.expected&&card.title.trim()===card.expected.trim(),JSON.stringify(card));
}
for(const order of ['end','ip']){
 let p;
 const start=order==='ip'?'full-inplace':'full';
 for(let n=64;n<=118;n++){
  const row={n,order,expected:order==='end'?n:inplace[n-64],cards:[]};
  report.routes.push(row);
  await check(order+' '+n,async()=>{
   try{
    if(!p){p=await context.newPage();await reader(p,start)}
    const item=p.locator('#pages #s12-package-2-'+order);
    await item.click();
    await frames(p);
    const origin=await item.elementHandle();
    row.before=await origin.evaluate(m=>({top:m.getBoundingClientRect().top,y:scrollY}));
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
    for(let i=0;i<info.markers;i++)await library(dest,pg.locator('.wq-link-mark').nth(i),row);
    if(popup){await dest.close();await p.locator('#ai-close').click();row.exception='end only';return}
    await p.goBack();
    await p.waitForURL('**/#'+start);
    await p.waitForFunction(m=>m===document.activeElement,origin);
    await frames(p);
    row.after=await origin.evaluate(m=>({top:m.getBoundingClientRect().top,y:scrollY,focus:document.activeElement.id}));
    assert.ok(Math.abs(row.before.y-row.after.y)<=2&&Math.abs(row.before.top-row.after.top)<=2);
   }catch(e){row.error=String(e).slice(0,320);await p?.close();p=null;throw e}
  });
 }
 await p?.close();
}
await browser.close();
await writeFile(out+'interactions.json',JSON.stringify(report,null,2));
assert.deepEqual(errors,[]);
