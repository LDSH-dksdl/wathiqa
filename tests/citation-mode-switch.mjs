import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(process.env.WQ_NODE_MODULES+'/package.json');
const {chromium}=require('playwright');
const base=(process.env.BASE_URL||'http://127.0.0.1:8765/index.html').replace(/#.*$/,'');
const live=base.startsWith('https://');
const out='artifacts/citation-mode-switch';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const report={base,live,requestInterception:false,checks:[],status:'FAIL'};
const fullSel='#pages > .page:not([hidden])[data-sec="sec-13"] #review-ref-13-1 [data-wq-link-generated]';
const shortSel='#pages > .page:not([hidden])[data-short-route="expanded"] #review-ref-13-161 [data-wq-link-generated]';
async function open(route){
 const page=await browser.newPage({viewport:{width:1366,height:900}});
 const errors=[],bridgeResponses=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(new URL(r.url()).pathname.endsWith('/wathiqa-citation-bridge.js'))bridgeResponses.push({url:r.url(),status:r.status()})});
 await page.goto(base+'#'+route,{waitUntil:'domcontentloaded'});
 await page.locator('#pages > .page:not([hidden])').first().waitFor();
 const skip=page.locator('.document-tour-auto-skip').first();
 if(await skip.count()&&await skip.isVisible())await skip.click();
 await page.waitForFunction(route=>{
   const app=document.getElementById('app');
   const modeMatch=app?.dataset?.mode===route||document.getElementById('pages')?.dataset?.mode===route||location.hash==='#'+route;
   const fullActive=route==='full'?document.querySelector('.vw-tabs [data-m="full"]')?.getAttribute('aria-current')==='true':true;
   return modeMatch&&fullActive;
 },route);
 const selector=route==='full'?fullSel:shortSel;
 await page.waitForFunction(sel=>document.querySelectorAll(sel).length===1,selector,{timeout:30000});
 await page.waitForFunction(()=>[...document.scripts].some(s=>s.src.includes('wathiqa-citation-bridge.js?v=roundtrip-20261227a')));
 assert.ok(bridgeResponses.some(x=>x.status===200&&x.url.includes('roundtrip-20261227a')),'new citation bridge must load successfully');
 return {page,errors,bridgeResponses};
}
async function markers(page,selector){
 return page.evaluate(({selector})=>({
  target:document.querySelectorAll(selector).length,
  activeTotal:document.querySelectorAll('#pages > .page:not([hidden]) [data-wq-link-generated]').length,
  visiblePages:[...document.querySelectorAll('#pages > .page:not([hidden])')].length,
  navigationEntries:performance.getEntriesByType('navigation').length
 }),{selector});
}
async function switchTo(page,route,selector){
 const tab=page.locator('.vw-tabs [data-m="'+route+'"]');
 if(await tab.count()&&await tab.isVisible())await tab.click();
 else await page.evaluate(r=>{location.hash='#'+r;},route);
 await page.waitForFunction(route=>location.hash==='#'+route,route);
 await page.waitForFunction(sel=>document.querySelectorAll(sel).length===1,selector,{timeout:15000});
 const state=await markers(page,selector);
 assert.equal(state.target,1,'one generated marker at the known citation anchor');
 assert.ok(state.activeTotal>0,'active route must contain generated citation markers');
 assert.equal(state.navigationEntries,1,'route switch must not reload the document');
 return state;
}
try{
 for(const [start,next,startSel,nextSel] of [
  ['full','short',fullSel,shortSel],
  ['short','full',shortSel,fullSel]
 ]){
  const {page,errors}=await open(start);
  const initial=await markers(page,startSel);
  await page.screenshot({path:out+'/'+start+'-before.png'});
  const switched=await switchTo(page,next,nextSel);
  await page.screenshot({path:out+'/'+start+'-to-'+next+'.png'});
  const returned=await switchTo(page,start,startSel);
  await page.screenshot({path:out+'/'+start+'-roundtrip.png'});
  assert.deepEqual(errors,[]);
  report.checks.push({direction:start+' -> '+next+' -> '+start,initial,switched,returned,errors});
  await page.close();
 }
 report.status='PASS — generated markers rebuild in both directions without page reload';
}catch(e){report.error=String(e);throw e}
finally{
 await writeFile(out+'/report.json',JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
 await browser.close();
}
