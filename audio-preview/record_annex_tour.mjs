import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, stat, rename } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const out = join(root, 'audio-preview/generated');
const timing = JSON.parse(await readFile(join(out, 'timings.json'), 'utf8')).tours.annex;
const mime = { '.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.mp4':'video/mp4','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2' };
const server = createServer(async (req, res) => {
  try {
    const raw = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let file = normalize(join(root, raw));
    if (!file.startsWith(root)) throw new Error('bad path');
    let st = await stat(file);
    if (st.isDirectory()) {
      file = join(file, 'index.html');
      st = await stat(file);
    }
    if (!st.isFile()) throw new Error('not a file');
    res.writeHead(200, {'content-type': mime[extname(file)] || 'application/octet-stream','content-length':st.size,'access-control-allow-origin':'*'});
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise(resolve => server.listen(8765, '127.0.0.1', resolve));
const browser = await chromium.launch({headless:true,args:['--no-sandbox']});
const context = await browser.newContext({viewport:{width:1440,height:900},deviceScaleFactor:1,recordVideo:{dir:out,size:{width:1440,height:900}}});
const recordingEpoch=Date.now();
const page = await context.newPage();
page.on('console', m => { if (m.type()==='error') console.error('page console:',m.text()); });
page.on('pageerror', e => console.error('page error:', e.message));
await page.addInitScript(() => {
  const add=()=>{
    if(document.getElementById('recorded-guide-pointer'))return;
    const style=document.createElement('style');style.textContent='#recorded-guide-pointer{position:fixed;left:0;top:0;width:22px;height:22px;border:3px solid #ef4444;border-radius:50%;background:#ffffff80;box-shadow:0 0 0 2px #fff,0 2px 8px #0008;z-index:2147483647;pointer-events:none;transform:translate(-50%,-50%);transition:transform .06s linear}#recorded-guide-pointer.down{transform:translate(-50%,-50%) scale(.75);background:#ef444488}';document.head.append(style);
    const p=document.createElement('div');p.id='recorded-guide-pointer';document.body.append(p);
    document.addEventListener('mousemove',e=>{p.style.left=e.clientX+'px';p.style.top=e.clientY+'px'});
    document.addEventListener('mousedown',()=>p.classList.add('down'));document.addEventListener('mouseup',()=>p.classList.remove('down'));
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add,{once:true});else add();
});
await page.goto('http://127.0.0.1:8765/annex/',{waitUntil:'domcontentloaded'});
await page.locator('dialog.wq-tour-open[open]').waitFor({state:'visible',timeout:30000});
await page.locator('dialog.wq-tour-open button[data-close]').click();
await page.locator('dialog.wq-tour-open[open]').waitFor({state:'hidden',timeout:10000});
await page.locator('#wqForm').waitFor({state:'visible',timeout:30000});
await page.evaluate(async()=>{if(document.fonts?.ready)await document.fonts.ready;return true});
await page.locator('#orbit circle[data-c]').first().waitFor({state:'attached',timeout:30000});
await page.waitForTimeout(1500);
const openedUrl=new URL(page.url());
if(openedUrl.search||openedUrl.hash)throw new Error('The guided recording must start from a clean URL after closing the introduction');
const startAt=Date.now();
const actions=[
  async()=>{},
  async()=>{const el=page.locator('#hActor');await el.scrollIntoViewIfNeeded();await el.click();await el.selectOption('S');},
  async()=>{const el=page.locator('#hPath');await el.click();await el.selectOption('مس02');},
  async()=>{await page.locator('#wqForm button[type="submit"]').click();await page.locator('#hRead').waitFor({state:'visible'});const text=await page.locator('#hRead').innerText();if(!text.includes('21 حركة')||!text.includes('يفهم')||!text.includes('(16)')||!text.includes('نصيبك منها 7'))throw new Error('Unexpected live result: '+text);console.log('Verified live result:',text);},
  async()=>{await page.locator('#topics').scrollIntoViewIfNeeded();const n=await page.locator('#choices button[data-move]').count();const summary=await page.locator('#count').innerText();if(n!==7||!summary.includes('7 موضوعًا'))throw new Error(`Expected seven related topics; saw ${n}: ${summary}`);console.log('Verified seven related topics:',summary);},
  async()=>{const t5=page.locator('#choices button[data-move="ت5"]');if(await t5.count()!==1)throw new Error('Topic ت5 is not among the seven current choices');await t5.click();await page.locator('#card').waitFor({state:'visible'});const text=await page.locator('#card').innerText();if(!text.includes('ما يجري في الصف')||!['ت2','ت3','أ1','أ3'].every(x=>text.includes(x)))throw new Error('Unexpected ت5 card: '+text);console.log('Verified topic ت5 and dependencies');},
  async()=>{const work=page.locator('#card details').filter({hasText:'العمل المشترك المرتبط'}).first();if(await work.count()!==1)throw new Error('Related work details are not present: '+JSON.stringify(await page.locator('#card details summary').allInnerTexts()));await work.locator('summary').click();const text=await work.innerText();if(!text.includes('تهيئة المعلم')||!text.includes('تخ04'))throw new Error('Work/tool details did not open: '+text);console.log('Verified displayed work and tool: و01-02 / تخ04');},
  async()=>{const heading=page.getByText('آلية البدء والقياس',{exact:true}).first();await heading.scrollIntoViewIfNeeded();}
];
for(let i=0;i<actions.length;i++){
  const due=timing.segments[i].action*1000;
  const remaining=due-(Date.now()-startAt);
  if(remaining>0)await page.waitForTimeout(remaining);
  console.log(`Recorded chapter ${i+1} at ${(Date.now()-startAt)/1000|0}s`);
  await actions[i]();
  if(i+1<actions.length){
    const until=(timing.segments[i+1].action-timing.segments[i].action)*1000;
    const spent=Date.now()-startAt-due;
    if(spent>until-250)console.warn(`Interaction ${i+1} consumed ${spent}ms of ${until}ms chapter interval`);
  }
}
const finalEnd=timing.segments.at(-1).end*1000;
const remaining=finalEnd-(Date.now()-startAt);
if(remaining>0)await page.waitForTimeout(remaining);
const recorded=page.video();
await context.close();
await browser.close();
server.close();
const videoPath=join(out,'annex-guided.webm');
await rename(await recorded.path(),videoPath);
await (await import('node:fs/promises')).writeFile(join(out,'annex-recording-offset.json'),JSON.stringify({seconds:Math.round((startAt-recordingEpoch)/1000*1000)/1000},null,2)+'\n');
console.log(`Saved ${videoPath}; narration duration ${timing.duration}s`);
