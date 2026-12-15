import { chromium } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = dirname(fileURLToPath(import.meta.url));
const cache = join(root, '.cache');
const timing = JSON.parse(await readFile(join(root,'media/timing.json'),'utf8'));
if (timing.duration >= 118 || timing.segments.length !== 4) throw Error('Invalid timeline');
const browser = await chromium.launch({headless:true,args:['--no-sandbox']});
const context = await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1,
  reducedMotion:'reduce',recordVideo:{dir:cache,size:{width:1440,height:900}}});
const recordingStarted = Date.now();
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.addInitScript(() => {
  const install = () => {
    const s = document.createElement('style');
    s.textContent='#bayan-cursor{position:fixed;z-index:2147483647;width:22px;height:22px;border:3px solid #e6b84a;border-radius:50%;background:#fff8;box-shadow:0 0 0 2px #172e35;pointer-events:none;transform:translate(-50%,-50%)}';
    document.head.append(s);
    const c=document.createElement('div');c.id='bayan-cursor';document.body.append(c);
    document.addEventListener('mousemove',e=>{c.style.left=e.clientX+'px';c.style.top=e.clientY+'px'});
  };
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',install,{once:true}); else install();
});
await page.goto('https://ldsh-dksdl.github.io/wathiqa/map.html',{waitUntil:'domcontentloaded'});
await page.locator('#wskip').click();
await page.locator('#welcome').waitFor({state:'hidden'});
await page.evaluate(async()=>{if(document.fonts?.ready) await document.fonts.ready});
const point = async selector => {
  const el=page.locator(selector).first();
  await el.waitFor({state:'visible'});await el.scrollIntoViewIfNeeded();
  const box=await el.boundingBox();if(!box) throw Error('Missing target '+selector);
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2,{steps:18});
};
const click = async selector => {await point(selector);await page.locator(selector).first().click()};
await point('#map');
const epoch=Date.now();
await writeFile(join(cache,'offset.json'),JSON.stringify({seconds:(epoch-recordingStarted)/1000})+'\n');
for(const cue of timing.segments) {
  const target=epoch+cue.start*1000;
  if(Date.now()<target) await new Promise(r=>setTimeout(r,target-Date.now()));
  if(cue.index===0){await point('#map');await point('#mv')}
  if(cue.index===1){await click('#rungs button[data-n="6"]');await point('#fabric')}
  if(cue.index===2){await click('#rungs button[data-n="5"]');await point('#mv')}
  if(cue.index===3){await point('#mv');await point('#fabric')}
}
const remaining=epoch+timing.duration*1000+1200-Date.now();
if(remaining>0) await new Promise(r=>setTimeout(r,remaining));
// Playwright begins recording when the page is created. Trim to the first guided action.
const video=page.video();
await context.close();await video.saveAs(join(cache,'screen.webm'));await browser.close();
if(errors.length) throw Error(errors.join(' | '));
