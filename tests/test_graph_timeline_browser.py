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


def assert_graph_cards_do_not_overlap(page):
    result=page.locator("#pa-people-graph").evaluate("""svg=>{
      const cards=[...svg.querySelectorAll('.pa-focus-node')].map(n=>({id:n.dataset.id,rect:n.querySelector('.pa-focus-card').getBoundingClientRect(),name:n.querySelector('.pa-focus-name').getBoundingClientRect()}));
      const collisions=[],outside=[];
      for(let i=0;i<cards.length;i++){
        const a=cards[i];
        if(a.name.left<a.rect.left-1||a.name.right>a.rect.right+1||a.name.top<a.rect.top-1||a.name.bottom>a.rect.bottom+1)outside.push(a.id);
        for(let j=i+1;j<cards.length;j++){
          const b=cards[j];
          if(a.rect.left<b.rect.right-1&&a.rect.right>b.rect.left+1&&a.rect.top<b.rect.bottom-1&&a.rect.bottom>b.rect.top+1)collisions.push([a.id,b.id]);
        }
      }
      return {collisions,outside,count:cards.length};
    }""")
    assert result["count"]>0 and not result["collisions"] and not result["outside"],result


def graph_signature(page):
    return page.locator("#pa-people-graph").evaluate("""svg=>({
      box:svg.getAttribute('viewBox'),mode:svg.dataset.mode,page:svg.dataset.page,
      camera:svg.querySelector('#pa-graph-content').getAttribute('transform'),
      nodes:[...svg.querySelectorAll('.pa-person-node')].map(n=>[n.dataset.id,n.getAttribute('transform')])
    })""")


def click_graph_name(page,person):
    node=page.locator(f'.pa-focus-node[data-id="{person}"]')
    node.locator(".pa-focus-card").scroll_into_view_if_needed()
    page.locator("#pa-people-graph").evaluate("(el)=>el.scrollIntoView({block:'center',behavior:'instant'})")
    box=node.locator(".pa-focus-name").bounding_box()
    assert box
    cx,cy=box["x"]+box["width"]/2,box["y"]+box["height"]/2
    found=page.evaluate("([x,y])=>document.elementFromPoint(x,y)?.closest('.pa-person-node')?.dataset.id",[cx,cy])
    assert found==person,(person,found,box)
    page.mouse.click(cx,cy)
    assert page.locator(".pa-person-node.selected").get_attribute("data-id")==person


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
            svg=page.locator("#pa-people-graph")
            assert svg.get_attribute("data-mode")=="focus"
            assert 1<=page.locator(".pa-person-node").count()<=13
            assert page.locator("#pa-person-select option").count()==133
            assert_graph_cards_do_not_overlap(page)
            page.locator('[data-pa-action="graph-depth"][data-id="all"]').click()
            assert page.locator(".pa-person-node").count()==len(PEOPLE["people"])==133
            assert page.locator(".pa-graph-edges line").count()==len(PEOPLE["relations"])
            assert svg.get_attribute("data-mode")=="overview"
            page.locator("#pa-person-select").select_option("wang")
            assert svg.get_attribute("data-mode")=="focus"
            assert page.locator(".pa-person-node.selected").get_attribute("data-id")=="wang"
            assert_graph_cards_do_not_overlap(page)
            wang=graph_signature(page)
            # Regression from the user's screenshot: click the actual visible
            # text glyphs, not a synthetic selector event or detached hit area.
            for _ in range(2):
                click_graph_name(page,"lv_huiqing")
                assert page.locator(".pa-person-node").count()==2
                assert page.locator(".pa-relationship-item").count()==1
                click_graph_name(page,"wang")
                assert graph_signature(page)==wang
            depths=graph_depths("wang")
            for level in (1,2,3):
                page.locator(f'[data-pa-action="graph-depth"][data-id="{level}"]').click()
                targets={eid for eid,d in depths.items() if d==level}
                assert int(svg.get_attribute("data-level-total"))==len(targets)
                visible=set(page.locator(f'.pa-person-node[data-depth="{level}"]').evaluate_all("els=>els.map(e=>e.dataset.id)"))
                assert visible<=targets and visible
                assert_graph_cards_do_not_overlap(page)
                if width in (390,1280):
                    all_targets=set(visible)
                    next_=page.locator('[data-pa-action="graph-page"][data-id="next"]')
                    while next_.is_enabled():
                        next_.click()
                        current=set(page.locator(f'.pa-person-node[data-depth="{level}"]').evaluate_all("els=>els.map(e=>e.dataset.id)"))
                        assert not (current&all_targets)
                        all_targets|=current
                        assert_graph_cards_do_not_overlap(page)
                    assert all_targets==targets,(level,all_targets,targets)
                assert_width(page)
            search=page.locator("#pa-person-search")
            search.fill(next(x["name"][lang] for x in PEOPLE["people"] if x["id"]=="lv_huiqing"))
            search.press("Enter")
            assert page.locator(".pa-person-node.selected").get_attribute("data-id")=="lv_huiqing"
            page.locator('[data-pa-action="graph-home"]').click()
            assert page.locator(".pa-person-node.selected").get_attribute("data-id")=="shen"
            assert page.locator("#pa-graph-zoom").input_value()=="1"
            assert page.locator("#pa-person-select option").count()==133
            assert_width(page)
            # Filter/cross-track chronology with no off-screen card; the year input clears the filter when necessary.
            page.locator("#pa-timeline-period").select_option("late")
            expected=sum(1086<=x["year"]<=1127 for x in TIMELINE["events"])
            assert page.locator(".pa-timeline-event:visible").count()==expected
            page.locator(".pa-timeline-event:visible").last.click()
            assert page.locator(".pa-timeline-event[aria-pressed=true]").count()==1
            assert page.locator(".pa-timeline-workspace > #pa-timeline-detail").is_visible()
            assert_width(page)
            page.locator("#pa-timeline-year").fill("1279")
            assert page.locator("#pa-timeline-period").input_value()=="all"
            assert page.locator(".pa-timeline-event:visible").count()==33
            assert page.locator(".pa-timeline-event[aria-pressed=true]").get_attribute("data-year")=="1279"
            assert_width(page)
            if width in (390,1280):
                page.locator("#pa-person-select").select_option("wang")
                svg=page.locator("#pa-people-graph")
                svg.evaluate("(element)=>element.scrollIntoView({block:'center',behavior:'instant'})")
                selected=page.locator(".pa-person-node.selected")
                baseline=graph_signature(page)
                for _ in range(3):
                    before=selected.get_attribute("transform")
                    box=selected.locator(".pa-node-core").bounding_box()
                    assert box
                    cx,cy=box["x"]+box["width"]/2,box["y"]+box["height"]/2
                    page.mouse.move(cx,cy);page.mouse.down();page.mouse.move(cx+18,cy+8,steps=5);page.mouse.up()
                    assert selected.get_attribute("transform")!=before,(width,lang,before,selected.get_attribute("transform"))
                    assert_graph_cards_do_not_overlap(page)
                    page.locator("#pa-graph-zoom").fill("2")
                    old=page.locator("#pa-graph-content").get_attribute("transform")
                    svg.focus();svg.press("ArrowRight")
                    assert page.locator("#pa-graph-content").get_attribute("transform")!=old
                    svg.press("Home")
                    assert page.locator("#pa-graph-zoom").input_value()=="1"
                    assert graph_signature(page)==baseline
                click_graph_name(page,"lv_huiqing")
                click_graph_name(page,"wang")
                assert graph_signature(page)==baseline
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


