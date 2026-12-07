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
   const d=page.locator('dialog.wq-tour-open');await d.waitFor({state:'visible',timeout:4000});
   assert(await d.evaluate(x=>x.open),section+' modal opening');
   assert.equal(await d.locator('[data-chapters] button').count(),section==='annex'?6:8);
   assert(await d.locator('video').evaluate(x=>!!x.querySelector('source')));
   await d.locator('video').evaluate(x=>new Promise((resolve,reject)=>{if(x.readyState>0)return resolve();x.addEventListener('loadedmetadata',resolve,{once:true});x.addEventListener('error',reject,{once:true})}));
   const media=await d.locator('video').evaluate(x=>({duration:x.duration,width:x.videoWidth,height:x.videoHeight}));
   assert(media.duration>(section==='annex'?70:159)&&media.width>=640&&media.height>=360,JSON.stringify(media));
   await d.locator('[data-chapters] button').nth(1).click();
   await page.waitForFunction(()=>document.querySelector('dialog.wq-tour-open video').currentTime>0,{timeout:10000});
   await d.locator('[data-close]').click();assert(!(await d.evaluate(x=>x.open)));
   await page.locator('.wq-tour-reopen').click();assert(await d.evaluate(x=>x.open));
   assert((await d.locator('video').evaluate(x=>x.currentTime))>0);
   assert(!(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)),section+' horizontal overflow');
   assert(await page.locator('body').isVisible());
   await page.close();
   const deep=await browser.newPage({viewport});await deep.goto(uri+'#trace=%D8%AA5');
   await deep.locator('dialog.wq-tour-open').waitFor({state:'attached'});
   assert(!(await deep.locator('dialog.wq-tour-open').evaluate(x=>x.open)),section+' deep link');
   await deep.close();
   const broken=await browser.newPage({viewport});
   await broken.route('**/tour/*.mp4',route=>route.abort());
   await broken.goto(uri);
   const bd=broken.locator('dialog.wq-tour-open');await bd.waitFor({state:'visible'});
   await bd.locator('video').evaluate(x=>x.load());
   await broken.waitForFunction(()=>document.querySelector('dialog.wq-tour-open [data-description]').textContent.includes('تعذر تحميل'),null,{timeout:10000});
   await bd.locator('[data-close]').click();assert(!(await bd.evaluate(x=>x.open)));
   await broken.close();
   assert.equal(errors.length,0,errors.join('\n'));
   console.log('PASS',section,viewport.width);
  }
 }
 await browser.close();server.close();
})().catch(e=>{console.error(e);process.exit(1)});

// Browser check of the restored complete documents.
