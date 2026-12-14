import { chromium } from 'playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('.', import.meta.url).pathname;
const out = join(root, 'generated-experiments-guide');
await mkdir(out, { recursive: true });
const site = 'https://ldsh-dksdl.github.io/wathiqa/map.html';
const timing = JSON.parse(await readFile(join(out, 'experiments-guide-timing.json'), 'utf8'));
if (timing.segments.length !== 50) throw new Error(`Narration cue count changed: ${timing.segments.length}`);

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
  recordVideo: { dir: out, size: { width: 1440, height: 900 } },
});
const pageBorn = Date.now();
const page = await context.newPage();
page.setDefaultTimeout(20000);
const pageErrors = [];
const consoleErrors = [];
page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
page.on('pageerror', error => pageErrors.push(error.message));

await page.addInitScript(() => {
  const add = () => {
    if (document.getElementById('recorded-guide-pointer')) return;
    const style = document.createElement('style');
    style.textContent = '#recorded-guide-pointer{position:fixed;left:0;top:0;width:22px;height:22px;border:3px solid #ef4444;border-radius:50%;background:#ffffff80;box-shadow:0 0 0 2px #fff,0 2px 8px #0008;z-index:2147483647;pointer-events:none;transform:translate(-50%,-50%);transition:transform .06s linear}#recorded-guide-pointer.down{transform:translate(-50%,-50%) scale(.75);background:#ef444488}';
    document.head.append(style);
    const pointer = document.createElement('div'); pointer.id = 'recorded-guide-pointer'; document.body.append(pointer);
    document.addEventListener('mousemove', event => { pointer.style.left = event.clientX + 'px'; pointer.style.top = event.clientY + 'px'; });
    document.addEventListener('mousedown', () => pointer.classList.add('down'));
    document.addEventListener('mouseup', () => pointer.classList.remove('down'));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add, { once: true }); else add();
});

await page.goto(site, { waitUntil: 'domcontentloaded' });
await page.locator('#map').waitFor({ state: 'visible' });
await page.locator('#welcome').waitFor({ state: 'visible' });
if (await page.locator('#snd').getAttribute('aria-pressed') === 'true') await page.locator('#snd').click();
await page.locator('#wskip').click();
await page.locator('#welcome').waitFor({ state: 'hidden' });
await page.evaluate(async () => { if (document.fonts?.ready) await document.fonts.ready; });
await page.waitForTimeout(600);

const hover = async selector => {
  const target = page.locator(selector).first();
  await target.waitFor({ state: 'visible' });
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error(`No visible target box for ${selector}`);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
};
const click = async selector => {
  const target = page.locator(selector).first();
  await target.waitFor({ state: 'visible' });
  await target.scrollIntoViewIfNeeded();
  await target.click();
};
const step = async index => {
  const select = page.locator('#samia-step');
  await select.waitFor({ state: 'visible' });
  await select.selectOption(String(index));
};
const next = async () => {
  const button = page.locator('#next');
  if (!(await button.isDisabled())) await button.click();
};

async function perform(name) {
  switch (name) {
    case 'overview': await hover('#cap'); await hover('#map'); break;
    case 'overview-result': await hover('#fabric'); await hover('#mv'); break;
    case 'welcome-open':
      if (!(await page.locator('#welcome').isVisible())) await click('#helpbtn');
      await click('#welcome [data-t="1"]'); break;
    case 'welcome-data': await hover('#welcome .wdef'); break;
    case 'welcome-controls': await hover('#welcome .wsteps'); break;
    case 'intro2-g1': await click('#welcome [data-t="2"]'); await click('#welcome [data-j="g1"]'); break;
    case 'intro2-g2': await click('#welcome [data-j="g2"]'); break;
    case 'intro2-g3': await click('#welcome [data-j="g3"]'); break;
    case 'intro2-g4': await click('#welcome [data-j="g4"]'); break;
    case 'intro2-g5': await click('#welcome [data-j="g5"]'); break;
    case 'intro3-g0': await click('#welcome [data-t="3"]'); await hover('#welcome .wsb[data-go="0"]'); break;
    case 'intro3-g4': await hover('#welcome .wsb[data-go="4"]'); break;
    case 'intro3-g8': await hover('#welcome .wsb[data-go="8"]'); break;
    case 'start-map':
      await click('#welcome [data-t="1"]');
      await click('#wskip');
      await page.locator('#welcome').waitFor({ state: 'hidden' });
      break;
    case 'start-next': await next(); break;
    case 'start-tools': await hover('#stepper'); await hover('#rungs'); await hover('#dots'); break;
    case 'start-guide': await click('#gq'); await hover('#gdef'); break;
    case 'rung-1': case 'rung-2': case 'rung-3': case 'rung-4': case 'rung-5': case 'rung-6':
    case 'rung-7': case 'rung-8': case 'rung-9': case 'rung-10': case 'rung-11': case 'rung-12':
      await click(`#rungs button[data-n="${name.slice(5)}"]`); break;
    case 'next': await next(); break;
    case 'information-threads': await hover('#legend'); await hover('#fabric'); break;
    case 'rules-network': await hover('#map'); await hover('#mv'); break;
    case 'self-field': await hover('#ring'); await hover('#fabric'); break;
    case 'purpose-network': await hover('#map'); break;
    case 'purpose-ring': await hover('#ring'); break;
    case 'remains-open': await step(5); await click('#lab [data-sub="0"]'); break;
    case 'remains-sub-0': await click('#lab [data-sub="0"]'); break;
    case 'remains-sub-1': await click('#lab [data-sub="1"]'); break;
    case 'remains-sub-2': await click('#lab [data-sub="2"]'); break;
    case 'remains-sub-3': await click('#lab [data-sub="3"]'); break;
    case 'remains-field': await hover('#map'); await hover('#ring'); break;
    case 'remains-result': await hover('#mv'); await hover('#fabric'); break;
    case 'speed-summary': await hover('#rungs'); await hover('#mv'); break;
    case 'transfer-open': await step(7); break;
    case 'summary-open': await step(8); break;
    case 'summary-ring': await hover('#ring'); break;
    case 'summary-final': await hover('#ring'); await hover('#fabric'); break;
    default: throw new Error(`Unknown screen action: ${name}`);
  }
}

