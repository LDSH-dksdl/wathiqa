const {chromium}=require('playwright');
const path=require('path');
const assert=require('node:assert/strict');
const fs=require('fs');
const http=require('http');
const root=path.resolve(__dirname,'..');
(async()=>{
 const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');let f=path.resolve(root,'.'+decodeURIComponent(u.pathname));if(!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');const mime=f.endsWith('.js')||f.endsWith('.mjs')?'text/javascript':f.endsWith('.css')?'text/css':f.endsWith('.mp4')?'video/mp4':f.endsWith('.jpg')?'image/jpeg':'text/html';fs.createReadStream(f).on('error',()=>{res.writeHead(404);res.end()}).once('open',()=>res.setHeader('content-type',mime)).pipe(res)});await new Promise(r=>server.listen(8765,'127.0.0.1',r));
 const browser=await chromium.launch();
 for(const section of ['annex','development']){
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
   const page=await browser.newPage({viewport});
   const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push('console '+m.text())});page.on('requestfailed',q=>errors.push('request '+q.url()+' '+q.failure()?.errorText));
   const uri='http://127.0.0.1:8765/'+section+'/';
   await page.goto(uri,{waitUntil:'domcontentloaded'});
   console.log('STATE',section,viewport.width,page.url(),await page.locator('dialog.wq-tour-open').count(),errors.slice(0,3),await page.evaluate(()=>({head:document.head?.innerHTML.slice(0,300),body:document.body?.outerHTML.slice(0,350),tail:document.body?.innerHTML.slice(-450),scripts:[...document.scripts].slice(-3).map(x=>[x.src,x.type]),ready:document.readyState})));
   const d=page.locator('dialog.wq-tour-open');await d.waitFor({state:'visible',timeout:4000});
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
 await browser.close();server.close();
})().catch(e=>{console.error(e);process.exit(1)});

// Browser check of the restored complete documents.
