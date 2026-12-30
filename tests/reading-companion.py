"""Run with Playwright for Python against a local checkout, with media and third-party requests blocked."""
import json, os, re, shutil, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = os.environ.get('READER_URL', 'http://127.0.0.1:3000/').rstrip('/')+'/'
OUT = Path(os.environ.get('READER_EVIDENCE', '/tmp/reader-evidence'))
OUT.mkdir(exist_ok=True, parents=True)
KEY = 'wathiqa.reading-journey'
AI_KEY = 'wq-public-conversations-v1:document'
Q = 'قرأت المسار القصير ثم الحزم؛ أين أذهب الآن؟ وما الذي لم يكفِ بعد للتمكن؟'
errors = []
results = []

def record(name, **details):
    row = dict(test=name, **details)
    print(json.dumps(row, ensure_ascii=False), flush=True)
    results.append(row)
    (OUT/'results.json').write_text(json.dumps(results, ensure_ascii=False, indent=2)+'\n')

def use(page):
    global p, L
    p, L = page, page.locator
    p.set_default_navigation_timeout(90000)
    p.set_default_timeout(45000)
    intro = p.locator("#document-tour-auto[open]")
    p.add_locator_handler(intro, lambda: intro.locator("button.document-tour-auto-skip").first.click())
    p.on('pageerror', lambda e: errors.append(str(e)[:160]))
    p.on('console', lambda m: errors.append(m.text[:160]) if 'Content Security Policy' in m.text else None)

def pause(ms=430):
    p.wait_for_timeout(ms)

def click(css):
    L(css).first.click()
    pause()

def load(path=''):
    p.goto(BASE+path, wait_until='domcontentloaded')
    ready()

def ready():
    L('#wq-journey #jr-toggle').wait_for()
    pause(540)
    for css in ['dialog[open] [data-close]','#explorer-tour[open] button[data-close]']:
        if L(css).first.is_visible():
            click(css)

def open_panel(opened=True):
    if L('#wq-journey #jr-panel').is_visible() != opened:
        click('#wq-journey #jr-toggle')
    assert L('#wq-journey #jr-panel').is_visible() == opened

def rect(css):
    box = L(css).first.bounding_box()
    assert box, css
    return [round(box[k],1) for k in ('x','y','width','height')]

def apart(a,b):
    x,y,w,h=a
    u,v,j,k=b
    assert x+w<=u+.2 or u+j<=x+.2 or y+h<=v+.2 or v+k<=y+.2, (a,b)

def shot(name):
    p.screenshot(path=OUT/(name+'.jpg'), quality=87)

def state():
    return p.evaluate('k=>JSON.parse(localStorage.getItem(k))',KEY)

def point(key):
    p.wait_for_function('([name,key])=>JSON.parse(localStorage.getItem(name))?.visits.some(v=>v.key===key)',arg=[KEY,key])
    return next(v for v in state()['visits'] if v['key']==key)

def ask(q=Q):
    L('#wq-journey #jr-question').fill(q)
    L('#wq-journey #jr-question').press('Enter')
    pause()

def prepare(ctx):
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE) and r.request.resource_type!='media' else r.abort())
    use(ctx.pages[0] if ctx.pages else ctx.new_page())

