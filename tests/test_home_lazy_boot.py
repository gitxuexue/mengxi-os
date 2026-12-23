"""Landing page is responsive without loading the corpus or question bank."""
import functools
import json
import http.server
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
SAVE_KEY = "mengxi-journey-" + json.loads((ROOT/"web/package.json").read_text())["version"]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def test_home_loads_content_only_on_entering_a_mode():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'docs')))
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
            page.locator('#home-learn').click()
            page.locator('.reading-story').wait_for()
            assert any('/data/journey-questions.json' in url for url in requests)
            assert page.evaluate("(key)=>localStorage.getItem(key)", SAVE_KEY)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
