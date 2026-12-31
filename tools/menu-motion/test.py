"""Browser check restricted to the menu, without opening any destination."""
import json, shutil, threading, io, math
from PIL import Image, ImageChops, ImageStat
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
        page.add_init_script("localStorage.setItem('tour-v1','1')")
        page.goto(url+'#home',wait_until='domcontentloaded')
        page.wait_for_timeout(450)
        skip=page.locator('#document-tour-auto .document-tour-auto-skip').first
        if skip.is_visible(): skip.click()
        assert not page.locator('#document-tour-auto').is_visible()
        menu=page.locator('.gn-more').first
        menu.locator('summary').click()
        assert menu.evaluate('(e)=>e.open')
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
        page.mouse.move(0,0)
        first=panel.screenshot(path=str(out/f'menu-{width}-{reduce}.png'))
        if width==1366:
            bounds=panel.bounding_box()
            boxes=menu.locator('.gn-cards>li .gn-card').all()
            regions=[b.bounding_box() for b in boxes]
            page.wait_for_timeout(1550)
            second=panel.screenshot(path=str(out/f'phase2-{width}-{reduce}.png'))
            page.wait_for_timeout(1050)
            third=panel.screenshot(path=str(out/f'phase3-{width}-{reduce}.png'))
            a=Image.open(io.BytesIO(first)).convert('RGB')
            z=Image.open(io.BytesIO(second)).convert('RGB')
            zz=Image.open(io.BytesIO(third)).convert('RGB')
            deltas=[]
            for j,r in enumerate(regions):
                x=max(0,math.ceil(r['x']-bounds['x']+3)); y=max(0,math.ceil(r['y']-bounds['y']+3))
                xx=min(a.width,math.floor(r['x']+r['width']-bounds['x']-3)); yy=min(a.height,math.floor(r['y']+r['height']-bounds['y']-3))
                assert xx>x and yy>y,(j,r,bounds)
                d=max(sum(ImageStat.Stat(ImageChops.difference(a.crop((x,y,xx,yy)),frame.crop((x,y,xx,yy)))).mean)/3 for frame in (z,zz))
                deltas.append(round(d,3))
                if j+1 in motion: assert d>.06,(j,d)
                else: assert d<.08,(j,d)
            print('PIXEL MOTION',deltas,flush=True)
        # Animated assets load and decode in Chromium; no navigation or media.
        for i in motion:
            s=values[i-1]['content']
            source=s.removeprefix('url(').removesuffix(')').strip('"')
            assert source.startswith(url),source
            assert page.evaluate('''async (s)=>{const i=new Image();i.src=s;await i.decode();return i.naturalWidth===288}''',source)
        print('BROWSER PASS',width,height,'reduced',reduce,'animated',motion,flush=True)
        page.close()
    b.close()
server.shutdown()