def guidance():
    load()
    open_panel()
    click('#jr-save')
    for question,claims,needs_clarify in [
        ('ما قرأت الحزم', {'#sec-12':'unread'}, False),
        ('ما اطلعت على الحزم', {'#sec-12':'unread'}, False),
        ('هل قرأت الحزم؟', {}, True),
        ('قرأت الحزم لكن لم أفهمها', {'#sec-12':'review'}, False),
        ('قرأت الحزم، لكن لم أفهمها', {'#sec-12':'review'}, False),
        ('قرأت الحزم ولكن لم أفهمها', {'#sec-12':'review'}, False),
        ('لا أظن أنني فهمت الحزم', {'#sec-12':'review'}, True),
        ('قرأت المسار القصير والحزم، لكن لم أفهمها', {'#short':'read','#sec-12':'read'}, True),
        ('ما قرأت الحزم، وقرأت الحزم', {'#sec-12':'unread'}, True),
        ('قرأت المسار القصير ثم الحزم؛ أين أذهب الآن؟ وما الذي لم يكفِ بعد للتمكن؟', {'#short':'read','#sec-12':'read'}, False),
    ]:
        ask(question)
        message=state()['messages'][-1]
        assert message['claims']==claims, (question, message)
        if needs_clarify:
            assert 'هل تخبرني' in message['answer'], message
        if claims.get('#sec-12') in ('review','unread') and not needs_clarify:
            assert message['next']=='#sec-12', message
        record('guidance',question=question,claims=claims,next=message['next'],clarify=needs_clarify)
    ask('أتحقق من المصادر')
    click('#jr-dialogue article:last-child a')
    assert L('#wq-kb-panel').is_visible()
    record('source library opened')
    # Cross-component open from annex & observatory + return to reading position
    for src_path in ('annex/index.html#move=أ1','observatory/index.html'):
        load(src_path)
        open_panel()
        ask('أتحقق من المصادر')
        click('#jr-dialogue article:last-child a')
        p.wait_for_url('**/index.html**',timeout=15000)
        p.wait_for_selector('#wq-kb-panel:not([hidden])',timeout=15000)
        assert L('#wq-kb-panel').is_visible(), f'source library hidden from {src_path}'
        assert not L('#document-tour-auto[open]').count(), f'tour blocked #wq-kb-fab from {src_path}'
        shot('from-'+src_path.split('/')[0]+'-sources')
        # Close source library, open companion, verify return station & navigate back
        click('#wq-kb-close')
        open_panel()
        ret_key=src_path.split('#')[0].replace('index.html','')
        click(f'#jr-trail a[data-key^="{ret_key}"]')
        p.wait_for_url(f'**/{ret_key}**',timeout=15000)
        pause(500)
        if '#move=' in src_path:
            assert 'move=' in p.url, p.url
        record('cross-component source library roundtrip',source=src_path,returned_to=p.url)

def menus():
    for w,h in [(1366,800),(390,844),(320,740),(683,400)]:
        p.set_viewport_size(dict(width=w,height=h))
        load()
        for opened in [False,True]:
            open_panel(opened)
            code=str(w)+('-open' if opened else '-folded')
            shot(code)
            assert p.evaluate('document.documentElement.scrollWidth')<=w
            if w==1366:
                assert rect('.vw-end')[0]<rect('#journey-slot')[0]<rect('.vw-tabs')[0]
            trigger=L('.gn-more summary')
            trigger.focus()
            p.keyboard.press('Enter')
            pause()
            menu,card=rect('.gn-panel'),rect('#wq-journey #jr-card')
            apart(menu,card)
            assert L('.gn-panel .gn-card').count()>=8
            shot(code+'-menu')
            p.keyboard.press('Tab')
            assert p.evaluate("document.activeElement.matches('.gn-panel a')")
            p.keyboard.press('Escape')
            assert p.evaluate("document.activeElement.matches('.gn-more summary')")
            click('.gn-more summary')
            click('.gn-panel a[href="./annex/"]')
            ready()
            assert '/annex/' in p.url
            p.go_back(wait_until='domcontentloaded')
            ready()
            assert L('#jr-panel').is_visible()==opened, (p.url,opened)
            L('.gn-more summary:focus').wait_for()
            click('.dt-btn')
            apart(rect('.dt-panel'),rect('#journey-slot'))
            p.keyboard.press('Escape')
            assert p.evaluate("document.activeElement.matches('.dt-btn')")
            click('#jr-toggle')
            assert L('#jr-panel').is_visible()!=opened
            open_panel(opened)
            record(code,menu=menu,companion=card,returnFocus=True)
        open_panel(False)
        click('.dt-btn')
        click('[data-toc]')
        assert p.url.endswith('#sec-toc'),p.url
        click('[data-z="+"]')
        assert float(L('#pages').get_attribute('data-zoom'))>1
        click('[data-z="-"]')
        assert float(L('#pages').get_attribute('data-zoom'))==1
        record('contents and zoom',width=w)

