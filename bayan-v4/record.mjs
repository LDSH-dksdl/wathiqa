import { chromium } from 'playwright';
import { readFile,writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname,join } from 'node:path';
const root=dirname(fileURLToPath(import.meta.url)), cache=join(root,'.cache');
const timing=JSON.parse(await readFile(join(root,'media/timing.json'),'utf8'));
if(timing.duration<180 || timing.duration>300)throw Error('Invalid duration');
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const ctx=await browser.newContext({viewport:{width:1440,height:900},recordVideo:{dir:cache,size:{width:1440,height:900}},reducedMotion:'reduce'});
const begun=Date.now(), page=await ctx.newPage(), errors=[];
page.on('pageerror',e=>errors.push(e.message));
await page.addInitScript(()=>{
 document.addEventListener('DOMContentLoaded',()=>{
  let c=document.createElement('div');c.id='bayan-pointer';
  c.style.cssText='position:fixed;z-index:2147483647;width:22px;height:22px;border:3px solid #e6b84a;border-radius:50%;background:#fff8;box-shadow:0 0 0 2px #172e35;pointer-events:none;transform:translate(-50%,-50%)';
  document.body.append(c);document.addEventListener('mousemove',e=>{c.style.left=e.clientX+'px';c.style.top=e.clientY+'px';});
 });
});
await page.goto('http://127.0.0.1:8765/map.html',{waitUntil:'domcontentloaded'});
await page.locator('#wskip').click();await page.locator('#welcome').waitFor({state:'hidden'});
await page.evaluate(async()=>{if(document.fonts?.ready)await document.fonts.ready;});
const point=async sel=>{
 let el=typeof sel==='string'?page.locator(sel).first():sel;await el.waitFor({state:'visible'});await el.scrollIntoViewIfNeeded();
 let b=await el.boundingBox();if(!b)throw Error('Missing '+sel);
 await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:14});
};
const click=async sel=>{await point(sel);await page.locator(sel).first().click();};
const sleep=async ms=>{if(ms>0)await new Promise(r=>setTimeout(r,ms));};
await page.evaluate(()=>{location.hash='#s1';});await page.locator('#sheet [data-e="e16"]').waitFor();
await point('#sheet [data-e="e16"]');
const epoch=Date.now();await writeFile(join(cache,'offset.json'),JSON.stringify({seconds:(epoch-begun)/1000}));
let opened=false;
for(const cue of timing.cues){
 await sleep(epoch+cue.start*1000-Date.now());
 if(cue.key==='intro'){await point('#map');}
 else if(cue.key==='nav'){await point('#sheet [data-e="e16"]');}
 else if(/^e[0-9]+$/.test(cue.key)){
  if(opened)await click('#modal .mclose');
  await click('#sheet [data-e="'+cue.key+'"]');opened=true;
  const labels=page.locator('#mbox .lbl');
  for(let i=0;i<Math.min(4,await labels.count());i++){
   await sleep(epoch+(cue.start+cue.duration*(i+1)/5)*1000-Date.now());
   await point(labels.nth(i));
  }
 }else if(cue.key==='end'){
  if(opened){await click('#modal .mclose');opened=false;}
  await point('#bayan-try');
 }
}
await sleep(epoch+timing.duration*1000+1200-Date.now());
const video=page.video();await ctx.close();await video.saveAs(join(cache,'screen.webm'));await browser.close();
if(errors.length)throw Error(errors.join(' | '));
