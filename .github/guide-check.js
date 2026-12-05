const {chromium}=require('playwright');
const path=require('path');
const assert=require('node:assert/strict');
const fs=require('fs');
const root=path.resolve(__dirname,'..');
(async()=>{
 const browser=await chromium.launch();
 for(const section of ['annex','development']){
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
   const page=await browser.newPage({viewport});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));
   const uri='file://'+path.join(root,section,'index.html');
   await page.goto(uri,{waitUntil:'domcontentloaded'});
   console.log('STATE',section,viewport.width,page.url(),await page.locator('dialog.wq-tour-open').count(),errors.slice(0,3));
   const d=page.locator('dialog.wq-tour-open');await d.waitFor({state:'visible'});
   assert(await d.evaluate(x=>x.open),section+' modal opening');
   assert.equal(await d.locator('[data-chapters] button').count(),section==='annex'?6:8);
   assert(await d.locator('video').evaluate(x=>!!x.querySelector('source')));
   await d.locator('[data-chapters] button').nth(1).click();
   assert((await d.locator('video').evaluate(x=>x.currentTime))>0);
   await d.locator('[data-close]').click();assert(!(await d.evaluate(x=>x.open)));
   await page.locator('.wq-tour-reopen').click();assert(await d.evaluate(x=>x.open));
   assert((await d.locator('video').evaluate(x=>x.currentTime))>0);
   assert(!(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)),section+' horizontal overflow');
   await page.close();
   const deep=await browser.newPage({viewport});await deep.goto(uri+'#trace=%D8%AA5');
   await deep.locator('dialog.wq-tour-open').waitFor({state:'attached'});
   assert(!(await deep.locator('dialog.wq-tour-open').evaluate(x=>x.open)),section+' deep link');
   await deep.close();
   assert.equal(errors.length,0,errors.join('\n'));
   console.log('PASS',section,viewport.width);
  }
 }
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
