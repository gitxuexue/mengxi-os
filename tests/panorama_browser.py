"""Real browser acceptance of the two-language seven realms.
Run directly (or through pytest) with CHROMIUM_PATH pointing to Chromium.
"""
from ci_profiles import widths
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
import tempfile

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def test_panorama_browser():
    from playwright.sync_api import sync_playwright

    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(ROOT / 'docs')))
    Thread(target=server.serve_forever, daemon=True).start()
    base = os.environ.get('BASE_URL', f'http://127.0.0.1:{server.server_address[1]}/')
    try:
        with sync_playwright() as p:
            opts = {'headless': True, 'args': ['--no-sandbox','--disable-dev-shm-usage']}
            if os.environ.get('CHROMIUM_PATH'):
                opts['executable_path'] = os.environ['CHROMIUM_PATH']
            browser = p.chromium.launch(**opts)
            for language in ('zh','en'):
                for width in widths((320,390,768,1024,1460,1920), (320,1460)):
                    page=browser.new_page(viewport={'width':width,'height':900},accept_downloads=True)
                    errors=[]
                    page.on('pageerror',lambda err:errors.append(str(err)))
                    page.goto(base+'?view=experience&lang='+language,wait_until='domcontentloaded')
                    page.locator('.pa-museum-card').first.wait_for(timeout=20000)
                    counts=[('.pa-museum-card',27),('.pa-hour-buttons button',12),('.pa-map-node',48),('.pa-timeline-event',33),('.pa-book',8)]
                    for selector,count in counts:
                        assert page.locator(selector).count()==count,(language,width,selector,page.locator(selector).count())
                    graph=page.locator('#pa-people-graph')
                    assert graph.get_attribute('data-mode')=='force'
                    assert page.locator('.pa-person-node').count()==133
                    assert page.locator('.pa-node-name').count()==133
                    assert page.locator('.pa-graph-edges line').count()==109
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(language,width,'overflow')
                    if width in (320,1460):
                        # Museum source bytes load in browser, then inspect an actual image and its hotspots.
                        page.locator('.pa-museum-card img').evaluate_all("imgs=>Promise.all(imgs.map(img=>{img.loading='eager';return img.decode()}))")
                        assert page.locator('.pa-museum-card img').evaluate_all('imgs=>imgs.every(i=>i.naturalWidth>=800||i.naturalHeight>=800)')
                        page.locator('.pa-museum-card .ex-art-button').first.click()
                        page.locator('#pa-museum-modal[open]').wait_for()
                        page.locator('.pa-hotspot').nth(1).click()
                        assert page.locator('#pa-hotspot-note h3').inner_text().startswith('2')
                        page.locator('#pa-museum-layer').uncheck()
                        assert page.locator('.pa-museum-overlay').is_hidden()
                        page.locator('#pa-museum-layer').check()
                        page.locator('#pa-museum-zoom').fill('2')
                        assert page.locator('#pa-zoom-value').inner_text()=='2×'
                        page.locator('[data-pa-action="museum-next"]').click()
                        assert '2 / 27' in page.locator('.pa-modal-controls').inner_text()
                        page.keyboard.press('Escape')
                        assert page.locator('#pa-museum-modal').is_hidden()
                        # Real dial, map, graph, timeline and workshop controls.
                        page.locator('#pa-hour-range').fill('7')
                        assert page.locator('#pa-hour-dial').get_attribute('aria-valuenow')=='7'
                        page.locator('#pa-map-place').select_option('qiantang')
                        assert page.locator('.pa-map-node.selected').get_attribute('data-id')=='qiantang'
                        page.locator('[data-pa-action="map-layer"][data-id="shen"]').click()
                        assert page.locator('.pa-map-route:visible').count()==0
                        page.locator('[data-pa-action="map-layer"][data-id="shen"]').click()
                        assert page.locator('.pa-map-route:visible').count()>=1
                        page.locator('#pa-person-select').select_option('shen')
                        assert page.locator('.pa-person-node.selected').get_attribute('data-id')=='shen'
                        page.locator('.pa-timeline-event').nth(3).click()
                        assert page.locator('.pa-timeline-event[aria-pressed="true"]').count()==1
                    page.locator('.global-nav [data-action=essays]').click()
                    page.locator('#pa-lab-select').wait_for()
                    for selector,count in [('#pa-lab-select option',28),('.ex-theme',8),('.ex-topic-card',24),('.ex-object',18)]:
                        assert page.locator(selector).count()==count,(language,width,selector)
                    assert '619' in page.locator('#ex-count').inner_text()
                    if width in (320,1460):
                        page.locator('#pa-lab-select').select_option('beats')
                        page.locator('#pa-lab-viz canvas').wait_for()
                        assert page.locator('#pa-lab-metrics b').count()>=1
                        page.locator('#ex-search').fill('MX309')
                        assert page.locator('.ex-object').count()==1
                        assert page.locator('.ex-object').get_attribute('data-entry')=='MX309'
                        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(language,width,'interaction overflow')
                    assert not errors,(language,width,errors)
                    print(f'panorama {language} {width}: PASS',flush=True)
                    page.close()
            # Existing hash route opens an exact essay after the larger realm layout is loaded.
            page=browser.new_page(viewport={'width':1280,'height':850},accept_downloads=True)
            page.goto(base+'?lang=en#entry/MX309')
            page.locator('.ex-object[open][data-entry="MX309"]').wait_for()
            assert page.locator('.ex-object').count()==1
            page.locator('.global-nav [data-action=experience]').click()
            page.locator('#pa-hour-dial').wait_for()
            with page.expect_download() as info:
                page.locator('[data-pa-action="hour-share"]').click()
            with tempfile.TemporaryDirectory() as directory:
                image=Path(directory)/'share.png'
                info.value.save_as(image)
                assert image.read_bytes()[:8]==b'\x89PNG\r\n\x1a\n'
            browser.close()
    finally:
        server.shutdown()


if __name__ == '__main__':
    test_panorama_browser()
