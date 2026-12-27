import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const BASE=process.env.BASE_URL||'http://127.0.0.1:8765';
const out='artifacts/';
await mkdir(out,{recursive:true});
const json=async path=>JSON.parse(await readFile(path,'utf8'));
const browser=await chromium.launch({channel:'chromium'});
const context=await browser.newContext({viewport:{width:1366,height:900}});
context.setDefaultTimeout(4500);
const errors=[], report={commit:process.env.GITHUB_SHA,errors};
context.on('page',p=>p.on('pageerror',e=>errors.push(String(e))));
async function check(name,fn){
 try{await fn();console.log(name,'OK')}catch(e){errors.push([name,String(e),e.stack?.split('\n').slice(1,4)]);console.error(name,String(e).slice(0,480))}
}
const frames=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))));
async function reader(p,hash){
 await p.goto(BASE+'/#'+hash);
 await p.waitForSelector('#wq-source-tool',{state:'attached'});
 await p.evaluate(()=>document.fonts.ready);
 await frames(p);
}
async function locate(p,n){
 const pg=p.locator('#pages > .page:not([hidden])').filter({has:p.locator('footer .pg').filter({hasText:new RegExp('ص\\s*'+n+'\\s*·')})});
 await pg.waitFor({state:'visible'});
 await frames(p);
 const info=await pg.evaluate(el=>({id:el.id,section:el.dataset.sec,footer:el.querySelector('footer .pg').innerText,title:(el.querySelector('h1,h2,h3,h4,h5,h6')||el.querySelector('.loc2 b'))?.innerText.trim(),top:el.getBoundingClientRect().top,markers:el.querySelectorAll('.wq-link-mark').length}));
 assert.ok(info.top>=-120&&info.top<200,JSON.stringify(info));
 return {pg,info};
}
async function lookup(p,n){
 await p.locator('#ai-tbtn').click();
 await p.locator('#wq-source-tool').click();
 await p.locator('#wq-q').fill('ص '+n);
 await p.locator('#wq-q').press('Enter');
 const link=p.locator('#wq-results article a');
 await link.waitFor();
 const card=await link.evaluate(a=>({title:a.closest('article').querySelector('b').textContent,href:a.href}));
 await link.click();
 await p.waitForURL(u=>u.hash===new URL(card.href).hash);
 return card;
}
async function roundtrip(p,n){
 await reader(p,'page=87');
 const item=p.locator('#pages #s12-package-2-end');
 await item.click();
 await frames(p);
 const handle=await item.elementHandle();
 const before=await handle.evaluate(el=>({id:el.id,top:el.getBoundingClientRect().top,y:scrollY,text:el.innerText,zoom:document.querySelector('#pages').style.getPropertyValue('--z')}));
 const card=await lookup(p,n);
 const {info}=await locate(p,n);
 assert.equal(new URL(card.href).hash,'#page='+n);
 assert.equal(card.title,'ص '+n+' — '+info.title);
 await p.screenshot({path:out+'destination-'+n+'.png'});
 await p.goBack();
 await p.waitForURL('**/#page=87');
 await p.waitForFunction(el=>document.activeElement===el,handle);
 await p.waitForTimeout(400);
 const after=await handle.evaluate(el=>({id:document.activeElement.id,exact:document.activeElement===el,tag:document.activeElement.tagName,highlight:el.classList.contains('wq-reader-return'),top:el.getBoundingClientRect().top,y:scrollY,zoom:document.querySelector('#pages').style.getPropertyValue('--z')}));
 report.assistant.push({before,card,info,after});
 console.log(JSON.stringify({n,before,after}));
 assert.ok(after.exact&&after.highlight&&after.tag!=='BODY');
 assert.equal(after.zoom,before.zoom);
 assert.ok(Math.abs(after.y-before.y)<=2&&Math.abs(after.top-before.top)<=2);
 await p.screenshot({path:out+'back-'+n+'.png'});
}
report.assistant=[];
for(const n of [84,83,68])await check('return '+n,async()=>{
 const p=await context.newPage();
 try{await roundtrip(p,n)}finally{await p.close()}
});
await check('templates',async()=>{
 const p=await context.newPage();
 report.pages={};
 for(const order of ['end','ip']){
  await reader(p,order==='ip'?'full-inplace':'full');
  report.pages[order]=await p.evaluate(()=>[...document.querySelectorAll('#pages > .page:not([hidden])')].map(el=>({
   n:+el.querySelector('footer .pg')?.textContent.match(/ص\s*(\d+)\s*·/)?.[1],section:el.dataset.sec,id:el.id,
   title:(el.querySelector('h1,h2,h3,h4,h5,h6')||el.querySelector('.loc2 b'))?.innerText.trim(),
   markers:el.querySelectorAll('.wq-link-mark').length,items:el.querySelectorAll('[data-cite-ids],[data-wq-cite-section]').length
  })));
 }
 await p.close();
});
await browser.close();
await writeFile(out+'interactions.json',JSON.stringify(report,null,2));
assert.deepEqual(errors,[]);
