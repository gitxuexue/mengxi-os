"""Test the user-facing ink-wash atlas: every name, exact anchors, real hit-testing."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json, math, os
import pytest

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT/'docs/data/song-map.json').read_text())
DENSE = ("zhenzhou", "yangzhou", "run", "jiangning", "changzhou", "suzhou", "huzhou", "jiaxing")


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_args): pass


@pytest.fixture(scope="module")
def url():
    server = ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT/'docs')))
    thread=Thread(target=server.serve_forever,daemon=True)
    thread.start()
    yield f'http://127.0.0.1:{server.server_port}/'
    server.shutdown()
    server.server_close()
    thread.join(timeout=3)


def hit(page, place_id, touch=False, dot=False):
    item=page.locator(f'.pa-map-node[data-id="{place_id}"]')
    region=item.locator('.pa-map-hit' if dot else '.pa-map-label')
    region.scroll_into_view_if_needed()
    # A sticky table of contents occupies the top of the window. Center
    # the actual inscription if it is geometrically inside but covered.
    region.evaluate("""el=>{const b=el.getBoundingClientRect(),nav=document.querySelector('.pa-scroll-nav').getBoundingClientRect();if(b.top<nav.bottom+3)el.scrollIntoView({block:'center',behavior:'instant'})}""")
    box=region.bounding_box()
    assert box and box['width']>0 and box['height']>0
    x,y=box['x']+box['width']/2,box['y']+box['height']/2
    # Verify the physical painted/clickable point, not a synthesized dispatch.
    assert page.evaluate('([x,y])=>document.elementFromPoint(x,y)?.closest(".pa-map-node")?.dataset.id',[x,y])==place_id,(place_id,box)
    if touch: page.touchscreen.tap(x,y)
    else: page.mouse.click(x,y)
    assert page.locator('.pa-map-node.selected').get_attribute('data-id')==place_id
    assert page.locator('#pa-map-detail').get_attribute('data-id')==place_id


def validate_labels(page):
    result=page.evaluate("""() => {
      const svg=document.querySelector('#pa-map-svg'), v=svg.viewBox.baseVal;
      const data=[...svg.querySelectorAll('.pa-map-node')].map(g=>{
        const a=g.transform.baseVal.getItem(0).matrix,r=g.querySelector('.pa-map-label');
        if(!r)return {id:g.dataset.id,has:false};
        const box=r.getBBox();
        return {id:g.dataset.id,has:true,x:a.e+box.x,y:a.f+box.y,w:box.width,h:box.height,anchor:[a.e,a.f],name:g.querySelector('.pa-map-label-text').textContent};
      });
      const overlap=[];
      for(let i=0;i<data.length;i++)for(let j=i+1;j<data.length;j++){
        let a=data[i],b=data[j];if(a.has&&b.has&&a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y)overlap.push([a.id,b.id]);
      }
      return {data,overlap,outside:data.filter(a=>a.has&&(a.x<v.x-.01||a.y<v.y-.01||a.x+a.w>v.x+v.width+.01||a.y+a.h>v.y+v.height+.01)).map(x=>x.id)};
    }""")
    assert not result['overlap'],result['overlap']
    assert not result['outside'],result['outside']
    assert all(x['has'] and x['name'] for x in result['data']), result['data']
    return result['data']


@pytest.mark.parametrize("lang", ["zh","en"])
@pytest.mark.parametrize("width", [320,390,768,1280,1920])
def test_ink_atlas_browser(url,lang,width,tmp_path):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        args={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
        if os.environ.get('CHROMIUM_PATH'): args['executable_path']=os.environ['CHROMIUM_PATH']
        browser=p.chromium.launch(**args)
        touch=width in (320,390)
        page=browser.new_page(viewport={'width':width,'height':900},has_touch=touch,reduced_motion="reduce")
        errors=[]
        page.on('pageerror',lambda err:errors.append(str(err)))
        page.goto(url+f'?view=experience&lang={lang}')
        page.locator('#pa-map-svg image').wait_for()
        assert page.locator('#pa-map-svg image').get_attribute('href')=='./assets/song-atlas-ink.webp'
        assert page.evaluate("""async()=>{let i=new Image();i.src='./assets/song-atlas-ink.webp';await i.decode();return i.naturalWidth===1408&&i.naturalHeight===1168}""")
        points=validate_labels(page)
        assert len(points)==48
        coords={q['id']:q['anchor'] for q in points}
        for place in DATA['places']:
            x,y=coords[place['id']]
            assert math.isclose(x,(place['lon']-99.8)/26.4*704,abs_tol=1e-3)
            assert math.isclose(y,(40.4-place['lat'])/18.8*584,abs_tol=1e-3)
            assert 0<=x<=704 and 0<=y<=584
            assert page.locator(f'.pa-map-node[data-id="{place["id"]}"]').get_attribute('aria-label')==place['name'][lang]
            hit(page,place['id'],touch=touch)
            assert page.locator('#pa-map-detail h3').inner_text()==place['name'][lang]
        assert page.locator('#pa-map-place option').count()==48
        assert page.locator('.pa-map-source').get_attribute('open') is None
        assert page.locator("#pa-map-zoom, .pa-map-zoom-tools").count()==0
        assert page.locator("#pa-map-svg").get_attribute("viewBox")=="0 0 704 584"
        page.locator("#pa-map-svg").evaluate("svg=>window.__atlasNodes=[...svg.querySelectorAll('.pa-map-node')]")
        for place_id in DENSE:
            hit(page,place_id,touch=touch)
            # Every actual dot is still individually addressable.
            hit(page,place_id,touch=touch,dot=True)
        assert page.locator("#pa-map-svg").evaluate("svg=>window.__atlasNodes.every((n,i)=>n===svg.querySelectorAll('.pa-map-node')[i])")
        assert validate_labels(page)==points
        if width in (390,1280):page.locator('.pa-map-frame').screenshot(path=str(tmp_path/f'atlas-overview-{width}-{lang}.png'))
        page.locator('#pa-map-place').select_option('qiantang')
        assert page.locator('.pa-map-node.selected').get_attribute('data-id')=='qiantang'
        page.locator('[data-pa-action="map-layer"][data-id="shen"]').click()
        assert not page.locator('.pa-map-route:visible').count()
        assert page.locator('.pa-map-node.selected').is_visible()
        page.locator('[data-pa-action="map-layer"][data-id="shen"]').click()
        assert page.locator('.pa-map-route:visible').count()
        assert validate_labels(page)==points
        selected=page.locator('.pa-map-node.selected')
        selected.focus(); page.keyboard.press('Enter')
        assert page.locator('.pa-map-node.selected').evaluate("n=>n===document.activeElement")
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert not errors,errors
        browser.close()

@pytest.mark.parametrize("lang", ["zh", "en"])
def test_every_directory_selection_does_not_reproject(url, lang):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        args={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
        if os.environ.get('CHROMIUM_PATH'): args['executable_path']=os.environ['CHROMIUM_PATH']
        browser=p.chromium.launch(**args)
        page=browser.new_page(viewport={"width":390,"height":844},has_touch=True)
        page.goto(url+f"?view=experience&lang={lang}")
        page.locator("#pa-map-svg image").wait_for()
        points=validate_labels(page)
        page.locator("#pa-map-svg").evaluate("svg=>window.__atlasNodes=[...svg.querySelectorAll('.pa-map-node')]")
        for place in DATA["places"]:
            page.locator("#pa-map-place").select_option(place["id"])
            assert page.locator(".pa-map-node.selected").get_attribute("data-id")==place["id"]
            assert page.locator("#pa-map-detail").get_attribute("data-id")==place["id"]
        assert validate_labels(page)==points
        assert page.locator("#pa-map-svg").evaluate("svg=>window.__atlasNodes.every((n,i)=>n===svg.querySelectorAll('.pa-map-node')[i])")
        browser.close()
