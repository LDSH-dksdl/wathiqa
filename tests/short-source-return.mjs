import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch({channel:'chrome'});
const base='http://127.0.0.1:8765/';
const cases=[[13,'Ostrom'],[13,'OECD'],[18,'Hernán'],[19,'بلمونت'],[2,'Hernán'],[5,'البريطاني'],[14,'ECDPM']];
const results=[];
try {
 const page=await browser.newPage({viewport:{width:1366,height:900}});
 page.setDefaultTimeout(12000);
 page.on('pageerror',e=>{throw e});
 await page.goto(base+'index.html#short');
 await page.locator('#pages [data-wq-link-generated]').first().waitFor();
 async function run(sec,title,route){
  const markers=page.locator('#pages [data-wq-link-generated][data-wq-link-section="'+sec+'"]:visible');
  const count=await markers.count();let card; console.log('MARKERS',sec,count,await page.evaluate(sec=>[...document.querySelectorAll('#pages [data-wq-link-generated][data-wq-link-section="'+sec+'"]')].map(e=>[e.closest('.page')?.id,e.getClientRects().length,e.parentElement?.id]).slice(0,12),sec));
  for(let i=0;i<count;i++){
   await markers.nth(i).click(); if(sec===18)console.log('CARDS18',await page.locator('#wq-kb-results .wq-kb-card').evaluateAll(es=>es.filter(e=>e.dataset.kind==='source').map(e=>[e.dataset.recordIndex,e.getAttribute('aria-current'),e.textContent.slice(0,100)])));
   card=page.locator('#wq-kb-results .wq-kb-card[data-kind="source"]').filter({hasText:title}).first();
   if(await card.count()&&await card.getAttribute('aria-current')==='true')break;
   await page.locator('#wq-kb-close').click();card=null;
  }
  assert.ok(card,'card '+sec+' '+title);
  const idx=await card.getAttribute('data-record-index');
  await card.locator('.wq-link-location').first().click(); await page.waitForTimeout(500); console.log('DEBUG',sec,title,await page.evaluate(()=>({hash:location.hash,flash:[...document.querySelectorAll('.wq-link-flash')].map(e=>[e.closest('.page')?.dataset.sec,e.closest('.page')?.dataset.shortRoute,e.getClientRects().length,e.closest('.page')?.getClientRects().length,e.dataset.wqFlashKey]),panel:document.querySelector('#wq-kb-panel')?.hidden}))); 
  await page.waitForFunction(({sec,route})=>{
   const f=document.querySelector('#pages .wq-link-flash');const p=f?.closest('.page');
   return !!f?.getClientRects().length&&!!p?.getClientRects().length&&(route==='short'?p.dataset.shortRoute==='expanded':p.dataset.sec==='sec-'+sec&&p.dataset.shortRoute!=='expanded');
  },{sec,route});
  assert.equal(new URL(page.url()).hash,'#'+route);
  const key=await page.locator('#pages .wq-link-flash').getAttribute('data-wq-flash-key');
  assert.equal(key,sec+':sources:'+idx);
  results.push({route,sec,title,key});console.log('PASS',JSON.stringify(results.at(-1)));
 }
 for(const [s,t] of cases)await run(s,t,'short');
 await page.locator('.vw-btn[data-m="full"]').click();
 for(const t of ['Ostrom','OECD'])await run(13,t,'full');
 assert.equal(results.length,9);
}finally{await browser.close()}
