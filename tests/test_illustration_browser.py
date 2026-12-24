"""Render and decode the new painted assets through the real static entry point."""
from __future__ import annotations
from ci_profiles import widths
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def test_song_illustrations(tmp_path):
    server = ThreadingHTTPServer(
        ("127.0.0.1", 0),
        functools.partial(QuietHandler, directory=str(ROOT / "docs")),
    )
    Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}/"
    photos = Path(os.environ.get("ARTIFACT_DIR", str(tmp_path)))
    photos.mkdir(parents=True, exist_ok=True)
    assets = {p.name for p in (ROOT/"docs/assets/illustrations").glob("*.webp")}
    assert len(assets) == 45
    assert sum(p.stat().st_size for p in (ROOT/"docs/assets/illustrations").glob("*.webp")) < 1_000_000
    lab_ids = [item["id"] for item in json.loads((ROOT/"data/labs.json").read_text())]
    seen = set()
    try:
        with sync_playwright() as p:
            opts = {"headless": True, "args": ["--no-sandbox", "--disable-dev-shm-usage"]}
            if os.getenv("CHROMIUM_PATH"):
                opts["executable_path"] = os.environ["CHROMIUM_PATH"]
            elif Path("/usr/lib/chromium/chromium").exists():
                opts["executable_path"] = "/usr/bin/chromium"
            browser = p.chromium.launch(**opts)
            for language in ("zh", "en"):
                for width in widths((320, 390, 768, 1460), (390,1460)):
                    page = browser.new_page(viewport={"width": width, "height": 970}, reduced_motion="reduce")
                    errors = []
                    page.on("pageerror", lambda e: errors.append(str(e)))

                    def verify_images():
                        info = page.locator('img[src^="./assets/illustrations/"]').evaluate_all(
                            """async imgs => { for (const i of imgs) i.loading = 'eager';
                            await Promise.all(imgs.map(i=>i.decode()));
                            return imgs.map(i=>({src:i.getAttribute('src').split('/').pop(),current:i.currentSrc,w:i.naturalWidth,h:i.naturalHeight,alt:i.getAttribute('alt')})); }"""
                        )
                        assert info
                        for x in info:
                            assert x["alt"] == "" and x["w"] > 0 and x["h"] > 0, x
                            if "/assets/chapter-thumbs/" in x["current"]:
                                from PIL import Image
                                selected = ROOT/"docs/assets/chapter-thumbs"/x["current"].rsplit("/",1)[-1]
                                assert selected.name in {x["src"].replace(".webp","-64.webp"), x["src"].replace(".webp","-96.webp")}
                                with Image.open(selected) as im:
                                    assert im.width == im.height and im.width in (64,96)
                            else:
                                assert "/assets/illustrations/" in x["current"], x
                                from PIL import Image
                                with Image.open(ROOT/"docs/assets/illustrations"/x["src"]) as im:
                                    assert im.width >= 224 and im.height >= 224
                        seen.update(x["src"] for x in info)
                        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), (language,width,"overflow")

                    page.goto(base+"?lang="+language, wait_until="domcontentloaded")
                    page.locator("#home-learn").wait_for()
                    verify_images()
                    assert page.locator(".brand-mark").get_attribute("src").endswith("/brand.webp")
                    assert page.locator('link[rel="icon"]').get_attribute("href").endswith("/brand-favicon.png")
                    if width in (390,1460):
                        page.screenshot(path=str(photos/f"painted-home-{width}-{language}.png"))
                    page.locator("#home-learn").click()
                    page.locator(".reading-story").wait_for()
                    assert page.locator(".chapter-list img").count() == 8
                    page.locator(".achievement-board summary").click()
                    assert page.locator(".achievement-card img").count() == 12
                    verify_images()
                    if width == 1460:
                        page.locator(".achievement-board").screenshot(path=str(photos/f"painted-badges-{language}.png"))
                    if width in (390,1460):
                        page.locator(".lesson-card").scroll_into_view_if_needed()
                        page.screenshot(path=str(photos/f"painted-learn-{width}-{language}.png"))
                    page.locator('.global-nav [data-action="home"]').click()
                    page.locator("#home-explore").click()
                    page.locator(".pa-book-front").first.wait_for()
                    assert page.locator(".pa-scroll-links button").count() == 10
                    assert page.locator("#pa-scroll-select option").count() == 11
                    assert page.locator(".pa-book-front img").count() == 8
                    verify_images()
                    page.locator(".global-nav [data-action=essays]").click()
                    page.locator("#pa-lab-select").wait_for()
                    assert page.locator(".pa-scroll-links button").count() == 5
                    assert page.locator("#pa-scroll-select option").count() == 6
                    assert page.locator(".ex-theme img").count() == 8
                    assert page.locator(".ex-topic-card img").count() == 24
                    verify_images()
                    if width in (390,1460):
                        page.locator(".pa-scroll-nav").screenshot(path=str(photos/f"painted-realms-{width}-{language}.png"))
                        page.locator(".ex-themes").screenshot(path=str(photos/f"painted-themes-{width}-{language}.png"))
                    if width == 1460 and language == "zh":
                        page.locator(".ex-topics").screenshot(path=str(photos/"painted-topics-1460-zh.png"))
                        for lab in lab_ids:
                            page.locator("#pa-lab-select").select_option(lab)
                            widget = page.locator(f'.labx[data-workshop-id="{lab}"]')
                            widget.wait_for()
                            img = widget.locator("img.labx-art")
                            assert img.count() == 1
                            img.evaluate("i=>{i.loading='eager';return i.decode()}")
                            src = img.get_attribute("src").split("/")[-1]
                            seen.add(src)
                            assert src in assets
                        page.locator("#pa-lab-select").select_option("water_clock")
                        page.locator('.labx[data-workshop-id="water_clock"] .labx-heading').screenshot(
                            path=str(photos/"painted-lab-desktop-zh.png")
                        )
                    assert not errors, errors
                    page.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    assert seen == assets, (sorted(assets-seen), sorted(seen-assets))
