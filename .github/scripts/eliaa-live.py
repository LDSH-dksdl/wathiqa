import hashlib,json,time,shutil,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
url='https://ldsh-dksdl.github.io/wathiqa/'
script=Path('assets/site/companion.js').read_bytes()
version='eliaa-'+hashlib.sha256(script).hexdigest()[:10]
def get(path):
 with urllib.request.urlopen(url+path,timeout=60) as r:return r.read()
for _ in range(24):
 if version.encode() in get('?voice='+version):break
 time.sleep(10)
assert get('assets/site/companion.js?v='+version)==script
for path in ('NOTICE.txt','espeak/LICENSE','espeak/source/build.sh','espeak/source/espeak-ng-724808c.tar.gz','model/manifest.json'):
 name='assets/site/eliaa/'+path
 assert get(name)==Path(name).read_bytes(),path
print('::notice::Public script, source, license and model manifest match '+version)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which("google-chrome"),args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1366,'height':900})
 req=[];errors=[];dialogs=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('request',lambda r:req.append((r.method,r.url)))
 page.on('response',lambda r:print('::warning::HTTP',r.status,r.url.split('?')[0]) if r.status>=400 else None)
 page.on('dialog',lambda d:(dialogs.append(d.message),d.accept()))
 page.add_init_script("""window.played=[];const start=AudioBufferSourceNode.prototype.start;
 AudioBufferSourceNode.prototype.start=function(...args){
 const s=this.buffer.getChannelData(0);
 window.played.push({duration:this.buffer.duration,peak:s.reduce((a,x)=>Math.max(a,Math.abs(x)),0),time:performance.now()});
 return start.apply(this,args)}""")
 page.goto(url+'?voice='+version+'#sec-2',wait_until='domcontentloaded',timeout=90000)
 page.evaluate("document.querySelector('#document-tour-auto[open] .document-tour-auto-skip')?.click()")
 page.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
 field=page.locator('#jr-question')
 field.fill('شو معنى الموجود والممكن؟');field.press('Enter')
 button=page.locator('#jr-dialogue>article').last.locator('[data-eliaa]')
 expect(button).to_be_visible(timeout=20000)
 assert not any('/eliaa/' in u for m,u in req)
 t=time.monotonic();button.click()
 try:
  page.wait_for_function("played.length||document.querySelector('#wq-journey').shadowRoot.querySelector('#jr-notice').textContent.includes('تعذّر')",timeout=240000)
  first=round(time.monotonic()-t,2)
  assert page.evaluate('played.length')>0
  page.wait_for_function('played.length>=2',timeout=120000)
  segments=page.evaluate('played')
  page.locator('#jr-stop').click()
  expect(page.locator('#jr-stop')).to_be_hidden()
  assert all(s['peak']>0.001 and s['duration']>0 for s in segments)
  parts=[u[-2:] for m,u in req if 'eliaa.onnx.part.' in u]
  assert parts==['%02d'%i for i in range(7)] and len(dialogs)==1
  assert not errors and all(m=='GET' and u.startswith(url) for m,u in req if '/eliaa/' in u)
  assert not [u for m,u in req if '/__eliaa/' in u or m=='POST']
  print('::notice::'+json.dumps(dict(first_audio_s=first,parts=parts,segments=segments,post=0,stop=True,errors=errors)))
 finally:
  print('::notice::Voice status '+page.locator('#jr-notice').inner_text()+' '+str(errors)[:200])
  b.close()
