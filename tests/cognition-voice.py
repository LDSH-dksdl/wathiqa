"""Focused post-PR232 dialogue/voice checks. Synthetic questions, no external traffic."""
import json, os, shutil
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

OUT=Path(os.environ.get('EVIDENCE_DIR','cognition-evidence')); OUT.mkdir(exist_ok=True)
events=[]
def record(**data):
    events.append(data)
    (OUT/'results.json').write_text(json.dumps(events,ensure_ascii=False,indent=2))
    print(json.dumps(data,ensure_ascii=False),flush=True)

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('chromium'),args=['--no-sandbox'])
    for width in [1366,390]:
        context=browser.new_context(viewport={'width':width,'height':900})
        page=context.new_page(); page.set_default_timeout(20000)
        page.add_init_script("""(() => {
          const Native=window.Audio;window.__clips=[];
          window.Audio=function(...args){const clip=new Native(...args);window.__clips.push(clip);return clip};
        })()""")
        errors=[]; external=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        def intercept(r):
            if r.request.url.startswith('http://127.0.0.1:8766/') and r.request.method=='GET':r.continue_()
            else:external.append(r.request.url);r.abort()
        page.route('**/*',intercept)
        page.goto('http://127.0.0.1:8766/#sec-2',wait_until='domcontentloaded')
        page.evaluate("document.querySelector('#document-tour-auto[open] .document-tour-auto-skip')?.click()")
        page.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
        expect(page.locator('#jr-training h3')).to_have_text('السؤال الأم')
        def ask(q,contains=None):
            page.locator('#jr-question').fill(q);page.locator('#jr-question').press('Enter')
            article=page.locator('#jr-dialogue>article').last
            expect(article.locator('p').first).to_have_text(q)
            answer=article.locator('p').nth(1).inner_text()
            record(width=width,question=q,answer=answer,links=article.locator('a').all_text_contents())
            if contains:assert contains in answer,(q,answer)
            return answer
        ask('اشرح القسم ١٥','القياس')
        ask('شو الدليل؟')
        ask('ما شروط تدريب المعلم؟','تدريب المعلم')
        ask('اعطيني مثال')
        ask('ما مصدر الحزم السبع؟','الحزم السبع')
        ask('شو يعني الموجود والممكن؟','الموجود')
        first=ask('ما فهمت')
        second=ask('ما فهمت')
        assert first!=second
        ask('من فاز بكأس العالم سنة ٢٠٢٢؟','لم أجد')
        ask('شو الدليل؟','لم أستند')
        ask('ايش يعني القسم ١٣','الجهة')
        for q in ['شنو يعني القسم ۱۳','اشرح القسم 13']:
            answer=ask(q)
            assert 'تدريب المعلم' not in answer and 'لم أجد' not in answer
        # A new subject must win over the old one even in a question about evidence.
        ask('ما شروط تدريب المعلم؟','تدريب المعلم')
        ask('شو الدليل؟','تدريب المعلم')
        page.evaluate("location.hash='sec-3'")
        expect(page.locator('#jr-training h3')).to_contain_text('الغاية')
        ask('اعطيني مثال','تدريب المعلم')
        # Handoff carries the discussed topic, remains editable/cancelable, sends nothing.
        drafts=[]
        def cancel_draft(dialog):drafts.append(dialog.default_value);dialog.dismiss()
        page.on('dialog',cancel_draft)
        article=page.locator('#jr-dialogue>article').last
        article.locator('summary').click()
        article.locator('.assistant-handoff').click()
        assert 'تدريب المعلم' in drafts[-1]
        page.remove_listener('dialog',cancel_draft)
        record(width=width,handoff='topic retained in reviewable draft; cancel tested')
        ask('احكيلي عن نتيجة مباراة البرازيل','لم أجد')
        # A local installed recognizer is preferred; transcript is a draft only.
        page.evaluate("""() => {
          window.__starts=0;window.__aborts=0;
          window.SpeechRecognition=class {
            static async available(){return 'available'}
            start(){window.__recognizer=this;window.__starts++}
            abort(){window.__aborts++}
          };
        }""")
        dialogs=[]
        def accept(dialog):dialogs.append(dialog.message);dialog.accept()
        page.on('dialog',accept)
        count=page.locator('#jr-dialogue>article').count()
        page.locator('#jr-voice').click()
        page.wait_for_function('window.__starts===1')
        assert page.evaluate('window.__recognizer.processLocally') is True
        assert 'هذا الجهاز' in dialogs[-1]
        page.evaluate("window.__recognizer.onresult({results:[[{transcript:'ما شروط تدريب المعلم؟'}]]})")
        expect(page.locator('#jr-question')).to_have_value('ما شروط تدريب المعلم؟')
        assert page.locator('#jr-dialogue>article').count()==count
        # Late callbacks from a stopped session must not overwrite a new draft.
        page.locator('#jr-question').fill('مسودة جديدة')
        page.evaluate("window.__recognizer.onresult({results:[[{transcript:'نتيجة متأخرة'}]]})")
        expect(page.locator('#jr-question')).to_have_value('مسودة جديدة')
        record(width=width,local_recognition='mock capability and lifecycle passed',auto_send=False)
        # No silent fallback when local recognition is unavailable.
        page.remove_listener('dialog',accept)
        def decline(dialog):dialogs.append(dialog.message);dialog.dismiss()
        page.on('dialog',decline)
        page.evaluate("window.SpeechRecognition.available=async()=> 'unavailable'")
        page.locator('#jr-voice').click()
        page.wait_for_timeout(150)
        assert 'الإملاء الخارجي' in dialogs[-1]
        assert page.evaluate('window.__starts')==1
        record(width=width,external_recognition_declined=True)
        # Capability resolution arriving after stop must not prompt or start.
        page.evaluate("() => {window.SpeechRecognition.available=()=>new Promise(r=>window.__resolveVoice=r)}")
        page.locator('#jr-voice').click()
        page.wait_for_function('!!window.__resolveVoice')
        page.locator('#jr-stop').evaluate('e=>e.click()')
        before=len(dialogs)
        page.evaluate("window.__resolveVoice('available')")
        page.wait_for_timeout(150)
        assert len(dialogs)==before
        assert page.evaluate('window.__starts')==1
        page.locator('#jr-question').fill('')
        page.locator('#jr-settings').click()
        page.locator('#jr-sample').click()
        page.wait_for_function('window.__clips.some(c=>c.currentTime>0.15&&!c.paused)')
        expect(page.locator('#jr-stop')).to_be_visible()
        page.locator('#jr-stop').click()
        expect(page.locator('#jr-stop')).to_be_hidden()
        assert page.evaluate('window.__clips.every(c=>c.paused)')
        record(width=width,audio='real approved sample playback/stop control',errors=errors,external=external)
        assert not errors,errors
        page.screenshot(path=str(OUT/f'dialogue-{width}.png'))
        for path in ['creative-gallery.html','reading-12-13.html','national-readiness/','national-readiness/institutional.html','national-readiness/lab.html']:
            page.goto('http://127.0.0.1:8766/'+path,wait_until='domcontentloaded')
            expect(page.locator('#jr-toggle')).to_be_attached()
        record(width=width,strict_pages='five CSP/SRI readers loaded')
        for path in ['explore.html','references/','national-readiness/lab.html']:
            page.goto('http://127.0.0.1:8766/'+path,wait_until='domcontentloaded')
            if path=='references/':
                page.locator('#tour-close').click()
            page.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
            expect(page.locator('#jr-training h3')).to_be_visible()
            page.wait_for_timeout(600) # Let the component's initial tab/hash activation settle.
            ask('ما شروط تدريب المعلم؟','تدريب المعلم')
            assert urlsplit(page.url).path=='/'+path
        record(width=width,cross_component_retrieval=True,external_requests=external)
        assert not external
        context.close()
    browser.close()
