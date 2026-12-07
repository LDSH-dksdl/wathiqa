const {chromium}=require('playwright');
const fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const server=http.createServer((req,res)=>{
  let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));
  if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}
  if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');
  const mime=f.endsWith('.webp')?'image/webp':f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html';
  res.setHeader('content-type',mime);
  fs.createReadStream(f).on('error',()=>{res.writeHead(404);res.end()}).pipe(res);
});
(async()=>{
 await new Promise(r=>server.listen(8766,'127.0.0.1',r));
 const browser=await chromium.launch();
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:2});
  const home='http://127.0.0.1:8766/';
  await page.goto(home,{waitUntil:'domcontentloaded'});
  await page.locator('.page.cover.front').waitFor({state:'visible'});
  const start=page.getByRole('button',{name:'ابدأ القراءة'});
  if(await start.isVisible())await start.click();
  const cover=page.locator('.page.cover.front');
  const roads=await cover.locator('.home-roads a.rm-ln').evaluateAll(xs=>xs.map(x=>x.getAttribute('href')));
  const stops=await cover.locator('.home-map a.rm-st').evaluateAll(xs=>xs.map(x=>x.getAttribute('href')));
  const toc=await cover.locator('.home-map .rm-h a').getAttribute('href');
  assert.deepEqual(roads,['#sec-i41','#sec-sp','#sec-toc']);
  assert.deepEqual(stops,['#sec-i41','#part-1','#part-2','#part-3','#part-4','#part-5','#part-6']);
  assert.equal(toc,'#sec-toc');
  for(const [section,selector,links] of [['roads','.home-roads a.rm-ln',roads],['map','.home-map a.rm-st',stops],['toc','.home-map .rm-h a',[toc]]]){
   for(let i=0;i<links.length;i++){
    await page.goto(home,{waitUntil:'domcontentloaded'});
    if(await start.isVisible())await start.click();
    if(width===390&&section==='toc') console.log('TOC DEBUG',await cover.locator(selector).nth(i).evaluate(el=>{const r=el.getBoundingClientRect();const p=el.parentElement.getBoundingClientRect();return {rect:[r.x,r.y,r.width,r.height],parent:[p.x,p.y,p.width,p.height],section:(q=>[q.x,q.y,q.width,q.height])(el.closest('section').getBoundingClientRect()),cover:(q=>[q.x,q.y,q.width,q.height])(el.closest('.home-cover').getBoundingClientRect()),css:getComputedStyle(el).cssText,pointer:getComputedStyle(el).pointerEvents,at:document.elementFromPoint(r.x+12,r.y+12)?.outerHTML.slice(0,200)}}));
    await cover.locator(selector).nth(i).click({position:{x:12,y:12}});
    await page.waitForTimeout(100);
    assert.equal(new URL(page.url()).hash,links[i],`${width} ${section} ${i}`);
   }
  }
  await page.goto(home,{waitUntil:'domcontentloaded'});
  if(await start.isVisible())await start.click();
  const cards=cover.locator('.home-more-grid a');
  const destinations=['annex/','development/','references/','observatory/'];
  assert.deepEqual(await cards.evaluateAll(xs=>xs.map(x=>x.getAttribute('href'))),destinations);
  for(let i=0;i<destinations.length;i++){
   const card=cards.nth(i);
   assert(await card.evaluate(el=>el.getBoundingClientRect().width>100 && el.getBoundingClientRect().height>100));
   const response=await page.request.get(home+destinations[i]);
   assert.equal(response.status(),200,`${destinations[i]} HTTP`);
  }
  await cards.first().click({position:{x:12,y:12}});
  await page.waitForURL(/\/annex\//);
  assert(new URL(page.url()).pathname.endsWith('/annex/'));
  await page.goto(home,{waitUntil:'domcontentloaded'});
  if(await start.isVisible())await start.click();
  const video=cover.locator('.home-more-grid button.vid-list-btn');
  assert(await video.evaluate(el=>el.getBoundingClientRect().width>100 && el.getBoundingClientRect().height>100));
  await video.click({position:{x:12,y:12}});
  assert(await page.locator('#vl-back').isVisible());
  assert(await page.locator('#vl-back a').count()>5);
  await page.locator('#vl-back .vl-x').click();
  assert(!(await page.locator('#vl-back').isVisible()));
  const image=await page.request.get(home+'assets/site/cover-reference.webp');assert.equal(image.status(),200);
  console.log('PASS',width,'3 roads, 7 stops, TOC, 4 resource cards, videos, source image');
  await page.close();
 }
 await browser.close();server.close();
})().catch(e=>{console.error(e);process.exit(1)});
