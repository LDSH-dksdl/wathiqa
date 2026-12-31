from pathlib import Path
import subprocess, re, hashlib, json, shutil, threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=Path.cwd()
# Only refresh stylesheet URLs in HTML. No script, policy, markup or data change.
changed=[]
for path in subprocess.check_output(['git','grep','-l','assistant/unified.css','--','*.html'],text=True).splitlines():
    p=Path(path);old=p.read_bytes()
    new=re.sub(rb'(assistant/unified\.css)(?:\?[^"\x27\s>]*)?(?=["\x27])',rb'\1?ui=petrol-20261231',old)
    if new!=old:p.write_bytes(new);changed.append(path)
assert 'index.html' in changed
print('CSS LINKS',changed,flush=True)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',8765),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:8765/'
out=ROOT/'assistant-skin-evidence';out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    chrome=shutil.which('google-chrome') or shutil.which('chromium')
    assert chrome
    b=pw.chromium.launch(executable_path=chrome)
    for width,height,live in [(1366,768,True),(390,844,True),(320,680,True),(1366,768,False)]:
        ctx=b.new_context(viewport={'width':width,'height':height})
        # Test-only local preview flag: never modify config.json or call a service.
        def route(r):
            u=r.request.url
            if u.startswith(url+'assistant/config.json'):
                r.fulfill(json={'live':live,'protocol':3,'publicPreview':live,'publicRelease':False})
            elif u.startswith(url) and r.request.method=='GET' and r.request.resource_type!='media':r.continue_()
            else:r.abort()
        ctx.route('**/*',route)
        page=ctx.new_page()
        page.add_init_script("localStorage.setItem('tour-v1','1')")
        page.goto(url+'index.html#home',wait_until='domcontentloaded')
        page.wait_for_function('window.WQ?.assistantReady===true',timeout=20000)
        page.locator('#tp-ask').click()
        panel=page.locator('#ai')
        page.wait_for_function("document.querySelector('#ai').classList.contains('on')")
        if live:
            page.locator('#ai-q').wait_for(state='visible')
            assert page.locator('#ai-q').is_editable()
            assert page.locator('#ai-send').is_visible()
            assert page.locator('#ai-new').is_visible()
            assert page.locator('#ai-list').is_visible()
            assert page.locator('#ai .wq-history-controls button').is_visible()
            page.locator('#ai-q').fill('سؤال تجريبي دون إرسال')
        else:
            assert page.locator('#wq-q').is_visible()
        assert page.locator('#ai-close').is_visible()
        assert page.locator('#ai .wq-privacy-link').filter(visible=True).count()>0
        assert 'gradient' in panel.evaluate('e=>getComputedStyle(e).backgroundImage')
        page.wait_for_timeout(300)
        panel.screenshot(path=str(out/f'assistant-{width}-{live}.png'))
        # Exercise only local UI actions; no POST and no microphone or playback.
        if live:
            page.locator('#ai-new').click()
            page.locator('#ai-list').click()
            assert page.locator('#ai-convs').is_visible()
            page.locator('#ai-list').click()
            page.locator('#wq-search-toggle').click()
        page.locator('#wq-q').wait_for(state='visible')
        page.locator('#wq-q').fill('السؤال الأم')
        page.locator('#wq-form button[type=submit]').click()
        page.wait_for_function("document.querySelector('#wq-status').textContent && !document.querySelector('#wq-status').textContent.includes('جارٍ')",timeout=20000)
        assert not 'تعذّر تحميل' in page.locator('#wq-status').inner_text()
        panel.screenshot(path=str(out/f'search-{width}-{live}.png'))
        page.locator('#ai-close').click()
        assert not panel.evaluate("e=>e.classList.contains('on')")
        print('VISUAL + LOCAL CONTROLS PASS',width,height,live,flush=True)
        ctx.close()
    b.close()
server.shutdown()
