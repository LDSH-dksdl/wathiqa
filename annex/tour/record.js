const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const out = path.resolve(process.env.TOUR_OUT || 'annex/tour');
fs.mkdirSync(out, { recursive: true });
const phases = [];
const clicks = [];
let start;
const stamp = () => +((Date.now() - start) / 1000).toFixed(2);

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1,
    recordVideo: { dir: out, size: { width: 1440, height: 900 } }, acceptDownloads: true });
  const page = await context.newPage();
  start = Date.now();
  page.on('console', m => { if (m.type() === 'error') console.error('PAGE:', m.text()); });
  await page.goto('https://ldsh-dksdl.github.io/wathiqa/annex/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('#pathCards [data-path-card="مس02"]').waitFor();
  await page.evaluate(() => {
    const c = document.createElement('div'); c.id = 'tour-cursor';
    c.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;width:24px;height:24px;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 7px #00d9d077,0 0 25px #00fff0;left:50%;top:50%;transition:left .2s,top .2s';
    document.body.append(c);
    document.addEventListener('mousemove', e => { c.style.left = `${e.clientX-12}px`; c.style.top = `${e.clientY-12}px`; }, true);
    document.addEventListener('click', e => {
      const r = document.createElement('div'); r.style.cssText = `position:fixed;left:${e.clientX-20}px;top:${e.clientY-20}px;width:40px;height:40px;border:3px solid #00e9df;border-radius:50%;box-shadow:0 0 12px #fff;z-index:2147483647;pointer-events:none;animation:tour-pulse .48s ease-out forwards`;
      document.body.append(r); setTimeout(() => r.remove(), 500);
    }, true);
    const st = document.createElement('style'); st.textContent = '@keyframes tour-pulse{to{transform:scale(2);opacity:0}}'; document.head.append(st);
  });
  const chapter = (id, name) => { const time = stamp(); phases.push({ id, name, time }); console.log('CHAPTER', id, time, name); };
  const rest = ms => page.waitForTimeout(ms);
  const tap = async (selector) => {
    const loc = page.locator(selector).first(); await loc.scrollIntoViewIfNeeded();
    const b = await loc.boundingBox(); if (!b) throw new Error('invisible ' + selector);
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 }); await rest(350);
    clicks.push(stamp()); await loc.click(); await rest(450);
  };
  const select = async (selector, label) => { await page.locator(selector).scrollIntoViewIfNeeded(); await page.locator(selector).selectOption({ label }); await rest(700); };
  await rest(2200); chapter(1, 'البداية'); await rest(5200);
  chapter(2, 'الحلقات والحزم'); await page.locator('#orbit').scrollIntoViewIfNeeded(); await rest(6200);
  chapter(3, 'الطرف ومسار الحياة');
  await tap('#pathCards [data-path-card="مس02"]'); await rest(2600);
  await select('#group', 'التعليم');
  await select('#actor', 'المدارس والمعلمون وإدارات المدارس');
  if (await page.locator('#count').innerText() === 'اختر مسارًا وموقعك أولًا.') throw new Error('Role/path selection did not take');
  await rest(5200);
  chapter(4, 'الحركات والعلاقات');
  await page.locator('#catalog').scrollIntoViewIfNeeded();
  await tap('#catalog > details:first-of-type > summary');
  await page.locator('#refSearch').fill('ت1'); await rest(850);
  await tap('#refList [data-move="ت1"]');
  await page.locator('#selectedCard').waitFor(); await rest(5200);
  await tap('#selectedCard .cardline button[data-move]'); await rest(3200);
  chapter(5, 'العمل والأداة والمصدر');
  const links = await page.locator('#selectedCard .source-links a').all();
  if (!links.length) throw new Error('Missing real work/source links for ت1');
  const workHref = await links[0].getAttribute('href');
  await tap('#selectedCard .source-links a:first-child'); await rest(3800);
  await tap('#catalog > details:nth-of-type(3) > summary');
  const tool = page.locator('#toolIndex > details').filter({ has: page.locator('summary .ref', { hasText: 'تخ02' }) });
  await tool.locator('summary').first().click(); await rest(2400);
  const sourceHref = await links.at(-1).getAttribute('href');
  await tap('#selectedCard .contextTrace'); await rest(3400); await page.goBack({ waitUntil: 'domcontentloaded' });
  await page.locator('#selectedCard').waitFor(); await rest(2600);
  console.log('SOURCE LINKS', workHref, sourceHref);
  chapter(6, 'التطبيق والقياس');
  await page.locator('#method').scrollIntoViewIfNeeded(); await rest(3200);
  await tap('#method details summary'); await rest(3200);
  await page.locator('#catalog details').last().scrollIntoViewIfNeeded();
  await tap('#catalog details:last-of-type > summary'); await rest(2600);
  // Show the actual optional tool form and its local save action using synthetic input only.
  if ((await tool.getAttribute('open')) === null) await tool.locator('summary').first().click();
  const field = tool.locator('textarea').first(); await field.fill('مثال تدريبي افتراضي بلا أسماء أو بيانات شخصية'); await rest(1800);
  const downloadPromise = page.waitForEvent('download', { timeout: 12000 });
  await tap('#toolIndex [data-save-tool="تخ02"]');
  const download = await downloadPromise;
  console.log('TEMPLATE DOWNLOAD', download.suggestedFilename());
  await page.locator('#method').scrollIntoViewIfNeeded(); await rest(4200);
  const video = page.video(); await context.close(); const raw = await video.path();
  fs.renameSync(raw, path.join(out, 'annex-tour.webm'));
  fs.writeFileSync(path.join(out, 'timing.json'), JSON.stringify({ source: page.url(), chapters: phases, clicks, download: download.suggestedFilename(), generatedAt: new Date().toISOString() }, null, 2));
  await browser.close();
  console.log('COMPLETE', stamp(), phases.length, clicks.length);
})().catch(err => { console.error(err); process.exit(1); });
