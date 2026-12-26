import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const script=JSON.parse(await readFile('bayan-v4/script.json','utf8'));
assert(script.main.find(([key])=>key==='intro')[1].includes('سَنُجَرِّبُ مَعًا مِثَالًا'));
const report=JSON.parse(await readFile('bayan-v4/intro-sync-report.json','utf8'));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(digest(await readFile('bayan-v4/media/main.mp4')),report.file_sha256);
assert.equal(digest(await readFile('bayan-v4/script.json')),report.script_sha256);
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--no-sandbox']});
const results=[];
try {
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
  const page=await browser.newPage({viewport,reducedMotion:'reduce'});
  const errors=[],media=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/bayan-v4\/media\//.test(r.url()))media.push(r.url())});
  await page.goto('http://127.0.0.1:8765/map.html',{waitUntil:'domcontentloaded'});
  if(await page.locator('#wskip').isVisible())await page.locator('#wskip').click();
  assert.equal(await page.locator('#bayan-try').count(),0);
  await page.locator('#bayan-video').click();
  const panel=page.locator('#bayan-overview'), next=panel.locator('.bo-next');
  assert(await panel.isVisible());assert(await panel.locator('.bo-prev').isDisabled());
  await panel.locator('summary').click();assert.equal(await panel.locator('li').count(),19);
  await panel.locator('summary').click();
  const titles=[];
  for(let i=0;i<19;i++){
   titles.push(await panel.locator('h2').innerText());
   if(i===14){await next.click();assert.equal(await page.locator('#samia-step').inputValue(),'1');continue;}
   if(i===15){await next.click();assert(await page.locator('#rungs [data-n="6"]').count());continue;}
   if(i===16){await next.click();assert(await page.locator('#modal').isVisible());assert(!(await panel.isVisible()));
    assert((await page.locator('#mtitle').innerText()).includes('عدّاد'));
    await page.locator('#modal .mclose').click();await panel.waitFor({state:'visible'});continue;}
   await next.click();
  }
  assert(!(await panel.isVisible()));assert(titles.includes('يمين الخريطة')&&titles.includes('يسار الخريطة'));
  await page.locator('#bayan-video').click();await next.click();await panel.locator('.bo-prev').click();
  await panel.locator('.bo-film').click();assert(await page.locator('#bayan-film').isVisible());
  assert((await page.locator('#bayan-film').innerText()).includes('اقرأ الشرح المحدّث'));
  assert.equal(await page.locator('#bayan-film video, #bayan-film audio').count(),0);
  await page.locator('#bayan-film .bf-close').click();await panel.locator('.bo-close').click();
  await page.locator('#gq').click();assert(await page.locator('#gdef').isVisible());await page.locator('#gq').click();
  await page.locator('#samia-step').selectOption('1');
  for(const id of ['e0','e1','e2','e3','e4','e5','e6','e7','e8','e9','e10','e11','e12','e13','e14','e15','e16','e17']){
   await page.evaluate(id=>window.bayanOpenExp(id,document.getElementById('bayan-video')),id);
   assert(await page.locator('#modal').isVisible(),id);
   await page.locator('#modal').getByRole('button',{name:'التجربة مفصّلة'}).click();
   assert((await page.locator('#mbox').innerText()).includes('نص الشرح المحدّث'));
   assert.equal(await page.locator('#modal audio, #modal video').count(),0);
   await page.locator('#modal').getByRole('button',{name:'موجز الخريطة',exact:true}).click();
   assert((await page.locator('#mbox').innerText()).includes('موجز نصي محدّث'));
   assert.equal(await page.locator('#modal audio, #modal video').count(),0);
   await page.locator('#modal .mclose').click();
  }
  assert(titles.includes('نجرّب مثالًا عمليًا'));assert(titles.includes('تدفّق المعلومات'));assert(titles.includes('مثال عدّاد الكهرباء'));
  assert.deepEqual(errors,[]);assert.deepEqual(media,[]);
  results.push({viewport,walkthrough:titles,experimentCards:18,errors});
  await page.close();
 }
 for(const name of ['main.mp4','summary.mp3',...Array.from({length:18},(_,i)=>'e'+i+'.mp3')]){
  const r=await fetch('http://127.0.0.1:8765/bayan-v4/media/'+name,{method:'HEAD'});
  assert.equal(r.status,200,name);
 }
 console.log(JSON.stringify(results,null,2));
} finally {await browser.close();}
