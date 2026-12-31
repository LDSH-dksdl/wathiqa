"""Reader-first journey on the existing site, with no external requests or video playback."""
import os, json, hashlib, shutil, subprocess
from pathlib import Path
from urllib.parse import urljoin
from playwright.sync_api import sync_playwright, expect
BASE=os.environ.get('BASE_URL','http://127.0.0.1:8765/')
OUT=Path('companion-simple-evidence');OUT.mkdir(exist_ok=True)
events=[]
def record(**v):
    events.append(v)
    (OUT/'journeys.json').write_text(json.dumps(events,ensure_ascii=False,indent=2))
    print(json.dumps(v,ensure_ascii=False),flush=True)
def tell(page,q):
    page.locator('#jr-question').fill(q)
    page.locator('#jr-question').press('Enter')
def ask(page,q):
    tell(page,q)
    msg=page.locator('#jr-dialogue>article').filter(has_text=q).last
    msg.wait_for(timeout=25000)
    a=msg.locator('p').nth(1).inner_text()
    record(question=q,answer=a)
    assert msg.locator(':scope > .row > :is(a,button)').count()<=1,'multiple primary actions'
    expect(page.locator('#jr-training')).to_be_hidden()
    assert page.locator('#jr-panel input:visible:not([type=hidden]),#jr-panel textarea:visible').count()==1
    return msg,a
def open_reader(page,url):
    page.goto(BASE+url,wait_until='domcontentloaded')
    page.evaluate("document.querySelector('#document-tour-auto[open] .document-tour-auto-skip')?.click()")
    page.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
    expect(page.locator('#jr-question')).to_be_visible(timeout=20000)
def controls(page):
    return page.locator('#jr-panel').evaluate("""e=>Array.from(e.querySelectorAll('button,a,select,input,textarea,summary')).filter(x=>{const d=x.closest('details:not([open])');return (!d||x===d.querySelector(':scope > summary'))&&x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden'&&(!x.checkVisibility||x.checkVisibility({checkOpacity:true,checkVisibilityCSS:true,contentVisibilityAuto:true}))}).map(x=>({tag:x.tagName,text:(x.innerText||x.getAttribute('aria-label')||x.id).trim()}))""")
