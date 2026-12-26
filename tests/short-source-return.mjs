import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome'});
const cases=[
 [13,'Ostrom','review-ref-13-161'],[13,'OECD','review-ref-13-171'],
 [18,'Hernán','review-ref-18-243'],[19,'بلمونت','review-ref-19-253'],
 [2,'Hernán','unified-audit-2-short'],[5,'البريطاني','unified-audit-5-short'],
 [14,'ECDPM','unified-refinement-14-2']
];
const results=[];
try {
 const page=await browser.newPage({viewport:{width:1366,height:900}});
 page.setDefaultTimeout(12000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8765/index.html#short');
 await page.locator('#pages [data-wq-link-generated]').first().waitFor();
 async function run(sec,title,anchor,route){
  const marks=page.locator(route==='short'
   ?'#pages .page[data-short-route="expanded"] #'+anchor+' [data-wq-link-generated]:visible'
   :'#pages .page[data-sec="sec-'+sec+'"] [data-wq-link-generated]:visible');
  if(route==='short')assert.equal(await marks.count(),1,'one short marker at '+anchor);
  let card;
  for(let i=0;i<await marks.count();i++){
   const mark=marks.nth(i);
   await mark.evaluate(el=>{document.querySelectorAll('[data-test-origin]').forEach(x=>delete x.dataset.testOrigin);el.dataset.testOrigin='1'});
   await mark.click();
   const candidate=page.locator('#wq-kb-results .wq-kb-card[data-kind="source"][aria-current="true"]').filter({hasText:title}).first();
   if(await candidate.count()){card=candidate;break}
   await page.locator('#wq-kb-close').click();
  }
  assert.ok(card,'selected source card '+route+' '+anchor+' '+title);
  const idx=await card.getAttribute('data-record-index');
  await card.locator('.wq-link-location').first().click();
  await page.waitForFunction(({sec,route})=>{
   const f=document.querySelector('#pages .wq-link-flash'),p=f?.closest('.page'),origin=document.querySelector('[data-test-origin]');
   return !!f?.getClientRects().length&&!!p?.getClientRects().length&&f.contains(origin)&&
    (route==='short'?p.dataset.shortRoute==='expanded':p.dataset.sec==='sec-'+sec&&p.dataset.shortRoute!=='expanded');
  },{sec,route});
  assert.equal(new URL(page.url()).hash,'#'+route);
  const key=await page.locator('#pages .wq-link-flash').getAttribute('data-wq-flash-key');
  assert.equal(key,sec+':sources:'+idx);
  results.push({route,sec,anchor,title,key});console.log('PASS',JSON.stringify(results.at(-1)));
 }
 for(const [s,t,a] of cases)await run(s,t,a,'short');
 await page.goto('http://127.0.0.1:8765/index.html#full'); await page.reload(); await page.locator('#pages [data-wq-link-generated]').first().waitFor(); await page.evaluate(()=>document.querySelector('#document-tour-auto[open]')?.close());
 for(const [s,t,a] of cases.slice(0,2))await run(s,t,a,'full');
 assert.equal(results.length,9);assert.deepEqual(errors,[]);
}finally{await browser.close()}
