"""Real browser coverage of responsive chronology, spatial graph navigation, and normal-page width."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
import os

from playwright.sync_api import sync_playwright
import pytest

ROOT = Path(__file__).resolve().parents[1]
PEOPLE = json.loads((ROOT/"docs/data/song-people.json").read_text())
TIMELINE = json.loads((ROOT/"docs/data/song-timeline.json").read_text())


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@pytest.fixture(scope="module")
def base():
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(QuietHandler,directory=str(ROOT/"docs")))
    thread=Thread(target=server.serve_forever,daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{server.server_port}/"
    server.shutdown()
    server.server_close()
    thread.join(timeout=3)


def launch(p):
    args={"headless":True,"args":["--no-sandbox","--disable-dev-shm-usage"]}
    if os.environ.get("CHROMIUM_PATH"):
        args["executable_path"]=os.environ["CHROMIUM_PATH"]
    elif Path("/usr/lib/chromium/chromium").is_file():
        args["executable_path"]="/usr/bin/chromium"
    return p.chromium.launch(**args)


def assert_width(page):
    result=page.evaluate("""() => {
      const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).display!=='none';
      return {
        viewport:innerWidth, document:document.documentElement.scrollWidth,
        nested:[...document.querySelectorAll('body *')].filter(e=>visible(e)&&e.clientWidth>0&&e.scrollWidth>e.clientWidth+2&&/^(auto|scroll)$/.test(getComputedStyle(e).overflowX)).map(e=>({id:e.id,tag:e.tagName,cls:String(e.className),client:e.clientWidth,scroll:e.scrollWidth})),
        eventCards:[...document.querySelectorAll('.pa-timeline-event')].filter(visible).filter(e=>e.scrollWidth>e.clientWidth+2||e.getBoundingClientRect().right>innerWidth+1||e.getBoundingClientRect().left< -1).map(e=>e.dataset.id)
      }
    }""")
    assert result["document"]<=result["viewport"]+1,result
    assert not result["nested"],result
    assert not result["eventCards"],result


def graph_depths(root):
    adjacency={x["id"]:set() for x in PEOPLE["people"]}
    for edge in PEOPLE["relations"]:
        adjacency[edge["from"]].add(edge["to"])
        adjacency[edge["to"]].add(edge["from"])
    depths={root:0}
    queue=[root]
    for x in queue:
        for neighbor in adjacency[x]:
            if neighbor not in depths:
                depths[neighbor]=depths[x]+1
                queue.append(neighbor)
    return depths


@pytest.mark.parametrize("lang",["zh","en"])
def test_responsive_knowledge_graph_and_timeline(base,lang,tmp_path):
    with sync_playwright() as p:
        browser=launch(p)
        for width in (320,390,768,1280,1920):
            page=browser.new_page(viewport={"width":width,"height":900},reduced_motion="reduce")
            errors=[]
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.goto(base+"?lang="+lang)
            page.locator("#home-learn").wait_for()
            assert_width(page)
            page.locator("#home-learn").click()
            page.locator(".reading-story").wait_for()
            assert_width(page)
            page.locator(".global-nav [data-action=experience]").click()
            page.locator("#pa-people-graph").wait_for()
            page.locator("#pa-lab-select").wait_for()
            page.locator(".pa-timeline-event").first.wait_for()
            assert page.locator(".pa-person-node").count()==len(PEOPLE["people"])==133
            assert page.locator(".pa-graph-edges line").count()==len(PEOPLE["relations"])
            assert page.locator(".pa-timeline-event").count()==len(TIMELINE["events"])==33
            assert page.locator(".pa-timeline-event:visible").count()==33
            assert page.locator("#pa-person-select option").count()==133
            assert page.locator(".pa-timeline-scroll").count()==0
            assert_width(page)
            # Select all relationship levels with known actual BFS depth counts.
            page.locator("#pa-person-select").select_option("shen")
            depths=graph_depths("shen")
            for level in (1,2,3):
                page.locator(f'[data-pa-action="graph-depth"][data-id="{level}"]').click()
                lit=page.locator(".pa-person-node.linked,.pa-person-node.lit").count()
                assert lit==sum(0<d<=level for d in depths.values()),(width,lang,level,lit)
                assert page.locator(".pa-person-node.selected").get_attribute("data-id")=="shen"
                assert_width(page)
            page.locator('[data-pa-action="graph-focus"]').click()
            page.locator("#pa-graph-content").wait_for()
            assert float(page.locator("#pa-graph-zoom").input_value())>=1.4
            page.locator('[data-pa-action="graph-reset"]').click()
            assert page.locator("#pa-graph-zoom").input_value()=="1"
            # Filter/cross-track chronology with no off-screen card; the year input clears the filter when necessary.
            page.locator("#pa-timeline-period").select_option("late")
            expected=sum(1086<=x["year"]<=1127 for x in TIMELINE["events"])
            assert page.locator(".pa-timeline-event:visible").count()==expected
            page.locator(".pa-timeline-event:visible").last.click()
            assert page.locator(".pa-timeline-event[aria-pressed=true]").count()==1
            assert page.locator(".pa-timeline-row.selected #pa-timeline-detail").is_visible()
            assert_width(page)
            page.locator("#pa-timeline-year").fill("1279")
            assert page.locator("#pa-timeline-period").input_value()=="all"
            assert page.locator(".pa-timeline-event:visible").count()==33
            assert page.locator(".pa-timeline-event[aria-pressed=true]").get_attribute("data-year")=="1279"
            assert_width(page)
            if width in (390,1280):
                svg=page.locator("#pa-people-graph")
                svg.evaluate("(element)=>element.scrollIntoView({block:'center',behavior:'instant'})")
                selected=page.locator(".pa-person-node.selected")
                before=selected.get_attribute("transform")
                box=selected.locator(".pa-node-core").bounding_box()
                assert box
                cx,cy=box["x"]+box["width"]/2,box["y"]+box["height"]/2
                page.mouse.move(cx,cy);page.mouse.down();page.mouse.move(cx+24,cy+14,steps=5);page.mouse.up()
                assert selected.get_attribute("transform")!=before,(width,lang,before,selected.get_attribute("transform"))
                page.locator("#pa-graph-zoom").fill("2")
                old=page.locator("#pa-graph-content").get_attribute("transform")
                svg.focus();svg.press("ArrowRight")
                assert page.locator("#pa-graph-content").get_attribute("transform")!=old
                svg.press("Home")
                assert page.locator("#pa-graph-zoom").input_value()=="1"
                assert selected.get_attribute("transform")==before
                page.locator('[data-pa-action="graph-depth"][data-id="2"]').click()
                page.locator(".pa-graph-frame").screenshot(path=str(tmp_path/f"graph-{width}-{lang}.png"))
                page.locator("#pa-timeline-period").select_option("middle")
                page.locator("#pa-timeline").screenshot(path=str(tmp_path/f"timeline-{width}-{lang}.png"))
            assert not errors,(width,lang,errors)
            print(f"graph & chronology {width}px {lang}: PASS",flush=True)
            page.close()
        browser.close()


def test_graph_native_touch_pinch(base):
    with sync_playwright() as p:
        browser=launch(p)
        page=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,reduced_motion="reduce")
        page.goto(base+"?view=experience")
        svg=page.locator("#pa-people-graph")
        svg.wait_for()
        svg.evaluate("(el)=>el.scrollIntoView({block:'center',behavior:'instant'})")
        box=svg.bounding_box()
        assert box
        cx=box["x"]+box["width"]/2;cy=box["y"]+box["height"]/2
        client=page.context.new_cdp_session(page)
        def touch(kind,separation):
            points=[] if kind=="touchEnd" else [{"x":cx-separation,"y":cy,"id":1},{"x":cx+separation,"y":cy,"id":2}]
            client.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":points})
        touch("touchStart",25)
        for sep in (30,40,50,60):
            touch("touchMove",sep)
        touch("touchEnd",0)
        assert float(page.locator("#pa-graph-zoom").input_value())>1.5
        assert_width(page)
        browser.close()
