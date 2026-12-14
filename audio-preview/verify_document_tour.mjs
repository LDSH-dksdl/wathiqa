import { chromium } from 'playwright';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.mp4': 'video/mp4' };
const server = createServer(async (req, res) => {
  try {
    let file = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://localhost').pathname)));
    if (!file.startsWith(root)) throw new Error('path outside checkout');
    let info = await stat(file);
    if (info.isDirectory()) { file = join(file, 'index.html'); info = await stat(file); }
    const type = mime[extname(file)] || 'application/octet-stream';
    const range = req.headers.range;
    if (range && type === 'video/mp4') {
      const m = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (!m) throw new Error('invalid range');
      const start = Number(m[1]);
      const end = Math.min(m[2] ? Number(m[2]) : info.size - 1, info.size - 1);
      res.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${info.size}`, 'content-length': end - start + 1 });
      createReadStream(file, { start, end }).pipe(res);
    } else {
      res.writeHead(200, { 'content-type': type, 'content-length': info.size, 'accept-ranges': 'bytes' });
      createReadStream(file).pipe(res);
    }
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise(resolve => server.listen(8766, '127.0.0.1', resolve));
const html = await readFile(join(root, 'index.html'), 'utf8');
const preview = await readFile(join(root, 'audio-preview/index.html'), 'utf8');
const navigation = await readFile(join(root, 'assets/site/document-nav.js'), 'utf8');
const navigationCss = await readFile(join(root, 'assets/site/document-nav.css'), 'utf8');
if (!html.includes('id="tp-tour"') || !html.includes('id="tour"') || !navigation.includes('audio-preview/document-tour-narrated-preview.mp4') || !navigation.includes('window.openTour=function(){}') || !navigation.includes('legacy.remove()') || !navigationCss.includes('#tour{display:none!important}') || !preview.includes('src="document-tour-narrated-preview.mp4"')) {
  throw new Error('The direct شرح الوثيقة link or preview video source is missing.');
}
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    await page.goto('http://127.0.0.1:8766/', { waitUntil: 'domcontentloaded' });
    await page.locator('#app').waitFor({ state: 'visible' });
    await page.locator('#tour').waitFor({ state: 'detached' });
    const intro = page.locator('#document-tour-auto');
    await intro.waitFor({ state: 'visible' });
    const introVideo = await intro.locator('video source').getAttribute('src');
    if (!introVideo || !introVideo.endsWith('/audio-preview/document-tour-narrated-preview.mp4')) throw new Error('The automatic introduction does not use the narrated document video.');
    if (!await intro.locator('video').evaluate(el => el.controls)) throw new Error('The automatic introduction video has no controls.');
    await intro.locator('.document-tour-auto-skip').click();
    await intro.waitFor({ state: 'hidden' });
    await page.locator('#tp-ask').waitFor({ state: 'visible' });

    const order = page.locator('.vw-reading-order');
    await order.waitFor({ state: 'visible' });
    await page.locator('#cover').waitFor({ state: 'visible' });
    const orderLabels = await order.locator('button').allInnerTexts();
    if (!orderLabels.some(x => x.includes('في أماكنها')) || !orderLabels.some(x => x.includes('في آخر الوثيقة'))) throw new Error('Appendix placement choices are missing.');
    if (await page.evaluate(() => window.scrollY) > 5) throw new Error('The page moved beyond the front page.');

    await page.locator('#tp-ask').click();
    await page.locator('#ai.on').waitFor({ state: 'visible' });
    const gate = page.locator('#ai-gate');
    const chat = page.locator('#ai-chat');
    await page.waitForFunction(() => {
      const visible = el => el && !el.hidden && el.getClientRects().length > 0 && getComputedStyle(el).display !== 'none';
      return visible(document.querySelector('#ai-gate')) || visible(document.querySelector('#ai-chat'));
    });
    if (await page.locator('#ai .ai-m.ai-u').count() || (await page.locator('#ai-q').inputValue()).trim()) throw new Error('The assistant opened with a sent user message or a filled question.');
    if (!await gate.isVisible() && !await chat.isVisible()) throw new Error('The assistant entry did not reveal its available state.');
    await page.locator('#ai-close').click();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 2) throw new Error(`Horizontal overflow at ${viewport.width}px: ${overflow}px`);

    const openDirectVideo = async () => {
      const skipIntro = page.locator('#document-tour-auto .document-tour-auto-skip');
      if (await skipIntro.isVisible()) await skipIntro.click();
      await page.locator('#ai-tbtn').click();
      const entry = page.locator('#tp-tour');
      await entry.waitFor({ state: 'visible' });
      if (await entry.evaluate(el => el.tagName) !== 'BUTTON') throw new Error('The original شرح الوثيقة button was replaced.');
      const navigation = page.waitForNavigation({ waitUntil: 'domcontentloaded' });
      const response = await Promise.all([navigation, entry.click()]).then(rows => rows[0]);
      if (!page.url().endsWith('/audio-preview/document-tour-narrated-preview.mp4')) throw new Error(`The guide opened an intermediate page: ${page.url()}`);
      if (!response || !String(response.headers()['content-type'] || '').includes('video/mp4')) throw new Error('شرح الوثيقة did not open the MP4 directly.');
    };
    await openDirectVideo();
    await page.goBack({ waitUntil: 'domcontentloaded' });
    await page.locator('#app').waitFor({ state: 'visible' });
    await page.locator('#tour').waitFor({ state: 'detached' });
    await openDirectVideo();
    console.log(`PASS ${viewport.width}x${viewport.height}: old guide removed, direct video entry reopens, annex choices and true assistant entry verified.`);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
