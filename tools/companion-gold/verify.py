from pathlib import Path
import base64, hashlib, re, subprocess, json, shutil, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=Path.cwd()
asset=ROOT/'assets/site/reading-cards/companion-art.webp'
assert hashlib.sha256(asset.read_bytes()).hexdigest()=='742514f3ffae4d8549dedf75e8ebc451a1be217cc5a8ffba37ea68a8a92c84dc'
script=ROOT/'assets/site/companion.js'
digest='sha256-'+base64.b64encode(hashlib.sha256(script.read_bytes()).digest()).decode()
changed=[]
for path in subprocess.check_output(['git','grep','-l','companion.js','--','*.html'],text=True).splitlines():
    p=Path(path); old=p.read_bytes()
    def tag(m):
        t=m.group(0)
        t=re.sub(rb'(companion\.js)(?:\?[^"\x27\s>]*)?(?=["\x27])',rb'\1?v=blend-20261231',t)
        t=re.sub(rb'integrity="sha256-[^"]+"',('integrity="'+digest+'"').encode(),t)
        return t
    new=re.sub(rb'<script\b[^>]*\bsrc=["\x27][^"\x27]*companion\.js(?:\?[^"\x27]*)?["\x27][^>]*>',tag,old)
    # Retain the strict CSP: replace only the old hash of this specific script
    # inside CSP meta tags, never any unrelated policy or other script hash.
    tags=re.findall(rb'<script\b[^>]*\bsrc=["\x27][^"\x27]*companion\.js(?:\?[^"\x27]*)?["\x27][^>]*>',old)
    hashes={h for t in tags for h in re.findall(rb'integrity="(sha256-[^"]+)"',t)}
    def policy(m):
        t=m.group(0)
        if b'content-security-policy' in t.lower():
            for h in hashes:t=t.replace(h,digest.encode())
        return t
    new=re.sub(rb'<meta\b[^>]*>',policy,new,flags=re.I)
    if new!=old:
        p.write_bytes(new); changed.append(path)
assert 'index.html' in changed
print('SCRIPT SRI',digest,'UPDATED',changed,flush=True)
subprocess.run(['node','--check',str(script)],check=True)
out=ROOT/'companion-visual-evidence';out.mkdir(exist_ok=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
results=[]
with sync_playwright() as pw:
    chrome=shutil.which('google-chrome') or shutil.which('chromium')
    assert chrome
    b=pw.chromium.launch(executable_path=chrome)
    for width,height,path in [(1366,768,'index.html#home'),(390,844,'index.html#home'),(320,680,'index.html#home'),(1366,768,'national-readiness/index.html')]:
        ctx=b.new_context(viewport={'width':width,'height':height})
        ctx.route('**/*',lambda route:route.continue_() if route.request.url.startswith(url) and route.request.resource_type!='media' else route.abort())
        page=ctx.new_page()
        page.add_init_script("localStorage.setItem('tour-v1','1')")
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url+path,wait_until='domcontentloaded')
        host=page.locator('#wq-journey')
        host.wait_for(state='attached',timeout=20000)
        toggle=host.locator('#jr-toggle')
        if toggle.get_attribute('aria-expanded')!='true':toggle.click()
        area=host.locator('#jr-training')
        area.locator('h3').wait_for(state='visible',timeout=15000)
        page.wait_for_timeout(300)
        metrics=host.evaluate('''h=>{const s=h.shadowRoot;const a=s.querySelector('#jr-training');const card=s.querySelector('#jr-card');const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,b:r.bottom}};const font=e=>parseFloat(getComputedStyle(e).fontSize);return {title:a.querySelector('h3').textContent,titleFont:font(a.querySelector('h3')),textFont:font(a.querySelector('p')),bg:getComputedStyle(a).backgroundImage,art:getComputedStyle(a,'::before').backgroundImage,card:rect(card),panel:rect(s.querySelector('#jr-panel')),audio:rect(s.querySelector('#jr-audio')),question:rect(s.querySelector('#jr-question')),scroll:rect(s.querySelector('#jr-scroll')),overflow:a.scrollWidth-a.clientWidth,controls:[...a.querySelectorAll('button')].map(e=>e.textContent),viewport:innerHeight}}''')
        assert metrics['titleFont']>=21 and metrics['textFont']>=16,metrics
        assert 'gradient' in metrics['bg'],metrics
        assert metrics['overflow']<=2,metrics
        assert metrics['question']['h']>=35 and metrics['audio']['h']>=28,metrics
        assert metrics['question']['b']<=metrics['card']['b']+1,metrics
        assert metrics['audio']['b']<=metrics['card']['b']+1,metrics
        assert metrics['question']['b']<=height+1,metrics
        assert 'استكشف التفاصيل' in metrics['controls'],metrics
        if width==1366 and path.startswith('index'):
            assert 'companion-art.webp' in metrics['art'],metrics
            assert host.evaluate('h=>{const s=getComputedStyle(h.shadowRoot.querySelector("#jr-training"),"::before");return s.position==="absolute" && s.maskImage.includes("linear-gradient") && s.borderRadius==="0px"}'),metrics
        assert host.locator('#jr-question').is_editable()
        assert host.locator('#jr-enable').is_visible()
        assert host.locator('#jr-settings').is_visible()
        assert not errors,errors
        tag=str(width)+('-floating' if 'national' in path else '')
        host.locator('#jr-card').screenshot(path=str(out/('companion-'+tag+'.png')))
        results.append({'path':path,'width':width,'height':height,'metrics':metrics})
        print('VISUAL PASS',tag,json.dumps(metrics,ensure_ascii=False),flush=True)
        ctx.close()
    b.close()
server.shutdown()
(out/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2))
