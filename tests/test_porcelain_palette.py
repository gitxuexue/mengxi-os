"""Semantic and contrast guard for the light Song-inspired porcelain palette.
Historical artifacts and physical diagrams may use their authentic colors.
"""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]


def rgb(code):
    return tuple(int(code[i:i+2], 16) / 255 for i in (1, 3, 5))


def luminance(code):
    def linear(x):
        return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4
    return sum(linear(x) * k for x, k in zip(rgb(code), (0.2126, 0.7152, 0.0722)))


def contrast(fg, bg):
    a, b = sorted((luminance(fg), luminance(bg)))
    return (b + 0.05) / (a + 0.05)


def test_semantic_pigments_and_interaction_contrast():
    """Supporting pigments are permitted; meaning & legibility drive the choice."""
    src = ROOT / "web/src/styles"
    palette = dict(re.findall(r"(--[a-z-]+):\s*(#[0-9a-fA-F]{6})\b",
                             (src / "tokens.css").read_text()))
    accents = ("cinnabar", "lapis", "gold", "celadon", "plum", "ochre")
    assert len({palette[f"--accent-{name}"] for name in accents}) == len(accents)
    for name in accents:
        text = palette[f"--accent-{name}"]
        wash = palette[f"--accent-{name}-soft"]
        assert contrast(text, wash) >= 4.5, (name, text, wash)
        assert contrast(palette["--accent-on-color"], text) >= 4.5, name
        assert luminance(wash) > .78, name
    assert contrast(palette["--border-control"], palette["--bg-canvas"]) >= 3
    # The UI palette is centralised: raw literal values are confined to the
    # shared token sheet (transparency is a rendering property, not a pigment).
    for path in (p for p in src.glob("*.css") if p.name!="tokens.css"):
        assert not re.search(r"#[\da-fA-F]{6}(?:[\da-fA-F]{2})?\b", path.read_text()), path.name


def test_primary_reading_and_navigation_contrast():
    tokens = (ROOT / "web/src/styles/tokens.css").read_text()
    palette = dict(re.findall(r"(--[a-z-]+):\s*(#[0-9a-fA-F]{6})\b", tokens))
    assert palette["--bg-canvas"].lower() == "#ffffff"
    for fg in ("--ink-strong", "--ink-body"):
        for bg in ("--bg-canvas", "--bg-subtle"):
            assert contrast(palette[fg], palette[bg]) >= 7
    for fg, bg in [
        ("--ink-muted", "--bg-canvas"),
        ("--accent-cinnabar", "--bg-canvas"),
        ("--accent-cinnabar-hover", "--accent-cinnabar-soft"),
        ("--accent-lapis", "--bg-canvas"),
        ("--accent-lapis", "--accent-lapis-soft"),
        ("--accent-gold", "--bg-canvas"),
        ("--accent-gold", "--accent-gold-soft"),
        ("--accent-celadon-hover", "--accent-celadon-soft"),
        ("--accent-plum", "--accent-plum-soft"),
    ]:
        assert contrast(palette[fg], palette[bg]) >= 4.5, (fg, bg, contrast(palette[fg], palette[bg]))
    styles = list((ROOT / "web/src/styles").glob("*.css"))
    assert {path.name for path in styles} == {"tokens.css", "base.css", "shell-home.css", "journey.css", "exhibit-common.css", "song-china.css", "essays.css", "chronicles.css", "chronicles-graph.css", "command-palette.css"}
    assert all("!important" not in path.read_text() and "feTurbulence" not in path.read_text() for path in styles)


def test_cover_destinations_fit_short_desktop():
    """One primary hero CTA and all four gallery entrances fit common laptops."""
    from functools import partial
    from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
    from threading import Thread
    import os
    from playwright.sync_api import sync_playwright

    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=str(os.environ.get("STYLE_TEST_DOCS", ROOT / "docs"))))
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
                    assert page.locator(".hero-actions button").count() == 2
                    assert page.locator(".home-gallery-card").count() == 4
                    assert page.locator(".hero-actions button, .home-gallery-card").evaluate_all(
                        "nodes=>nodes.every(n=>n.getBoundingClientRect().bottom<=innerHeight)"
                    ), (width, height, lang)
                    assert page.evaluate("document.documentElement.scrollWidth===innerWidth")
                    assert page.locator(".masthead").evaluate("n=>getComputedStyle(n).backgroundColor") == "rgb(255, 255, 255)"
                    page.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


def test_rendered_schematic_pigments_on_desktop_and_mobile():
    """Diagram labels use readable, purposeful colors, including the 12-hour dial."""
    from functools import partial
    from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
    from threading import Thread
    import os
    from playwright.sync_api import sync_playwright

    def hexrgb(value):
        return "#" + "".join(f"{int(n):02x}" for n in re.findall(r"\d+", value)[:3])

    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(
        Quiet, directory=str(os.environ.get("STYLE_TEST_DOCS", ROOT / "docs"))))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            config = {"headless": True, "args": ["--no-sandbox", "--disable-dev-shm-usage"]}
            if os.environ.get("CHROMIUM_PATH"):
                config["executable_path"] = os.environ["CHROMIUM_PATH"]
            browser = p.chromium.launch(**config)
            for lang, width, height in [("zh", 1366, 768), ("en", 390, 844)]:
                page = browser.new_page(viewport={"width": width, "height": height})
                page.goto(f"http://127.0.0.1:{server.server_port}/?view=experience&lang={lang}")
                page.locator(".pa-dial-rim").wait_for()
                rim = page.locator(".pa-dial-rim").evaluate("n=>getComputedStyle(n).fill")
                assert luminance(hexrgb(rim)) > .8
                sectors = page.locator(".pa-hour-segment").evaluate_all("""nodes=>nodes.map(n=>{
                    const l=document.querySelector('.pa-hour-label[data-hour="'+n.dataset.hour+'"]');
                    return {moment:n.dataset.moment,fill:getComputedStyle(n).fill,
                        label:getComputedStyle(l).fill}
                })""")
                assert len(sectors) == 12
                assert len({s["fill"] for s in sectors}) == 4
                for s in sectors:
                    assert contrast(hexrgb(s["label"]), hexrgb(s["fill"])) >= 4.5, s
                assert page.locator(".pa-hour-segment.active").count() == 1
                assert page.locator(".pa-hour-readout").is_visible()
                map_labels = page.locator(".pa-map-node:not(.selected)").evaluate_all("""nodes=>nodes
                    .filter(n=>n.querySelector('.pa-map-label-text'))
                    .map(n=>({type:n.dataset.kind,ink:getComputedStyle(n.querySelector('.pa-map-label-text')).fill,
                        paper:getComputedStyle(n.querySelector('.pa-map-label')).fill}))""")
                # Some categories share locations, so legend/filter keys are the
                # guaranteed four independent category swatches; visible labels
                # may represent fewer categories according to layer precedence.
                keys = page.locator(".pa-map-legend .pa-map-key[data-kind]").evaluate_all(
                    "nodes=>nodes.map(n=>getComputedStyle(n).backgroundColor)")
                assert len(keys) == len(set(keys)) == 4
                assert len({s["type"] for s in map_labels}) >= 3
                assert len({s["type"] for s in map_labels}) == len({s["ink"] for s in map_labels})
                for s in map_labels:
                    assert contrast(hexrgb(s["ink"]), hexrgb(s["paper"])) >= 4.5, s
                assert page.evaluate("document.documentElement.scrollWidth===innerWidth")
                page.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
