import { chromium } from 'playwright';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.mp4': 'video/mp4', '.wav': 'audio/wav' };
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
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
try {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    await page.goto('http://127.0.0.1:8766/', { waitUntil: 'domcontentloaded' });
    await page.locator('#app').waitFor({ state: 'visible' });
    const tour = page.locator('#tour');
    if (await tour.isVisible()) await page.locator('#tour-end').click();
    const tools = page.locator('#ai-tbtn');
    if (await tools.isVisible()) await tools.click();
    await page.locator('#tp-tour').click();
    await tour.waitFor({ state: 'visible' });
    await page.locator('#tour [role="tab"][data-t="1"]').click();
    const link = page.locator('#tour-body a[href="audio-preview/#document-tour"]');
    await link.waitFor({ state: 'visible' });
    await link.click();
    await page.waitForURL('**/audio-preview/#document-tour');
    const card = page.locator('#document-tour');
    await card.waitFor({ state: 'visible' });
    const video = card.locator('video');
    const source = await video.locator('source').getAttribute('src');
    if (source !== 'document-tour-narrated-preview.mp4') throw new Error(`Unexpected preview source: ${source}`);
    await video.evaluate(el => { el.preload = 'metadata'; el.load(); });
    await page.waitForFunction(() => document.querySelector('#document-tour video')?.readyState >= 1, null, { timeout: 30000 });
    const duration = await video.evaluate(el => el.duration);
    if (!Number.isFinite(duration) || duration < 10) throw new Error(`Invalid video metadata: ${duration}`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overflow > 2) throw new Error(`Horizontal overflow at ${viewport.width}px: ${overflow}px`);
    console.log(`PASS ${viewport.width}x${viewport.height}: existing tour entry opens the ${duration.toFixed(1)}s preview; no horizontal overflow.`);
    await page.close();
  }
} finally {
  await browser.close();
  server.close();
}