def isolate(page):
    errors=[];blocked=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    def route(r):
        u=r.request.url
        if r.request.method=='GET' and u.startswith(BASE) and (r.request.resource_type!='media' or '/reading-audio/' in u):
            r.continue_()
        else:blocked.append((r.request.method,u));r.abort()
    page.route('**/*',route)
    page.add_init_script("""window.clips=[];const play=Audio.prototype.play;
    Audio.prototype.play=function(){window.clips.push(this);return play.call(this)}""")
    return errors,blocked
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox'])
    if BASE.startswith('http://127.'):
        ctx=browser.new_context(viewport={'width':1366,'height':870})
        page=ctx.new_page();isolate(page)
        old=Path('/tmp/companion-base.js').read_bytes()
        assert hashlib.sha256(old).hexdigest()=='b627aaacddd715882b9c158972f6ca56817b66f7f448e488313c4692c527ee55'
        page.route('**/assets/site/companion.js*',lambda r:r.fulfill(body=old,content_type='application/javascript'))
        open_reader(page,'#sec-2')
        expect(page.locator('#jr-training h3')).to_be_visible(timeout=20000)
        page.locator('#jr-stop').evaluate('e=>{if(!e.hidden)e.click()}')
        before=controls(page)
        record(baseline=before,count_before=len(before))
        page.screenshot(path=str(OUT/'before.png'))
        ctx.close()
    else: before=None
    for width in [1366,390]:
        ctx=browser.new_context(viewport={'width':width,'height':870 if width>500 else 844})
        page=ctx.new_page();page.set_default_timeout(12000);page.set_default_navigation_timeout(55000)
        errors,blocked=isolate(page)
        open_reader(page,'')
        expect(page.locator('#jr-training h3')).to_be_visible(timeout=20000)
        expect(page.locator('#jr-options')).to_be_hidden()
        assert page.locator('#jr-training button,#jr-training select,#jr-training textarea,#jr-training input').count()==0
        assert page.locator('#jr-panel select:visible').count()==0
        assert page.locator('#jr-panel input:visible:not([type=hidden]),#jr-panel textarea:visible').count()==1
        assert 'book.svg' in page.locator('#jr-scroll').evaluate('e=>getComputedStyle(e).backgroundImage')
        assert page.locator('#jr-card').bounding_box()['width']<=width+1
        page.screenshot(path=str(OUT/f'initial-{width}.png'))
        record(width=width,initial_controls=controls(page))
        if os.environ.get('EXPECTED_SHA256'):
            ref=page.locator('script[src*="site/companion.js"]').get_attribute('src')
            digest=hashlib.sha256(page.request.get(urljoin(BASE,ref)).body()).hexdigest()
            assert digest==os.environ['EXPECTED_SHA256'],digest
            record(width=width,published_sha256=digest)
        m,a=ask(page,'أنا أول مرة هون، شو هالمشروع؟')
        assert 'الأنظمة القائمة' in a and 'حياة الإنسان' in a
        if width==1366:
            m,a=ask(page,'أفهم الفكرة')
            assert 'الطالب' in a and 'الشرط' in a
            m,a=ask(page,'بدي أطبقها')
            assert 'حركة مناسبة' in a and 'شاهد' in a
            m,a=ask(page,'أنا معلم وعندي طلاب')
            assert 'التقويم' in a and 'علامة التغير' in a
            m,a=ask(page,'بدي أتخذ قرار')
            assert 'البدائل' in a and 'من يملك القرار' in a
            m,a=ask(page,'أتحقق من المصادر')
            assert 'المراجع المرتبطة' in a
            expect(m.get_by_text('افتح مكتبة المصادر',exact=True)).to_be_visible()
            page.wait_for_function("clips.some(a=>a.currentSrc.includes('/sources.')&&a.currentTime>0.1)")
            record(width=width,audio='sources',actual_playback=True)
        tell(page,'خذيني إلى السؤال الأم')
        page.wait_for_function("location.hash==='#sec-2'",timeout=20000)
        expect(page.locator('#jr-training h3')).to_have_text('السؤال الأم',timeout=20000)
        record(width=width,navigation='named natural request reached sec-2')
        page.locator('#jr-stop').evaluate('e=>{if(!e.hidden)e.click()}')
        after=controls(page)
        record(width=width,section_controls=after,count_after=len(after))
        if before is not None and width==1366:assert len(after)<len(before), (len(after),len(before))
        m,a=ask(page,'اشرح لي الفرق بين الموجود والممكن والنتيجة')
        assert 'القاعة' in a and 'الشرط' in a
        page.wait_for_function("clips.some(a=>a.currentSrc.includes('/review.')&&a.currentTime>0.1)")
        record(width=width,audio='review',actual_playback=True)
        count=page.evaluate("clips.filter(a=>a.currentSrc.includes('/review.')).length")
        m,a=ask(page,'اعطيني مثال')
        assert 'قاعة' in a and 'مثال توضيحي' in a
        assert page.evaluate("clips.filter(a=>a.currentSrc.includes('/review.')).length")==count
        if width==1366:
            m,a=ask(page,'اعطيني موضوع مرتبط')
            assert 'يمكن أن نصل هذه الفكرة' in a
            m,a=ask(page,'جرّبيني')
            assert 'قاعة' in a
            m,a=ask(page,'ما المعيار')
            assert 'الموعد' in a
            m,a=ask(page,'أقترح فتح القاعة مساء حتى يتمكن الموظفون من الحضور')
            assert 'الانتفاع' in a and 'نقاش مفتوح' in a
            tell(page,'كملي')
            page.wait_for_function("location.hash==='#sec-3'",timeout=20000)
            expect(page.locator('#jr-training h3')).to_have_text('الغاية والمرجعية ومعنى الاسم',timeout=20000)
            record(width=width,continue_without_proof=True)
            page.screenshot(path=str(OUT/'conversation-desktop.png'))
        else:
            page.locator('#jr-enable').click()
            assert page.evaluate('clips.every(a=>a.paused)')
            count=page.evaluate('clips.length')
            m,a=ask(page,'حدثيني عن ما يُحكم به على المعلم والمدرسة')
            assert 'قياس قبلي وبعدي' in a
            assert page.evaluate('clips.length')==count
            record(width=width,mute='no additional audio')
            page.screenshot(path=str(OUT/'conversation-mobile.png'))
        assert page.evaluate("localStorage.getItem('wathiqa.reading-journey')===null && sessionStorage.getItem('wathiqa.reading-journey.tab')===null")
        assert not errors,errors
        record(width=width,privacy='no journey stored without consent',page_errors=errors,blocked_requests=len(blocked))
        if width==1366:
            page.locator('#jr-manage').click()
            expect(page.locator('#jr-options')).to_be_visible()
            expect(page.locator('#jr-tab')).to_be_visible()
            page.locator('#jr-tab').click()
            page.wait_for_function("sessionStorage.getItem('wathiqa.reading-journey.tab')!==null")
            page.locator('#jr-manage').click()
            expect(page.locator('#jr-options')).to_be_hidden()
            tell(page,'افتحي المستكشف')
            page.wait_for_url('**/explore.html*',timeout=25000)
            expect(page.locator('#jr-question')).to_be_visible(timeout=20000)
            assert page.evaluate("JSON.parse(sessionStorage.getItem('wathiqa.reading-journey.tab')).messages.some(m=>m.q.includes('أقترح فتح القاعة'))")
            record(width=width,cross_component='companion reopened and opted-in conversation retained')
            m,a=ask(page,'ما يُطلب في التقويم')
            assert 'التقويم' in a
            page.screenshot(path=str(OUT/'explorer-desktop.png'))
        assert not errors,errors
        ctx.close()
    browser.close()
record(status='passed',script_sha256=hashlib.sha256(Path('assets/site/companion.js').read_bytes()).hexdigest() if BASE.startswith('http://127.') else os.environ.get('EXPECTED_SHA256'))
