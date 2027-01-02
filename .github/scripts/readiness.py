"""Run against the branch checkout, or GitHub Pages after a main deployment."""
import hashlib, json, os, shutil, subprocess, sys, time, zipfile
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from urllib.request import urlopen
from urllib.parse import urljoin, urlsplit
from playwright.sync_api import sync_playwright

out = Path('readiness-check')
out.mkdir(exist_ok=True)
root = Path('national-readiness')
eng = root/'engines'
pages = os.environ.get('GITHUB_REF') == 'refs/heads/main'
sha = os.environ.get('GITHUB_SHA','preview')
checks = []
def ok(name, result):
    if not result:
        raise AssertionError(name)
    checks.append(name)
    print('PASS', name)

with zipfile.ZipFile(root/'engines.zip') as archive:
    expected = [str(x.relative_to(root)) for x in eng.glob('*.*')] + ['moves.csv']
    ok('zip manifest', sorted(archive.namelist()) == sorted(expected))
    ok('zip contents', all(archive.read(k)==(root/k).read_bytes() for k in expected))
def run(command):
    return json.loads(subprocess.check_output([sys.executable,'-B',*command.split()],cwd=eng))
ok('discovery', len(run('discover.py network.json')['questions']) == 2)
ok('plan', run('plan.py case.json')['status']=='candidate')
ok('portfolio', run('portfolio.py portfolio.json')['feasible'])
ok('handover withdrawal', run('handover.py receipt.json')['selected']!=run('handover.py receipt.json --disconnect')['selected'])
ok('time windows', not run('windows.py')['13']['تعلم'] and run('windows.py')['13']['صنع'])
for name in ['heat','example','reuse']:
    ok('renewal '+name,run('run_renewal.py renewal-'+name+'.json')['status']=='candidate')