def journey(ctx):
    p.set_viewport_size(dict(width=1366,height=800))
    load()
    open_panel()
    assert state() is None
    click('#jr-save')
    click('a.rm-ln[href="#sec-sp"]')
    assert point('#short')['status']=='زرت'
    L('#jr-status').select_option('قرأت')
    pause()
    click('#jr-hint a')
    assert p.url.endswith('#sec-12')
    ask()
    assert state()['messages'][-1]['next']=='#sec-13'
    assert point('#sec-12')['status']=='زرت'
    click('#jr-dialogue a')
    assert p.url.endswith('#sec-13')
    assert point('#sec-13')['status']=='زرت'
    click('.vw-orientation [data-orientation=landscape]')
    pause(850)
    p.evaluate('window.scrollBy(0,175)')
    pause(620)
    saved=point('#sec-13')
    assert saved['orientation']=='landscape'
    assert saved['offset']>.05
    shot('journey')
    p.emulate_media(media='print')
    assert L('#wq-journey').is_hidden() and L('#journey-slot').is_hidden()
    assert L('#pages .page:visible').count()>118
    p.emulate_media(media='screen')
    pause()
    saved=point('#sec-13')
    record('reading route and landscape print',stations=[v['key'] for v in state()['visits']],offset=saved['offset'])
    click('.gn-more summary')
    click('.gn-panel a[href="./annex/"]')
    ready()
    open_panel()
    assert L('#jr-dialogue .question').text_content()==Q
    ask('ما التالي؟')
    assert len(state()['messages'])==2
    open_panel(False)
    click('#opportunity > summary')
    with ctx.expect_page() as tab:
        L('a[href="../explore.html"]:visible').first.click()
    use(tab.value)
    ready()
    open_panel()
    assert len(state()['messages'])==2
    ask('أريد أن أطبق')
    assert state()['goal']=='apply'
    open_panel(False)
    click('.nav-more-btn')
    click('a[href="observatory/"]:visible')
    ready()
    open_panel()
    assert len(state()['messages'])==3
    shot('cross-component')
    assert {v['key'] for v in state()['visits']} >= {'annex/','explore.html','observatory/'}
    record('annex to explorer to observatory',messages=3)
    p.evaluate("localStorage.setItem('vw-orientation','portrait');localStorage.setItem('vw-order','ip')")
    # Compare against the station the reader actually selected after leaving the menu.
    saved=point('#sec-13')
    click('#jr-trail a[data-key="#sec-13"]')
    ready()
    pause(1400)
    restored=point('#sec-13')
    assert L('#pages').get_attribute('data-orientation')=='landscape'
    assert L('#pages').get_attribute('data-order')==saved['order']
    assert restored['source']==saved['source']
    assert abs(restored['offset']-saved['offset'])<.015, (restored,saved)
    assert L('#jr-trail a[aria-current]').get_attribute('data-key')=='#sec-13'
    record('exact return',source=restored['source'],offset=restored['offset'],order=restored['order'])
    return state()

