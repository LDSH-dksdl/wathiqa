from pathlib import Path
import shutil,threading,re,subprocess
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
p=Path('index.html'); old=p.read_bytes()
a=b'assets/site/document-nav.css?journey=1&amp;v=element-motion-20261231'
assert old.count(a)==1
p.write_bytes(old.replace(a,b'assets/site/document-nav.css?journey=1&amp;v=orientation-icons-20261231'))
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
out=Path('orientation-evidence');out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'))
    for width,height in [(1366,768),(390,844),(320,680)]:
        ctx=b.new_context(viewport={'width':width,'height':height})
        ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) and r.request.resource_type!='media' and r.request.method=='GET' else r.abort())
        p=ctx.new_page()
        p.add_init_script("localStorage.setItem('tour-v1','1');localStorage.setItem('vw-orientation','portrait')")
        p.goto(url+'index.html#home',wait_until='domcontentloaded')
        group=p.locator('.vw-orientation')
        v=group.get_by_role('button',name='عمودي',exact=True)
        h=group.get_by_role('button',name='أفقي',exact=True)
        assert v.is_visible() and h.is_visible()
        def verify(active):
            p.wait_for_function("(x)=>document.querySelector('#pages').dataset.orientation===x",arg=active)
            assert v.get_attribute('aria-pressed')==str(active=='portrait').lower()
            assert h.get_attribute('aria-pressed')==str(active=='landscape').lower()
            a,c=v.bounding_box(),h.bounding_box()
            assert abs(a['y']-c['y'])<=1 and abs(a['x']-c['x'])>=min(a['width'],c['width'])-1
            assert min(a['x'],c['x'])>=0 and max(a['x']+a['width'],c['x']+c['width'])<=width+1
            for el,portrait in [(v,True),(h,False)]:
                dims=el.evaluate("(e)=>{let s=getComputedStyle(e,'::before');return [parseFloat(s.width),parseFloat(s.height),getComputedStyle(e).fontSize]}")
                assert ((dims[0]<dims[1]) if portrait else (dims[0]>dims[1])),dims
                assert dims[2]=='0px',dims
            assert v.evaluate('e=>getComputedStyle(e).backgroundImage')!=h.evaluate('e=>getComputedStyle(e).backgroundImage')
            group.screenshot(path=str(out/f'{width}-{active}.png'))
        verify('portrait')
        h.click()
        verify('landscape')
        v.click()
        verify('portrait')
        assert p.evaluate("localStorage.getItem('vw-orientation')")=='portrait'
        print('PASS',width,'both orientations, accessible names, side by side, active colors, return',flush=True)
        ctx.close()
    b.close()
server.shutdown()
