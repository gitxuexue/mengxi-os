"""End-to-end publication UI, free exploration and real quotation PNG export."""
from io import BytesIO
from pathlib import Path
import json
from PIL import Image
import pytest
from playwright.sync_api import expect, sync_playwright
from test_graph_timeline_browser import base, launch, assert_width

ROOT=Path(__file__).resolve().parents[1]

@pytest.mark.parametrize("lang,width,height", [("zh",1366,768),("en",390,844)])
def test_chronicles_publication_reader_and_export(base, lang,width,height):
    articles=json.loads((ROOT/"docs/data/chronicles-index.json").read_text())["articles"]
    with sync_playwright() as pw:
        browser=launch(pw)
        context=browser.new_context(viewport={"width":width,"height":height},accept_downloads=True)
        page=context.new_page()
        context.grant_permissions(["clipboard-read","clipboard-write"])
        requests,errors=[],[]
        page.on("request",lambda req: requests.append(req.url))
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.goto(base+f"?lang={lang}")
        page.locator("#home-chronicles").wait_for()
        marker=page.evaluate("""() => {
            localStorage.setItem("mengxi-journey-chronicles-test","unchanged");
            return Object.fromEntries(Object.entries(localStorage).filter(([key])=>key.startsWith("mengxi-journey-")))
        }""")
        # The preview is below the home destination cards, no article bodies are eagerly loaded.
        assert not any("/data/chronicles/" in u for u in requests)
        page.locator("#home-latest").scroll_into_view_if_needed()
        expect(page.locator(".chr-pinned-home")).to_have_attribute("data-chr-nav","shen-kuo-1096")
        latest=sorted(articles,key=lambda a:(a["published_at"],a["order"]),reverse=True)[:3]
        expect(page.locator(".chr-latest-grid .chr-card")).to_have_count(3)
        assert page.locator(".chr-latest-grid [data-chr-nav]").evaluate_all("ns=>ns.map(n=>n.dataset.chrNav)")==[a["slug"] for a in latest]
        page.locator("#home-chronicles").click()
        page.locator(".chr-cover").wait_for()
        expect(page.locator("#chronicles .chr-card")).to_have_count(len(articles))
        expect(page.locator(".chr-cover-art img")).to_be_visible()
        expect(page.locator(".chr-cover [data-chr-nav]")).to_have_attribute("data-chr-nav", "shen-kuo-1096")
        page.locator("[data-series='朝堂奇人']").click()
        expect(page.locator("#chronicles .chr-card")).to_have_count(sum(a["series"]=="朝堂奇人" for a in articles))
        expect(page.locator(".chr-cover [data-chr-nav]")).to_have_attribute("data-chr-nav","shen-kuo-1096")
        page.locator("[data-series='all']").click()
        page.locator("[data-chr-sort]").select_option("lifespan")
        expect(page.locator("[data-chr-sort]")).to_have_value("lifespan")
        page.locator("[data-chr-action='rss']").click()
        assert page.evaluate("navigator.clipboard.readText()").endswith("/rss.xml")
        assert not any("/data/chronicles/" in u for u in requests)
        assert_width(page)
        page.locator("#chronicles .chr-card [data-chr-nav='shen-kuo-1096']").click()
        page.locator(".chr-reader-head").wait_for()
        expect(page.locator(".chr-prose p").first).to_be_visible()
        assert page.locator(".chr-prose p").count()>10
        assert not page.locator(".chr-language-note").count()
        expect(page.locator(".chr-all-notes .chr-pair a")).to_have_count(2)
        expect(page.locator(".chr-all-notes .chr-pair a").first).not_to_be_visible()
        assert page.locator("#chronicles .chr-card").count()==0
        assert page.locator(".chr-prose").evaluate("n=>getComputedStyle(n).fontFamily.includes('system') || getComputedStyle(n).fontFamily.includes('sans-serif')")
        assert page.locator(".chr-quote-panel blockquote").count()==1
        quote=page.locator(".chr-quote-panel blockquote")
        initial_quote=quote.inner_text()
        page.locator("[data-chr-quote-next]").click()
        assert quote.inner_text()!=initial_quote
        page.locator("[data-chr-quote-next]").click()
        assert quote.inner_text()==initial_quote
        assert page.locator(".chr-quote-panel h2,.chr-notes-count").count()==0
        assert sum("/data/chronicles/shen-kuo-1096.json" in u for u in requests)==1
        assert not any("/data/chronicles/" in u and "shen-kuo-1096.json" not in u for u in requests)
        assert page.locator(".chr-prose a,.chr-prose details,.chr-prose [data-chr-destination],.chr-prose .chr-note,.chr-margin,.chr-live-note").count()==0
        assert page.locator(".chr-prose").bounding_box()["width"]<=681
        assert page.locator(".chr-prose").evaluate("n=>{const b=n.getBoundingClientRect();return Math.abs((b.left+b.right)/2-innerWidth/2)<2}")
        assert page.locator(".chr-all-notes").get_attribute("open") is None
        assert page.locator(".chr-all-notes [data-chr-destination]").count()>0
        expect(page.locator(".chr-all-notes [data-chr-destination]").first).not_to_be_visible()
        page.locator(".chr-all-notes summary").click()
        assert page.locator(".chr-all-notes .chr-note").count()>0
        expect(page.locator(".chr-all-notes [data-chr-destination]").first).to_be_visible()
        expect(page.locator(".chr-all-notes .chr-note").first).to_be_visible()
        expect(page.locator(".chr-all-notes .chr-pair a").first).to_be_visible()
        page.locator(".chr-all-notes summary").click()
        assert_width(page)
        with page.expect_download() as export:
            page.locator("[data-chr-action='quote']").click()
        download=export.value
        assert download.suggested_filename.endswith(".png")
        image=Image.open(BytesIO(Path(download.path()).read_bytes()))
        assert image.format=="PNG" and image.size==(1080,1440)
        assert len(image.getcolors(1080*1440))>200
        assert page.evaluate("""() => Object.fromEntries(Object.entries(localStorage).filter(([key])=>key.startsWith("mengxi-journey-")))""")==marker
        assert not errors,errors
        context.close()
        browser.close()
