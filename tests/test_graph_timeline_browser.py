"""Real browser coverage of responsive chronology, spatial graph navigation, and normal-page width."""
from ci_profiles import widths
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


def assert_all_graph_labels(page):
    result=page.locator("#pa-people-graph").evaluate("""svg=>{
      const hitOutside=[],lengthMismatch=[];
      const nodes=[...svg.querySelectorAll('.pa-force-node')].map(n=>{
        const m=n.transform.baseVal.getItem(0).matrix,t=n.querySelector('.pa-node-name'),b=t.getBBox(),hit=n.querySelector('.pa-label-hit').getBBox(),target=Number(t.getAttribute('textLength'));
        if(b.x<hit.x-.5||b.y<hit.y-.5||b.x+b.width>hit.x+hit.width+.5||b.y+b.height>hit.y+hit.height+.5)hitOutside.push(n.dataset.id);
        if(!(target>0)||t.getAttribute('lengthAdjust')!=='spacingAndGlyphs'||Math.abs(t.getComputedTextLength()-target)>1.5)lengthMismatch.push([n.dataset.id,target,t.getComputedTextLength()]);
        return {id:n.dataset.id,x:m.e+b.x,y:m.f+b.y,w:b.width,h:b.height};
      });
      const collisions=[];
      for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){
        const a=nodes[i],b=nodes[j];
        if(a.x<b.x+b.w-.5&&a.x+a.w>b.x+.5&&a.y<b.y+b.h-.5&&a.y+a.h>b.y+.5)collisions.push([a.id,b.id]);
      }
      const edges=[...svg.querySelectorAll('.pa-graph-edges line')].map(e=>[e.dataset.from,e.dataset.to]);
      const edgeHitMismatch=[...svg.querySelectorAll('.pa-graph-edges line')].filter(e=>{
        const hit=e.nextElementSibling;
        return hit?.getAttribute('d')!==`M${e.getAttribute('x1')} ${e.getAttribute('y1')}L${e.getAttribute('x2')} ${e.getAttribute('y2')}`;
      }).map(e=>[e.dataset.from,e.dataset.to]);
      return {count:nodes.length,collisions,edges,hitOutside,lengthMismatch,edgeHitMismatch};
    }""")
    assert result["count"]==133,result
    assert not result["collisions"],result["collisions"]
    assert not result["hitOutside"],result["hitOutside"]
    assert not result["lengthMismatch"],result["lengthMismatch"]
    assert not result["edgeHitMismatch"],result["edgeHitMismatch"]
    assert set(map(tuple,result["edges"]))=={(e["from"],e["to"]) for e in PEOPLE["relations"]}


def graph_signature(page):
    return page.locator("#pa-people-graph").evaluate("""svg=>({
      box:svg.getAttribute('viewBox'),mode:svg.dataset.mode,
      camera:svg.querySelector('#pa-graph-content').getAttribute('transform'),
      nodes:[...svg.querySelectorAll('.pa-person-node')].map(n=>[n.dataset.id,n.getAttribute('transform')])
    })""")


def name_center(page,person):
    node=page.locator(f'.pa-force-node[data-id="{person}"]')
    page.locator("#pa-people-graph").evaluate("(el)=>el.scrollIntoView({block:'center',behavior:'instant'})")
    box=node.locator(".pa-node-name").bounding_box()
    assert box
    cx,cy=box["x"]+box["width"]/2,box["y"]+box["height"]/2
    found=page.evaluate("([x,y])=>document.elementFromPoint(x,y)?.closest('.pa-person-node')?.dataset.id",[cx,cy])
    assert found==person,(person,found,box)
    return cx,cy


def click_graph_name(page,person,touch=False):
    x,y=name_center(page,person)
    if touch:page.touchscreen.tap(x,y)
    else:page.mouse.click(x,y)
    assert page.locator(".pa-person-node.selected").get_attribute("data-id")==person


