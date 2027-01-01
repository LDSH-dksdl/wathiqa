import json,shutil,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
out=Path('preview-evidence');out.mkdir(exist_ok=True)
evidence=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
 for width in (1366,390):
  ctx=b.new_context(viewport={'width':width,'height':844 if width==390 else 900})
  page=ctx.new_page(); errors=[]; externals=[]; speech=[]; speech_payloads=[]
  page.add_init_script("""(() => {const Native=window.Audio;window.__eliaaClips=[];window.Audio=function(...args){const c=new Native(...args);window.__eliaaClips.push(c);return c}})()""")
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.on('request',lambda r: externals.append(r.url) if not r.url.startswith(('http://127.0.0.1:3000/','blob:http://127.0.0.1:3000/')) else None)
  page.on('request',lambda r: speech_payloads.append(json.loads(r.post_data)) if '/__eliaa/speech' in r.url else None)
  page.on('response',lambda r: speech.append({'status':r.status,'type':r.headers.get('content-type'),'url':r.url}) if '/__eliaa/speech' in r.url else None)
  page.goto('http://127.0.0.1:3000/#sec-2',wait_until='domcontentloaded')
  page.evaluate("document.querySelector('#document-tour-auto[open] .document-tour-auto-skip')?.click()")
  page.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
  page.locator('#jr-question').fill('شو معنى الموجود والممكن؟')
  page.locator('#jr-question').press('Enter')
  article=page.locator('#jr-dialogue>article').last
  expect(article.locator('p').nth(1)).not_to_be_empty()
  button=article.get_by_role('button',name='استمع إلى الرد بصوت Eliaa')
  answer=article.locator('p').nth(1).inner_text()
  page.locator('#jr-settings').click()
  page.locator('#jr-rate').select_option('1.12')
  start=time.perf_counter();button.click()
  expect(page.locator('#jr-stop')).to_be_visible(timeout=60000)
  deadline=time.time()+20
  while time.time()<deadline and page.evaluate('window.__eliaaClips.at(-1)?.currentTime||0')<0.15:time.sleep(.1)
  assert page.evaluate('window.__eliaaClips.at(-1)?.currentTime||0')>=0.15
  started=time.perf_counter()-start
  audio=page.evaluate('window.__eliaaClips.map(a=>({time:a.currentTime,rate:a.playbackRate,src:a.src}))')
  rate=page.locator('#jr-rate').input_value()
  payloads=list(speech_payloads)
  page.locator('#jr-stop').click();expect(page.locator('#jr-stop')).to_be_hidden()
  paused=page.evaluate('window.__eliaaClips.every(a=>a.paused)')
  assert paused and rate=='1.12' and len(payloads)==1 and payloads[0]['rate']==1.12 and len(speech)==1 and not errors and not externals
  record={'width':width,'question': 'شو معنى الموجود والممكن؟','answer':answer,'synthesis_first_play_s':round(started,3),'audio_before_stop':audio,'speed':rate,'stopped':paused,'requests':speech,'speech_payloads':payloads,'external_requests':externals,'page_errors':errors}
  evidence.append(record)
  page.screenshot(path=str(out/f'dynamic-{width}.png'))
  ctx.close()
 b.close()
(out/'results.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2))
print(json.dumps(evidence,ensure_ascii=False,indent=2))
