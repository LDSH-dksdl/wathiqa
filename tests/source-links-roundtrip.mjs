import {chromium} from 'playwright';
import fs from 'node:fs';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const base='http://127.0.0.1:8765/';
const out='source-links-evidence';fs.mkdirSync(out,{recursive:true});
const checks=[];function check(name,pass,details){checks.push({name,pass:!!pass,details});console.log(name,pass,JSON.stringify(details||''));}
async function ready(page,name){
 await page.goto(base+name,{waitUntil:'domcontentloaded'});
 await page.waitForSelector('#pages .page',{timeout:30000});
 const skip=page.getByRole('button',{name:'تجاوز الشرح ←',exact:true});if(await skip.isVisible())await skip.click();
 await page.locator('.vw-btn[data-m="full"]').click();
 await page.evaluate(()=>document.fonts.ready);
 await page.waitForTimeout(500);
}
async function layout(page){return page.evaluate(()=>[...document.querySelectorAll('#pages > .page')].map(p=>{const c=p.querySelector('.pc')||p;return {sec:p.dataset.sec||'',w:p.offsetWidth,h:p.offsetHeight,overflow:Math.max(0,c.scrollHeight-c.clientHeight),headings:[...p.querySelectorAll('h1,h2,h3,h4')].map(e=>e.textContent.trim())}}))}
async function inspectCard(page,kind,general,viewport){
 const fab=page.locator('#wq-kb-fab');if(await page.locator('#wq-kb-panel').isHidden())await fab.click();
 await page.locator('#wq-kb-scope-select').selectOption('all');
 await page.locator('#wq-kb-tabs [data-kind="'+kind+'"]').click();
 const q=general?'section':null;
 const btn=q?page.locator('.wq-link-location[data-wq-link-reason="section"]').first():page.locator('.wq-link-location[data-wq-link-reason]:not([data-wq-link-reason="section"]):not([data-wq-link-reason="unseen"])').first();
 if(!await btn.count()){check(viewport+' '+kind+' '+(general?'general':'precise')+' availability',general===false,{note:'no established precise link for this category'});return}
 const k=await btn.getAttribute('data-wq-link-key');await btn.click();
 await page.waitForSelector('.wq-link-flash[data-wq-flash-key="'+k+'"]',{timeout:5000});
 const flash=page.locator('.wq-link-flash[data-wq-flash-key="'+k+'"]');const marker=await flash.locator('.wq-link-mark').first().elementHandle();
 const view=await flash.evaluate(e=>{let r=e.getBoundingClientRect();return {visible:r.top<innerHeight&&r.bottom>0,section:e.closest('.page')?.dataset.sec,scope:e.querySelector('.wq-link-mark')?.dataset.wqLinkScope,markerSection:e.querySelector('.wq-link-mark')?.dataset.wqLinkSection}});
 check(viewport+' '+kind+' '+(general?'general':'precise')+' jump',view.visible&&view.markerSection===k.split(':')[0]&&view.scope===(general?'section':'precise')&&await page.locator('#wq-kb-panel').isHidden(),view);
 await page.screenshot({path:out+'/'+viewport+'-'+kind+'-'+(general?'general':'precise')+'-jump.png',timeout:8000});
 await marker.click({timeout:5000});
 const selected=page.locator('.wq-link-card-selected');
 await page.waitForFunction(k=>[...document.querySelectorAll('.wq-link-card-selected')].some(c=>[c.dataset.section,c.dataset.kind==='source'?'sources':c.dataset.kind,c.dataset.recordIndex].join(':')===k),k,{timeout:5000});
 const match=await selected.evaluateAll(cs=>cs.map(c=>[c.dataset.section,c.dataset.kind==='source'?'sources':c.dataset.kind,c.dataset.recordIndex].join(':')));
 check(viewport+' '+kind+' return',match.includes(k)&&await page.locator('#wq-kb-tabs [data-kind="'+kind+'"]').getAttribute('aria-selected')==='true',{key:k,selected:match});
 await page.screenshot({path:out+'/'+viewport+'-'+kind+'-'+(general?'general':'precise')+'-return.png'});
 await page.locator('#wq-kb-close').click();
}
try{
for(const [viewport,width,height] of [['desktop',1440,1000],['phone',390,844]]){
 const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
 const page=await context.newPage();page.setDefaultTimeout(6000);page.setDefaultNavigationTimeout(30000);const errors=[];page.on('pageerror',e=>errors.push(String(e)));
 await ready(page,'baseline-source-links.html');const before=await layout(page);
 await ready(page,'index.html');await page.waitForSelector('.wq-link-mark',{timeout:15000});
 const after=await layout(page);
 check(viewport+' layout headings and order',JSON.stringify(before.map(x=>[x.sec,x.headings]))===JSON.stringify(after.map(x=>[x.sec,x.headings])),{baseline:before.length,candidate:after.length});
 const increased=after.map((x,i)=>({i,sec:x.sec,overflow:x.overflow,delta:x.overflow-(before[i]?.overflow||0),heightDelta:x.h-(before[i]?.h||0)})).filter(x=>x.delta>1||x.heightDelta!==0);
 check(viewport+' layout no new overflow or page size changes',increased.length===0,increased);
 const inventory=await page.evaluate(()=>{let marks=[...document.querySelectorAll('#pages .wq-link-mark')];return {precise:marks.filter(x=>x.dataset.wqLinkScope==='precise').length,general:marks.filter(x=>x.dataset.wqLinkScope==='section').length,colors:[...new Set(marks.flatMap(x=>x.dataset.wqLinkKinds.split(',')))],duplicate:marks.filter(x=>x.parentElement.querySelectorAll(':scope > .wq-link-mark').length>1).length}});
 check(viewport+' inventory all seven categories',inventory.colors.length===7&&inventory.precise>0&&inventory.general===21,inventory);
 const coverage={};await page.locator('#wq-kb-fab').click();await page.locator('#wq-kb-scope-select').selectOption('all');
 for(const kind of ['sources','evidence','limits','notes','comparisons','contributions','text']){
  await page.locator('#wq-kb-tabs [data-kind="'+kind+'"]').click();
  coverage[kind]=await page.locator('.wq-kb-card').evaluateAll(cs=>{const out={direct:0,related:0,general:0,unseen:0};for(const c of cs){const a=[...c.querySelectorAll('.wq-link-location')].map(b=>b.dataset.wqLinkReason);if(a.some(x=>['anchor','url','numbered','quoted-original'].includes(x)))out.direct++;else if(a.includes('related-reference'))out.related++;else if(a.includes('section'))out.general++;else out.unseen++}return out});
 }
 check(viewport+' full library route coverage',Object.values(coverage).every(x=>x.unseen===0),coverage);await page.locator('#wq-kb-close').click();
 for(const kind of ['sources','evidence','limits','notes','comparisons','contributions','text']){
  try{await inspectCard(page,kind,true,viewport);await inspectCard(page,kind,false,viewport)}catch(e){check(viewport+' '+kind+' interaction',false,String(e));if(await page.locator('#wq-kb-panel').isVisible())await page.locator('#wq-kb-close').click()}
 }
 check(viewport+' uncaught browser errors',errors.length===0,errors);await context.close();
}
}finally{await browser.close();fs.writeFileSync(out+'/results.json',JSON.stringify(checks,null,2));if(checks.some(x=>!x.pass))process.exitCode=1}
