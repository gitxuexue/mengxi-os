"""Guard the requested light ink / porcelain / cinnabar interface.
Original artwork and physical simulation colors are deliberately not constrained.
"""
from colorsys import rgb_to_hls
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
COLORS = re.compile(r"#[\da-fA-F]{6}(?:[\da-fA-F]{2})?\b")


def rgb(code):
    return tuple(int(code[i:i+2], 16) / 255 for i in (1, 3, 5))


def luminance(code):
    def linear(x):
        return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4
    return sum(linear(x) * k for x, k in zip(rgb(code), (0.2126, 0.7152, 0.0722)))


def contrast(fg, bg):
    a, b = sorted((luminance(fg), luminance(bg)))
    return (b + 0.05) / (a + 0.05)


def test_interface_has_no_green_or_purple_color_palette():
    for stylesheet in (ROOT / "web/src/styles").glob("*.css"):
        for code in COLORS.findall(stylesheet.read_text()):
            hue, _, saturation = rgb_to_hls(*rgb(code))
            assert saturation <= 0.025 or not (65 < hue * 360 < 185 or 255 <= hue * 360 <= 320), (stylesheet.name, code)
    graph = (ROOT / "web/src/panorama/knowledge-graph.mjs").read_text()
    for code in COLORS.findall(graph):
        hue, _, saturation = rgb_to_hls(*rgb(code))
        assert saturation <= 0.025 or not (65 < hue * 360 < 185 or 255 <= hue * 360 <= 320), code


def test_primary_reading_and_navigation_contrast():
    # Normal-text contrast for the canonical light/ink palette and key controls.
    for fg, bg in [
        ("#292724", "#f8f5ef"),
        ("#625b54", "#fffdf9"),
        ("#8f352a", "#faeee7"),
        ("#423b36", "#fffdfa"),
        ("#fff8ed", "#a74632"),
        ("#843b2d", "#f7e9e0"),
    ]:
        assert contrast(fg, bg) >= 4.5, (fg, bg, contrast(fg, bg))


def test_cover_destinations_fit_short_desktop():
    """All three entrances and the reset remain in view on common laptops."""
    from functools import partial
    from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
    from threading import Thread
    import os
    from playwright.sync_api import sync_playwright

    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(ROOT / "docs")))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            config = {"headless": True, "args": ["--no-sandbox", "--disable-dev-shm-usage"]}
            if os.environ.get("CHROMIUM_PATH"):
                config["executable_path"] = os.environ["CHROMIUM_PATH"]
            browser = p.chromium.launch(**config)
            for width, height in [(1280, 720), (1366, 768), (1920, 1080)]:
                for lang in ("zh", "en"):
                    page = browser.new_page(viewport={"width": width, "height": height})
                    page.goto(f"http://127.0.0.1:{server.server_port}/?lang={lang}")
                    page.locator("#home-essays").wait_for()
                    assert page.locator(".hero-actions button").count() == 4
                    assert page.locator(".hero-actions button").evaluate_all(
                        "nodes=>nodes.every(n=>n.getBoundingClientRect().bottom<=innerHeight)"
                    ), (width, height, lang)
                    assert page.evaluate("document.documentElement.scrollWidth===innerWidth")
                    assert page.locator(".masthead").evaluate("n=>getComputedStyle(n).backgroundColor") == "rgb(255, 253, 250)"
                    page.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
