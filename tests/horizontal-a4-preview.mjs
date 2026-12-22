import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const output = path.resolve('artifacts/horizontal-preview');
await fs.mkdir(output, { recursive: true });
const result = { checks: [], screenshots: [], startedAt: new Date().toISOString() };
let browser;
const check = (name, value) => result.checks.push({ name, ...value });
try {
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:8765/#full', { waitUntil: 'domcontentloaded' });
  await page.locator('#document-tour-auto .document-tour-auto-skip').first().click();
  await page.waitForFunction(() => document.querySelectorAll('#pages > .page').length > 100, null, { timeout: 30000 });
  await page.waitForFunction(() => document.querySelector('.vw-meta')?.textContent.includes('الوثيقة كاملة'), null, { timeout: 30000 });
  await page.evaluate(() => document.querySelectorAll('#pages > .page').forEach(p => { p.style.contentVisibility = 'visible'; }));

  const full = await page.evaluate(() => {
    const pages = [...document.querySelectorAll('#pages > .page')];
    const sections = [...new Set(pages.map(p => p.dataset.sec).filter(Boolean))];
    const mainSections = sections.filter(id => /^sec-(?:[1-9]|1\d|20|21)$/.test(id)).sort((a, b) => Number(a.slice(4)) - Number(b.slice(4)));
    const first = pages[0];
    const rect = first.getBoundingClientRect();
    return { pageCount: pages.length, sections, mainSections, orientation: document.querySelector('#pages').dataset.orientation,
      ratio: rect.width / rect.height, pressed: document.querySelector('[data-orientation="portrait"]').getAttribute('aria-pressed') };
  });
  assert.equal(full.pageCount, 134, `Expected all 134 document pages; got ${full.pageCount}`);
  assert.equal(full.mainSections.length, 21, `Expected sections 1–21; got ${full.mainSections.join(', ')}`);
  assert.equal(full.orientation, 'portrait');
  assert.equal(full.pressed, 'true');
  assert.ok(Math.abs(full.ratio - 210 / 297) < 0.015, `Portrait A4 ratio was ${full.ratio}`);
  check('all document pages and 21 sections load in portrait A4', { status: 'passed', ...full });

  await page.locator('#pages > .page[data-sec="sec-12"]').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  const target = await page.evaluate(() => {
    const pages = [...document.querySelectorAll('#pages > .page')];
    const index = pages.findIndex(p => p.dataset.sec === 'sec-12');
    if (index < 0) throw new Error('section 12 is absent from the full document');
    const sheet = pages[index];
    sheet.querySelector(':scope > .pc .blk')?.scrollIntoView({ block: 'center', behavior: 'instant' });
    const hit = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    const visiblePage = hit?.closest('#pages > .page');
    if (visiblePage?.dataset.sec !== 'sec-12') throw new Error('section 12 failed to reach the viewport');
    const anchor = hit && sheet.contains(hit) ? hit.closest('.p, .blk, [id]') || sheet : sheet;
    window.__horizontalPreviewAnchor = { sheet, anchor, index, key: anchor.closest('[data-reading-key]')?.dataset.readingKey, top: anchor.getBoundingClientRect().top };
    return { index, section: sheet.dataset.sec };
  });
  await page.waitForTimeout(120);
  const portraitPath = path.join(output, 'portrait-section-12.png');
  await page.screenshot({ path: portraitPath });
  result.screenshots.push(portraitPath);

  await page.locator('button[data-orientation="landscape"]').click();
  await page.waitForFunction(() => document.querySelector('#pages').dataset.orientation === 'landscape' && document.querySelector('[data-orientation="landscape"]').getAttribute('aria-pressed') === 'true');
  await page.waitForTimeout(120);
  const landscape = await page.evaluate(() => {
    const { sheet, anchor, top, key, index: targetIndex } = window.__horizontalPreviewAnchor;
    const pages = [...document.querySelectorAll('#pages > .page')];
    const overflows = [...document.querySelectorAll('#pages > .page .pc')].filter(el => {
      const style = getComputedStyle(el);
      return (style.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 3) || (style.overflowY !== 'visible' && el.scrollHeight > el.clientHeight + 3);
    }).map(el => ({ section: el.closest('.page')?.dataset.sec, id: el.closest('.page')?.id, sourceIndex: el.closest('.page')?.dataset.sourceIndex, childCount: el.children.length, blockTop: el.lastElementChild?.getBoundingClientRect().top - el.getBoundingClientRect().top, blockHeight: el.lastElementChild?.getBoundingClientRect().height, block: el.lastElementChild?.className, blockChildren: [...(el.lastElementChild?.children || [])].map(c => [c.tagName, c.className, c.querySelectorAll('tr').length]), children: [...el.children].map(c => [c.className, Math.round(c.offsetTop), Math.round(c.offsetHeight), Math.round(c.scrollHeight)]), pageZoom: getComputedStyle(el.closest('.page')).zoom, scrollWidth: el.scrollWidth, clientWidth: el.clientWidth, scrollHeight: el.scrollHeight, clientHeight: el.clientHeight }));
    const rect = pages[0].getBoundingClientRect();
    const wrongSize = pages.filter(p => !p.hidden && Math.abs(p.getBoundingClientRect().width / p.getBoundingClientRect().height - 297 / 210) >= 0.015).map(p => p.dataset.sec || p.id);
    const anchorRect = (key && document.querySelector('[data-reading-key=\"' + key + '\"]') || pages.find(p => p.dataset.sourceIndex === String(targetIndex))).getBoundingClientRect();
    return { pageCount: pages.length, section12Source: Number(pages.find(p => p.dataset.sourceIndex === String(targetIndex))?.dataset.sourceIndex), section12Top: sheet.getBoundingClientRect().top,
      anchorShift: anchorRect.top - top, orientation: document.querySelector('#pages').dataset.orientation,
      ratio: rect.width / rect.height, overflows, wrongSize };
  });
  const landscapePath = path.join(output, 'landscape-section-12.png');
  await page.screenshot({ path: landscapePath });
  result.screenshots.push(landscapePath);
  assert.ok(landscape.pageCount >= full.pageCount, 'A4 pagination lost document pages');
  assert.equal(landscape.section12Source, target.index, 'Toggling moved the reader to a different section 12 page');
  assert.equal(landscape.orientation, 'landscape');
  assert.ok(Math.abs(landscape.ratio - 297 / 210) < 0.015, `Landscape A4 ratio was ${landscape.ratio}`);
  check('landscape layout diagnostics', landscape);
  assert.deepEqual(landscape.overflows, [], `Landscape pages contain clipped content: ${JSON.stringify(landscape.overflows.slice(0, 12))}`);
  assert.deepEqual(landscape.wrongSize, [], 'Every visible sheet must use landscape A4 dimensions');
  assert.ok(Math.abs(landscape.anchorShift) < 16, `Reading position moved vertically by ${landscape.anchorShift}px`);
  assert.equal(await page.locator('.vw-tabs [data-m="full"]').getAttribute('aria-current'), 'true', 'The document scope changed during orientation toggle');
  check('landscape dimensions, full scope, reading anchor and unclipped layout', { status: 'passed', ...landscape });

  await page.evaluate(() => document.querySelector('[data-z="+"]').click());
  const landscapeZoom = await page.evaluate(() => {
    const stage = document.querySelector('.vw-stage');
    const style = getComputedStyle(stage);
    const available = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const base = Math.min(1.35, Math.max(0.3, available / 1123));
    return parseFloat(document.querySelector('#pages').style.getPropertyValue('--z')) / base;
  });
  await page.emulateMedia({ media: 'print' });
  const printRatio = await page.locator('#pages > .page').first().evaluate(el => {
    const r = el.getBoundingClientRect(); return r.width / r.height;
  });
  await page.emulateMedia({ media: 'screen' });
  assert.ok(Math.abs(printRatio - 210 / 297) < 0.015, `Landscape toggle changed print page orientation: ${printRatio}`);
  check('zoom control and portrait print layout remain available', { status: 'passed', landscapeZoom, printRatio });

  // A larger viewport captures the entire sheet at the user's preserved zoom.
  await page.setViewportSize({ width: 2200, height: 1800 });
  await page.waitForTimeout(300);
  for (const [label, selector] of [
    ['cover', '#pages > .page.cover'],
    ['idea', '#pages > .page[data-sec="sec-i41"]'],
    ['contents', '#pages > .page[data-sec="sec-toc"]'],
    ['scientific', '#pages > .page[data-sec="sec-1"]'],
    ['table', '#pages > .page[data-sec="sec-12"]:has(table)']
  ]) {
    const sheet = page.locator(selector).first();
    assert.ok(await sheet.count(), `Missing comparison page: ${label}`);
    await sheet.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }));
    await page.waitForTimeout(120);
    const bounds = await sheet.boundingBox();
    assert.ok(bounds && bounds.x >= -2 && bounds.y >= -2 && bounds.x + bounds.width <= 2202 && bounds.y + bounds.height <= 1802, `Comparison sheet does not fit viewport: ${label} ${JSON.stringify(bounds)}`);
    const file = path.join(output, `landscape-${label}.png`);
    await sheet.screenshot({ path: file, timeout: 30000 });
    result.screenshots.push(file);
  }
  check('cover, idea, contents, scientific page and table screenshots', { status: 'passed', count: 5, captureViewport: [2200, 1800] });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.waitForTimeout(300);

  await page.locator('#wq-kb-fab').click();
  await page.locator('#wq-kb-scope-select').selectOption('all');
  const marker = page.locator('#pages > .page:not([hidden]) .sentence-source-mark[data-cite-ids]').first();
  assert.ok(await marker.count(), 'No linked source marker appears in the document');
  await marker.click();
  await page.waitForFunction(() => !!document.querySelector('#wq-kb-results .wq-kb-card.is-cited'));
  assert.equal(await page.locator('#wq-kb-scope-select').inputValue(), 'all', 'Opening a source changed the full-document library scope');
  const selectedCard = page.locator('#wq-kb-results .wq-kb-card.is-cited').first();
  await selectedCard.locator('.wq-kb-citation-location').click();
  await page.waitForFunction(() => !!document.querySelector('#pages .sentence-source-mark.is-material-selected'));
  await page.locator('#wq-kb-panel').waitFor({ state: 'hidden' });
  await page.waitForFunction(() => {
    const mark = document.querySelector('#pages .sentence-source-mark.is-material-selected');
    const rect = mark?.getBoundingClientRect();
    return !!rect && rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight;
  });
  check('source marker, selected library card and reverse text link', { status: 'passed', scope: 'all', panelClosed: true, targetInViewport: true });

  await page.locator('.vw-reading-order [data-o="ip"]').click();
  await page.waitForFunction(() => document.querySelector('.vw-reading-order [data-o="ip"]').getAttribute('aria-pressed') === 'true');
  await page.waitForTimeout(300);
  const inplace = await page.evaluate(() => {
    const pages = [...document.querySelectorAll('#pages > .page')];
    pages.forEach(p => { p.style.contentVisibility = 'visible'; });
    return { count: pages.length,
      clipped: pages.filter(p => { const c = p.querySelector(':scope > .pc'); return c && !p.hidden && (c.scrollHeight > c.clientHeight + 3 || c.scrollWidth > c.clientWidth + 3); }).map(p => { const c = p.querySelector(':scope > .pc'); return { section:p.dataset.sec, sourceIndex:p.dataset.sourceIndex, scroll:[c.scrollWidth,c.scrollHeight], client:[c.clientWidth,c.clientHeight], overflow:[getComputedStyle(c).overflowX,getComputedStyle(c).overflowY], blocks:[...c.children].map(b=>({class:b.className, height:b.offsetHeight, children:[...b.children].map(w=>({class:w.className, height:w.offsetHeight, children:[...w.children].map(k=>[k.className,k.offsetHeight])}))})) }; }),
      mapPages: pages.filter(p=>p.dataset.sec==='part-2').map(p=>({source:p.dataset.sourceIndex, steps:p.querySelectorAll('.pt-step').length, width:p.querySelector('.pmap.pt')?.offsetWidth})),
      wrongSize: pages.filter(p => !p.hidden && Math.abs(p.getBoundingClientRect().width / p.getBoundingClientRect().height - 297 / 210) > .015).map(p => p.dataset.sec),
      orientation: document.querySelector('#pages').dataset.orientation,
      sectionCount: new Set(pages.map(p => p.dataset.sec).filter(s => /^sec-(?:[1-9]|1\d|20|21)$/.test(s))).size };
  });
  check('in-place appendix order diagnostics', inplace);
  assert.equal(inplace.orientation, 'landscape');
  assert.equal(inplace.sectionCount, 21);
  assert.deepEqual(inplace.clipped, []);
  assert.deepEqual(inplace.wrongSize, []);
  check('in-place appendix order retains all 21 sections without clipping', { status: 'passed', ...inplace });
  assert.equal(inplace.mapPages.reduce((n,p)=>n+p.steps,0), 7, 'Part 2 map lost a step');
  await page.setViewportSize({width:2200,height:1800});
  await page.waitForTimeout(300);
  const mapSheets = page.locator('#pages > .page[data-sec="part-2"]');
  for(let i=0;i<await mapSheets.count();i++){
    const sheet=mapSheets.nth(i);
    await sheet.evaluate(el=>el.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
    const file=path.join(output,`landscape-part-2-inplace-${i+1}.png`);
    await sheet.screenshot({path:file,timeout:30000});
    result.screenshots.push(file);
  }
  await page.setViewportSize({width:1440,height:1000});
  await page.waitForTimeout(300);
  const inplacePath = path.join(output, 'landscape-inplace-appendices.png');
  await page.locator('#pages > .page[data-sec="sec-12"]').first().scrollIntoViewIfNeeded();
  await page.screenshot({path: inplacePath});
  result.screenshots.push(inplacePath);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  const mobileLandscape = await page.evaluate(() => ({
    orientation: document.querySelector('#pages').dataset.orientation,
    toolbarOverflow: document.querySelector('.vw-bar').scrollWidth - document.querySelector('.vw-bar').clientWidth,
    buttonsVisible: [...document.querySelectorAll('.vw-orientation button')].every(b => b.getBoundingClientRect().width > 0)
  }));
  assert.equal(mobileLandscape.orientation, 'landscape');
  assert.equal(mobileLandscape.buttonsVisible, true);
  assert.ok(mobileLandscape.toolbarOverflow < 4);
  check('landscape toggle and toolbar remain usable on phone', { status: 'passed', ...mobileLandscape });
  const mobilePath = path.join(output, 'landscape-phone.png');
  await page.screenshot({path: mobilePath});
  result.screenshots.push(mobilePath);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator('.vw-reading-order [data-o="end"]').click();
  await page.waitForFunction(() => document.querySelector('.vw-reading-order [data-o="end"]').getAttribute('aria-pressed') === 'true');

  await page.locator('button[data-orientation="portrait"]').click();
  await page.waitForFunction(() => document.querySelector('#pages').dataset.orientation === 'portrait');
  const returned = await page.evaluate(() => ({
    orientation: document.querySelector('#pages').dataset.orientation,
    pageCount: document.querySelectorAll('#pages > .page').length,
    pressed: document.querySelector('[data-orientation="portrait"]').getAttribute('aria-pressed')
  }));
  assert.equal(returned.orientation, 'portrait');
  assert.equal(returned.pageCount, full.pageCount);
  assert.equal(returned.pressed, 'true');
  check('portrait return preserves full document scope', { status: 'passed', ...returned });
  const portraitZoom = await page.evaluate(() => {
    const stage = document.querySelector('.vw-stage');
    const style = getComputedStyle(stage);
    const available = stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const base = Math.min(1.35, Math.max(0.3, available / 794));
    return parseFloat(document.querySelector('#pages').style.getPropertyValue('--z')) / base;
  });
  assert.ok(Math.abs(landscapeZoom - portraitZoom) < 0.02, `Zoom factor changed from ${landscapeZoom} to ${portraitZoom}`);
  await page.setViewportSize({ width: 390, height: 844 });
  const mobile = await page.evaluate(() => ({
    buttonsVisible: [...document.querySelectorAll('.vw-orientation button')].every(b => b.getBoundingClientRect().width > 0),
    toolbarOverflow: document.querySelector('.vw-bar').scrollWidth - document.querySelector('.vw-bar').clientWidth
  }));
  assert.equal(mobile.buttonsVisible, true);
  assert.ok(mobile.toolbarOverflow < 4, `A4 controls overflow the narrow toolbar by ${mobile.toolbarOverflow}px`);
  check('A4 controls remain usable at mobile width', { status: 'passed', ...mobile });

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator('.vw-toc').click();
  await page.waitForFunction(() => location.hash === '#sec-toc');
  assert.ok(await page.locator('#pages > .page[data-sec="sec-toc"]:not([hidden])').count(), 'Contents navigation lost the table of contents');
  check('contents navigation remains available', { status: 'passed', hash: '#sec-toc' });
  await page.locator('#ai-tbtn').click();
  assert.equal(await page.locator('#ai-tbtn').getAttribute('aria-expanded'), 'true', 'Document assistant failed to open');
  check('assistant controls remain available', { status: 'passed' });

  assert.deepEqual(errors, [], `Browser runtime errors: ${errors.join('; ')}`);
  check('browser runtime', { status: 'passed', errors });
} catch (error) {
  result.error = error?.stack || String(error);
  result.finishedAt = new Date().toISOString();
  await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(result, null, 2));
  throw error;
} finally {
  if (browser) await browser.close();
}
result.finishedAt = new Date().toISOString();
await fs.writeFile(path.join(output, 'results.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
