import { chromium } from 'playwright';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const out = join(root, 'audio-preview/generated');
const site = 'https://ldsh-dksdl.github.io/wathiqa/';
const homePath = new URL(site).pathname;
const meta = JSON.parse(await readFile(join(out, 'document-segments.json'), 'utf8'));
const narration = JSON.parse(await readFile(join(root, 'audio-preview/document-tour-narration.json'), 'utf8'));
if (meta.segments.length !== narration.tour.segments.length || meta.segments.length !== 5) {
  throw new Error(`Narration segment mismatch: ${meta.segments.length}`);
}

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, recordVideo: { dir: out, size: { width: 1440, height: 900 } } });
const recordingEpoch = Date.now();
const page = await context.newPage();
page.setDefaultTimeout(20000);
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
await page.waitForTimeout(500);

const assertHome = () => {
  if (new URL(page.url()).pathname !== homePath) throw new Error(`Tour left the document home page: ${page.url()}`);
};
const hover = async locator => {
  const target = page.locator(locator).first();
  await target.waitFor({ state: 'visible' });
  const box = await target.boundingBox();
  if (!box) throw new Error(`No visible target box: ${locator}`);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
};

const actions = [
  async () => {
    assertHome();
    if (!(await page.locator('#tour').isVisible())) throw new Error('The existing document guide did not open on the home page.');
    const first = page.locator('#tour [role="tab"][data-t="0"]');
    if (await first.getAttribute('aria-selected') !== 'true') throw new Error('The existing guide did not start on its first page.');
    await page.locator('#tour-end').click();
    await page.locator('#tour').waitFor({ state: 'hidden' });
    await page.locator('#ai-tbtn').click();
    await page.locator('#dt-panel').waitFor({ state: 'visible' });
    const labels = await page.locator('#dt-panel .dt-l').allInnerTexts();
    if (!labels.some(x => x.includes('شرح الوثيقة')) || !labels.some(x => x.includes('أرسل فكرة'))) throw new Error(`Document tools are incomplete: ${labels.join(' | ')}`);
    await hover('#tp-tour');
  },
  async () => {
    assertHome();
    await page.locator('#tp-tour').click();
    await page.locator('#tour').waitFor({ state: 'visible' });
    if (await page.locator('#tour [role="tab"][data-t="0"]').getAttribute('aria-selected') !== 'true') throw new Error('The guide was advanced beyond its first page.');
    if (!(await page.locator('#tour-dots').innerText()).includes('1 / 3')) throw new Error('The recording must stay on the first guide page.');
  },
  async () => {
    assertHome();
    await page.locator('#tour-end').click();
    await page.locator('#tour').waitFor({ state: 'hidden' });
    const routes = ['.vw-tabs button[data-m="full"]', '.vw-tabs button[data-m="short"]', '.vw-tabs a[href="./annex/"]', '.vw-tabs button[data-m="decision"]'];
    for (const selector of routes) await hover(selector);
    const labels = await page.locator('.vw-tabs .vw-btn').allInnerTexts();
    if (!labels.some(x => x.includes('الملحق التنفيذي')) || !labels.some(x => x.includes('المسار القصير'))) throw new Error(`Reading routes are incomplete: ${labels.join(' | ')}`);
  },
  async () => {
    assertHome();
    const more = page.locator('details.gn-more');
    await more.locator('summary').click();
    if (!(await more.evaluate(el => el.open))) throw new Error('استكشاف ومراجع did not open.');
    const names = await more.locator('.gn-card .gn-nm').allInnerTexts();
    const required = ['مستكشف الوثيقة', 'سجل بناء المشروع', 'مكتبة الكتب', 'مرصد التطوير'];
    const missing = required.filter(x => !names.some(n => n.includes(x)));
    if (missing.length) throw new Error(`Exploration/reference entries missing: ${missing.join(', ')}`);
    await hover('.gn-card .gn-nm');
    await hover('.gn-card[href="references/"]');
    assertHome();
    console.log('Exploration entries shown without following links:', names.join(' | '));
  },
  async () => {
    assertHome();
    const more = page.locator('details.gn-more');
    if (await more.evaluate(el => el.open)) await more.locator('summary').click();
    await page.locator('#ai-tbtn').click();
    await page.locator('#dt-panel').waitFor({ state: 'visible' });
    await hover('#ai-fbtn');
    await page.locator('#ai-fab').waitFor({ state: 'visible' });
    await hover('#ai-fab');
    if (await page.locator('#ai').evaluate(el => el.classList.contains('on'))) throw new Error('Assistant opened during this overview.');
    assertHome();
  }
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
  console.log(`Scene ${i + 1}/5: action ${timings[i].action}s, speech ${speechStart.toFixed(3)}s, duration ${duration}s`);
  await page.waitForTimeout(Math.ceil(duration * 1000) + 320);
}
const finalEnd = timings.at(-1).end + 0.7;
if (finalEnd > 54.5) throw new Error(`Narration and synchronized interactions exceed the 55-second limit: ${finalEnd.toFixed(2)}s`);
const remainder = finalEnd * 1000 - (Date.now() - startAt);
if (remainder > 0) await page.waitForTimeout(remainder);
assertHome();
await writeFile(join(out, 'document-tour-timing.json'), JSON.stringify({ site, scope: 'home-only; no document-page navigation', viewport: { width: 1440, height: 900 }, recording_epoch_to_start_seconds: Number(((startAt - recordingEpoch) / 1000).toFixed(3)), duration: Number(finalEnd.toFixed(3)), segments: timings }, null, 2) + '\n');
await context.close();
await browser.close();
const videoPath = join(out, 'document-tour-live.webm');
await rename(await video.path(), videoPath);
console.log(`Saved home-only live interaction recording: ${videoPath} (${finalEnd.toFixed(2)}s maximum).`);
