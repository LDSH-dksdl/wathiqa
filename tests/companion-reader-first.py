"""Targeted reader-first checks. No video or external traffic."""
import json, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
OUT=Path('reader-first-evidence'); OUT.mkdir(exist_ok=True)
events=[]
def record(**v):
    events.append(v)
    print(json.dumps(v,ensure_ascii=False),flush=True)
    (OUT/'journey.json').write_text(json.dumps(events,ensure_ascii=False,indent=2))
def latest(page):
    return page.locator('#jr-dialogue>article').last
def ask(page,q):
    page.locator('#jr-question').fill(q)
    page.locator('#jr-question').press('Enter')
    expect(latest(page).locator('p').first).to_have_text(q,timeout=20000)
    a=latest(page).locator('p').nth(1).inner_text()
    record(question=q,answer=a)
    return a
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox'])
    for width in [1366,390]:
        ctx=browser.new_context(viewport={'width':width,'height':870 if width>500 else 844})
        page=ctx.new_page(); page.set_default_timeout(15000)
        errors=[];blocked=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        def route(r):
            u=r.request.url
            if r.request.method=='GET' and u.startswith('http://127.0.0.1:8765/') and (r.request.resource_type!='media' or '/reading-audio/' in u):
                r.continue_()
            else:
                blocked.append((r.request.method,u));r.abort()
        page.route('**/*',route)
        page.goto('http://127.0.0.1:8765/#sec-2',wait_until='domcontentloaded')
        page.evaluate("document.querySelector('#document-tour-auto[open] .document-tour-auto-skip')?.click()")
        page.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
        expect(page.locator('#jr-training h3')).to_have_text('السؤال الأم',timeout=20000)
        expect(page.locator('#jr-name')).to_have_text('رفيق القراءة')
        # The integrated bar has a finite compass gesture and a non-interactive gold sweep.
        needle=page.locator('#jr-toggle .needle')
        bar=page.locator('#jr-top')
        assert needle.evaluate("e=>getComputedStyle(e).animationName")=='jr-compass-header'
        assert needle.evaluate("e=>getComputedStyle(e).animationIterationCount")=='2'
        assert bar.evaluate("e=>getComputedStyle(e,'::after').animationName")=='jr-bar-sheen'
        assert bar.evaluate("e=>getComputedStyle(e,'::after').pointerEvents")=='none'
        assert bar.evaluate("e=>getComputedStyle(e,'::after').animationIterationCount")=='1'
        page.emulate_media(reduced_motion='reduce')
        assert needle.evaluate("e=>getComputedStyle(e).animationName")=='none'
        assert bar.evaluate("e=>getComputedStyle(e,'::after').animationName")=='none'
        page.emulate_media(reduced_motion='no-preference')
        record(width=width,component='integrated reader',motion='finite needle gesture and gold sweep; reduced-motion respected')
        answers=[]
        for goal,label in [('learn','أفهم الفكرة'),('apply','أطبّقها'),('decide','أتخذ قرارًا'),('research','أتحقق من المصادر')]:
            page.locator('#jr-goal').select_option(goal)
            expect(latest(page).locator('p').first).to_have_text(label)
            answers.append(latest(page).locator('p').nth(1).inner_text())
            record(width=width,goal=goal,answer=answers[-1])
        assert len(set(answers))==4
        # All turns at this station remain readable without opening historical records.
        expect(page.locator('#jr-dialogue>article')).to_have_count(4)
        expect(page.locator('#jr-dialogue>article').first.locator('p').first).to_have_text('أفهم الفكرة')
        expect(page.locator('#jr-training>p').first).not_to_be_visible()
        record(width=width,conversation='four visible consecutive turns; brief not repeated above replies')
        assert 'القاعة' in answers[0] and 'العاملون' in answers[1] and 'قارن' in answers[2]
        expect(latest(page).get_by_text('افتح مكتبة المصادر',exact=True)).to_be_visible()
        a=ask(page,'اشرح لي الفرق بين الموجود والممكن والنتيجة')
        b=ask(page,'اشرح لي الفرق بين الموجود والممكن والنتيجة أكثر')
        assert a!=b and 'جهة أخرى' in a, (a,b)
        assert 'لماذا يتعطل الفعل رغم وجود المعرفة' not in b, b
        misunderstanding=ask(page,'ما فهمت')
        assert misunderstanding!=a and 'مركز صحي' in misunderstanding and 'افتراضيًا' in misunderstanding, (a,misunderstanding)
        expect(latest(page).get_by_text('استمع إلى توجيه قصير',exact=True)).to_be_visible()
        record(width=width,explanation='new hypothetical health example; explicit short audio cue available')
        expect(page.locator('#jr-training [data-start-practice]')).not_to_be_visible()
        assert page.locator('#jr-training [data-start-practice]').count()==1
        assert page.locator('#jr-training').get_by_text('استكشف مفهومًا أو حركة',exact=True).count()==0
        a=ask(page,'أريد أن أطبقها')
        assert 'واقعك' in a and a!=answers[1], a
        page.locator('#jr-question').fill('خذني إلى الحزم السبع')
        page.locator('#jr-question').press('Enter')
        expect(page.locator('#jr-training h3')).to_have_text('الحزم السبع',timeout=20000)
        assert page.evaluate('location.hash')=='#sec-12'
        record(width=width,navigation='explicit request -> sec-12')
        assert page.evaluate("localStorage.getItem('wathiqa.reading-journey')===null && sessionStorage.getItem('wathiqa.reading-journey.tab')===null")
        assert not errors,errors
        record(width=width,privacy='no persistence without consent',errors=errors,blocked=len(blocked))
        page.screenshot(path=str(OUT/f'reader-{width}.png'))
        # Cross-page navigation remains opt-in when the journey is not saved.
        page.on('dialog',lambda dialog: dialog.accept())
        page.locator('#jr-question').fill('افتح مستكشف الحركات')
        page.locator('#jr-question').press('Enter')
        page.wait_for_url('**/explore.html*',timeout=20000)
        assert page.evaluate("localStorage.getItem('wathiqa.reading-journey')===null && sessionStorage.getItem('wathiqa.reading-journey.tab')===null")
        record(width=width,navigation='explicit request -> explorer; consent and no persistence')
        assert not errors,errors
        # Reproduce the author's screenshot: full reader at the first part divider, apply goal.
        page.goto('http://127.0.0.1:8765/#part-1',wait_until='domcontentloaded')
        page.evaluate("document.querySelector('#document-tour-auto[open] .document-tour-auto-skip')?.click()")
        page.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
        expect(page.locator('#jr-training h3')).to_have_text('الأساس',timeout=20000)
        ask(page,'أريد قراءة الوثيقة كاملة')
        page.locator('#jr-goal').select_option('apply')
        expect(latest(page).locator('p').first).to_have_text('أطبّقها')
        expect(page.locator('#jr-hint')).to_be_visible()
        expect(page.locator('#jr-hint')).to_contain_text('بما أنك تريد التطبيق')
        expect(page.locator('#jr-hint')).to_contain_text('لتمييز إنجاز المؤسسة')
        expect(page.locator('#jr-hint a')).to_have_attribute('href','#sec-1')
        assert 'تمرين' not in page.locator('#jr-hint').inner_text()
        record(width=width,step='part-1 -> sec-1',hint=page.locator('#jr-hint').inner_text())
        response=ask(page,'وين روح؟')
        assert 'من أين بدأ المشروع' in response and 'لتمييز إنجاز المؤسسة' in response
        expect(latest(page).locator('a[href="#sec-1"]')).to_be_visible()
        latest(page).locator('a[href="#sec-1"]').click()
        expect(page.locator('#jr-training h3')).to_have_text('من أين بدأ المشروع')
        expect(page.locator('#jr-hint a')).to_have_attribute('href','#sec-2')
        record(width=width,step='sec-1 -> sec-2 without requiring reader completion')
        page.screenshot(path=str(OUT/f'next-step-{width}.png'))
        # The embedded reader retains its name; only the closed floating control is compact.
        expect(page.locator('#jr-name')).to_be_visible()
        for path in ['annex/','map.html','explore.html','observatory/']:
            page.goto('http://127.0.0.1:8765/'+path,wait_until='domcontentloaded')
            toggle=page.locator('#jr-toggle')
            expect(toggle).to_be_visible()
            toggle.evaluate('e=>{if(e.ariaExpanded==="true")e.click()}')
            expect(toggle).to_have_attribute('aria-expanded','false')
            expect(toggle).to_have_attribute('aria-label','رفيق القراءة')
            expect(page.locator('#jr-name')).not_to_be_visible()
            expect(toggle.locator('.chev')).not_to_be_visible()
            expect(toggle.locator('.seal')).to_be_visible()
            box=page.locator('#wq-journey').bounding_box()
            assert box and abs(box['width']-44)<1 and abs(box['height']-44)<1, (path,box)
            assert page.locator('#jr-card').evaluate("e=>getComputedStyle(e).borderRadius")=='50%'
            needle=toggle.locator('.needle')
            assert needle.evaluate("e=>getComputedStyle(e).animationName")=='jr-compass-attention'
            assert needle.evaluate("e=>getComputedStyle(e).animationIterationCount")=='2'
            page.emulate_media(reduced_motion='reduce')
            assert needle.evaluate("e=>getComputedStyle(e).animationName")=='none'
            page.emulate_media(reduced_motion='no-preference')
            record(width=width,component=path,motion='needle only; two cycles; reduced-motion respected')
            page.screenshot(path=str(OUT/f'circle-{path.replace("/","").replace(".html","")}-{width}.png'))
            toggle.evaluate('e=>e.click()')
            expect(toggle).to_have_attribute('aria-expanded','true')
            expect(page.locator('#jr-panel')).to_be_visible()
            expect(page.locator('#jr-name')).to_be_visible()
            toggle.evaluate('e=>e.click()')
            expect(page.locator('#jr-name')).not_to_be_visible()
            record(width=width,component=path,control='44x44 circle, original seal only, opens and closes')
        ctx.close()
    browser.close()
record(status='passed')
