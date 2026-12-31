"""New, synthetic, network-isolated dialogue journeys; no videos or live assistant."""
import hashlib, json, os, shutil
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE='http://127.0.0.1:8765/'
OUT=Path('companion-dialogue-evidence'); OUT.mkdir(exist_ok=True)
events=[]
def record(**v):
    events.append(v)
    (OUT/'journeys.json').write_text(json.dumps(events,ensure_ascii=False,indent=2))
    print(json.dumps(v,ensure_ascii=False),flush=True)
def ask(page,q):
    page.locator('#jr-question').fill(q)
    page.locator('#jr-question').press('Enter')
    msg=page.locator('#jr-dialogue>article').filter(has_text=q)
    msg.wait_for(timeout=25000)
    answer=msg.locator('p').nth(1).inner_text()
    record(question=q,answer=answer)
    return msg,answer
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox'])
    for width,url in [(1366,'#sec-2'),(390,'explore.html')]:
        ctx=browser.new_context(viewport={'width':width,'height':870 if width>500 else 844})
        page=ctx.new_page(); page.set_default_timeout(12000); page.set_default_navigation_timeout(55000)
        errors=[];blocked=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        def route(r):
            u=r.request.url
            if r.request.method=='GET' and u.startswith(BASE) and (r.request.resource_type!='media' or '/reading-audio/' in u):
                r.continue_()
            else:
                blocked.append((r.request.method,u));r.abort()
        page.route('**/*',route)
        page.add_init_script("""window.clips=[];const play=Audio.prototype.play;
        Audio.prototype.play=function(){window.clips.push(this);return play.call(this)}""")
        page.goto(BASE+url,wait_until='domcontentloaded')
        page.evaluate("document.querySelector('#document-tour-auto[open] .document-tour-auto-skip')?.click()")
        page.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
        expect(page.locator('#jr-question')).to_be_visible()
        expect(page.locator('#jr-training h3')).to_be_visible(timeout=20000)
        if width==1366:
            # Give a real gesture before playback. Test a new dialogue, not the sample button.
            m,a=ask(page,'اشرح لي الفرق بين الموجود والممكن والنتيجة')
            assert 'القاعة' in a and 'الشرط' in a
            page.wait_for_function("clips.some(a=>a.currentSrc.includes('/review.')&&a.currentTime>0.1)")
            record(width=width,audio='review',actual_playback=True)
            page.locator('#jr-stop').evaluate('e=>{if(!e.hidden)e.click()}')
            m,a=ask(page,'جرّبيني')
            assert 'قاعة' in a
            expect(page.locator('#jr-training .jr-practice')).to_be_visible()
            m,a=ask(page,'ما الشرط الذي أحتاجه؟')
            assert 'الموعد' in a
            expect(page.locator('#jr-training .jr-practice')).to_be_visible()
            assert page.locator('#jr-training textarea,#jr-training input[type=search]').count()==0
            assert page.locator('#jr-question').get_attribute('placeholder').startswith('اكتب جوابك')
            m,a=ask(page,'أقترح فتح القاعة مساء حتى يتمكن الموظفون من الحضور')
            assert 'الانتفاع' in a and 'لا أحكم على صحة الإجابة الحرة آليًا' in a and 'الموظفون' in a
            m,a=ask(page,'ما الدليل على نجاح اقتراح الموعد؟')
            assert 'إعلان الموعد الجديد ليس شاهدًا' in a
            m,a=ask(page,'أريد مراجع السؤال الأم ومصادره')
            assert 'المراجع المرتبطة بهذا القسم' in a
            expect(m.get_by_text('افتح مكتبة المصادر',exact=True)).to_be_visible()
            page.wait_for_function("clips.some(a=>a.currentSrc.includes('/sources.')&&a.currentTime>0.1)")
            record(width=width,audio='sources',actual_playback=True)
            page.locator('#jr-stop').evaluate('e=>{if(!e.hidden)e.click()}')
            page.screenshot(path=str(OUT/'desktop-dialogue.png'))
            m.get_by_text('افتح مكتبة المصادر',exact=True).click()
            expect(page.locator('#wq-kb-panel')).to_be_visible()
            page.locator('#wq-kb-close').click()
            page.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
            record(width=width,source_library='opened by contextual link')
            # Check a different chapter without playing any of its media.
            page.evaluate("location.hash='#sec-12'")
            expect(page.locator('#jr-training h3')).to_have_text('الحزم السبع',timeout=20000)
            page.wait_for_function("clips.some(a=>a.currentSrc.includes('/bundles.')&&a.currentTime>0.1)",timeout=12000)
            record(width=width,audio='bundles',actual_playback=True)
        else:
            m,a=ask(page,'حدثيني عن ما يُحكم به على المعلم والمدرسة')
            assert 'قياس قبلي وبعدي' in a
            expect(m.get_by_text('افتح موضع «ما يُحكم به على المعلم والمدرسة»',exact=True)).to_be_visible()
            m,a=ask(page,'طيب ما الشروط قبل البدء؟')
            assert 'لا محاسبة قبل التأهيل' in a and 'ما يُطلب في التقويم' in a and 'تدريب المعلم' in a
            m,a=ask(page,'اشرحها بكلام أبسط')
            assert 'قبل التغيير' in a and 'مماثلة في الصعوبة' in a
            page.wait_for_function("clips.some(a=>a.currentSrc.includes('/review.')&&a.currentTime>0.1)")
            record(width=width,audio='review',actual_playback=True)
            page.locator('#jr-enable').click()
            assert page.evaluate('clips.every(a=>a.paused)')
            count=page.evaluate('clips.length')
            m,a=ask(page,'اشرح لي ما يُطلب في التقويم')
            assert 'تعليل' in a
            assert page.evaluate('clips.length')==count
            record(width=width,mute='no additional audio started')
            m,a=ask(page,'أريد معرفة move-ت1')
            assert 'ما يُطلب في التقويم' in a
            assert page.locator('#jr-training input[type=search]').count()==0
            page.screenshot(path=str(OUT/'mobile-dialogue.png'))
        assert page.locator('#jr-card').bounding_box()['width']<=width+1
        assert page.evaluate("localStorage.getItem('wathiqa.reading-journey')===null && sessionStorage.getItem('wathiqa.reading-journey.tab')===null")
        assert not errors,errors
        record(width=width,privacy='no journey stored without consent',page_errors=errors,blocked_requests=len(blocked))
        if width==1366:
            page.locator('#jr-save').click()
            page.wait_for_function("JSON.parse(localStorage.getItem('wathiqa.reading-journey')||'{}').messages?.some(m=>m.q.includes('أقترح فتح القاعة مساء'))")
            page.reload(wait_until='domcontentloaded')
            page.evaluate("document.querySelector('#document-tour-auto[open] .document-tour-auto-skip')?.click()")
            page.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
            expect(page.locator('#jr-training h3')).to_have_text('الحزم السبع',timeout=20000)
            expect(page.locator('#jr-dialogue').get_by_text('الحوار السابق',exact=True)).to_be_visible()
            assert page.locator('#jr-dialogue').get_by_text('أقترح فتح القاعة مساء حتى يتمكن الموظفون من الحضور',exact=False).count()>0
            record(width=width,resume='same chapter and saved practice after explicit consent')
        ctx.close()
    browser.close()
record(status='passed',script_sha256=hashlib.sha256(Path('assets/site/companion.js').read_bytes()).hexdigest())