class Silent(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
if pages:
    base='https://ldsh-dksdl.github.io/wathiqa/'
else:
    server=ThreadingHTTPServer(('127.0.0.1',0),Silent)
    Thread(target=server.serve_forever,daemon=True).start()
    base='http://127.0.0.1:%s/'%server.server_port
print(base,sha)
targets=['national-readiness/index.html','national-readiness/lab.html','national-readiness/engines.zip','assets/site/document-nav.js','explore.html','case-route-12-13.html','reading-12-13.html']
digests={}
for attempt in range(40 if pages else 1):
    try:
        for path in targets:
            if path in digests: continue
            with urlopen(base+path+'?check='+sha+'-'+str(attempt),timeout=15) as response:
                data=response.read()
            if data!=Path(path).read_bytes():
                raise ValueError('waiting for '+path)
            digests[path]=hashlib.sha256(data).hexdigest()
        break
    except Exception as error:
        print('Waiting for Pages',error)
        if not pages: raise
        time.sleep(10)
ok('served files match checkout',len(digests)==len(targets))
print(digests)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('google-chrome'))
    print('Chrome',browser.version)
    for w,h in [(1366,800),(390,844),(320,680)]:
        mobile=w<680
        c=browser.new_context(viewport=dict(width=w,height=h),is_mobile=mobile,has_touch=mobile,locale='ar')
        pg=c.new_page()
        pg.set_default_timeout(10000)
        errors=[];sent=[]
        pg.on('pageerror',lambda error:errors.append(str(error)))
        pg.on('request',lambda r:sent.append(r.url))
        def test(name,result):
            ok(str(w)+' '+name,result)
        def goto(path):
            r=pg.goto(base+path,wait_until='domcontentloaded',timeout=45000)
            test(path,r.ok if r else '#' in path and pg.url==base+path)
        def fit(label):
            test(label+' viewport',pg.evaluate('document.documentElement.scrollWidth <= innerWidth+1'))
        def screen(label):
            pg.screenshot(path=str(out/f'{w}-{label}.png'),timeout=20000)
        loc=pg.locator
        try:
            goto('national-readiness/')
            fit('hub')
            test('brief link background',loc('.nr-path.primary-path').evaluate('a=>getComputedStyle(a).backgroundColor')=='rgb(239, 209, 145)')
            screen('hub')
            links=loc('main a').evaluate_all('as=>as.map(a=>a.href)')
            if w==1366:
                paths={urlsplit(url).path for url in links}
                for path in sorted(paths):
                    assert path.startswith(urlsplit(base).path)
                    path=path[len(urlsplit(base).path):]
                    test('target '+path,Path(path or '.').exists())
            loc('.nr-path.primary-path[href="#decision"]').click()
            test('brief',pg.url.endswith('#decision'))
            loc('#decision details summary').first.click()
            test('scenario',loc('#decision details[open]').count()==1)
            loc('a[href="lab.html"]:visible').first.click()
            pg.wait_for_url('**/lab.html')
            test('domains',loc('#domain option').count()==4)
            fit('lab')
            screen('lab')
            sent.clear()
            first=loc('#count').inner_text()
            loc('#localOnly').click()
            test('offer withdrawal',loc('#count').inner_text()!=first)
            loc('#restore').click()
            test('restore',loc('#count').inner_text()==first)
            for i in [1,2,3,0]:
                loc('#domain').select_option(index=i)
                test('scenario '+str(i),loc('#results button').count()>0)
            loc('#roleLimit').fill('12')
            loc('#resourceLimit').fill('12')
            loc('#demoPlan').click()
            loc('#power').select_option(index=1)
            print('Stage',loc('#stageReason').inner_text())
            loc('#logbook > summary').click()
            loc('#tryEvidence').click()
            test('stage advanced',loc('#progress .on').count()==2)
            test('stages',loc('#progress span').count()==5)
            loc('#carry').click()
            test('carry',bool(loc('#f0').input_value()))
            tabs=loc('nav button')
            tabs.nth(1).click()
            test('matching cases',loc('#case option').count()==13)
            loc('#shock').select_option(index=1)
            test('four rounds',loc('#joined .line').count()==4)
            tabs.nth(2).click()
            test('movement count',loc('#move option').count()==178)
            loc('#query').fill('خ8')
            loc('#adopt').click()
            test('adopt',loc('#f0').input_value().startswith('خ8'))
            loc('#example').click()
            loc('#x7').check()
            test('harm stop','أوقف' in loc('#out').inner_text())
            with pg.expect_download() as downloaded:
                loc('#save').click()
            test('export','أوقف' in downloaded.value.path().read_text(encoding='utf-8-sig'))
            loc('#clear').click()
            test('clear',not loc('#f0').input_value())
            test('local interaction',all(x.startswith('blob:') for x in sent))
            goto('national-readiness/lab.html#composition')
            loc('#composition').wait_for(state='visible')
            test('composition',loc('#composition').is_visible())
            goto('national-readiness/lab.html#orders')
            test('resource schedule',loc('#slots').is_visible())
            goto('national-readiness/lab.html#record')
            loc('#fields').wait_for(state='visible')
            test('decision form',loc('#fields').is_visible())
            fit('form')
            screen('form')
            test('new pages JS '+str(errors),not errors)
            for path in ['explore.html','reading-12-13.html','case-route-12-13.html','index.html#sec-12']:
                goto(path)
                if path.startswith('index'):
                    # N5: readiness belongs to Decision mode, not the global reader tabs.
                    bar=loc('#wq-n5-decision-bar')
                    bar.wait_for(state='attached')
                    test('N5 no duplicate global tab',loc('#app .vw-bar .vw-tabs > a[href="national-readiness/"]').count()==0)
                    test('N5 hidden in full reading',bar.is_hidden())
                    decision=loc('#app .vw-tabs button[data-m="decision"]')
                    decision.tap() if mobile else decision.click()
                    bar.wait_for(state='visible')
                    test('N5 decision mode',loc('#pages').get_attribute('data-mode')=='decision')
                    test('N5 visible in decision',bar.is_visible())
                    test('N5 six destinations',bar.locator('a').count()==6)
                    anchor=bar.locator('a.wq-n5-primary[href="national-readiness/"]')
                else:
                    anchor=loc('a[href="national-readiness/"]').first
                anchor.wait_for(state='attached')
                test('return link '+path,anchor.evaluate('a=>a.href')==base+'national-readiness/')
                if path.startswith('index'):
                    print('Reader link',anchor.bounding_box())
                    test('reader visible',anchor.is_visible())
                    screen('reader')
                    anchor.scroll_into_view_if_needed()
                    screen('navigation')
                    if mobile:
                        anchor.tap()
                    else:
                        anchor.click()
                    pg.wait_for_url(base+'national-readiness/')
                    test('enter from reader',loc('h1#title').inner_text()=='الجاهزية الوطنية')
                    with pg.expect_download() as package:
                        loc('a[download]').click()
                    test('downloadable engines',package.value.path().read_bytes()==(root/'engines.zip').read_bytes())
                    back=loc('a[href="../index.html"]').first
                    back.wait_for(state='visible')
                    back.tap() if mobile else back.click()
                    pg.wait_for_url(base+'index.html')
                    loc('#app .vw-tabs button[data-m="decision"]').wait_for(state='visible')
                    test('N5 return to reader',pg.url==base+'index.html')
            print('Existing page JS diagnostics',errors)
        except Exception:
            print('JS errors',errors)
            screen('failure')
            raise
        finally:
            c.close()
    (out/'results.json').write_text(json.dumps(dict(commit=sha,base=base,chrome=browser.version,checks=checks,sha256=digests),ensure_ascii=False,indent=2))
    browser.close()
print('TOTAL',len(checks))
