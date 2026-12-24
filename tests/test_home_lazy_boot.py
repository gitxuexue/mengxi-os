"""Landing page is responsive without loading the corpus or question bank."""
import functools
import json
import http.server
import os
from pathlib import Path
from urllib.parse import urlsplit
import threading
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
SAVE_KEY = "mengxi-journey-" + json.loads((ROOT/"web/package.json").read_text())["version"]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def test_home_loads_content_only_on_entering_a_mode():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=os.environ.get('MENGXI_BROWSER_DOCS', str(ROOT/'docs'))))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            opts={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
            if os.environ.get('CHROMIUM_PATH'): opts['executable_path']=os.environ['CHROMIUM_PATH']
            browser=p.chromium.launch(**opts)
            page=browser.new_page(viewport={'width':390,'height':844})
            requests=[]
            page.on('request',lambda r:requests.append(r.url))
            page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='networkidle')
            assert page.locator('#home-learn').is_visible() and page.locator('#home-explore').is_visible()
            assert not any('/data/' in url for url in requests)
            assert not page.evaluate("(key)=>localStorage.getItem(key)", SAVE_KEY)
            page.locator('[data-action=language]').click()
            assert page.locator('html').get_attribute('lang')=='en'
            assert not any('/data/' in url for url in requests)
            page.locator('#home-explore').click()
            page.locator('.ex-museum-card').first.wait_for()
            assert not any('/data/journey-questions' in url for url in requests)
            assert not page.evaluate("(key)=>localStorage.getItem(key)", SAVE_KEY)
            page.locator('.global-nav [data-action=essays]').click()
            page.locator('.ex-object').first.wait_for()
            assert not any('/data/journey-questions' in url for url in requests)
            assert not page.evaluate("(key)=>localStorage.getItem(key)", SAVE_KEY)
            page.locator('.global-nav [data-action=home]').click()
            page.locator('#home-learn').click()
            page.locator('.reading-story').wait_for()
            assert not any('/data/journey-questions' in url for url in requests)
            with page.expect_request(lambda request: '/data/journey-questions-v1-en.json' in request.url):
                page.locator('[data-action="read"]').click()
            assert [urlsplit(url).path.rsplit('/', 1)[-1] for url in requests if '/data/journey-questions' in url] == ['journey-questions-v1-en.json']
            assert page.evaluate("(key)=>localStorage.getItem(key)", SAVE_KEY)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

def test_direct_learning_boot_uses_route_placeholder_and_preloads_once():
    """A cold deep link never briefly paints or downloads the unrelated home cover."""
    import time
    class SlowCatalog(Quiet):
        def do_GET(self):
            if urlsplit(self.path).path.endswith('/data/catalog-learn.json'):
                time.sleep(0.8)
            super().do_GET()
    server=http.server.ThreadingHTTPServer(
        ('127.0.0.1',0),functools.partial(SlowCatalog,directory=os.environ.get('MENGXI_BROWSER_DOCS',str(ROOT/'docs'))))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            opts={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
            if os.environ.get('CHROMIUM_PATH'): opts['executable_path']=os.environ['CHROMIUM_PATH']
            browser=p.chromium.launch(**opts)
            for lang,width,height in [('zh',390,844),('en',1366,768)]:
                page=browser.new_page(viewport={'width':width,'height':height})
                reqs=[]
                page.on('request',lambda r:reqs.append(urlsplit(r.url).path))
                page.goto(f'http://127.0.0.1:{server.server_port}/?view=learn&lang={lang}',wait_until='domcontentloaded')
                assert page.locator('#hero').is_hidden()
                status=page.locator('#route-boot:visible, #journey > .journey-loading:visible')
                status.wait_for(timeout=5000)
                assert page.locator('#footer').bounding_box()['y'] >= height-2
                main_top=page.locator('#main').bounding_box()['y']
                page.locator('.reading-story').wait_for(timeout=15000)
                page.wait_for_load_state('networkidle')
                assert page.locator('#route-boot').is_hidden()
                assert page.locator('html').get_attribute('data-route-boot') is None
                assert abs(page.locator('#main').bounding_box()['y']-main_top)<=2
                assert not any(path.endswith(('/song-world-hero.webp','/song-world-hero-mobile.webp')) for path in reqs), reqs
                for name in ('catalog-learn','vernacular-v1' if lang=='zh' else 'english-v1'):
                    assert reqs.count('/data/'+name+'.json')==1, reqs
                assert reqs.count('/data/locale-en.json') == (1 if lang=='en' else 0)
                assert not any(path.startswith('/data/'+('english' if lang=='zh' else 'vernacular')) for path in reqs)
                assert '/data/'+('vernacular' if lang=='zh' else 'english')+'.json' not in reqs
                assert not any('/data/original-v' in x for x in reqs)
                assert '/data/catalog.json' not in reqs and '/data/catalog-meta.json' not in reqs
                assert not any('/data/journey-questions' in x for x in reqs)
                with page.expect_request(lambda r:f'/data/journey-questions-v1-{lang}.json' in r.url):
                    page.locator('[data-action="read"]').click()
                assert [x for x in reqs if '/data/journey-questions' in x]==[f'/data/journey-questions-v1-{lang}.json']
                page.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
