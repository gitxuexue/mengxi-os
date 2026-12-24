"""Independent Song and essay destinations with non-blocking responsive contents."""
import pytest
from playwright.sync_api import sync_playwright
from test_graph_timeline_browser import base, launch, assert_width

@pytest.mark.parametrize("lang", ["zh", "en"])
@pytest.mark.parametrize("width", [320, 390, 768, 1024, 1280, 1460, 1920])
def test_panorama_contents_ribbon(base, lang, width):
    with sync_playwright() as p:
        browser=launch(p)
        page=browser.new_page(viewport={"width":width,"height":900},reduced_motion="reduce")
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(base+f"?view=experience&lang={lang}")
        page.locator("#pa-timeline").wait_for()
        nav=page.locator(".pa-scroll-nav")
        selector=nav.locator("#pa-scroll-select")

        def visit(id):
            if selector.is_visible(): selector.select_option(id)
            else: nav.locator(f'button[data-id="{id}"]').click()
            page.wait_for_timeout(150)
            box=page.locator("#"+id).bounding_box()
            header=page.locator("#masthead").bounding_box()
            assert box["y"] >= header["y"] + header["height"] - 3,(id,box,header)
            assert box["y"] < 250,(id,box)
            assert selector.input_value()==id,(id,selector.input_value())
            assert_width(page)
            nav_box=nav.bounding_box()
            if width>1100:
                assert nav_box["x"]+nav_box["width"] <= page.locator(".ex-scroll-content").bounding_box()["x"]+1
            else:
                assert nav_box["y"]>790,nav_box

        assert page.locator("#ex-archive").count()==0
        assert page.locator("#ex-labs").count()==0
        for id in ["ex-quick-quiz","ex-museum","ex-ceramics","ex-hours","ex-lifestyle","ex-map","ex-constellation","pa-timeline","ex-governance","ex-books"]:
            visit(id)
        nav.locator(".pa-scroll-top").click()
        page.wait_for_timeout(150)
        assert page.evaluate("window.scrollY")<=1
        # A real historical cross-link opens the selected essay in the essay route.
        crosslink=page.locator('#ex-hours [data-ex-action="show-entry"]').first
        entry=crosslink.get_attribute("data-id")
        crosslink.click()
        page.locator(f'.ex-object[data-entry="{entry}"][open]').wait_for()
        assert "view=essays" in page.url
        assert page.locator("#ex-map").count()==0
        for id in ["ex-highlights","ex-labs","ex-themes","ex-topics","ex-archive"]:
            visit(id)
        page.locator("#ex-search").fill("MX309")
        page.locator(".ex-object > summary").click()
        visit("ex-topics")
        visit("ex-archive")
        assert page.locator("#ex-search").input_value()==""
        assert page.locator(".ex-object[open]").count()==0
        nav.locator(".pa-scroll-top").click()
        page.wait_for_timeout(200)
        assert page.evaluate("window.scrollY")<=1
        # Navigation works again after crossing through the learning route.
        page.locator(".global-nav [data-action=start]").click()
        page.locator(".global-nav [data-action=experience]").click()
        page.locator("#pa-scroll-select").wait_for(state="attached")
        assert page.locator("#ex-map").count()==1
        assert_width(page)
        assert not errors,errors
        browser.close()
