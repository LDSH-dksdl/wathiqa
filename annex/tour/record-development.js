const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const out = path.resolve(process.env.TOUR_OUT || 'development/tour'); fs.mkdirSync(out,{recursive:true});
const chapters=[], clicks=[]; let start; const stamp=()=>+((Date.now()-start)/1000).toFixed(2);
(async()=>{
 const browser=await chromium.launch({headless:true}); const context=await browser.newContext({viewport:{width:1440,height:900},recordVideo:{dir:out,size:{width:1440,height:900}},acceptDownloads:true}); const page=await context.newPage(); const rest=ms=>page.waitForTimeout(ms); start=Date.now();
 await page.goto('https://ldsh-dksdl.github.io/wathiqa/development/',{waitUntil:'domcontentloaded',timeout:60000}); await page.locator('#q').waitFor();
 await page.evaluate(()=>{const c=document.createElement('div');c.id='tour-cursor';c.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;width:24px;height:24px;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 7px #00d9d077,0 0 25px #00fff0;left:50%;top:50%';document.body.append(c);document.addEventListener('mousemove',e=>{c.style.left=`${e.clientX-12}px`;c.style.top=`${e.clientY-12}px`},true);document.addEventListener('click',e=>{const r=document.createElement('div');r.style.cssText=`position:fixed;left:${e.clientX-20}px;top:${e.clientY-20}px;width:40px;height:40px;border:3px solid #00e9df;border-radius:50%;box-shadow:0 0 12px #fff;z-index:2147483647;pointer-events:none`;document.body.append(r);setTimeout(()=>r.remove(),500)},true)});
 const chapter=(id,name)=>{const time=stamp();chapters.push({id,name,time});console.log('CHAPTER',id,time,name)};
 const tap=async(sel)=>{const l=page.locator(sel).first();await l.scrollIntoViewIfNeeded();const b=await l.boundingBox();if(!b)throw Error('invisible '+sel);await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:6});await rest(600);clicks.push(stamp());await l.click();await rest(1000)};
 await rest(2200);chapter(1,'ما هذا السجل؟');await rest(6200);
 chapter(2,'كيف أقرأ مراحل البناء؟');await tap('#questionNav button');await rest(5200);await rest(3200);
 chapter(3,'كيف أجد ملفًا؟');await page.locator('#q').fill('سجل');await page.locator('#kind').selectOption({label:'مرجع عمل'});await rest(5200);await page.locator('#kind').selectOption({label:'الكل'});await rest(3000);
 chapter(4,'ماذا أفتح في بطاقة الملف؟');await tap('.file .preview');await page.locator('#viewer').waitFor({state:'visible'});await rest(4200);await tap('#close');await tap('.file .relation');await rest(3600);await tap('#close');
 chapter(5,'كيف ترتبط الملفات بالمشروع؟');await page.locator('.file').first().scrollIntoViewIfNeeded();await rest(3200);await tap('.file .relation');await rest(3600);await tap('#close');
 chapter(6,'كيف أتتبع حركة؟');await page.locator('#trQ').fill('ت5');await tap('#trForm button[type="submit"]');await rest(5200);await tap('#trace a[href*="ت5"]');await rest(3600);
 chapter(7,'أين المراجعات والنسخ؟');await page.locator('#q').fill('مراجعة');await page.locator('#kind').selectOption({label:'سجل مراجعة'});await rest(5200);await page.locator('#kind').selectOption({label:'الكل'});await rest(2600);
 chapter(8,'كيف أصل إلى المصدر؟');await tap('.file .preview');await rest(3200);await tap('#original');await rest(2500);await tap('#close');await page.locator('header').first().scrollIntoViewIfNeeded();await rest(4200);
 const video=page.video();await context.close();const raw=await video.path();fs.renameSync(raw,path.join(out,'development-tour.webm'));fs.writeFileSync(path.join(out,'timing.json'),JSON.stringify({source:'https://ldsh-dksdl.github.io/wathiqa/development/',chapters,clicks,generatedAt:new Date().toISOString()},null,2));await browser.close();console.log('COMPLETE',chapters.length,clicks.length)
})().catch(e=>{console.error(e);process.exit(1)});
