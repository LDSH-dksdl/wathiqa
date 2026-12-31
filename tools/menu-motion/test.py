"""Browser check restricted to the menu, without opening any destination."""
import json, shutil, threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
out=ROOT/'tools/menu-motion/preview'
class Quiet(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kw):super().__init__(*args,directory=str(ROOT),**kw)
    def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as pw:
    executable=shutil.which('google-chrome') or shutil.which('chromium')
    assert executable,'No installed Chromium'
    b=pw.chromium.launch(executable_path=executable)
    for width,height,reduce in [(1366,768,False),(390,844,False),(1366,768,True)]:
        page=b.new_page(viewport={'width':width,'height':height},
                         reduced_motion='reduce' if reduce else 'no-preference')
        page.goto(url,wait_until='domcontentloaded')
        menu=page.locator('.gn-more').first
        menu.evaluate('(e)=>{e.open=true}')
        page.wait_for_timeout(1500)
        cards=menu.locator('.gn-cards>li img')
        assert cards.count()==8
        values=cards.evaluate_all('(a)=>a.map(e=>({content:getComputedStyle(e).content,transform:getComputedStyle(e).transform,src:e.getAttribute("src")}))')
        motion=[i+1 for i,v in enumerate(values) if 'motion-' in v['content']]
        assert motion==([] if reduce else [1,2,4,5,8]),motion
        assert all(v['transform']=='none' for v in values),values
        for i in [3,6,7]: assert 'motion-' not in values[i-1]['content']
        page.wait_for_timeout(400)
        panel=menu.locator('.gn-panel')
        panel.screenshot(path=str(out/f'menu-{width}-{reduce}.png'))
        # Animated assets load and decode in Chromium; no navigation or media.
        for i in motion:
            s=values[i-1]['content']
            source=s[s.find('http'):s.rfind('"')]
            assert source.startswith(url),source
            assert page.evaluate('''async (s)=>{const i=new Image();i.src=s;await i.decode();return i.naturalWidth===360}''',source)
        print('BROWSER PASS',width,height,'reduced',reduce,'animated',motion,flush=True)
        page.close()
    b.close()
server.shutdown()
