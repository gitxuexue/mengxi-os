"""Contextual article navigation preserves the real originating Song gallery."""
import functools
import http.server
import json
import os
from pathlib import Path
from threading import Thread

import pytest
from playwright.sync_api import expect, sync_playwright
from test_graph_timeline_browser import launch, assert_width

ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture(scope="module")
def fixture_url():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *_): pass
    server = http.server.ThreadingHTTPServer(
        ("127.0.0.1", 0),
        functools.partial(Quiet, directory=os.environ.get("MENGXI_RETURN_TEST_DOCS", str(ROOT/"docs"))),
    )
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{server.server_port}/"
    server.shutdown()
    server.server_close()


def visible_return(page, id):
    expect(page.locator(f'.ex-object[data-entry="{id}"][open]')).to_be_visible()
    button = page.locator(".ex-context-return-button")
    expect(button).to_be_visible()
    expect(button).to_be_focused()
    assert "view=essays" in page.url and "#entry/" + id in page.url
    box = button.bounding_box()
    assert box["y"] >= page.locator("#masthead").bounding_box()["height"] - 2
    assert box["y"] + box["height"] <= page.viewport_size["height"]
    return button


def position(page, link):
    link.evaluate("el=>el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})")
    page.wait_for_timeout(80)
    return link.bounding_box()["y"]


def assert_restored(page, link, y):
    expect(link).to_be_focused(timeout=15000)
    assert abs(link.bounding_box()["y"] - y) <= 6, (link.bounding_box()["y"], y)
    assert "view=experience" in page.url


@pytest.mark.parametrize("lang,width",[("zh",1366),("en",390)])
def test_gallery_context_return_and_direct_history(fixture_url,lang,width):
    with sync_playwright() as p:
        browser=launch(p)
        page=browser.new_page(viewport={"width":width,"height":844},reduced_motion="reduce")
        errs=[]
        page.on("pageerror",lambda e:errs.append(str(e)))
        page.goto(fixture_url + f"?lang={lang}&view=experience")
        page.locator("#pa-kiln-detail").wait_for()
        before=page.evaluate("JSON.stringify({...localStorage})")
        page.locator('[data-pa-action="gallery-kiln"][data-id="jian"]').click()
        career=page.locator('[data-pa-action="gallery-choice"][data-group="career"][data-id="yanzhou"]')
        career.click()
        link=page.locator('#pa-group-career [data-ex-action="show-entry"][data-id="MX019"]')
        y=position(page,link)
        link.click()
        button=visible_return(page,"MX019")
        assert ("科举" if lang=="zh" else "Examinations") in page.locator(".ex-context-return").inner_text()
        button.click()
        assert_restored(page, link, y)
        expect(career).to_have_attribute("aria-pressed","true")
        expect(page.locator("#pa-kiln-detail")).to_have_attribute("data-id","jian")
        assert_width(page)
        # Forward and browser Back use the same provenance restoration.
        page.go_forward()
        visible_return(page,"MX019")
        page.go_back()
        assert_restored(page,link,y)
        link.click()
        visible_return(page,"MX019")
        # Ordinary navigation never inherits a contextual return.
        page.locator('.global-nav [data-action="essays"]').click()
        expect(page.locator(".ex-context-return")).to_have_count(0)
        expect(page.locator("#ex-search")).to_have_value("")
        assert page.locator(".ex-object[open]").count()==0
        page.goto(fixture_url+f"?lang={lang}&view=essays#entry/MX019")
        expect(page.locator('.ex-object[data-entry="MX019"][open]')).to_be_visible()
        expect(page.locator(".ex-context-return")).to_have_count(0)
        assert page.evaluate("JSON.stringify({...localStorage})")==before
        assert not errs,errs
        browser.close()


@pytest.mark.parametrize("lang,width",[("zh",1460),("en",390)])
def test_museum_modal_context_return(fixture_url,lang,width):
    with sync_playwright() as p:
        browser=launch(p)
        page=browser.new_page(viewport={"width":width,"height":900},reduced_motion="reduce")
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(fixture_url+f"?view=experience&lang={lang}")
        page.locator('[data-pa-action="museum-filter"][data-id="painting"]').click()
        trigger=page.locator('[data-pa-action="museum-open"][data-id="met-40086"]')
        trigger.click()
        modal=page.locator("#pa-museum-modal")
        expect(modal).to_be_visible()
        modal.locator('#pa-museum-layer').uncheck()
        modal.locator('#pa-museum-zoom').focus()
        modal.locator('#pa-museum-zoom').press("ArrowRight")
        zoom=modal.locator('#pa-museum-zoom').input_value()
        link=modal.locator('[data-ex-action="show-entry"]').first
        entry=link.get_attribute("data-id")
        link.click()
        visible_return(page,entry).click()
        expect(modal).to_be_visible(timeout=15000)
        expect(modal.locator('[data-ex-action="show-entry"]').first).to_be_focused()
        expect(modal.locator("#pa-museum-layer")).not_to_be_checked()
        expect(modal.locator("#pa-museum-zoom")).to_have_value(zoom)
        expect(page.locator('[data-pa-action="museum-filter"][data-id="painting"]')).to_have_attribute("aria-pressed","true")
        modal.locator("#pa-museum-close").click()
        expect(trigger).to_be_focused()
        assert not errors,errors
        browser.close()


