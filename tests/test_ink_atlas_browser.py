"""Georeferenced basemap and real map interactions, both languages and screens."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json, math, os

ROOT = Path(__file__).resolve().parents[1]


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_args): pass


def test_ink_atlas_browser():
    from playwright.sync_api import sync_playwright
    data = json.loads((ROOT/'docs/data/song-map.json').read_text())
    server = ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'docs')))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            args={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
            if os.environ.get('CHROMIUM_PATH'):
                args['executable_path']=os.environ['CHROMIUM_PATH']
            browser=p.chromium.launch(**args)
            for lang in ('zh','en'):
                for width in (320,390,768,1460):
                    page=browser.new_page(viewport={'width':width,'height':900})
                    errors=[]
                    page.on('pageerror',lambda err:errors.append(str(err)))
                    page.goto(f'http://127.0.0.1:{server.server_port}/?view=experience&lang={lang}')
                    page.locator('#pa-map-svg image').wait_for()
                    assert page.locator('#pa-map-svg image').get_attribute('href')=='./assets/song-atlas-ink.webp'
                    assert page.evaluate("""async()=>{let i=new Image();i.src='./assets/song-atlas-ink.webp';await i.decode();return i.naturalWidth===1408&&i.naturalHeight===1168}""")
                    coords=page.locator('.pa-map-node').evaluate_all("(nodes)=>Object.fromEntries(nodes.map(n=>[n.dataset.id,[n.transform.baseVal.getItem(0).matrix.e,n.transform.baseVal.getItem(0).matrix.f]]))")
                    assert len(coords)==48
                    for place in data['places']:
                        x,y=coords[place['id']]
                        assert math.isclose(x,(place['lon']-99.8)/26.4*704,abs_tol=1e-3)
                        assert math.isclose(y,(40.4-place['lat'])/18.8*584,abs_tol=1e-3)
                        assert 0<=x<=704 and 0<=y<=584
                    page.locator('#pa-map-place').select_option('qiantang')
                    assert page.locator('.pa-map-node.selected').get_attribute('data-id')=='qiantang'
                    assert '杭州' in page.locator('#pa-map-detail h3').inner_text() if lang=='zh' else 'Hangzhou' in page.locator('#pa-map-detail h3').inner_text()
                    page.locator('#pa-map-zoom').fill('2')
                    assert tuple(map(float,page.locator('#pa-map-svg').get_attribute('viewBox').split()))[2:]==(352,292)
                    page.locator('[data-pa-action="map-reset"]').click()
                    assert page.locator('#pa-map-svg').get_attribute('viewBox')=='0 0 704 584'
                    page.locator('[data-pa-action="map-layer"][data-id="shen"]').click()
                    assert not page.locator('.pa-map-route').count()
                    page.locator('[data-pa-action="map-layer"][data-id="shen"]').click()
                    assert page.locator('.pa-map-route').count()
                    selected=page.locator('.pa-map-node.selected')
                    selected.focus(); page.keyboard.press('Enter')
                    assert page.locator('.pa-map-node.selected').evaluate("n=>n===document.activeElement")
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
                    assert not errors,errors
                    page.close()
            browser.close()
    finally:
        server.shutdown()
