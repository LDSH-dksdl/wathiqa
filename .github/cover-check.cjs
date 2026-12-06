const {chromium}=require('playwright');
const fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const server=http.createServer((req,res)=>{let f=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(f!==root&&!f.startsWith(root+path.sep)){res.writeHead(403);return res.end()}if(fs.existsSync(f)&&fs.statSync(f).isDirectory())f=path.join(f,'index.html');const mime=f.endsWith('.webp')?'image/webp':f.endsWith('.js')?'text/javascript':f.endsWith('.css')?'text/css':'text/html';res.setHeader('content-type',mime);fs.createReadStream(f).on('error',()=>{res.writeHead(404);res.end()}).pipe(res)});await new Promise(r=>server.listen(8766,'127.0.0.1',r));
 const browser=await chromium.launch();
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:2});
  await page.goto('http://127.0.0.1:8766/',{waitUntil:'domcontentloaded'});
  console.log('STATE',width,await page.evaluate(()=>({title:document.title,templates:[...document.querySelectorAll('template')].map(e=>[e.id,e.content.querySelectorAll('.page.cover.front').length]),pages:document.querySelectorAll('.page.cover.front').length,body:document.body.innerText.slice(0,350)})));
  await page.locator('.page.cover.front').waitFor({state:'visible',timeout:15000});
  const result=await page.locator('.page.cover.front').evaluate(el=>({titles:[...el.querySelectorAll('.home-section h2')].map(e=>e.textContent),links:[...el.querySelectorAll('.home-more-grid a')].map(e=>e.getAttribute('href')),buttons:el.querySelectorAll('.home-more-grid button.vid-list-btn').length,missing:el.textContent.includes('المعرفة الإنسانية'),hero:el.querySelector('.home-art image').getAttribute('href'),overflow:el.scrollHeight>el.clientHeight+3}));
  assert.deepEqual(result.titles,['اختر طريقك بحسب وقتك: اقرأ، أو شاهد، أو استكشف','خريطة الوثيقة: سبع محطات، ولكل محطة سؤالها','شاهد أيضًا']);
  assert.deepEqual(result.links,['annex/','development/','references/','observatory/']);
  assert.equal(result.buttons,1);assert.equal(result.missing,false);
  assert(result.hero.includes('cover-reference.webp'));assert.equal(result.overflow,false,JSON.stringify(result));
  const start=page.getByRole('button',{name:'ابدأ القراءة'});if(await start.isVisible())await start.click();
  await page.locator('.page.cover.front').screenshot({path:width===1440?'cover-desktop.png':'cover-mobile.png'});
  const image=await page.request.get('http://127.0.0.1:8766/assets/site/cover-reference.webp');assert.equal(image.status(),200);
  console.log('PASS',width,result.titles.join(' / '));await page.close();
 }
 await browser.close();server.close();
})().catch(e=>{console.error(e);process.exit(1)});
