"""Exhibition theme scope, reader stability and archive re-entry on the real site."""
from ci_profiles import widths
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def test_experience_theme_reader():
    directory = Path(os.environ.get("EXPERIENCE_TEST_DOCS", ROOT / "docs"))
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(directory)))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_address[1]}/"
    try:
        with sync_playwright() as p:
            options = {"headless": True, "args": ["--no-sandbox", "--disable-dev-shm-usage"]}
            if os.environ.get("CHROMIUM_PATH"):
                options["executable_path"] = os.environ["CHROMIUM_PATH"]
            browser = p.chromium.launch(**options)
            for language in ("zh", "en"):
                for width in widths((320, 390, 768, 1280, 1920), (390,1280)):
                    page = browser.new_page(viewport={"width": width, "height": 850}, reduced_motion="reduce")
                    errors = []
                    page.on("pageerror", lambda error: errors.append(str(error)))
                    page.goto(base + "?view=essays&lang=" + language)
                    page.locator("#pa-lab-select").wait_for()
                    cards = page.locator(".ex-topic-card")
                    expect(cards).to_have_count(24)
                    archive = page.locator("#ex-archive")
                    theme = page.locator("#ex-topic")
                    query = page.locator("#ex-search")
                    region = page.locator("#ex-region")
                    count = page.locator("#ex-count")
                    guide = page.locator("#ex-theme-guide")
                    trade = page.locator('.ex-topic-card[data-id="trade"]')
                    trade.click()
                    expect(theme).to_have_value("trade")
                    expect(guide).to_be_visible()
                    expect(guide.locator("h3")).to_have_text("钱币、茶盐与赋税" if language == "zh" else "Money, tea, salt and taxation")
                    expect(count).to_contain_text("26 / 619" if language == "zh" else "26 of 619")
                    query.fill("MX367")
                    expect(page.locator(".ex-object")).to_have_count(0)
                    query.fill("MX212")
                    expect(page.locator(".ex-object")).to_have_count(1)
                    expect(page.locator(".ex-object")).to_have_attribute("data-entry", "MX212")
                    # Another explicit theme ignores the previous query and closes old details.
                    page.locator('.ex-topic-card[data-id="print"]').click()
                    expect(query).to_have_value("")
                    expect(region).to_have_value("")
                    expect(theme).to_have_value("print")
                    expect(page.locator(".ex-object[open]")).to_have_count(0)
                    expect(page.locator(".ex-object")).to_have_count(11)
                    # Open a middle card: its top and horizontal position stay fixed.
                    card = page.locator(".ex-object").nth(3)
                    card.scroll_into_view_if_needed()
                    old = card.bounding_box()
                    prev = page.locator(".ex-object").nth(2).bounding_box()
                    card.locator(".ex-object-action").click()
                    expect(card).to_have_attribute("open", "")
                    new = card.bounding_box()
                    current_prev = page.locator(".ex-object").nth(2).bounding_box()
                    assert abs(new["x"] - old["x"]) < 2
                    assert abs(new["width"] - old["width"]) < 2
                    # Compare document positions, allowing only scrolling by the browser.
                    assert abs((new["y"] - current_prev["y"]) - (old["y"] - prev["y"])) < 2
                    expect(card.locator(".ex-collapse-label")).to_be_visible()
                    expect(card.locator(".ex-object-body .ex-story")).to_be_visible()
                    card.locator(".ex-collapse-bottom").click()
                    expect(card).not_to_have_attribute("open", "")
                    expect(card.locator(".ex-expand-label")).to_be_visible()
                    # Re-entry from the explicit Browse button resets ALL state.
                    query.fill("MX309")
                    page.locator(".ex-object > summary").click()
                    page.locator('.ex-hero [data-ex-action="scroll"][data-id="ex-archive"]').click()
                    expect(query).to_have_value("")
                    expect(theme).to_have_value("")
                    expect(region).to_have_value("")
                    expect(page.locator(".ex-object[open]")).to_have_count(0)
                    expect(page.locator(".ex-object")).to_have_count(18)
                    expect(page.locator("#ex-page")).to_have_value("1")
                    expect(guide).to_be_hidden()
                    # Leaving the archive by ordinary scroll, then manually returning, also resets.
                    query.fill("MX309")
                    page.locator(".ex-object > summary").click()
                    page.locator("#ex-topics").evaluate("node => node.scrollIntoView({block:'start', behavior:'instant'})")
                    expect(query).to_have_value("")
                    archive.evaluate("node => node.scrollIntoView({block:'start', behavior:'instant'})")
                    expect(page.locator(".ex-object[open]")).to_have_count(0)
                    # A planned reading link opens exactly its selected essay, not a stale result.
                    highlight = page.locator('.ex-highlight [data-ex-action="show-entry"][data-id="MX309"]')
                    highlight.click()
                    expect(query).to_have_value("MX309")
                    expect(page.locator(".ex-object[open]")).to_have_attribute("data-entry", "MX309")
                    # Selecting the essay tab again resets a previously opened card.
                    page.locator('#masthead [data-action="essays"]').click()
                    expect(query).to_have_value("")
                    expect(page.locator(".ex-object[open]")).to_have_count(0)
                    # Public route re-entry after leaving panorama is also a clean slate.
                    page.locator('[data-ex-action="home"]').click()
                    expect(page.locator("#experience")).to_be_hidden()
                    page.locator('#masthead [data-action="essays"]').click()
                    expect(page.locator("#experience")).to_be_visible()
                    expect(query).to_have_value("")
                    expect(theme).to_have_value("")
                    expect(page.locator(".ex-object[open]")).to_have_count(0)
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    assert not errors, (language, width, errors)
                    # Verify 24 guide/card title parity and counts on a full desktop viewport.
                    if width == 1280:
                        for i in range(24):
                            item = cards.nth(i)
                            title = item.locator(".ex-topic-body strong").inner_text()
                            n = item.locator(".ex-topic-count").inner_text().split()[0]
                            item.click()
                            expect(guide.locator("h3")).to_have_text(title)
                            expect(count).to_contain_text(f"{n} / 619" if language == "zh" else f"{n} of 619")
                            expect(page.locator(".ex-object[open]")).to_have_count(0)
                            assert page.locator(".ex-object").count() == min(int(n), 18)
                    print(f"experience {language} {width}: PASS", flush=True)
                    page.close()
            browser.close()
    finally:
        server.shutdown()