@pytest.mark.parametrize("lang",["zh","en"])
def test_responsive_knowledge_graph_and_timeline(base,lang,tmp_path):
    with sync_playwright() as p:
        browser=launch(p)
        for width in widths((320,390,768,1280,1920), (390,1280)):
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
            page.locator("#pa-timeline").wait_for()
            page.locator(".pa-timeline-event").first.wait_for()
            svg=page.locator("#pa-people-graph")
            assert svg.get_attribute("data-mode")=="force"
            assert page.locator("#pa-person-select option").count()==133
            assert_all_graph_labels(page)
            baseline=graph_signature(page)
            svg.evaluate("(svg)=>window.__sameGraphNode=svg.querySelector('[data-id=\"wang\"]')")
            # The actual visible text in the user's Wang/Lv example must select
            # its own ID while retaining every position, camera and SVG node.
            for _ in range(2):
                click_graph_name(page,"wang")
                assert graph_signature(page)==baseline
                assert page.locator("#pa-person-detail h3").inner_text()==next(x["name"][lang] for x in PEOPLE["people"] if x["id"]=="wang")
                assert not page.locator("#pa-person-detail .pa-relationship-directory, #pa-person-detail .pa-graph-level, #pa-person-detail .pa-relationship-item").count()
                click_graph_name(page,"lv_huiqing")
                assert page.locator("#pa-person-detail h3").inner_text()==next(x["name"][lang] for x in PEOPLE["people"] if x["id"]=="lv_huiqing")
                assert graph_signature(page)==baseline
            assert svg.evaluate("(svg)=>window.__sameGraphNode===svg.querySelector('[data-id=\"wang\"]')")
            click_graph_name(page,"wang")
            depths=graph_depths("wang")
            for level in (1,2,3):
                page.locator(f'[data-pa-action="graph-depth"][data-id="{level}"]').click()
                active=set(page.locator(".pa-person-node.selected,.pa-person-node.linked,.pa-person-node.lit").evaluate_all("els=>els.map(e=>e.dataset.id)"))
                assert active=={eid for eid,d in depths.items() if d<=level},(level,active)
                assert graph_signature(page)==baseline
                assert_all_graph_labels(page)
            page.locator('[data-pa-action="graph-depth"][data-id="all"]').click()
            assert page.locator(".pa-person-node").count()==133
            assert page.locator(".pa-person-node.selected,.pa-person-node.linked,.pa-person-node.lit").count()==len(depths)
            assert graph_signature(page)==baseline
            search=page.locator("#pa-person-search")
            search.fill(next(x["name"][lang] for x in PEOPLE["people"] if x["id"]=="lv_huiqing"))
            search.press("Enter")
            assert page.locator(".pa-person-node.selected").get_attribute("data-id")=="lv_huiqing"
            focused=graph_signature(page)
            assert focused["nodes"]==baseline["nodes"]
            assert focused["camera"]!=baseline["camera"]
            page.locator('[data-pa-action="graph-fit"]').click()
            assert graph_signature(page)==baseline
            search.fill("")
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
                click_graph_name(page,"wang")
                baseline=graph_signature(page)
                for _ in range(2):
                    before=page.locator('.pa-person-node[data-id="lv_huiqing"]').get_attribute("transform")
                    x,y=name_center(page,"wang")
                    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+28,y+15,steps=7);page.mouse.up()
                    # A true D3 spring moves a linked neighbour, not just the grabbed dot.
                    assert page.locator('.pa-person-node[data-id="lv_huiqing"]').get_attribute("transform")!=before
                    page.wait_for_timeout(450)
                    assert graph_signature(page)!=baseline
                    assert_all_graph_labels(page)
                    page.locator("#pa-graph-zoom").fill("2")
                    old=page.locator("#pa-graph-content").get_attribute("transform")
                    svg.focus();svg.press("ArrowRight")
                    assert page.locator("#pa-graph-content").get_attribute("transform")!=old
                    svg.press("Home")
                    assert page.locator("#pa-graph-zoom").input_value()=="1"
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
        svg=page.locator("#pa-people-graph");svg.wait_for()
        baseline=graph_signature(page)
        click_graph_name(page,"wang",True)
        click_graph_name(page,"lv_huiqing",True)
        assert graph_signature(page)==baseline
        click_graph_name(page,"wang",True)
        assert graph_signature(page)==baseline
        search=page.locator("#pa-person-search")
        search.fill(next(x["name"][lang] for x in PEOPLE["people"] if x["id"]=="lv_huiqing"))
        search.press("Enter")
        assert page.locator(".pa-person-node.selected").get_attribute("data-id")=="lv_huiqing"
        assert graph_signature(page)["nodes"]==baseline["nodes"]
        # The selected label is readable and tappable after camera-only location.
        assert page.locator('.pa-force-node[data-id="lv_huiqing"] .pa-node-name').bounding_box()["height"]>=10
        click_graph_name(page,"lv_huiqing",True)
        page.locator('[data-pa-action="graph-fit"]').tap()
        assert graph_signature(page)==baseline
        # Native touch drag with actual spring movement and collision-safe settle.
        x,y=name_center(page,"wang");client=page.context.new_cdp_session(page)
        client.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":x,"y":y,"id":1}]})
        for d in (8,16,22):client.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":x+d,"y":y+5,"id":1}]})
        client.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
        assert graph_signature(page)!=baseline
        page.wait_for_timeout(450)
        assert_all_graph_labels(page)
        page.locator('[data-pa-action="graph-reset"]').tap()
        assert graph_signature(page)==baseline
        assert_width(page)
        browser.close()


