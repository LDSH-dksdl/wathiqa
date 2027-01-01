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
        # A fresh reader follows the ordered journey, without a save button or reading reports.
        ordered=browser.new_context(viewport={'width':width,'height':870 if width>500 else 844})
        journey=ordered.new_page()
        journey.set_default_timeout(20000)
        journey.route('**/*',route)
        unexpected=[]
        journey.on('dialog',lambda dialog:(unexpected.append(dialog.message),dialog.dismiss()))
        journey.goto('http://127.0.0.1:8765/',wait_until='domcontentloaded')
        journey.evaluate("document.querySelector('#document-tour-auto[open] .document-tour-auto-skip')?.click()")
        journey.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
        expect(journey.locator('#jr-training .jr-itinerary')).to_be_visible(timeout=20000)
        expect(journey.locator('#jr-hint a')).to_have_attribute('href','#idea')
        picker=journey.locator('#jr-training .jr-itinerary')
        picker.locator('summary').click()
        stations=picker.locator('a[data-station]').evaluate_all("els=>els.map(e=>({key:e.dataset.station,text:e.textContent,href:e.getAttribute('href')}))")
        keys=[item['key'] for item in stations]
        assert keys[:2]==['#idea','#sec-ob'],keys
        assert [k for k in keys if k.startswith('#sec-') and k[5:].isdigit()]==[f'#sec-{i}' for i in range(1,22)]
        assert len(keys)==len(set(keys)) and keys[-1]=='#decision'
        assert keys[keys.index('#sec-12')+1]=='annex/'
        assert keys[keys.index('#sec-16')+1]=='map.html'
        assert not any(t in [item['text'] for item in stations] for t in ['أدوات الوثيقة','اسأل المساعد','البحث المحلي','مقترح للمؤلف','مكتبة المصادر','ملفات المشروع','مدخل الفيديوهات'])
        assert picker.locator('.jr-itinerary-group>strong').count()==6
        assert picker.locator('.jr-itinerary-group>strong').first.evaluate("e=>getComputedStyle(e).backgroundColor")=='rgb(245, 232, 206)'
        journey.screenshot(path=str(OUT/f'ordered-list-{width}.png'))
        picker.locator('summary').click()
        def hint_target(expected):
            expect(journey.locator('#jr-hint a')).to_have_attribute('href',expected,timeout=20000)
        def advance():
            journey.locator('#jr-hint a').evaluate('e=>e.click()')
        def choose_station(key):
            menu=journey.locator('#jr-training .jr-itinerary')
            expect(menu).to_be_visible()
            menu.evaluate('e=>e.open=true')
            menu.locator('a[data-station="'+key+'"]').evaluate('e=>e.click()')
        hint_target('#idea')
        advance()
        hint_target('#sec-ob')
        expect(journey.locator('#jr-hint .jr-current-place')).to_contain_text('الفكرة في صفحة واحدة')
        advance()
        hint_target('#sec-1')
        expect(journey.locator('#jr-hint .jr-current-place')).to_contain_text('عرض المشروع')
        advance()
        hint_target('#sec-2')
        expect(journey.locator('#jr-hint .jr-current-place')).to_contain_text('من أين بدأ المشروع')
        record(width=width,route='cover -> idea -> project presentation -> sec-1 -> sec-2; no reading report')
        choose_station('#sec-12')
        expect(journey.locator('#jr-training h3')).to_have_text('الحزم السبع',timeout=20000)
        expect(journey.locator('#jr-hint a')).to_contain_text('الملحق التنفيذي')
        advance()
        journey.wait_for_url('**/annex/**',timeout=20000)
        expect(journey.locator('#jr-panel')).to_be_visible(timeout=20000)
        expect(journey.locator('#jr-hint .jr-current-place')).to_contain_text('الملحق التنفيذي')
        expect(journey.locator('#jr-hint a')).to_contain_text('الجهات ونصيب كل جهة')
        snap=journey.evaluate("JSON.parse(sessionStorage.getItem('wathiqa.reading-journey.route'))")
        assert '#idea' in snap['visited'] and '#sec-ob' in snap['visited'] and '#sec-12' in snap['visited'],snap
        assert set(snap)=={'version','visited','goal','openAt'},snap
        assert journey.evaluate("localStorage.getItem('wathiqa.reading-journey')===null && sessionStorage.getItem('wathiqa.reading-journey.tab')===null")
        assert journey.locator('#jr-dialogue article').count()==0
        advance()
        journey.wait_for_url('**/#sec-13',timeout=20000)
        expect(journey.locator('#jr-panel')).to_be_visible(timeout=20000)
        expect(journey.locator('#jr-hint .jr-current-place')).to_contain_text('الجهات ونصيب كل جهة')
        expect(journey.locator('#jr-hint a')).to_contain_text('مستكشف الحركات')
        choose_station('#sec-16')
        expect(journey.locator('#jr-hint a')).to_contain_text('التجارب العالمية',timeout=20000)
        advance()
        journey.wait_for_url('**/map.html*',timeout=20000)
        expect(journey.locator('#jr-panel')).to_be_visible(timeout=20000)
        expect(journey.locator('#jr-hint .jr-current-place')).to_contain_text('التجارب العالمية')
        expect(journey.locator('#jr-hint a')).to_contain_text('معرض التجارب')
        assert not unexpected,unexpected
        record(width=width,route='sec-12 -> annex -> sec-13; sec-16 -> world experiences; navigation only automatically saved; no dialogs',stations=len(keys))
        # Local component navigation is distinct from the main itinerary.
        general=journey.locator('#jr-training .jr-general-itinerary')
        local=journey.locator('#jr-training .jr-component-itinerary')
        expect(local).to_be_visible()
        expect(general).to_be_visible()
        assert not local.evaluate('e=>e.open') and not general.evaluate('e=>e.open')
        local.locator('summary').click()
        assert local.locator('button[data-local-station]').count()==33
        assert local.locator('button[data-local-station]').first.get_attribute('data-local-station')=='world.0'
        general.evaluate('e=>e.open=true')
        ext=general.locator('a[data-station="explore.html"]')
        core=general.locator('a[data-station="#sec-1"]')
        assert ext.evaluate('e=>getComputedStyle(e).color')=='rgb(255, 220, 145)'
        assert core.evaluate('e=>getComputedStyle(e).color')=='rgb(255, 255, 255)'
        ext.evaluate('e=>e.click()')
        journey.wait_for_url('**/explore.html*',timeout=20000)
        expect(journey.locator('#jr-panel')).to_be_visible()
        local=journey.locator('#jr-training .jr-component-itinerary')
        expect(local).to_be_visible()
        local.locator('summary').click()
        assert local.locator('button[data-local-station]').count()==18
        keys=local.locator('button[data-local-station]').evaluate_all('els=>els.map(e=>e.dataset.localStation)')
        assert keys[:8]==['explore','explore.roles','explore.filter','explore.results','explore.detail','explore.mutual','explore.compare','explore.save'],keys
        expect(local.locator('button[data-local-station="explore"]')).to_have_attribute('aria-current','location')
        before=journey.evaluate('location.hash')
        local.locator('button[data-local-station="explore.filter"]').evaluate('e=>e.click()')
        expect(journey.locator('#jr-training h3')).to_have_text('تصفية الحركات')
        assert journey.evaluate('location.hash')==before
        assert abs(journey.locator('#filter-title').evaluate('e=>e.getBoundingClientRect().top'))<250
        local.evaluate('e=>e.open=true')
        expect(local.locator('button[data-local-station="explore.filter"]')).to_have_attribute('aria-current','location')
        local.locator('.jr-local-next').evaluate('e=>e.click()')
        expect(journey.locator('#jr-training h3')).to_have_text('النتائج')
        assert journey.evaluate('location.hash')==before
        assert abs(journey.locator('#results-title').evaluate('e=>e.getBoundingClientRect().top'))<250
        journey.goto('http://127.0.0.1:8765/explore.html#compare-kind=moves',wait_until='domcontentloaded')
        journey.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
        expect(journey.locator('#jr-training h3')).to_have_text('مستكشف الحركات')
        local=journey.locator('#jr-training .jr-component-itinerary')
        local.evaluate('e=>e.open=true')
        local.locator('button[data-local-station="explore.compare"]').evaluate('e=>e.click()')
        expect(journey.locator('#jr-training h3')).to_have_text('مقارنة عنصرين')
        assert journey.evaluate('location.hash')=='#compare-kind=moves'
        record(width=width,component='separate local station lists; map 33, explorer 18; gold external links; actual filter and results navigation; comparison selected explicitly without resetting URL')
        ordered.close()
        ctx.close()
    browser.close()
record(status='passed')
