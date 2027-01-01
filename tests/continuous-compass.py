"""Only continuous compass motion; no media requests."""
import shutil
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox'])
    for width in (1366,390):
        ctx=browser.new_context(viewport={'width':width,'height':844})
        ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://127.0.0.1:8765/') and r.request.resource_type!='media' else r.abort())
        page=ctx.new_page()
        for path in ('','#annex'):
            url='http://127.0.0.1:8765/'+('annex/' if path else '')
            page.goto(url,wait_until='domcontentloaded')
            needle=page.locator('#jr-toggle .needle')
            expect(needle).to_be_attached()
            style=needle.evaluate('e=>({name:getComputedStyle(e).animationName,count:getComputedStyle(e).animationIterationCount})')
            assert style['count']=='infinite',style
            page.wait_for_timeout(4500)
            a=needle.evaluate('e=>e.getAnimations()[0].currentTime')
            page.wait_for_timeout(200)
            b=needle.evaluate('e=>e.getAnimations()[0].currentTime')
            assert b>a and a>4000,(a,b)
            page.emulate_media(reduced_motion='reduce')
            assert needle.evaluate('e=>getComputedStyle(e).animationName')=='none'
            page.emulate_media(reduced_motion='no-preference')
            print(f'PASS {width} {url}: continuous after 4.5s, reduced motion respected',flush=True)
        ctx.close()
    browser.close()
