import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {mkdir,writeFile} from 'node:fs/promises';
const root='http://127.0.0.1:8765/';
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chromium'});
const p=await browser.newPage({viewport:{width:1366,height:900}});
const errors=[];
p.on('pageerror',e=>errors.push(String(e)));
await mkdir('artifacts',{recursive:true});
try {
 await p.goto(root+'#page=87');
 const sheets=await p.evaluate(()=>['end','ip'].map(order=>{
   const page=document.querySelector('#tpl-'+order).content.querySelector('#h2-381').closest('.page');
   return {footer:page.querySelector('footer .pg').textContent,rows:[...page.querySelectorAll('tbody tr')].map(tr=>tr.textContent),
     counts:page.querySelector('#h2-12m').nextElementSibling.textContent};
 }));
 assert.match(sheets[0].footer,/ص\s*84\s*·/);
 assert.match(sheets[1].footer,/ص\s*51\s*·/);
 assert.deepEqual(sheets[0].rows,sheets[1].rows);
 assert.equal(sheets[0].counts,sheets[1].counts);
 assert.equal(sheets[0].rows.length,7);
 ['بحسب الحاجة','مع تأمين الأساسيات','بحسب الحالة','عند تحقق أهلية الفرصة','قبل الانتقال وأثناءه','منذ اليوم الأول','منذ اليوم الأول'].forEach((term,i)=>assert.ok(sheets[0].rows[i].includes(term)));
 assert.match(sheets[0].rows[3],/الممارسة المأمونة بإشراف.*ترخيصًا/);
 assert.match(sheets[0].counts,/22 حركة.*24 موضعًا.*9 حركات.*11 زوجًا/);
 await p.locator('#ai-tbtn').click();
 await p.locator('#wq-source-tool').click();
 const a=p.locator('#wq-local a[href="../observatory/"], #wq-local a[href$="/observatory/"]').first();
 assert.match(await a.innerText(),/مرصد التطوير الحي/);
 await a.click();
 await p.waitForURL(root+'observatory/');
 await p.locator('dialog[open] [data-close]').click();
 await p.locator('#nav-search').click();
 const scopes=await p.locator('#scope option').evaluateAll(os=>os.map(o=>o.value));
 assert.deepEqual(scopes.sort(),['moves','tools','works']);
 await p.locator('#scope').selectOption('moves');
 await p.locator('#query').fill('ش12');
 const result=await p.locator('#results').innerText();
 assert.match(result,/ش12.*باب اعتراض مستقل/s);
 await p.screenshot({path:'artifacts/observatory.png'});
 await p.goto(root+'privacy/');
 assert.equal(await p.locator('a[href="../observatory/"]').count(),1);
 assert.doesNotMatch(await p.locator('body').innerText(),/45 سجلًا من مواد المراجعة/);
 assert.deepEqual(errors,[]);
 await writeFile('artifacts/delta.json',JSON.stringify({commit:process.env.GITHUB_SHA,sheets,scopes,result,errors},null,2));
 console.log('Both reader templates and public observatory entry passed');
}finally{await browser.close()}