@pytest.mark.parametrize("lang", ["zh","en"])
def test_graph_native_touch_hits_visible_name_and_reset(base,lang):
    with sync_playwright() as p:
        browser=launch(p)
        page=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,reduced_motion="reduce")
        page.goto(base+"?view=experience&lang="+lang)
        svg=page.locator("#pa-people-graph")
        svg.wait_for()
        page.locator("#pa-person-select").select_option("wang")
        baseline=graph_signature(page)
        client=page.context.new_cdp_session(page)
        def center(person):
            svg.evaluate("(el)=>el.scrollIntoView({block:'center',behavior:'instant'})")
            box=page.locator(f".pa-focus-node[data-id='{person}'] .pa-focus-name").bounding_box()
            assert box
            x,y=box["x"]+box["width"]/2,box["y"]+box["height"]/2
            assert page.evaluate("([x,y])=>document.elementFromPoint(x,y)?.closest('.pa-focus-node')?.dataset.id",[x,y])==person
            return x,y
        def tap(person):
            x,y=center(person);page.touchscreen.tap(x,y)
            assert page.locator(".pa-focus-node.selected").get_attribute("data-id")==person
        # Native touch drag, then immediately tap a different real name. A
        # stale post-drag suppression must not consume this deliberate tap.
        x,y=center("wang")
        client.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":x,"y":y,"id":1}]})
        for d in (8,16,22):
            client.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":x+d,"y":y+5,"id":1}]})
        client.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
        assert graph_signature(page)!=baseline
        assert_graph_cards_do_not_overlap(page)
        tap("lv_huiqing")
        tap("wang")
        assert graph_signature(page)==baseline
        page.locator('[data-pa-action="graph-reset"]').tap()
        assert graph_signature(page)==baseline
        assert_width(page)
        browser.close()
