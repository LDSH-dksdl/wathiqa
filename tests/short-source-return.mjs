import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const browser=await chromium.launch({channel:'chrome'});
const base='http://127.0.0.1:8765/index.html';
try {
 const page=await browser.newPage({viewport:{width:1366,height:900}});
 page.setDefaultTimeout(12000);
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 async function opening(selector,index){
  const mark=page.locator(selector).first();
  await mark.waitFor();
  await mark.evaluate(el=>{document.querySelectorAll('[data-test-origin]').forEach(x=>delete x.dataset.testOrigin);el.dataset.testOrigin='1'});
  await mark.click();
  const card=page.locator('#wq-kb-results .wq-kb-card[data-kind="source"][data-record-index="'+index+'"][aria-current="true"]');
  assert.equal(await card.count(),1,'opened marker must select the source card');
  return card;
 }
 async function flashed(route,key,atOrigin){
  await page.waitForFunction(({route,key,atOrigin})=>{
   const f=document.querySelector('#pages .wq-link-flash'),p=f?.closest('.page'),origin=document.querySelector('[data-test-origin]');
   return !!f?.getClientRects().length&&!!p?.getClientRects().length&&f.dataset.wqFlashKey===key&&
     (route==='short'?p.dataset.shortRoute==='expanded':p.dataset.sec==='sec-13'&&p.dataset.shortRoute!=='expanded')&&
     f.contains(origin)===atOrigin;
  },{route,key,atOrigin});
  assert.equal(new URL(page.url()).hash,'#'+route);
 }
 await page.goto(base+'#short');
 await page.locator('#pages [data-wq-link-generated]').first().waitFor();
 const shortMarker='#pages .page[data-short-route="expanded"] #review-ref-13-161 [data-wq-link-generated]:visible';
 let card=await opening(shortMarker,0);
 assert.ok(await card.locator('.wq-link-location').count()>1,'numbered short destinations');
 await card.locator('.wq-link-location').first().click();
 await flashed('short','13:sources:0',false);
 assert.equal(await page.locator('#pages .wq-link-flash #review-ref-13-171').count(),1,'chosen short destination');
 console.log('PASS short numbered visible destination 13:sources:0 -> review-ref-13-171');
 card=await opening(shortMarker,2);
 await card.locator('.wq-link-location').first().click();
 await flashed('short','13:sources:2',true);
 console.log('PASS short hidden destination returns to opening marker 13:sources:2');

 await page.goto(base+'#full'); await page.reload();
 await page.locator('#pages [data-wq-link-generated]').first().waitFor();
 await page.evaluate(()=>document.querySelector('#document-tour-auto[open]')?.close());
 const fullMarker='#pages .page[data-sec="sec-13"] #review-ref-13-1 [data-wq-link-generated]:visible';
 card=await opening(fullMarker,0);
 assert.ok(await card.locator('.wq-link-location').count()>1,'numbered full destinations');
 await card.locator('.wq-link-location').nth(1).click();
 await flashed('full','13:sources:0',false);
 console.log('PASS full numbered visible destination 13:sources:0 ordinal 1');
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