function plan(cue) {
  const p = cue.paragraph;
  const one = (action, at = 0) => [{ action, at }];
  switch (cue.chapter) {
    case 'opening': return one(p === 0 ? 'overview' : 'overview-result');
    case 'intro1': return one(['welcome-open', 'welcome-data', 'welcome-controls'][p]);
    case 'intro2': return one(['intro2-g1', 'intro2-g2', 'intro2-g3', 'intro2-g4', 'intro2-g3', 'intro2-g5'][p]);
    case 'intro3': return one(['intro3-g0', 'intro3-g4', 'intro3-g8'][p]);
    case 'beginning': return one(['start-map', 'start-next', 'start-tools', 'start-guide'][p]);
    case 'information': return one(['rung-6', 'next', 'information-threads'][p]);
    case 'rules': return one(['rung-5', 'next', 'rules-network'][p]);
    case 'self_organization': return one(['rung-4', 'next', 'self-field'][p]);
    case 'purpose':
      if (p === 0) return [{ action: 'rung-3', at: 0 }, { action: 'next', at: 0.55 }];
      if (p === 1) return [{ action: 'rung-2', at: 0 }, { action: 'next', at: 0.55 }];
      return [{ action: 'rung-1', at: 0 }, { action: 'purpose-ring', at: 0.65 }];
    case 'what_remains':
      if (p === 0) return [{ action: 'remains-open', at: 0 }, { action: 'next', at: 0.58 }];
      if (p === 1) return [{ action: 'next', at: 0 }, { action: 'next', at: 0.53 }, { action: 'next', at: 0.82 }];
      if (p === 2) return [{ action: 'remains-sub-1', at: 0 }, { action: 'next', at: 0.68 }];
      if (p === 3) return [{ action: 'remains-sub-2', at: 0 }, { action: 'next', at: 0.68 }];
      if (p === 4) return one('remains-sub-3');
      if (p === 5) return one('remains-field');
      return one('remains-result');
    case 'speed':
      if (p === 4) return [{ action: 'rung-8', at: 0 }, { action: 'rung-7', at: 0.55 }];
      return one(['rung-12', 'rung-11', 'rung-10', 'rung-9', null, 'speed-summary'][p]);
    case 'transfer':
      if (p === 0) return one('transfer-open');
      if (p === 1) return [{ action: 'next', at: 0 }, { action: 'next', at: 0.57 }];
      return one('next');
    case 'summary':
      if (p === 0) return [{ action: 'summary-open', at: 0 }, { action: 'next', at: 0.56 }];
      if (p === 1) return one('next');
      if (p === 2) return one('next');
      return one('summary-final');
    default: throw new Error(`Unknown narration chapter: ${cue.chapter}`);
  }
}

const timelineEpoch = Date.now();
const recordingOffset = (timelineEpoch - pageBorn) / 1000;
await writeFile(join(out, 'experiments-guide-recording-offset.json'), JSON.stringify({ seconds: recordingOffset }, null, 2) + '\n');
for (const cue of timing.segments) {
  for (const event of plan(cue)) {
    const seconds = event.at === 0 ? cue.action : cue.start + cue.duration * event.at;
    const deadline = timelineEpoch + seconds * 1000;
    const delay = deadline - Date.now();
    if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
    await perform(event.action);
  }
}
const finalDeadline = timelineEpoch + timing.duration * 1000 + 1200;
if (finalDeadline > Date.now()) await new Promise(resolve => setTimeout(resolve, finalDeadline - Date.now()));

const video = page.video();
await context.close();
await video.saveAs(join(out, 'experiments-guide-recording.webm'));
await browser.close();
await writeFile(join(out, 'experiments-guide-page-errors.json'), JSON.stringify({ pageErrors, consoleErrors }, null, 2) + '\n');
if (pageErrors.length) throw new Error(`The live guide produced browser errors: ${pageErrors.slice(0, 5).join(' | ')}`);
console.log(`Recorded official interactive guide (${timing.duration.toFixed(1)}s narration) from ${site}`);
