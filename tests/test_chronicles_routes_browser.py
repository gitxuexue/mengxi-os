"""Public reading routes, all original paragraphs and independent progress."""
import json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect
import pytest
from test_graph_timeline_browser import base, launch, assert_width

ROOT = Path(__file__).resolve().parents[1]
ARTICLES = json.loads((ROOT/"docs/data/chronicles-index.json").read_text())["articles"]
CORE = {"catalog.json","catalog-meta.json","vernacular.json","english.json","locale-en.json"}
@pytest.mark.parametrize("lang,width,height",[("zh",1366,768),("en",390,844)])
def test_all_five_standalone_reader_routes_exact_content(base,lang,width,height):
    with sync_playwright() as pw:
        browser=launch(pw)
        page=browser.new_page(viewport={"width":width,"height":height})
        errors=[];requests=[]
        page.on("request",lambda r: requests.append(urlsplit(r.url).path))
        page.on("pageerror",lambda e:errors.append(str(e)))
        for record in ARTICLES:
            slug=record["slug"]
            model=json.loads((ROOT/"docs/data/chronicles"/f"{slug}.json").read_text())
            page.goto(base+f"?lang={lang}#/chronicles/{slug}")
            head=page.locator(".chr-reader-head")
            head.wait_for()
            assert page.locator("#chronicles").is_visible()
            assert page.locator("#experience").is_hidden() and page.locator("#journey").is_hidden()
            assert head.locator("h1").inner_text()==record[f"title_{lang}"]
            assert page.locator(".chr-prose").get_attribute("lang").startswith("zh" if lang=="en" and model["translation_status"]=="unavailable" else lang)
            assert page.locator(".chr-prose [data-chr-destination], .chr-prose .chr-inline-notes").count()==0
            expect(page.locator(".chr-all-notes")).not_to_have_attribute("open","")
            nodes=page.locator(".chr-prose [data-chr-block]")
            assert nodes.count()==len(model[f"blocks_{lang}"])
            for i,block in enumerate(model[f"blocks_{lang}"]):
                if block["type"] not in ("rule","list"):
                    assert nodes.nth(i).text_content()==block["text"]
            assert "Chronicles" in page.title() if lang=="en" else "梦溪别录" in page.title()
            assert_width(page)
            assert not page.evaluate("Object.keys(localStorage).some(k=>k.startsWith('mengxi-journey-'))")
        assert not any(x.split("/")[-1] in CORE or "journey-questions" in x or "original-v" in x for x in requests)
        assert not errors, errors
        browser.close()

def test_home_latest_three_and_language_position_restore(base):
    with sync_playwright() as pw:
        browser=launch(pw)
        page=browser.new_page(viewport={"width":1366,"height":768})
        page.goto(base+"?lang=zh")
        expect(page.locator(".home-gallery-card")).to_have_count(4)
        page.locator("#home-latest").scroll_into_view_if_needed()
        expect(page.locator(".chr-latest-card")).to_have_count(3)
        latest=sorted(ARTICLES,key=lambda row:(row["published_at"],row["order"]),reverse=True)[:3]
        assert page.locator(".chr-latest-card [data-chr-nav]").evaluate_all("els=>els.map(e=>e.dataset.chrNav)")==[a["slug"] for a in latest]
        page.locator(".chr-latest-card [data-chr-nav]").first.click()
        page.locator(".chr-reader-head").wait_for()
        slug=latest[0]["slug"]
        target=page.locator('[data-chr-block="12"]')
        target.evaluate('e=>{window.scrollTo({top:e.getBoundingClientRect().top+scrollY-160,behavior:"instant"})}')
        pos=target.bounding_box()["y"]
        page.locator('[data-action=language]').click()
        page.locator('.chr-prose[lang="en"] [data-chr-block="12"]').wait_for()
        page.wait_for_function("Math.abs(document.querySelector('[data-chr-block=\"12\"]').getBoundingClientRect().top-"+str(pos)+")<10")
        assert page.url.endswith(f"#/chronicles/{slug}")
        # Navigation back to home isn't a learning action.
        page.locator('.global-nav [data-action=home]').click()
        expect(page.locator(".home-gallery-card")).to_have_count(4)
        assert not page.evaluate("Object.keys(localStorage).some(k=>k.startsWith('mengxi-journey-'))")
        browser.close()
