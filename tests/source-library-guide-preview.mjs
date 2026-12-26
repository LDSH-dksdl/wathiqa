// Trigger note: this run is intended for the refreshed PR178 head after the workflow entered main.
// Browser checks are limited to guide rendering and responsive layout; they do not re-test the closed library-navigation fixes.
import {chromium} from 'playwright';
import fs from 'node:fs';

const browser = await chromium.launch({headless:true,args:['--no-sandbox']});
const base = 'http://127.0.0.1:8765/';
const out = 'source-library-guide-evidence';
fs.mkdirSync(out,{recursive:true});
const checks = [];
function check(name,pass,details={}) {
  checks.push({name,pass:!!pass,details});
  console.log(name,pass,JSON.stringify(details));
}
async function textOf(page,selector) {
  return (await page.locator(selector).textContent()||'').trim();
}
async function next(page) {
  await page.locator('#wq-kb-guide .wq-kb-guide-next').click();
  await page.waitForTimeout(100);
}
async function capture(page,name) {
  await page.locator('#wq-kb-panel').screenshot({path:out+'/'+name+'.png',timeout:15000});
}
try {
  for (const [device,width,height] of [['desktop',1440,1000],['phone',390,844]]) {
    const context = await browser.newContext({viewport:{width,height},deviceScaleFactor:1});
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.setDefaultNavigationTimeout(45000);
    const errors = [];
    page.on('pageerror',e=>errors.push(String(e)));
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#pages .page',{timeout:45000});
    const skip = page.getByRole('button',{name:'تجاوز الشرح ←',exact:true});
    if (await skip.count() && await skip.isVisible()) await skip.click();
    const full = page.locator('.vw-btn[data-m="full"]');
    if (await full.count() && await full.isVisible()) await full.click();
    await page.locator('#wq-kb-fab').click();
    await page.waitForSelector('#wq-kb-guide-open');
    await page.locator('#wq-kb-guide-open').click();
    await page.waitForSelector('#wq-kb-guide .wq-kb-guide-title');
    await page.evaluate(()=>document.fonts.ready);

    check(device+' guide opens on first slide',
      await textOf(page,'.wq-kb-guide-page')==='1 / 12',
      {title:await textOf(page,'.wq-kb-guide-title')});
    const cssCounts=await page.locator('style').evaluateAll(nodes=>{
      const css=nodes.map(node=>node.textContent||'').join('\\n');
      return {
        entryButton:(css.split('#wq-kb-guide-open{').length-1),
        counterDirection:(css.split('.wq-kb-guide-page{direction:ltr;unicode-bidi:isolate}').length-1),
        startMarker:(css.split('WQ_SOURCE_LIBRARY_GUIDE_CSS_START').length-1),
        endMarker:(css.split('WQ_SOURCE_LIBRARY_GUIDE_CSS_END').length-1)
      };
    });
    check(device+' generator CSS is present exactly once',
      cssCounts.entryButton===1 && cssCounts.counterDirection===1 &&
      cssCounts.startMarker===1 && cssCounts.endMarker===1,
      cssCounts);
    const counterDirection=await page.locator('.wq-kb-guide-page').evaluate(el=>getComputedStyle(el).direction);
    check(device+' page counter displays left-to-right',
      counterDirection==='ltr',
      {direction:counterDirection,text:await textOf(page,'.wq-kb-guide-page')});
    check(device+' desktop and phone explanation present',
      await page.locator('.wq-kb-guide-devices .wq-kb-guide-device').count()===2,
      {labels:await page.locator('.wq-kb-guide-device-title').allTextContents()});
    await capture(page,device+'-01-devices');

    await next(page);
    check(device+' scope slide explains both modes and counter advances',
      await textOf(page,'.wq-kb-guide-title')==='اختر نطاق القراءة' &&
      await page.locator('.wq-kb-guide-scope-option').count()===2 &&
      await textOf(page,'.wq-kb-guide-page')==='2 / 12' &&
      await page.locator('.wq-kb-guide-page').evaluate(el=>getComputedStyle(el).direction)==='ltr',
      {options:await page.locator('.wq-kb-guide-scope-option').allTextContents(),counter:await textOf(page,'.wq-kb-guide-page')});
    await next(page);
    check(device+' search slide shows all ten live category counters',
      await textOf(page,'.wq-kb-guide-title')==='ابحث وافهم العدادات' &&
      await page.locator('.wq-kb-guide-chip').count()===10,
      {chips:await page.locator('.wq-kb-guide-chip').allTextContents()});

    const categories = [
      ['sources','مراجع وروابط','rgb(7, 84, 90)'],
      ['evidence','مواد للاستدلال','rgb(39, 121, 133)'],
      ['limits','شواهد مخالفة وحدود','rgb(63, 126, 115)'],
      ['notes','ملاحظات توثيقية','rgb(130, 100, 47)'],
      ['comparisons','مقارنات ونظريات','rgb(234, 217, 165)'],
      ['contributions','إضافات مقترحة','rgb(132, 170, 162)'],
      ['text','نص مقترح','rgb(191, 220, 215)']
    ];
    for (let i=0;i<categories.length;i++) {
      await next(page);
      const [key,title,color] = categories[i];
      const tab = page.locator('.wq-kb-guide-preview-tab[data-kind="'+key+'"]');
      const style = await tab.evaluate(el=>getComputedStyle(el).backgroundColor);
      const sample = await textOf(page,'.wq-kb-guide-sample');
      check(device+' category '+key,
        await textOf(page,'.wq-kb-guide-title')===title &&
        await tab.count()===1 && style===color && sample.length>15,
        {title:await textOf(page,'.wq-kb-guide-title'),color:style,sample:sample.slice(0,180)});
      if (key==='sources') {
        const sourceTitle=await textOf(page,'.wq-kb-guide-sample strong');
        check(device+' source example has a readable label',!sourceTitle.toLowerCase().startsWith('http'),{sourceTitle});
        await capture(page,device+'-04-sources');
      }
      if (key==='notes') {
        check(device+' note example is explanatory, not an implementation snippet',
          !sample.includes('JSON.parse') && !sample.includes('HTML.match'),{sample:sample.slice(0,180)});
      }
    }

    await next(page);
    const practical = page.locator('.wq-kb-guide-practical-card');
    check(device+' three current practical spaces',
      await textOf(page,'.wq-kb-guide-title')==='مساحات العمل العملية' &&
      await practical.count()===3,
      {cards:await practical.allTextContents()});
    const practicalLayout = await page.locator('.wq-kb-guide-practical-grid').evaluate(el=>({
      columns:getComputedStyle(el).gridTemplateColumns.split(' ').length,
      width:el.clientWidth,scrollWidth:el.scrollWidth
    }));
    check(device+' practical cards use the correct responsive columns',
      practicalLayout.columns===(device==='phone'?1:2) &&
      practicalLayout.scrollWidth<=practicalLayout.width+1,
      practicalLayout);
    await capture(page,device+'-11-practical');

    await next(page);
    check(device+' slide 12 navigation and counter update',
      await textOf(page,'.wq-kb-guide-title')==='التنقل بين المتن والمكتبة' &&
      await page.locator('.wq-kb-guide-flow-step').count()===4 &&
      await page.locator('.wq-kb-guide-precision div').count()===3 &&
      await textOf(page,'.wq-kb-guide-page')==='12 / 12' &&
      await page.locator('.wq-kb-guide-page').evaluate(el=>getComputedStyle(el).direction)==='ltr',
      {flow:await page.locator('.wq-kb-guide-flow-step').allTextContents(),counter:await textOf(page,'.wq-kb-guide-page')});
    await capture(page,device+'-12-navigation');

    const dimensions = await page.locator('#wq-kb-guide').evaluate(el=>{
      const scroller=el.querySelector('.wq-kb-guide-scroll');
      const flow=el.querySelector('.wq-kb-guide-flow');
      return {
        guideWidth:el.clientWidth,guideScrollWidth:el.scrollWidth,
        scrollerWidth:scroller.clientWidth,scrollerScrollWidth:scroller.scrollWidth,
        flowDirection:flow?getComputedStyle(flow).flexDirection:null
      };
    });
    const responsive = dimensions.guideScrollWidth<=dimensions.guideWidth+1 &&
      dimensions.scrollerScrollWidth<=dimensions.scrollerWidth+1 &&
      (device!=='phone'||dimensions.flowDirection==='column') &&
      (device!=='desktop'||dimensions.flowDirection==='row');
    check(device+' navigation layout without horizontal overflow',responsive,dimensions);

    await page.locator('#wq-kb-guide .wq-kb-guide-back').click();
    check(device+' guide returns to open library',
      await page.locator('#wq-kb-guide').isHidden()===true &&
      await page.locator('#wq-kb-panel').isVisible(),
      {libraryVisible:await page.locator('#wq-kb-panel').isVisible()});
    check(device+' no uncaught browser errors',errors.length===0,errors);
    await context.close();
  }
} finally {
  await browser.close();
  fs.writeFileSync(out+'/results.json',JSON.stringify(checks,null,2));
  if (checks.some(x=>!x.pass)) process.exitCode=1;
}
