"""PR235 remaining gate: actual same-tab reload restores a nonzero reading offset.
No video or audio playback, external service, or synthetic reading-completion claims."""
import json, os, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
W=int(os.environ.get('WIDTH','390'))
BASE=os.environ.get('BASE','http://127.0.0.1:8765/')
OUT=Path('journey-closure-evidence'); OUT.mkdir(exist_ok=True)
events=[]
def record(**v):
    events.append(v)
    print(json.dumps(v,ensure_ascii=False),flush=True)
    (OUT/f'reload-{W}.json').write_text(json.dumps(events,ensure_ascii=False,indent=2))
KEY='wathiqa.reading-journey.route'
read_js="() => JSON.parse(sessionStorage.getItem('wathiqa.reading-journey.route') || 'null')"
position_js="""() => {
 const host=document.querySelector('#pages'),bar=document.querySelector('#journey-slot')?.closest('header');
 const edge=(bar&&getComputedStyle(bar).position==='sticky'?bar.getBoundingClientRect().bottom:0)+18;
 const p=[...host.children].find(e=>!e.hidden&&e.getBoundingClientRect().bottom>edge);
 if(!p)return null;
 const r=p.getBoundingClientRect(),sheets=[...host.children].filter(e=>!e.hidden&&e.dataset.sourceIndex===p.dataset.sourceIndex);
 return {key:'#'+p.dataset.sec,source:p.dataset.sourceIndex,sheet:sheets.indexOf(p),offset:(edge-r.top)/Math.max(1,r.height),mode:host.dataset.mode,order:host.dataset.order,orientation:host.dataset.orientation,zoom:host.dataset.zoom,x:document.querySelector('.vw-stage').scrollLeft};
}"""
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox'])
    ctx=browser.new_context(viewport={'width':W,'height':844},has_touch=W<700,is_mobile=W<700)
    def intercept(route):
        req=route.request
        if req.url.startswith(BASE) and req.method=='GET' and req.resource_type!='media' and not req.url.lower().split('?')[0].endswith(('.mp4','.webm','.mp3','.wav','.ogg','.m4a')):
            route.continue_()
        else: route.abort()
    ctx.route('**/*',intercept)
    page=ctx.new_page();page.set_default_timeout(20000)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    def open_reader():
        page.evaluate("document.querySelector('#document-tour-auto[open] .document-tour-auto-skip')?.click()")
        page.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
        expect(page.locator('#jr-training h3')).to_be_visible(timeout=20000)
    def wait_place(key):
        page.wait_for_function("""key=>{const d=JSON.parse(sessionStorage.getItem('wathiqa.reading-journey.route')||'null');return d?.documentPlace?.key===key&&Number.isFinite(d.documentPlace.offset)}""",arg=key)
    def match(a,b):
        for k in ['key','source','sheet','mode','order','orientation','zoom']:
            assert a[k]==b[k],(k,a,b)
        assert abs(a['offset']-b['offset'])<.025,(a,b)
        assert abs((a.get('x') or 0)-(b.get('x') or 0))<=2,(a,b)
    page.goto(BASE+'#sec-13',wait_until='load')
    open_reader()
    menu=page.locator('#jr-training .jr-general-itinerary')
    menu.evaluate('e=>e.open=true')
    menu.locator('a[data-station="#sec-13"]').evaluate('e=>e.click()')
    expect(menu.locator('a[data-station="#sec-13"]')).to_have_attribute('aria-current','location',timeout=20000)
    page.evaluate('document.fonts.ready')
    page.wait_for_timeout(1500)
    # Choose an interior offset on a real visible section sheet, not a stored value.
    page.evaluate("""() => {
      const host=document.querySelector('#pages'),bar=document.querySelector('#journey-slot')?.closest('header');
      const p=[...host.children].find(e=>!e.hidden&&e.dataset.sec==='sec-13');
      if(!p)throw Error('section sheet missing');
      const edge=(bar&&getComputedStyle(bar).position==='sticky'?bar.getBoundingClientRect().bottom:0)+18,r=p.getBoundingClientRect();
      scrollTo(0,scrollY+r.top+.38*r.height-edge);
    }""")
    wait_place('#sec-13')
    page.wait_for_timeout(700)
    before=page.evaluate(position_js)
    saved=page.evaluate(read_js)['documentPlace']
    assert .20<before['offset']<.60,before
    match(before,saved)
    old_hash=page.evaluate('location.hash')
    record(width=W,stage='before reload',actual=before,saved=saved,hash=old_hash)
    page.screenshot(path=str(OUT/f'reload-before-{W}.png'))
    page.reload(wait_until='load')
    # Do not click or scroll before the restoration has settled.
    page.evaluate('document.fonts.ready')
    page.wait_for_timeout(1800)
    after=page.evaluate(position_js)
    saved_after=page.evaluate(read_js)['documentPlace']
    match(before,after);match(before,saved_after)
    assert page.evaluate('location.hash')==old_hash
    d=page.evaluate(read_js)
    assert set(d)=={'version','visited','goal','openAt','places','documentPlace'},d
    assert set(d['documentPlace'])<={'key','mode','order','orientation','zoom','source','sheet','offset','x','edition'},d
    assert page.evaluate("localStorage.getItem('wathiqa.reading-journey')===null && sessionStorage.getItem('wathiqa.reading-journey.tab')===null")
    page.screenshot(path=str(OUT/f'reload-after-{W}.png'))
    record(width=W,stage='after reload',actual=after,saved=saved_after,hash=old_hash,status='passed')
    assert not errors,errors
    ctx.close();browser.close()
