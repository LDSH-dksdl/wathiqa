import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const pageUrl = pathToFileURL(join(new URL('.', import.meta.url).pathname, 'index.html')).href;
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(pageUrl, { waitUntil: 'domcontentloaded' });
const card = page.locator('#experiments-guide');
await card.waitFor({ state: 'visible' });
const video = card.locator('video');
const source = await video.locator('source').getAttribute('src');
if (source !== 'experiments-guide-narrated-preview.mp4') throw new Error(`Unexpected preview media path: ${source}`);
if (!(await video.evaluate(el => el.controls && el.playsInline))) throw new Error('Video controls or inline mobile playback are missing.');
for (const width of [1440, 390]) {
  await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
  const box = await video.boundingBox();
  if (!box || box.width > width + 1 || box.width < 250) throw new Error(`Preview video does not fit the ${width}px viewport: ${JSON.stringify(box)}`);
  if (!(await card.locator('h2').isVisible())) throw new Error(`Preview title is hidden at ${width}px.`);
  console.log(`preview layout ${width}px: video ${Math.round(box.width)}x${Math.round(box.height)}`);
}
await browser.close();