@pytest.mark.parametrize("lang", ["zh","en"])
@pytest.mark.parametrize("family,spacing",[
    ("Arial, sans-serif","0px"),
    ("Liberation Sans, sans-serif","0px"),
    ("DejaVu Sans Mono, monospace","2px"),
    ("Georgia, serif","2.5px"),
])
def test_graph_labels_fixed_across_wide_font_fallbacks(base,lang,family,spacing):
    """Cross-platform typography is normalized by real SVG textLength, not weaker assertions."""
    with sync_playwright() as p:
        browser=launch(p)
        page=browser.new_page(viewport={"width":1280,"height":900},reduced_motion="reduce")
        page.goto(base+"?lang="+lang)
        page.add_style_tag(content=f".pa-person-node.pa-force-node .pa-node-name{{font-family:{family}!important;letter-spacing:{spacing}!important;}}")
        page.locator("#home-explore").click()
        page.locator("#pa-people-graph .pa-node-name").first.wait_for()
        assert_all_graph_labels(page)
        baseline=graph_signature(page)
        click_graph_name(page,"wang")
        click_graph_name(page,"lv_huiqing")
        assert graph_signature(page)==baseline
        assert_all_graph_labels(page)
        assert_width(page)
        browser.close()

def edge_point(page, edge, interactive=True):
    """Find a real screen point on an edge away from nodes and other hit strokes."""
    return edge.evaluate("""(hit, interactive)=>{
      const len=hit.getTotalLength(),matrix=hit.getScreenCTM();
      for(const t of [.5,.4,.6,.3,.7,.2,.8,.12,.88,.16,.84,.25,.75,.45,.55]){
        const p=hit.getPointAtLength(len*t).matrixTransform(matrix),el=document.elementFromPoint(p.x,p.y);
        if(interactive ? el===hit : el&&hit.ownerSVGElement.contains(el)&&!el.closest('.pa-person-node,.pa-edge-hit'))return [p.x,p.y];
      }
      return null;
    }""",interactive)


def assert_interactive_edges(page, person, depth):
    depths=graph_depths(person)
    limit=float("inf") if depth=="all" else int(depth)
    expected=[
        i for i,relation in enumerate(PEOPLE["relations"])
        if depths.get(relation["from"],float("inf"))<=limit and depths.get(relation["to"],float("inf"))<=limit
        and relation["from"] in depths and relation["to"] in depths
    ]
    actual=page.locator(".pa-edge-hit").evaluate_all("""hits=>hits.map(hit=>({
        index:Number(hit.dataset.edge),active:hit.parentElement.classList.contains('is-interactive'),
        paint:!hit.previousElementSibling.classList.contains('muted'),pointer:getComputedStyle(hit).pointerEvents,
        hidden:hit.getAttribute('aria-hidden'),tab:hit.getAttribute('tabindex')
    }))""")
    assert [x["index"] for x in actual if x["active"]]==expected
    assert [x["index"] for x in actual if x["paint"]]==expected
    assert [x["index"] for x in actual if x["pointer"]!="none"]==expected
    assert [x["index"] for x in actual if x["hidden"]!="true"]==expected
    assert sum(x["tab"]=="0" for x in actual)==bool(expected)
    assert all(x["tab"]=="-1" for x in actual if not x["active"])
    return expected