def restart(ctx, history):
    load('books/')
    open_panel()
    assert len(state()['messages'])==3 and state()['id']==history['id']
    assert state()['dialogue']==history['dialogue'] and state()['goal']=='apply'
    assert point('#short')['status']=='قرأت'
    record('browser restart',messages=3)
    original=p
    use(ctx.new_page())
    load('guide.html')
    open_panel()
    p.evaluate("k=>localStorage.setItem(k,'unchanged')",AI_KEY)
    L('#jr-status').select_option('أحتاج مراجعة')
    pause()
    assert point('guide.html')['status']=='أحتاج مراجعة'
    L('#jr-status').select_option('زرت')
    pause()
    assert point('guide.html')['status']=='زرت'
    click('#jr-manage')
    click('#jr-remove')
    assert not any(v['key']=='guide.html' for v in state()['visits'])
    p.once('dialog',lambda d:d.accept())
    click('#jr-clearChat')
    assert not state()['messages'] and state()['visits']
    assert original.locator('#jr-dialogue article').count()==0
    p.once('dialog',lambda d:d.accept())
    click('#jr-forget')
    assert state() is None and original.locator('#jr-trail a').count()==0
    assert p.evaluate('k=>localStorage.getItem(k)',AI_KEY)=='unchanged'
    original.reload(wait_until='domcontentloaded')
    pause(700)
    assert state() is None
    record('correction, multi-tab delete and assistant isolation',tabs=2)

def voice_and_fallback(ctx):
    load('#sec-12')
    open_panel()
    click('#jr-save')
    p.evaluate("""() => {
      window.starts=window.aborts=window.voiceCount=window.cancelled=0;
      window.SpeechRecognition=class {
        start(){window.starts++;window.mockMic=this}
        abort(){window.aborts++}
      };
      window.speechSynthesis.getVoices=()=>[{lang:'ar-SA',localService:true}];
      window.SpeechSynthesisUtterance=class{constructor(t){this.text=t}};
      window.speechSynthesis.speak=u=>{window.voiceCount++;window.said=u.text};
      window.speechSynthesis.cancel=()=>window.cancelled++;
    }""")
    p.once('dialog',lambda d:d.dismiss())
    click('#jr-voice')
    assert p.evaluate('starts')==0
    p.once('dialog',lambda d:d.accept())
    click('#jr-voice')
    assert p.evaluate('starts')==1
    p.evaluate("mockMic.onresult({results:[[{transcript:'قرأت الحزم'}]]})")
    assert L('#jr-question').input_value()=='قرأت الحزم'
    L('#jr-question').press('Enter')
    pause()
    click('#jr-dialogue button:has-text("استمع")')
    assert p.evaluate('voiceCount')==1 and p.evaluate('said')==state()['messages'][0]['answer']
    p.keyboard.press('Escape')
    assert p.evaluate('cancelled')==1
    assert L('#jr-toggle').evaluate('e=>e.getRootNode().activeElement===e')
    open_panel()
    p.once('dialog',lambda d:d.accept())
    click('#jr-voice')
    p.evaluate("dispatchEvent(new PageTransitionEvent('pagehide'));mockMic.onresult({results:[[{transcript:'متأخر'}]]})")
    assert p.evaluate('aborts')==2 and L('#jr-question').input_value()==''
    p.evaluate("window.SpeechRecognition=window.webkitSpeechRecognition=undefined; speechSynthesis.getVoices=()=>[]")
    click('#jr-voice')
    assert 'اكتب' in L('#jr-notice').text_content()
    click('#jr-dialogue button:has-text("استمع")')
    assert 'متاحة للقراءة' in L('#jr-notice').text_content()
    record('simulated voice',consent=True,lateResultIgnored=True,textFallback=True)
    ctx.set_offline(True)
    ask()
    assert state()['messages'][-1]['next']=='#sec-13'
    click('#jr-dialogue article:last-child a')
    assert point('#sec-13')['status']=='زرت'
    click('#jr-trail a[data-key="#sec-12"]')
    pause(850)
    assert L('#jr-trail a[aria-current]').get_attribute('data-key')=='#sec-12'
    ctx.set_offline(False)
    record('offline guidance and same-document return')
    open_panel()
    click('#jr-dialogue article:first-child button:has-text("للمساعد")')
    assert L('#wq-q').input_value()=='قرأت الحزم'
    L('#wq-q').fill('الحزم')
    L('#wq-q').press('Enter')
    L('#wq-results > *').first.wait_for()
    click('#ai-close')
    assert len(state()['messages'])==2
    record('explicit handoff and original local search')
    use(ctx.new_page())
    p.add_init_script("""const realGet=Storage.prototype.getItem;
    Storage.prototype.getItem=function(k){
      if(k==='wathiqa.reading-journey')throw new DOMException('disabled','SecurityError');
      return realGet.call(this,k);
    }""")
    load('books/')
    open_panel()
    click('#jr-save')
    ask()
    assert 'تعذّر الحفظ' in L('#jr-warning').inner_text()
    assert L('#jr-dialogue article').count()==1
    record('denied storage, temporary dialogue')

