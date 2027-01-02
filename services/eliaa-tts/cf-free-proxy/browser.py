import os,shutil,time,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
base='https://ldsh-dksdl.github.io/wathiqa/'
edge='https://wathiqa-eliaa-edge-cache.dbyan5919.workers.dev'
published=os.environ['GITHUB_REF_NAME'].endswith('pages')
stats=dict(pages=int(published))
try:
 if published:
  import urllib.request,re
  def download(path):
   with urllib.request.urlopen(urllib.request.Request(base+path+'?check=770a9f2',headers={'User-Agent':'Wathiqa release check'}),timeout=30) as r:
    return r.read()
  for i in range(20):
   if download('assets/site/companion.js')==Path('assets/site/companion.js').read_bytes():break
   time.sleep(6)
  else:raise AssertionError('stale script')
  stats['js']=1
  pages=0
  for path in Path('.').rglob('*.html'):
   hit=re.search(rb'assets/site/companion.js\?v=[^"]+',path.read_bytes())
   if hit:
    assert hit.group() in download(str(path)),path
    pages+=1
  stats['pins']=pages
  assert pages==22
  assert download('assets/site/eliaa-zero/manifest.json')==Path('assets/site/eliaa-zero/manifest.json').read_bytes()
  stats['manifest']=1
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=shutil.which('google-chrome'),args=['--autoplay-policy=no-user-gesture-required'])
  p=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
  errors=[];sent=[];dialogs=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('dialog',lambda d:(dialogs.append(d.message),d.accept()))
  p.add_init_script("""window.played=[];window.ended=0;const start=AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start=function(...args){
    played.push([this.buffer.length,this.buffer.duration,this.context.state]);this.addEventListener('ended',()=>ended++);return start.apply(this,args);
  }""")
  if not published:
   def serve(route):
    part=route.request.url[len(base):].split('?')[0].split('#')[0] or 'index.html'
    target=Path(part).resolve()
    if target.is_relative_to(Path.cwd()) and target.is_file():route.fulfill(path=target)
    else:route.fulfill(status=404,body='')
   p.route(base+'**',serve)
  def observe(r):
   if r.url.endswith('/speech') and r.request.method=='POST':
    stats['status']=r.status
    sent.append(r.request.post_data_json['text'])
   if 'companion.js?' in r.url:
    stats['pin']=int(r.ok and r.url.split('?v=')[-1] in Path('index.html').read_text())
   if 'eliaa.onnx.part' in r.url:stats['model']=1
  p.on('response',observe)
  p.goto(base+'?voice=52f67b7#sec-2',wait_until='domcontentloaded',timeout=90000)
  p.evaluate("document.querySelector('#document-tour-auto[open] .document-tour-auto-skip')?.click()")
  l=p.locator
  l('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
  l('#jr-insight').wait_for(timeout=20000)
  text=l('#jr-insight').text_content()
  stats['length']=len(text)
  p.wait_for_function('played.length>0',timeout=120000)
  stats.update(first=p.evaluate('played[0][2]'),consent=len(dialogs),requests=len(sent),match=int(sent==[text]))
  l('#jr-stop').wait_for(state='hidden',timeout=200000)
  stats.update(played=p.evaluate('played.length'),ended=p.evaluate('ended'),seconds=p.evaluate('Math.round(played.reduce((s,n)=>s+n[1],0))'),errors=len(errors))
  assert stats['status']==200 and stats['pin'] and stats['match'] and stats['consent']==1
  assert stats['played']==stats['ended'] and stats['seconds']>0 and not errors and 'model' not in stats
finally:
 with open(os.environ['GITHUB_OUTPUT'],'a') as f:print('state='+' '.join(f'{k}={v}' for k,v in stats.items()),file=f)
