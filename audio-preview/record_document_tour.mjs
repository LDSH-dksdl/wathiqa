import { chromium } from 'playwright';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const out = join(root, 'audio-preview/generated');
const site = 'https://ldsh-dksdl.github.io/wathiqa/';
const meta = JSON.parse(await readFile(join(out, 'document-segments.json'), 'utf8'));
const narration = JSON.parse(await readFile(join(root, 'audio-preview/document-tour-narration.json'), 'utf8'));
if (meta.segments.length !== narration.tour.segments.length || meta.segments.length !== 19) {
  throw new Error(`Narration segment mismatch: ${meta.segments.length}`);
}

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, recordVideo: { dir: out, size: { width: 1440, height: 900 } } });
const recordingEpoch = Date.now();
const page = await context.newPage();
page.setDefaultTimeout(30000);
page.on('console', m => { if (m.type() === 'error') console.error('page console:', m.text()); });
page.on('pageerror', e => console.error('page error:', e.message));

await page.addInitScript(() => {
  const add = () => {
    if (document.getElementById('recorded-guide-pointer')) return;
    const style = document.createElement('style');
    style.textContent = '#recorded-guide-pointer{position:fixed;left:0;top:0;width:22px;height:22px;border:3px solid #ef4444;border-radius:50%;background:#ffffff80;box-shadow:0 0 0 2px #fff,0 2px 8px #0008;z-index:2147483647;pointer-events:none;transform:translate(-50%,-50%);transition:transform .06s linear}#recorded-guide-pointer.down{transform:translate(-50%,-50%) scale(.75);background:#ef444488}';
    document.head.append(style);
    const p = document.createElement('div'); p.id = 'recorded-guide-pointer'; document.body.append(p);
    document.addEventListener('mousemove', e => { p.style.left = e.clientX + 'px'; p.style.top = e.clientY + 'px'; });
    document.addEventListener('mousedown', () => p.classList.add('down'));
    document.addEventListener('mouseup', () => p.classList.remove('down'));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add, { once: true }); else add();
});

await page.goto(site, { waitUntil: 'domcontentloaded' });
await page.locator('#app').waitFor({ state: 'visible' });
await page.locator('#tour[role="dialog"]').waitFor({ state: 'visible', timeout: 30000 });
await page.evaluate(async () => { if (document.fonts?.ready) await document.fonts.ready; });
await page.waitForTimeout(900);

