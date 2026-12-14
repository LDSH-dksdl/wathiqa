import { chromium } from 'playwright';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  try {
    let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://localhost').pathname)));
    if (!file.startsWith(root)) throw new Error('path outside checkout');
    let info = await stat(file);
    if (info.isDirectory()) { file = join(file, 'index.html'); info = await stat(file); }
    res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream', 'content-length': info.size });
    createReadStream(file).pipe(res);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise(resolve => server.listen(8766, '127.0.0.1', resolve));
const html = await readFile(join(root, 'index.html'), 'utf8');
const preview = await readFile(join(root, 'audio-preview/index.html'), 'utf8');
if (!html.includes('audio-preview/#document-tour') || !preview.includes('src="document-tour-narrated-preview.mp4"')) {
  throw new Error('The existing guide entry or narrated preview source is missing.');
}
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    await page.goto('http://127.0.0.1:8766/', { waitUntil: 'domcontentloaded' });
    await page.locator('#app').waitFor({ state: 'visible' });
    await page.locator('#tour').waitFor({ state: 'visible' });
    if (await page.locator('#tour [role="tab"][data-t="0"]').getAttribute('aria-selected') !== 'true') throw new Error('The guide must open on its first page.');
    await page.locator('#tour-end').click();
    await page.locator('#ai-tbtn').click();
    await page.locator('#dt-panel').waitFor({ state: 'visible' });
    await page.locator('#tp-tour').click();
    await page.locator('#tour').waitFor({ state: 'visible' });
    if (await page.locator('#tour-dots').innerText() !== '1 / 3') throw new Error('The guide opened beyond page one.');
    await page.locator('#tour-end').click();
    await page.locator('.vw-tabs button[data-m="short"]').waitFor({ state: 'visible' });
    const more = page.locator('details.gn-more');
    await more.locator('summary').click();
    const names = await more.locator('.gn-card .gn-nm').allInnerTexts();
    if (!names.some(x => x.includes('مستكشف الوثيقة')) || !names.some(x => x.includes('سجل بناء المشروع'))) throw new Error('Exploration entries are missing.');
    await more.locator('summary').click();
    await page.locator('#ai-fab').waitFor({ state: 'visible' });
    if (new URL(page.url()).pathname !== '/') throw new Error(`The homepage walkthrough navigated away: ${page.url()}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 2) throw new Error(`Horizontal overflow at ${viewport.width}px: ${overflow}px`);
    console.log(`PASS ${viewport.width}x${viewport.height}: home-only tour entry, first guide page, routes, references and assistant button.`);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
