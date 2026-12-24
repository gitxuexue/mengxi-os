"""Verify the published Song album design using the actual browser entry point."""
from ci_profiles import widths
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def assert_viewport(page, context):
    width = page.evaluate("innerWidth")
    actual = page.evaluate("document.documentElement.scrollWidth")
    assert actual <= width, (context, width, actual)


def screenshot(page, name):
    directory = os.environ.get("STYLE_SCREENSHOTS")
    if directory:
        path = Path(directory)
        path.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=path / (name + ".png"))


def test_song_album_design():
    directory = os.environ.get("STYLE_TEST_DOCS", ROOT / "docs")
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(directory)))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_address[1]}/"
    try:
        with sync_playwright() as p:
            launch = {"headless": True, "args": ["--no-sandbox", "--disable-dev-shm-usage"]}
            if os.environ.get("CHROMIUM_PATH"):
                launch["executable_path"] = os.environ["CHROMIUM_PATH"]
            browser = p.chromium.launch(**launch)
            for lang in ("zh", "en"):
                for width in widths((320, 390, 768, 1280, 1920), (390,1280)):
                    case = f"{lang}-{width}"
                    page = browser.new_page(viewport={"width": width, "height": 900}, reduced_motion="reduce")
                    errors = []
                    page.on("pageerror", lambda e: errors.append(str(e)))
                    page.goto(base + "?lang=" + lang)
                    expect(page.locator("#home-learn")).to_be_visible()
                    assert page.evaluate("Array.from(document.styleSheets).some(s=>s.href && new URL(s.href).pathname.endsWith('/components.css'))")
                    assert page.locator(".hero").evaluate("n=>getComputedStyle(n).borderTopWidth") == ("5px" if width > 760 else "4px")
                    assert_viewport(page, (case, "home"))
                    for btn in ("#home-learn", "#home-explore", "#home-essays"):
                        assert page.locator(btn).bounding_box()["height"] >= 44
                    screenshot(page, case + "-home")
                    reset = page.locator("#hero [data-action='reset-learning']")
                    expect(reset).to_be_visible()
                    reset.click()
                    dialog = page.locator(".progress-reset-dialog[open]")
                    expect(dialog).to_be_visible()
                    bounds = dialog.bounding_box()
                    assert bounds["x"] >= 0 and bounds["x"] + bounds["width"] <= width + 1
                    assert bounds["y"] >= 0 and bounds["y"] + bounds["height"] <= 901
                    screenshot(page, case + "-reset")
                    dialog.locator('[value="cancel"]').click()
                    expect(dialog).to_have_count(0)
                    page.locator("#home-learn").click()
                    expect(page.locator(".lesson-card")).to_be_visible()
                    assert_viewport(page, (case, "learning"))
                    assert page.locator(".reading-story p").evaluate("n=>parseFloat(getComputedStyle(n).fontSize)") >= 18
                    assert page.locator(".reading-story p").evaluate("n=>parseFloat(getComputedStyle(n).lineHeight)") >= 30
                    screenshot(page, case + "-learn")
                    page.goto(base + "?lang=" + lang + "&view=experience")
                    page.locator(".pa-museum-card").first.wait_for(timeout=20000)
                    expect(page.locator(".ex-topic-card")).to_have_count(0)
                    assert_viewport(page, (case, "panorama"))
                    screenshot(page, case + "-explore")
                    # The dial's four daylight states must remain distinguishable after a palette change.
                    hour = page.locator("#pa-hour-range")
                    fills = set()
                    for index, state in ((0, "night"), (3, "dawn"), (5, "day"), (9, "dusk")):
                        hour.fill(str(index))
                        expect(page.locator("#pa-hour-dial")).to_have_attribute("data-daylight", state)
                        fills.add(page.locator(".pa-dial-inner").evaluate("el=>getComputedStyle(el).fill"))
                    assert len(fills) == 4, (case, fills)
                    for section in ("ex-map", "ex-constellation", "ex-topics", "ex-archive"):
                        if section == "ex-topics":
                            page.locator(".global-nav [data-action=essays]").click()
                            expect(page.locator(".ex-topic-card")).to_have_count(24)
                        target = page.locator("#" + section)
                        expect(target).to_be_visible()
                        target.evaluate("node=>node.scrollIntoView({block:'start',behavior:'instant'})")
                        pos = target.locator(".ex-section-heading").first.bounding_box()
                        header = page.locator("#masthead").bounding_box()
                        assert pos["y"] >= header["y"] + header["height"] - 1, (case, section, pos, header)
                        assert_viewport(page, (case, section))
                        screenshot(page, case + "-" + section)
                    page.locator(".ex-topic-card[data-id='trade']").click()
                    expect(page.locator("#ex-topic")).to_have_value("trade")
                    expect(page.locator("#ex-theme-guide")).to_be_visible()
                    card = page.locator(".ex-object").nth(2)
                    card.locator(":scope > summary").click()
                    expect(card.locator(".ex-story")).to_be_visible()
                    assert_viewport(page, (case, "open essay"))
                    card.locator(".ex-collapse-bottom").click()
                    expect(card.locator(".ex-story")).to_be_hidden()
                    assert not errors, (case, errors)
                    print(f"Song album {case}: PASS", flush=True)
                    page.close()
            browser.close()
    finally:
        server.shutdown()