const home = async () => {
  if (new URL(page.url()).pathname !== new URL(site).pathname) await page.goto(site, { waitUntil: 'domcontentloaded' });
  await page.locator('#app').waitFor({ state: 'visible' });
};
const clickNavCard = async selector => {
  const link = page.locator(selector).first();
  await link.waitFor({ state: 'visible' });
  await link.evaluate(el => { if (el.target === '_blank') el.target = '_self'; });
  await link.click();
};
const actions = [
  async () => {},
  async () => { await page.locator('#tour [role="tab"][data-t="0"]').click(); },
  async () => { await page.locator('#tour [role="tab"][data-t="1"]').click(); },
  async () => { await page.locator('#tour [role="tab"][data-t="2"]').click(); await page.locator('#tour-end').click(); await page.locator('#tour').waitFor({ state: 'hidden' }); },
  async () => { await page.locator('.vw-tabs').waitFor({ state: 'visible' }); const buttons = page.locator('.vw-tabs .vw-btn'); const labels = await buttons.allInnerTexts(); if (!labels.some(x => x.includes('المسار القصير')) || !labels.some(x => x.includes('القرار'))) throw new Error('Primary reading/navigation buttons missing'); for (let i=0;i<Math.min(await buttons.count(),4);i++){const b=buttons.nth(i);if(await b.isVisible()){const box=await b.boundingBox();if(box)await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.waitForTimeout(120);}} const guided=page.locator('.vw-tabs a[href="reading-12-13.html"]'); console.log('Visible top navigation:', labels.join(' | '), '| section 12/13 visible:', await guided.isVisible()); },
  async () => { const d = page.locator('details.gn-more'); await d.locator('summary').click(); if (!(await d.evaluate(el => el.open))) throw new Error('استكشاف ومراجع did not open'); const names = await d.locator('.gn-card .gn-nm').allInnerTexts(); const required = ['التجارب العالمية','فيديوهات المشروع','مستكشف الوثيقة','سجل بناء المشروع','مكتبة الكتب','ملفات المشروع','مرصد التطوير']; const missing = required.filter(x => !names.some(n => n.includes(x))); if (missing.length) throw new Error(`Missing exploration entries: ${missing.join(', ')}`); console.log('Visible exploration/reference entries:', names.join(' | ')); },
  async () => { await clickNavCard('.gn-card[href="references/"]'); if (!page.url().includes('/references/')) throw new Error('Explorer link did not navigate to references/'); await page.locator('body').waitFor(); await page.waitForTimeout(900); const intro = page.locator('dialog.wq-tour-open[open]'); if (await intro.count()) { const close = intro.locator('button[data-close]'); if (await close.count()) { await close.click(); await intro.waitFor({ state: 'hidden' }); } } console.log('Opened live explorer:', page.url()); },
  async () => { await home(); await page.locator('details.gn-more summary').click(); await clickNavCard('.gn-card[href="development/index.html"]'); if (!page.url().includes('/development/index.html')) throw new Error('Build log did not open'); await page.waitForTimeout(800); console.log('Opened live build log:', page.url()); },
  async () => { await home(); const roads = page.locator('.home-roads:visible'); await roads.scrollIntoViewIfNeeded(); if (await roads.locator('.rm-ln').count() !== 3) throw new Error('Expected three reading routes'); },
  async () => { await page.locator('.home-roads:visible .rm-ln[href="#sec-i41"]').click(); await page.locator('#sec-i41').waitFor({ state: 'visible' }); await page.locator('#pages').waitFor({ state: 'visible' }); },
  async () => { await home(); const map = page.locator('.home-map:visible'); await map.scrollIntoViewIfNeeded(); if (await map.locator('a.rm-st').count() !== 7) throw new Error('Expected seven map stations'); },
  async () => { await page.locator('.home-map:visible a.rm-st[href="#part-1"]').click(); if (!page.url().includes('#part-1')) throw new Error('Map station did not navigate to a document section'); await page.waitForTimeout(450); },
  async () => { await home(); await page.locator('button[data-o="ip"]').click(); await page.waitForTimeout(400); const meta = await page.locator('.vw-meta').innerText(); if (!meta.includes('116')) throw new Error(`Expected 116 pages in-place appendices, got: ${meta}`); console.log('Appendices in place:', meta); },
  async () => { await page.locator('button[data-o="end"]').click(); await page.waitForTimeout(400); const meta = await page.locator('.vw-meta').innerText(); if (!meta.includes('118')) throw new Error(`Expected 118 pages with appendices at end, got: ${meta}`); console.log('Appendices at end:', meta); },
  async () => { await page.goto(new URL('audio-preview/', site).href, { waitUntil: 'domcontentloaded' }); await page.locator('article').nth(0).waitFor({ state: 'visible' }); const headings = await page.locator('article h2').allInnerTexts(); if (!headings.some(x => x.includes('الملحق التنفيذي')) || !headings.some(x => x.includes('سجل بناء المشروع')) || !headings.some(x => x.includes('مستكشف الوثيقة'))) throw new Error('Existing narrated guides are not shown'); console.log('Existing narrated tours:', headings.join(' | ')); },
  async () => { await home(); const ask = page.locator('#tp-ask'); await ask.waitFor({ state: 'visible' }); await ask.click(); await page.locator('#ai').waitFor({ state: 'visible' }); const gate = page.locator('#ai-gate'); const chat = page.locator('#ai-chat'); await page.waitForFunction(() => { const visible = el => { if (!el || el.hidden || !el.getClientRects().length) return false; const s = getComputedStyle(el); return s.display !== 'none' && s.visibility === 'visible'; }; return visible(document.querySelector('#ai-gate')) || visible(document.querySelector('#ai-chat')); }); if (await gate.isVisible()) console.log('Assistant gate opened; no question sent:', (await gate.innerText()).slice(0, 180)); else if (await chat.isVisible()) console.log('Assistant chat interface opened; no question or audio interaction sent.'); else throw new Error('Assistant entry opened without a visible gate or chat interface.'); },
  async () => { const close = page.locator('#ai-close'); if (await close.isVisible()) await close.click(); await home(); await page.locator('.home-hero').scrollIntoViewIfNeeded(); },
  async () => { await page.locator('.home-roads:visible .rm-ln[href="#sec-sp"]').click(); await page.locator('#sec-sp').waitFor({ state: 'visible' }); },
  async () => { await home(); await page.locator('.home-hero').scrollIntoViewIfNeeded(); await page.waitForTimeout(500); }
];

const video = page.video();
const startAt = Date.now();
const timings = [];
for (let i = 0; i < actions.length; i++) {
  await actions[i]();
  await page.waitForTimeout(280);
  const speechStart = (Date.now() - startAt) / 1000;
  const duration = Number(meta.segments[i].duration);
  const end = speechStart + duration;
  timings.push({ index: i, action: Number(((Date.now() - startAt - 280) / 1000).toFixed(3)), speech_start: Number(speechStart.toFixed(3)), end: Number(end.toFixed(3)), duration, text: meta.segments[i].text });
  console.log(`Scene ${i + 1}/19: action ${timings[i].action}s, speech ${speechStart.toFixed(3)}s, duration ${duration}s`);
  await page.waitForTimeout(Math.ceil(duration * 1000) + 320);
}
const finalEnd = timings.at(-1).end + 0.8;
const remainder = finalEnd * 1000 - (Date.now() - startAt);
if (remainder > 0) await page.waitForTimeout(remainder);
await writeFile(join(out, 'document-tour-timing.json'), JSON.stringify({ site, viewport: { width: 1440, height: 900 }, recording_epoch_to_start_seconds: Number(((startAt - recordingEpoch) / 1000).toFixed(3)), duration: Number(finalEnd.toFixed(3)), segments: timings }, null, 2) + '\n');
await context.close();
await browser.close();
const videoPath = join(out, 'document-tour-live.webm');
await rename(await video.path(), videoPath);
console.log(`Saved live interaction recording: ${videoPath}`);
