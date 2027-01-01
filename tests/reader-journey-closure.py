"""Post-PR233 integration: actual navigation, route privacy and coexistence.
No video playback, external services, or human reading-completion claims."""
import json, os, shutil
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
WIDTH=int(os.environ.get('WIDTH','1366'))
BASE=os.environ.get('BASE','http://127.0.0.1:8765/')
OUT=Path(os.environ.get('OUT','journey-closure-evidence')); OUT.mkdir(exist_ok=True)
events=[]
def record(**v):
    events.append(v)
    print(json.dumps(v,ensure_ascii=False),flush=True)
    (OUT/f'journey-{WIDTH}.json').write_text(json.dumps(events,ensure_ascii=False,indent=2))
manifest=json.loads(Path('assets/site/reading-guidance/manifest.json').read_text())
cards=manifest['cardIndex']
def page_path(key):
    return key+'index.html' if key.endswith('/') else key
def general(page): return page.locator('#jr-training .jr-general-itinerary')
def local(page): return page.locator('#jr-training .jr-component-itinerary')
def open_reader(page):
    page.evaluate("document.querySelector('#document-tour-auto[open] .document-tour-auto-skip')?.click()")
    page.locator('#jr-toggle').evaluate('e=>{if(e.ariaExpanded!=="true")e.click()}')
    expect(page.locator('#jr-training h3')).to_be_visible(timeout=20000)
def choose(page,key):
    menu=general(page)
    expect(menu).to_be_visible(timeout=20000)
    menu.evaluate('e=>e.open=true')
    menu.locator('a[data-station="'+key+'"]').evaluate('e=>e.click()')
def current(page,key):
    expect(general(page).locator('a[data-station="'+key+'"]')).to_have_attribute('aria-current','location',timeout=20000)
    expect(page.locator('#jr-hint .jr-current-place')).to_be_visible()
def local_current(page,id):
    expect(local(page).locator('button[data-local-station="'+id+'"]')).to_have_attribute('aria-current','location',timeout=20000)
    expect(page.locator('#jr-training h3')).to_have_text(cards[id]['title'],timeout=20000)
    expect(page.locator('#jr-hint .jr-current-place')).to_contain_text(cards[id]['title'],timeout=20000)
def read_route(page):
    return page.evaluate("JSON.parse(sessionStorage.getItem('wathiqa.reading-journey.route'))")
