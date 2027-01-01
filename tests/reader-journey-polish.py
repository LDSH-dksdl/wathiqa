"""Only the two requested reader-journey presentation corrections."""
import json, os, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE=os.environ.get('BASE','http://127.0.0.1:8765/')
out=Path('journey-polish-evidence');out.mkdir(exist_ok=True)
keys=['#idea','#sec-ob',*[f'#sec-{i}' for i in range(1,11)],'innovation/example.html','#sec-11','#sec-12','annex/','#sec-13','explore.html','reading-12-13.html','case-route-12-13.html','#sec-14','#sec-15','innovation/timing/','#sec-16','map.html','creative-gallery.html','#sec-hk','references/','#sec-17','observatory/','#sec-18','#sec-19','national-readiness/','national-readiness/lab.html','national-readiness/institutional.html','#sec-20','development/build-record.html','#sec-21','#sec-i1006','#sec-i1011','#sec-i1015','#sec-ij','#p-end','#decision']
manifest=json.loads(Path('assets/site/reading-guidance/manifest.json').read_text())['cardIndex']
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox'])
    for width in (320,390,1366):
        ctx=browser.new_context(viewport={'width':width,'height':844},reduced_motion='reduce')
        def intercept(r):
            u=r.request.url.lower().split('?')[0]
            if r.request.url.startswith(BASE) and r.request.method=='GET' and r.request.resource_type!='media' and not u.endswith(('.mp4','.webm','.mp3','.wav','.ogg','.m4a')):
                r.continue_()
            else:r.abort()
        ctx.route('**/*',intercept)
        page=ctx.new_page();page.set_default_timeout(20000)
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(BASE,wait_until='domcontentloaded')
        page.evaluate("document.querySelector('#document-tour-auto[open] .document-tour-auto-skip')?.click()")
        page.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
        expect(page.locator('#jr-training h3')).to_be_visible(timeout=20000)
        menu=page.locator('#jr-training .jr-general-itinerary')
        menu.evaluate('e=>e.open=true')
        actual=menu.locator('a[data-station]').evaluate_all('es=>es.map(e=>e.dataset.station)')
        assert actual==keys,(actual,keys)
        children=menu.locator('[data-external-local]').evaluate_all('es=>es.map(e=>e.dataset.externalLocal)')
        expected={i for i,c in manifest.items() if c['page'] in {k+'index.html' if k.endswith('/') else k for k in keys if not k.startswith('#')}}
        assert set(children)==expected and len(children)==len(expected)==299,(len(children),len(expected))
        assert not any(i.startswith('books') for i in children)
        assert menu.locator('[data-external="books/"]').count()==0
        menu.locator('a[data-station="#sec-ij"]').evaluate('e=>e.click()')
        expect(menu.locator('a[data-station="#sec-ij"]')).to_have_attribute('aria-current','location',timeout=20000)
        hint=page.locator('#jr-hint')
        expect(hint.locator('.jr-current-place')).to_be_visible()
        expect(hint.locator('.jr-current-place')).to_contain_text('أنت الآن في:')
        expect(hint.locator('a')).to_have_attribute('href','#p-end')
        style=hint.evaluate("""e=>({background:getComputedStyle(e).backgroundImage,pseudo:getComputedStyle(e,'::before').backgroundImage,content:getComputedStyle(e,'::before').content,shadow:getComputedStyle(e).boxShadow})""")
        assert style['background']=='none' and style['pseudo']=='none' and style['content']=='none' and style['shadow']=='none',style
        page.screenshot(path=str(out/f'clean-{width}.png'))
        hint.locator('a').evaluate('e=>e.click()')
        expect(menu.locator('a[data-station="#p-end"]')).to_have_attribute('aria-current','location',timeout=20000)
        assert not errors,errors
        response=ctx.request.get(BASE+'books/')
        assert response.ok
        print(json.dumps({'width':width,'general':len(actual),'local':len(children),'order_preserved':True,'books_standalone_http':response.status,'next_after_sec_ij':'#p-end','style':style,'status':'passed'},ensure_ascii=False),flush=True)
        ctx.close()
    browser.close()
