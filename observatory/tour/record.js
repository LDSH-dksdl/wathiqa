const {chromium}=require('playwright');
const fs=require('fs'),path=require('path');
const out=path.resolve('observatory/tour');fs.mkdirSync(out,{recursive:true});
const voice=JSON.parse(fs.readFileSync(path.join(out,'voice-durations.json'),'utf8'));
const names=['مدخل المرصد','ثمار التطوير','الثمرة الأولى','الحركة وعدسة الاكتشاف','الثمرة الثانية','المداخل المرجعية'];
const chapters=[],clicks=[],checks=[];let start;
const stamp=()=>+((Date.now()-start)/1000).toFixed(2);

(async()=>{
 const browser=await chromium.launch({headless:true});
 const context=await browser.newContext({viewport:{width:1440,height:900},recordVideo:{dir:out,size:{width:1440,height:900}},acceptDownloads:false});
 await context.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:8765/')?route.continue():route.abort());
 await context.addInitScript(()=>document.addEventListener('DOMContentLoaded',()=>{
  const c=document.createElement('div');c.id='tour-cursor';c.style.cssText='position:fixed;z-index:2147483647;pointer-events:none;width:24px;height:24px;border:3px solid white;border-radius:50%;box-shadow:0 0 0 7px #00d9d077,0 0 25px #00fff0;left:50%;top:50%';document.body.append(c);
  document.addEventListener('mousemove',e=>{c.style.left=`${e.clientX-12}px`;c.style.top=`${e.clientY-12}px`},true);
  document.addEventListener('click',e=>{const r=document.createElement('div');r.style.cssText=`position:fixed;left:${e.clientX-20}px;top:${e.clientY-20}px;width:40px;height:40px;border:3px solid #00e9df;border-radius:50%;z-index:2147483647;pointer-events:none;box-shadow:0 0 12px white`;document.body.append(r);setTimeout(()=>r.remove(),500)},true)
 }));
 const page=await context.newPage();const rest=ms=>page.waitForTimeout(ms);
 const check=async(label,pass)=>{if(!pass)throw Error('Missing approved public scene: '+label);checks.push(label)};
 const begin=i=>{chapters.push({name:names[i],time:stamp(),voiceSeconds:voice[i]});console.log('CHAPTER',i+1,stamp(),names[i],voice[i])};
 const end=async i=>{const elapsed=stamp()-chapters[i].time;await rest(Math.max(1200,(voice[i]+2-elapsed)*1000))};
 const focus=async sel=>{const e=page.locator(sel).first();await e.scrollIntoViewIfNeeded();await rest(600);return e};
 const tap=async sel=>{const e=await focus(sel),b=await e.boundingBox();if(!b)throw Error('Invisible '+sel);await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:10});await rest(400);clicks.push(stamp());await e.click();await rest(700);return e};
 try{
  start=Date.now();await page.goto('http://127.0.0.1:8765/index.html#full',{waitUntil:'domcontentloaded',timeout:60000});
  begin(0);await rest(2600);
  const entry=page.locator('a[href="observatory/"]:visible').first();
  if(await entry.count()){await tap('a[href="observatory/"]:visible')}else{await page.goto('http://127.0.0.1:8765/observatory/',{waitUntil:'domcontentloaded'})}
  await page.locator('#view-title').waitFor();await check('public edition',await page.evaluate(()=>JSON.parse(document.getElementById('model').textContent).edition==='public'));
  await check('no private cases',await page.locator('.casecard').count()===0);
  await focus('#view-title');await end(0);
  begin(1);await focus('#development-fruits h2');await rest(1500);await focus('#development-fruits .tile:first-child');await rest(2200);await focus('#development-fruits .tile:nth-child(2)');await end(1);
  begin(2);await focus('#development-fruits .tile:first-child');await rest(2600);await focus('#development-fruits .tile:first-child h4:nth-of-type(3)');await rest(2800);await focus('#development-fruits .tile:first-child .note');await end(2);
  begin(3);await tap('#development-fruits .tile:first-child a.ref');await page.locator('#wq-lens-title').waitFor();await check('move deep link D2',decodeURIComponent(page.url()).includes('move=د2'));await focus('#wq-lens-title');await tap('#wq-lens > summary');await page.locator('#wq-lens-a').selectOption('د2');await focus('#wq-lens-result');await check('lens result',!!(await page.locator('#wq-lens-result').innerText()).trim());await end(3);
  begin(4);await page.goBack({waitUntil:'domcontentloaded'});await page.locator('#development-fruits').waitFor();await focus('#development-fruits .tile:nth-child(2)');await rest(2300);await focus('#development-fruits .tile:nth-child(2) .note');await end(4);
  begin(5);await focus('text=مداخل المرجعية');await focus('a[href="../explore.html"]');await rest(1800);await focus('a[href="../annex/"]');await rest(1700);await focus('a[href="../development/"]');await rest(1600);await focus('#development-fruits');await end(5);
  const video=page.video();await context.close();const raw=await video.path();fs.renameSync(raw,path.join(out,'observatory-tour.webm'));
  fs.writeFileSync(path.join(out,'timing.json'),JSON.stringify({sourceCommit:'ba642bab7674f98868a3e72bed540a0468353cb3',sourceEdition:'public',chapters,clicks,checks,generatedAt:new Date().toISOString()},null,2));
  await browser.close();console.log('COMPLETE',chapters.length,clicks.length,checks.length);
 }catch(e){console.error(e);await page.screenshot({path:path.join(out,'failure.png')}).catch(()=>{});await browser.close();process.exitCode=1}
})();
