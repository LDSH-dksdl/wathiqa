import json,time,shutil
from playwright.sync_api import sync_playwright,expect
import os
PORT=int(os.environ.get("ELIAA_PREVIEW_PORT","3000")); events=[]; errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1366,'height':900})
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.on('request',lambda r: events.append({'request':r.url.rsplit('/',1)[-1]}) if '/__eliaa/' in r.url else None)
 def intercept(route):
  payload=json.loads(route.request.post_data)
  payload['text']=('هذه جملة اختبارية طويلة لاختبار إلغاء التوليد الفعلي بين المقاطع. '*23)[:1500]
  route.continue_(post_data=json.dumps(payload,ensure_ascii=False))
 page.route('**/__eliaa/speech',intercept)
 def on_response(r):
  if '/__eliaa/' in r.url:
   item={'path':r.url.rsplit('/',1)[-1],'status':r.status}
   if item['path']=='cancel':
    try:item['body']=r.json()
    except:item['body']='unreadable'
   events.append(item)
 page.on('response',on_response)
 page.goto(f'http://127.0.0.1:{PORT}/#sec-2',wait_until='domcontentloaded')
 baseline=page.evaluate("fetch('/__eliaa/status').then(r=>r.json()).then(x=>x.cancelled_total)")
 page.evaluate("document.querySelector('#document-tour-auto[open] .document-tour-auto-skip')?.click()")
 page.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
 page.locator('#jr-question').fill('شو معنى الموجود والممكن؟');page.locator('#jr-question').press('Enter')
 article=page.locator('#jr-dialogue>article').last;expect(article.locator('p').nth(1)).not_to_be_empty(timeout=30000)
 answer=article.locator('p').nth(1).inner_text();page.locator('#jr-settings').click();page.locator('#jr-rate').select_option('0.82');article.get_by_role('button',name='استمع إلى الرد بصوت Eliaa').click()
 deadline=time.time()+20;seen=None
 while time.time()<deadline:
  status=page.evaluate("fetch('/__eliaa/status').then(r=>r.json())")
  active=status.get('active_synthesis',[])
  if active and active[0].get('segments_total'):seen=active[0];break
  time.sleep(.025)
 if seen is None:raise AssertionError('No active segmented model generation observed')
 page.locator('#jr-stop').click()
 deadline=time.time()+25;final=None
 while time.time()<deadline:
  final=page.evaluate("fetch('/__eliaa/status').then(r=>r.json())")
  if final.get('cancelled_total',baseline)>baseline and not final.get('active_synthesis'):break
  time.sleep(.05)
 assert final is not None and not final.get('active_synthesis') and final.get('cancelled_total',baseline)>baseline,final
 cancel=next((e for e in events if e.get('request')=='cancel'),None)
 assert not any(e.get('path')=='speech' and e.get('status')==200 for e in events),events
 assert not errors,errors
 result={'test':'reader pressed stop while Eliaa was generating a long synthetic reply','question':'شو معنى الموجود والممكن؟','answer_preview':answer[:160],'synthetic_test_payload_characters':1500,'active_at_cancel':seen,'cancel_api_request_observed':bool(cancel),'server_cancelled_total_delta':final.get('cancelled_total')-baseline,'active_after_cancel':final.get('active_synthesis'),'speech_audio_returned':False,'page_errors':errors}
 open('preview-evidence/cancel-generation-browser.json','w').write(json.dumps(result,ensure_ascii=False,indent=2));print(json.dumps(result,ensure_ascii=False,indent=2));b.close()