def privacy(page):
    data=read_route(page)
    assert data and set(data)=={'version','visited','goal','openAt','places','documentPlace'},data
    place=data.get('documentPlace')
    if place: assert set(place)<={'key','mode','order','orientation','zoom','source','sheet','offset','x','edition'}
    assert all(set(v)=={'hash','card'} for v in data['places'].values()),data
    assert page.evaluate("localStorage.getItem('wathiqa.reading-journey')===null && sessionStorage.getItem('wathiqa.reading-journey.tab')===null")
    return data
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox'])
    context=browser.new_context(viewport={'width':WIDTH,'height':844})
    errors=[];dialogs=[]
    def intercept(req):
        u=req.request.url
        if u.startswith(BASE) and req.request.method=='GET' and (req.request.resource_type!='media' or '/reading-audio/' in u):
            req.continue_()
        else: req.abort()
    context.route('**/*',intercept)
    page=context.new_page();page.set_default_timeout(20000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('dialog',lambda d:(dialogs.append(d.message),d.dismiss()))
    page.goto(BASE,wait_until='domcontentloaded');open_reader(page)
    menu=general(page);menu.evaluate('e=>e.open=true')
    keys=menu.locator('a[data-station]').evaluate_all('es=>es.map(e=>e.dataset.station)')
    assert len(keys)==len(set(keys))==44 and keys[0]=='#idea' and keys[-1]=='#decision' and 'books/' not in keys,keys
    assert [k for k in keys if k.startswith('#sec-') and k[5:].isdigit()]==[f'#sec-{i}' for i in range(1,22)]
    for key in [k for k in keys if not k.startswith('#')]:
        branch=menu.locator('details[data-external="'+key+'"]')
        assert branch.count()==1,key
        branch.evaluate('e=>e.open=true')
        expect(branch.locator('summary a')).to_contain_text('تبويب خارجي')
        ids=branch.locator('[data-external-local]').evaluate_all('es=>es.map(e=>e.dataset.externalLocal)')
        assert set(ids)=={id for id,c in cards.items() if c['page']==page_path(key)},(key,ids)
        assert ids,key
        branch.evaluate('e=>e.open=false')
    heading=menu.locator('.jr-itinerary-group>strong').first
    assert heading.evaluate('e=>e.getBoundingClientRect().width<e.parentElement.getBoundingClientRect().width'), 'cream heading spans full group'
    page.screenshot(path=str(OUT/f'general-{WIDTH}.png'))
    for i,key in enumerate(keys):
        print('general',WIDTH,i+1,key,flush=True)
        choose(page,key)
        if not key.startswith('#'):
            page.wait_for_url(lambda u:urlsplit(u).path.rstrip('/')==('/'+key).rstrip('/'),timeout=20000)
            expect(page.locator('#jr-panel')).to_be_visible(timeout=20000)
        current(page,key)
        record(width=WIDTH,station=i+1,key=key,card=page.locator('#jr-training h3').inner_text(),url=page.url)
        if key.startswith('#'):continue
        expect(local(page)).to_be_visible(timeout=20000)
        local(page).evaluate('e=>e.open=true')
        ids=local(page).locator('[data-local-station]').evaluate_all('es=>es.map(e=>e.dataset.localStation)')
        assert len(ids)==len(set(ids)) and set(ids)=={id for id,c in cards.items() if c['page']==page_path(key)},(key,ids)
        local_current(page,ids[0])
        for j,id in enumerate(ids):
            print('local',WIDTH,key,j+1,id,flush=True)
            local(page).evaluate('e=>e.open=true')
            local(page).locator('button[data-local-station="'+id+'"]').evaluate('e=>e.click()')
            local_current(page,id)
            if j+1<len(ids):
                expect(page.locator('#jr-hint [data-next-local]')).to_have_attribute('data-next-local',ids[j+1])
            else:
                expect(page.locator('#jr-hint a')).to_contain_text(general(page).locator('a[data-station="'+keys[i+1]+'"]').inner_text().replace('تبويب خارجي · ',''))
            record(width=WIDTH,parent=key,local=id,card=cards[id]['title'],url=page.url,notice=page.locator('#jr-notice').inner_text())
        privacy(page)
    assert not errors,errors
    assert not dialogs,dialogs
    record(width=WIDTH,general_count=len(keys),local_count=sum('local' in v for v in events),status='navigation_cards_passed')
    # Fresh reader: click directly on a nested station in a different page.
    context.close()
    context=browser.new_context(viewport={'width':WIDTH,'height':844})
    context.route('**/*',intercept)
    page=context.new_page();page.set_default_timeout(20000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(BASE+'#sec-12',wait_until='domcontentloaded');open_reader(page)
    menu=general(page);menu.evaluate('e=>e.open=true')
    branch=menu.locator('details[data-external="annex/"]');branch.evaluate('e=>e.open=true')
    branch.locator('a[data-external-local="annex.roles"]').evaluate('e=>e.click()')
    page.wait_for_url('**/annex/**');local_current(page,'annex.roles')
    choose(page,'#sec-13');page.wait_for_url('**/#sec-13');current(page,'#sec-13')
    choose(page,'annex/');page.wait_for_url('**/annex/**');local_current(page,'annex.roles')
    page.reload(wait_until='domcontentloaded');open_reader(page);local_current(page,'annex.roles')
    privacy(page);record(width=WIDTH,branch='direct child -> return -> reopen -> reload; same local card and navigation-only storage')
    # Restore a real structured explorer filter without changing its URL.
    choose(page,'explore.html');page.wait_for_url('**/explore.html*');expect(local(page)).to_be_visible()
    before=page.evaluate('location.hash')
    local(page).evaluate('e=>e.open=true')
    local(page).locator('[data-local-station="explore.filter"]').evaluate('e=>e.click()')
    local_current(page,'explore.filter')
    assert page.evaluate('location.hash')==before
    assert abs(page.locator('#filter-title').evaluate('e=>e.getBoundingClientRect().top'))<250
    page.locator('#jr-hint [data-next-local]').evaluate('e=>e.click()')
    local_current(page,'explore.results')
    assert page.evaluate('location.hash')==before
    assert abs(page.locator('#results-title').evaluate('e=>e.getBoundingClientRect().top'))<250
    record(width=WIDTH,explorer='actual filter and results headings; URL preserved')
    # Coexistence: preserve the actual dialogue and the assistant's independent visibility.
    page.goto(BASE+'#sec-2',wait_until='domcontentloaded');open_reader(page)
    page.locator('#jr-question').fill('اشرح لي الموجود والممكن')
    page.get_by_role('button',name='اسأل الرفيق',exact=True).click()
    latest=page.locator('#jr-dialogue>article').last
    expect(latest.locator('p').first).to_have_text('اشرح لي الموجود والممكن',timeout=30000)
    answer=latest.inner_text()
    page.locator('#ai-fab').evaluate('e=>e.click()')
    expect(page.locator('#ai')).to_have_class(__import__('re').compile(r'\bon\b'))
    expect(page.locator('#jr-panel')).to_be_visible()
    page.wait_for_timeout(350)
    geometry=page.evaluate("""()=>{const a=document.querySelector('#ai').getBoundingClientRect(), j=document.querySelector('#wq-journey').getBoundingClientRect();return {a:[a.left,a.top,a.right,a.bottom],j:[j.left,j.top,j.right,j.bottom],overlap:Math.max(0,Math.min(a.right,j.right)-Math.max(a.left,j.left))*Math.max(0,Math.min(a.bottom,j.bottom)-Math.max(a.top,j.top))}}""")
    assert geometry['overlap']==0,geometry
    assert geometry['j'][3]-geometry['j'][1]>100,geometry
    assert geometry['j'][3]<=844 and geometry['j'][1]>=0,geometry
    assert latest.inner_text()==answer
    page.screenshot(path=str(OUT/f'coexist-{WIDTH}.png'))
    page.locator('#ai-close').evaluate('e=>e.click()')
    expect(page.locator('#jr-panel')).to_be_visible()
    assert latest.inner_text()==answer
    page.locator('#ai-fab').evaluate('e=>e.click()')
    expect(page.locator('#jr-panel')).to_be_visible()
    assert latest.inner_text()==answer
    page.locator('#jr-toggle').evaluate('e=>e.click()')
    expect(page.locator('#ai')).to_have_class(__import__('re').compile(r'\bon\b'))
    page.locator('#jr-toggle').evaluate('e=>e.click()')
    assert latest.inner_text()==answer
    record(width=WIDTH,coexistence=geometry,dialogue_retained=True)
    assert not errors,errors
    context.close();browser.close()
record(width=WIDTH,status='passed')
