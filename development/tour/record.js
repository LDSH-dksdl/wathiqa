const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const out = path.resolve('development/tour');
fs.mkdirSync(out, { recursive: true });
const chapters = [], clicks = [], checks = [];
let start;
const stamp = () => +((Date.now() - start) / 1000).toFixed(2);

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({viewport:{width:1440,height:900},recordVideo:{dir:out,size:{width:1440,height:900}},acceptDownloads:false});
  const page = await context.newPage();
  const pause = ms => page.waitForTimeout(ms);
  const check = async (label, condition) => {if (!condition) throw Error(`Missing approved scene: ${label}`); checks.push(label)};
  const chapter = name => {chapters.push({name,time:stamp()}); console.log('CHAPTER',name,stamp())};
  const focus = async selector => {const e=page.locator(selector).first();await e.scrollIntoViewIfNeeded();await pause(600);return e};
  const tap = async selector => {const e=await focus(selector), b=await e.boundingBox();if(!b)throw Error(`Invisible ${selector}`);await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:10});await pause(350);clicks.push(stamp());await e.click();await pause(650);return e};
  try {
    start=Date.now();
    const response=await page.goto('https://ldsh-dksdl.github.io/wathiqa/development/',{waitUntil:'domcontentloaded',timeout:60000});
    await check('HTTP 200',response.status()===200);
    await page.locator('#q').waitFor();
    await check('24 cards',await page.locator('.file').count()===24);
    await page.evaluate(()=>{let c=document.createElement('div');c.id='tour-cursor';c.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;width:24px;height:24px;border:3px solid white;border-radius:50%;box-shadow:0 0 0 7px #00d9d077,0 0 25px #00fff0;left:50%;top:50%';document.body.append(c);document.addEventListener('mousemove',e=>{c.style.left=`${e.clientX-12}px`;c.style.top=`${e.clientY-12}px`},true);document.addEventListener('click',e=>{let r=document.createElement('div');r.style.cssText=`position:fixed;left:${e.clientX-20}px;top:${e.clientY-20}px;width:40px;height:40px;border:3px solid #00e9df;border-radius:50%;z-index:2147483647;pointer-events:none`;document.body.append(r);setTimeout(()=>r.remove(),500)},true)});
    chapter('ما هذا السجل؟'); await focus('.hero'); await pause(4500); await focus('.notice'); await pause(4500); await focus('.stats'); await pause(3500);
    chapter('كيف أقرأ مراحل البناء؟'); await focus('.road'); await pause(2600); for(let i=0;i<7;i++){await focus(`.road .stage:nth-child(${i+1})`);await pause(1000)} await tap('.road .stage[href="#f0"]'); await check('stage opens its card',await page.locator('#f0').isVisible()); await pause(2800);
    chapter('كيف أجد ملفًا؟'); await focus('.question-nav'); await tap('#questionNav button[data-go="2"]'); await check('question opens work preview',await page.locator('#viewer').isVisible()); await pause(4400); await tap('#close'); await focus('#q'); await page.locator('#q').fill('الخطوة'); await pause(2000); await page.locator('#kind').selectOption({label:'مرجع عمل'}); await pause(2700); await focus('.scope'); await pause(2000); await check('content search option shown',await page.locator('#fullsearch').count()===1); await page.locator('#q').fill(''); await page.locator('#kind').selectOption(''); await pause(1700);
    chapter('ماذا أفتح في بطاقة الملف؟'); await tap('#f0 .preview'); await check('preview opens',await page.locator('#viewer').isVisible()); await focus('#sheet'); await pause(3000); await focus('#content'); await pause(3500); await tap('#close'); await tap('#f0 .relation'); await check('relationship opens',await page.locator('#relpanel').isVisible()); await pause(4700);
    chapter('كيف ترتبط الملفات بالمشروع؟'); await check('direct file link exists in card',await page.locator('#exactShare').count()>0); await focus('#exactShare'); await pause(4000); await tap('#close'); await focus('.wq-top a[href="../annex/"]'); await pause(3800);
    chapter('كيف أتتبع حركة؟'); await focus('#trace'); await page.locator('#trQ').fill('ت5'); await tap('#trForm button[type="submit"]'); await page.locator('#trOut').getByText('ما يجري في الصف').first().waitFor(); await check('original page 3', (await page.locator('#trOut').innerText()).includes('ص3')); await check('annex card link',await page.locator('#trOut a[href*="annex"]').count()>0); await focus('#trOut .tr-h'); await pause(5000); await focus('#trOut .tr-src'); await pause(5100); await page.locator('#trOut .tr-locs').first().evaluate(e=>e.open=true); await focus('#trOut .tr-loc button'); await pause(2500); await tap('#trOut .tr-loc button'); await check('source location opens',await page.locator('#viewer').isVisible()); await pause(3300); await tap('#close'); await focus('#trOut .tr-ver'); await pause(5500); await focus('#trOut a[href*="annex"]'); await pause(3000);
    chapter('أين المراجعات والنسخ؟'); await focus('#kind'); await page.locator('#kind').selectOption({label:'سجل مراجعة'}); await pause(2900); await tap('#f7 .preview'); await pause(4500); await tap('#close'); await page.locator('#kind').selectOption({label:'مرحلي'}); await focus('#f14'); await pause(4400); await page.locator('#kind').selectOption('');
    chapter('كيف أصل إلى المصدر؟'); await tap('#f0 .preview'); await focus('#original'); await check('original download link exists',!!(await page.locator('#original').getAttribute('href'))); await pause(4400); await tap('#close'); await focus('#f0 .download'); await pause(2700); await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'})); await pause(4600);
    const video=page.video(); await context.close(); const raw=await video.path();fs.renameSync(raw,path.join(out,'development-tour.webm'));
    fs.writeFileSync(path.join(out,'timing.json'),JSON.stringify({source:'https://ldsh-dksdl.github.io/wathiqa/development/',chapters,clicks,checks,generatedAt:new Date().toISOString()},null,2));
    await browser.close();console.log('COMPLETE',chapters.length,'chapters',clicks.length,'clicks',checks.length,'checks');
  } catch(e) {console.error(e);await browser.close();process.exitCode=1}
})();
