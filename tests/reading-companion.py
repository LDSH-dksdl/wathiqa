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
    p.set_default_timeout(12000)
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
    for css in ['.document-tour-auto-skip','dialog[open] [data-close]','#explorer-tour[open] button[data-close]']:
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
    return next(v for v in state()['visits'] if v['key']==key)

def ask(q=Q):
    L('#wq-journey #jr-question').fill(q)
    L('#wq-journey #jr-question').press('Enter')
    pause()

def prepare(ctx):
    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE) and r.request.resource_type!='media' else r.abort())
    use(ctx.pages[0] if ctx.pages else ctx.new_page())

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
            assert p.evaluate("document.activeElement.matches('.gn-more summary')"), p.evaluate('document.activeElement.tagName')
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