def quota(ctx):
    # Simulate the documented preview in the browser only. All chat requests end in the fixture.
    use(ctx.new_page())
    posts=[]
    origin='http://127.0.0.1:8765/'
    def intercept(route):
        req=route.request
        if req.url.startswith(origin):
            if req.url.endswith('assistant/config.json'):
                return route.fulfill(json={'publicPreview':True,'live':True,'protocol':3})
            if req.resource_type!='media':
                return route.fulfill(response=route.fetch(url=BASE+req.url[len(origin):]))
        if req.url.endswith('/chat'):
            headers={'Access-Control-Allow-Origin':origin.rstrip('/'),'Access-Control-Allow-Methods':'POST','Access-Control-Allow-Headers':'content-type'}
            if req.method=='OPTIONS':
                return route.fulfill(status=204,headers=headers)
            posts.append(req.post_data_json)
            return route.fulfill(status=429,headers=headers,json={'error':'cap','limit':12})
        route.abort()
    p.route('**/*',intercept)
    p.goto(origin+'#sec-12',wait_until='domcontentloaded')
    ready()
    open_panel()
    ask('سؤال سابق')
    ask()
    click('#jr-dialogue article:last-child button:has-text("للمساعد")')
    assert not posts and L('#ai-q').input_value()==Q
    click('#ai-send')
    L('#ai-body').get_by_text('انتهت حصتك',exact=False).wait_for()
    assert len(posts)==1 and posts[0]['messages']==[dict(role='user',content=Q)]
    click('#ai-close')
    open_panel()
    ask()
    assert L('#jr-dialogue article:last-child a').get_attribute('href')=='#sec-13'
    assert len(posts)==1
    record('simulated quota 429',messagesSentToFixture=1,automaticRequests=0)

def components():
    js=Path('assets/site/companion.js').read_text()
    paths=re.findall(r"'([^']*)': ",js.split('const pages = {')[1].split('};')[0])
    for width in [320,390,1366]:
        p.set_viewport_size(dict(width=width,height=800))
        for path in paths[1:]:
            if width!=390 and path not in ('annex/','observatory/','development/build-record.html','map.html'):continue
            load(path)
            assert p.evaluate('document.documentElement.scrollWidth')<=width+1,path
            x,y,w,h=rect('#jr-toggle')
            assert x+w>width-26,(path,x,w)
            if L('#ai-fab').is_visible():
                assert rect('#ai-fab')[0]<32,path
                apart(rect('#ai-fab'),rect('#jr-toggle'))
            if L('.wq-tour-reopen').count():
                assert L('.wq-tour-reopen').count()==1
                assert L('.wq-tour-reopen').inner_text()=='دليل الاستخدام'
                x,y,w,h=rect('.wq-tour-reopen')
                assert x>=0 and x+w<=width+1 and y<120,(path,x,y)
                click('.wq-tour-reopen')
                assert L('dialog.wq-tour-open[open]').is_visible()
                p.keyboard.press('Escape')
                assert p.evaluate("document.activeElement.matches('.wq-tour-reopen')")
                open_panel()
                apart(rect('#jr-card'),rect('#ai-fab'))
                shot(path.split('/')[0]+'-'+str(width))
                p.keyboard.press('Escape')
                assert L('#jr-panel').is_hidden()
            record('component',path=path,width=width)