def assert_edge_tooltip(page, index, lang):
    r=PEOPLE["relations"][index]
    people={person["id"]:person for person in PEOPLE["people"]}
    source=next(x for x in PEOPLE["sources"] if x["id"]==r["source"])
    tip=page.locator("#pa-edge-tooltip")
    tip.wait_for(state="visible")
    assert people[r["from"]]["name"][lang] in tip.inner_text()
    assert people[r["to"]]["name"][lang] in tip.inner_text()
    assert r["kind"][lang] in tip.inner_text()
    assert source["title"][lang] in tip.inner_text()
    if r.get("description"):
        assert r["description"][lang] in tip.inner_text()
    else:
        for person, other in [(people[r["to"]],people[r["from"]]),(people[r["from"]],people[r["to"]])]:
            if person["source"]==r["source"] and other["name"][lang] in person["description"][lang]:
                assert person["description"][lang] in tip.inner_text()
                break
    assert page.locator(".pa-edge-active .pa-edge-hit").get_attribute("data-edge")==str(index)
    assert page.locator(".pa-edge-active .pa-edge-hit").get_attribute("aria-expanded")=="true"


@pytest.mark.parametrize("lang",["zh","en"])
@pytest.mark.parametrize("touch",[False,True])
def test_edge_relationship_tooltip(base,lang,touch):
    with sync_playwright() as p:
        browser=launch(p)
        page=browser.new_page(viewport={"width":390 if touch else 1440,"height":900},is_mobile=touch,has_touch=touch,reduced_motion="reduce")
        page.goto(base+"?view=experience&lang="+lang)
        svg=page.locator("#pa-people-graph")
        svg.wait_for()
        hits=page.locator(".pa-edge-hit")
        assert hits.count()==len(PEOPLE["relations"])==109
        baseline=graph_signature(page)
        # Reproduce the user's Wang Anshi example, with the lecture's unrelated
        # father-son relationship still painted but no longer an interaction target.
        click_graph_name(page,"wang",touch)
        assert graph_signature(page)==baseline
        eligible=assert_interactive_edges(page,"wang","1")
        father_son=next(i for i,r in enumerate(PEOPLE["relations"]) if {r["from"],r["to"]}=={"shenzong","zhezong"})
        assert father_son not in eligible
        assert not page.locator("#pa-person-detail .pa-more-links").count()
        assert page.locator('#pa-person-detail .pa-links [data-ex-action="show-entry"]').count()==len(next(x for x in PEOPLE["people"] if x["id"]=="wang")["entries"])==7
        caption=page.locator(".pa-force-frame .pa-caption").inner_text()
        assert not any(word in caption for word in ("Tab","Esc","Home"))
        sidebar=page.locator("#pa-person-detail").inner_text()
        tip=page.locator("#pa-edge-tooltip")
        svg.evaluate("(el)=>el.scrollIntoView({block:'center',behavior:'instant'})")
        # A real pointer/touch hit anywhere on a visible connection.
        hit=None
        for index in eligible:
            point=edge_point(page,hits.nth(index))
            if point:
                hit=index
                break
        assert hit is not None, "No visible edge hit-test succeeded"
        if touch:
            page.touchscreen.tap(*point)
            assert_edge_tooltip(page,hit,lang)
            # First native tap opens, a second closes, and a third reopens.
            # A compatibility click retargeted to a nearby node must not
            # toggle the first tap twice or silently switch the selected person.
            page.touchscreen.tap(*point)
            tip.wait_for(state="hidden")
            assert page.locator(".pa-person-node.selected").get_attribute("data-id")=="wang"
            assert not page.locator(".pa-edge-active").count()
            page.touchscreen.tap(*point)
        else:
            page.mouse.move(*point)
        assert_edge_tooltip(page,hit,lang)
        assert graph_signature(page)==baseline
        assert page.locator("#pa-person-detail").inner_text()==sidebar
        if touch:
            # A drag beginning on the same actual line is a pan, not an
            # accidental node drag caused by the browser's touch adjustment.
            # At the fitted 1x camera that pan clamps to the original view.
            client=page.context.new_cdp_session(page)
            x,y=point
            client.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":x,"y":y,"id":1}]})
            for dx in (8,16,22):
                client.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":x+dx,"y":y+5,"id":1}]})
            client.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
            tip.wait_for(state="hidden")
            assert graph_signature(page)==baseline
            assert page.locator(".pa-person-node.selected").get_attribute("data-id")=="wang"
            page.touchscreen.tap(*point)
            assert_edge_tooltip(page,hit,lang)
        # The dim edge never intercepts pointer/touch, including the relation
        # featured in the user's screenshot. If a mobile point overlaps another
        # active edge, choose another faded line whose paint has a free point.
        muted_point=edge_point(page,hits.nth(father_son),False)
        if not muted_point and touch:
            muted_point=next((p for i in range(hits.count()) if i not in eligible and (p:=edge_point(page,hits.nth(i),False))),None)
        assert muted_point
        if touch:
            page.touchscreen.tap(*muted_point)
        else:
            page.mouse.move(*muted_point)
        tip.wait_for(state="hidden")
        assert not page.locator(".pa-edge-active").count()
        assert page.locator(".pa-person-node.selected").get_attribute("data-id")=="wang"
        assert graph_signature(page)==baseline
        # Raise the same edge into the selected two-level neighborhood. Its
        # relationship must now become accessible and reversible with the layer.
        page.locator('[data-pa-action="graph-depth"][data-id="2"]').click()
        eligible=assert_interactive_edges(page,"wang","2")
        assert father_son in eligible
        svg.evaluate("(el)=>el.scrollIntoView({block:'center',behavior:'instant'})")
        if not touch:
            point=edge_point(page,hits.nth(father_son))
            assert point
            page.mouse.move(*point)
            assert_edge_tooltip(page,father_son,lang)
            # Restore one level and verify stale tooltip is closed immediately.
            page.locator('[data-pa-action="graph-depth"][data-id="1"]').click()
            assert not tip.is_visible()
            eligible=assert_interactive_edges(page,"wang","1")
        svg.evaluate("(el)=>el.scrollIntoView({block:'center',behavior:'instant'})")
        blank=svg.evaluate("""svg=>{
          const b=svg.getBoundingClientRect();
          const free=(x,y)=>{
            const el=document.elementFromPoint(x,y);
            return el&&svg.contains(el)&&!el.closest('.pa-edge-hit,.pa-person-node');
          };
          // Find the freest patch rather than an edge/corner near a label:
          // mobile Chromium can adjust a touch towards nearby click targets.
          const rects=[...svg.querySelectorAll('.pa-label-hit,.pa-node-core')].map(n=>n.getBoundingClientRect());
          let best=null,distance=-1;
          for(let x=5;x<b.width-5;x+=4)for(let y=5;y<b.height-5;y+=4){
            const p=[b.left+x,b.top+y];
            if(!free(...p))continue;
            const d=Math.min(...rects.map(r=>Math.hypot(Math.max(r.left-p[0],0,p[0]-r.right),Math.max(r.top-p[1],0,p[1]-r.bottom))));
            if(d>distance){best=p;distance=d;}
          }
          return best;
        }""")
        assert blank
        if touch:
            page.touchscreen.tap(*blank)
        else:
            page.mouse.move(*blank)
        assert not tip.is_visible()
        assert not page.locator(".pa-edge-active").count()
        assert graph_signature(page)==baseline
        assert page.locator(".pa-person-node.selected").get_attribute("data-id")=="wang"
        if not touch:
            # Accessibility traversal remains available, but visits only visible
            # highlighted relations from the currently selected level.
            svg.focus()
            svg.press("Tab")
            assert page.locator(".pa-edge-hit:focus").count()==1
            start=int(page.locator(".pa-edge-hit:focus").get_attribute("data-edge"))
            assert start in eligible
            for offset in range(len(eligible)):
                index=eligible[(eligible.index(start)+offset)%len(eligible)]
                assert_edge_tooltip(page,index,lang)
                page.keyboard.press("ArrowRight")
            page.keyboard.press("Escape")
            assert not tip.is_visible()
            page.keyboard.press("Enter")
            assert_edge_tooltip(page,start,lang)
            page.keyboard.press("Tab")
            assert not tip.is_visible()
            assert graph_signature(page)==baseline
        # Maximal highlight retains disconnected components visually, but never
        # introduces their unrelated edges into the inspection or tab order.
        for level in ("3","all"):
            page.locator(f'[data-pa-action="graph-depth"][data-id="{level}"]').click()
            assert_interactive_edges(page,"wang",level)
            assert graph_signature(page)==baseline
        page.locator("#pa-person-select").select_option("taizong")
        assert_interactive_edges(page,"taizong","all")
        assert not page.locator("#pa-person-detail .pa-more-links").count()
        assert page.locator('#pa-person-detail .pa-links [data-ex-action="show-entry"]').count()==len(next(x for x in PEOPLE["people"] if x["id"]=="taizong")["entries"])==9
        assert not tip.is_visible()
        page.locator("#pa-person-select").select_option("chen_yang")
        assert not assert_interactive_edges(page,"chen_yang","all")
        assert not tip.is_visible()
        assert page.locator(".pa-edge-hit").count()==109
        assert page.locator(".pa-person-node").count()==133
        assert_width(page)
        browser.close()