def test_graph_context_return_keeps_selection_and_camera(fixture_url):
    with sync_playwright() as p:
        browser=launch(p)
        page=browser.new_page(viewport={"width":1460,"height":900},reduced_motion="reduce")
        page.goto(fixture_url+"?view=experience&lang=zh")
        page.locator("#pa-person-select").select_option("wang")
        page.locator('[data-pa-action="graph-depth"][data-id="2"]').click()
        # Graph camera and filtered current person are distinct state.
        page.locator('[data-pa-action="graph-zoom"][data-id="in"]').click()
        camera=page.locator("#pa-graph-content").get_attribute("transform")
        link=page.locator('#pa-person-detail [data-ex-action="show-entry"]').first
        entry=link.get_attribute("data-id")
        y=position(page,link)
        link.click()
        visible_return(page,entry).click()
        assert_restored(page,link,y)
        expect(page.locator("#pa-person-select")).to_have_value("wang")
        expect(page.locator('[data-pa-action="graph-depth"][data-id="2"]')).to_have_attribute("aria-pressed","true")
        expect(page.locator("#pa-graph-content")).to_have_attribute("transform",camera)
        browser.close()


def test_map_hours_and_ceramics_repeated_returns_keep_current_source(fixture_url):
    with sync_playwright() as p:
        browser=launch(p)
        page=browser.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
        page.goto(fixture_url+"?view=experience&lang=zh")
        page.locator("#pa-map-place").select_option("yan")
        layer=page.locator('[data-pa-action="map-layer"][data-id="trade"]')
        layer.click()
        expect(layer).to_have_attribute("aria-pressed","false")
        link=page.locator('#pa-map-detail [data-ex-action="show-entry"]').first
        entry=link.get_attribute("data-id")
        y=position(page,link)
        link.click()
        visible_return(page,entry).click()
        assert_restored(page,link,y)
        expect(page.locator("#pa-map-place")).to_have_value("yan")
        expect(layer).to_have_attribute("aria-pressed","false")
        # A second, unrelated article must return to the new origin, not the
        # previous map or the generic Song landing hero.
        page.locator('[data-pa-action="hour-select"][data-id="7"]').click()
        hour=page.locator('#pa-hour-detail [data-ex-action="show-entry"]').first
        entry=hour.get_attribute("data-id")
        hour_y=position(page,hour)
        hour.click()
        visible_return(page,entry).click()
        assert_restored(page,hour,hour_y)
        expect(page.locator("#pa-hour-range")).to_have_value("7")
        page.locator('[data-pa-action="gallery-kiln"][data-id="jian"]').click()
        kiln=page.locator('#pa-kiln-detail [data-ex-action="show-entry"]').first
        entry=kiln.get_attribute("data-id")
        kiln_y=position(page,kiln)
        kiln.click()
        visible_return(page,entry).click()
        assert_restored(page,kiln,kiln_y)
        expect(page.locator("#pa-kiln-detail")).to_have_attribute("data-id","jian")
        assert_width(page)
        browser.close()


def test_language_change_preserves_context_and_return(fixture_url):
    with sync_playwright() as p:
        browser=launch(p)
        page=browser.new_page(viewport={"width":390,"height":844},reduced_motion="reduce")
        page.goto(fixture_url+"?view=experience&lang=zh")
        page.locator('[data-pa-action="gallery-choice"][data-group="career"][data-id="yanzhou"]').click()
        link=page.locator('#pa-group-career [data-ex-action="show-entry"][data-id="MX019"]')
        y=position(page,link)
        link.click()
        visible_return(page,"MX019")
        page.locator('[data-action="language"]').click()
        button=page.locator(".ex-context-return-button")
        expect(button).to_have_text("← Back to Song China")
        expect(page.locator('.ex-object[data-entry="MX019"][open]')).to_be_visible()
        assert button.bounding_box()["y"] >= page.locator("#masthead").bounding_box()["height"] - 2
        assert button.bounding_box()["y"] + button.bounding_box()["height"] <= page.viewport_size["height"]
        button.click()
        assert_restored(page,link,y)
        assert "lang=en" in page.url
        expect(page.locator("html")).to_have_attribute("lang","en")
        browser.close()