def phone():
    p.set_viewport_size(dict(width=390,height=844))
    load()
    open_panel()
    click('#jr-save')
    click('a.rm-ln[href="#sec-sp"]')
    pause()
    assert point('#short')
    click('#jr-hint a')
    assert point('#sec-12')
    ask()
    assert state()['messages'][-1]['next']=='#sec-13'
    click('#jr-dialogue article:last-child a')
    pause()
    assert point('#sec-13')
    assert rect('#jr-toggle')[1]>=0
    shot('mobile-reading')
    ask('لم أفهم الجهات')
    assert state()['messages'][-1]['next']=='#sec-13'
    ask('ماذا بعد؟')
    assert state()['messages'][-1]['next']=='#sec-13'
    L('#jr-status').select_option('فهمت')
    pause()
    ask('ماذا بعد؟')
    assert state()['messages'][-1]['next']=='explore.html'
    record('mobile reading and explicit correction',width=390)


def anchor():
    p.set_viewport_size(dict(width=1180,height=756))
    load('#cover')
    before=p.evaluate('scrollY')
    for expanded in [True,False]:
        open_panel(expanded)
        header=rect('.vw-bar')
        cover=rect('#pages #cover')
        assert abs(p.evaluate('scrollY')-before)<1
        assert cover[1]>=header[1]+header[3]-1,(header,cover)
        record('cover position',expanded=expanded,header=header,cover=cover)

def zoom():
    # Match the layout viewport at 200% page zoom on a 1366x800 display.
    p.set_viewport_size(dict(width=683,height=400))
    load('#sec-12')
    for opened in [False,True]:
        open_panel(opened)
        click('[data-z="+"]')
        factor=float(L('#pages').get_attribute('data-zoom'))
        assert factor>1
        click('.gn-more summary')
        menu,card=rect('.gn-panel'),rect('#jr-card')
        apart(menu,card)
        shot('zoom-'+('open' if opened else 'folded'))
        click('.gn-panel a[href="./annex/"]')
        ready()
        assert '/annex/' in p.url
        p.go_back(wait_until='domcontentloaded')
        ready()
        assert L('#jr-panel').is_visible()==opened
        L('.gn-more summary:focus').wait_for()
        record('2x scale and reader zoom',factor=factor,expanded=opened,menu=menu,card=card)
    open_panel(False)
    p.emulate_media(media='print')
    assert L('#wq-journey').is_hidden()
    assert L('#pages .page:visible').count()==118
    record('portrait print',pages=118)

if __name__=='__main__':
    import sys
    selected=sys.argv[1:] or ['guidance','menus','journey','fallback','components','phone','zoom','anchor']
    with sync_playwright() as pw:
        for case in selected:
            with tempfile.TemporaryDirectory() as profile:
                def browser():
                    ctx=pw.chromium.launch_persistent_context(profile,executable_path=shutil.which('chromium'),
                        viewport=dict(width=1366,height=800),locale='ar',device_scale_factor=2 if case=='zoom' else 1,has_touch=(case=='phone'),is_mobile=(case=='phone'))
                    prepare(ctx)
                    return ctx
                ctx=browser()
                try:
                    if case=='guidance':
                        guidance()
                    elif case=='journey':
                        saved=journey(ctx)
                        ctx.close()
                        ctx=browser()
                        restart(ctx,saved)
                    elif case=='fallback':
                        voice_and_fallback(ctx)
                        quota(ctx)
                    elif case=='menus':
                        menus()
                    elif case=='components':
                        components()
                    elif case=='anchor':
                        anchor()
                    elif case=='zoom':
                        zoom()
                    elif case=='phone':
                        phone()
                    else:
                        raise ValueError(case)
                finally:
                    ctx.close()
                assert not errors,errors[:4]
                record('complete',suite=case)
