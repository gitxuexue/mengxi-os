"""The public panorama's contents ribbon tracks reading location, never hides it."""
import pytest
from playwright.sync_api import sync_playwright
from test_graph_timeline_browser import base, launch, assert_width

@pytest.mark.parametrize("lang", ["zh", "en"])
@pytest.mark.parametrize("width", [320, 390, 768, 1024, 1280, 1460, 1920])
def test_panorama_contents_ribbon(base, lang, width):
    with sync_playwright() as p:
        browser=launch(p)
        page=browser.new_page(viewport={"width":width,"height":900},reduced_motion="reduce")
        page.goto(base+f"?view=experience&lang={lang}")
        page.locator("#pa-timeline-rows").wait_for()
        nav=page.locator(".pa-scroll-nav")
        selector=nav.locator("#pa-scroll-select")
        page.locator("#ex-highlights").evaluate("e=>e.scrollIntoView({block:'start',behavior:'instant'})")
        page.wait_for_timeout(150)
        for id in ["ex-museum","ex-hours","ex-map","ex-constellation","pa-timeline","ex-books","ex-labs","ex-themes","ex-topics","ex-archive"]:
            if selector.is_visible():selector.select_option(id)
            else: nav.locator(f'button[data-id="{id}"]').click()
            page.wait_for_timeout(150)
            box=page.locator("#"+id).bounding_box()
            assert box["y"] >= nav.bounding_box()["y"] + nav.bounding_box()["height"] - 3,(id,box,nav.bounding_box())
            assert box["y"] < 250,(id,box)
            assert selector.input_value()==id,(id,selector.input_value())
            assert_width(page)
        page.locator("#ex-search").fill("MX309")
        page.locator(".ex-object > summary").click()
        if selector.is_visible():
            selector.select_option("ex-topics")
            page.wait_for_timeout(150)
            selector.select_option("ex-archive")
        else:
            nav.locator('button[data-id="ex-topics"]').click()
            page.wait_for_timeout(150)
            nav.locator('button[data-id="ex-archive"]').click()
        page.wait_for_timeout(150)
        assert page.locator("#ex-search").input_value()==""
        assert page.locator(".ex-object[open]").count()==0
        nav.locator(".pa-scroll-top").click()
        page.wait_for_timeout(200)
        assert page.evaluate("window.scrollY")<=1
        # Navigation works again after leaving and reopening panorama.
        page.locator(".global-nav [data-action=start]").click()
        page.locator(".global-nav [data-action=experience]").click()
        page.locator("#pa-scroll-select").wait_for(state="attached")
        assert_width(page)
        browser.close()
