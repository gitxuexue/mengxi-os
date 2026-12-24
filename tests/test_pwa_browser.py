"""Real prefixed-origin PWA revisits, cache refresh, and release isolation."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import importlib.util
from pathlib import Path
import re
import shutil
from threading import Thread

from PIL import Image
import pytest
from playwright.sync_api import expect, sync_playwright

from test_graph_timeline_browser import launch


ROOT = Path(__file__).resolve().parents[1]
SLUG = "shen-kuo-1096"


def test_pwa_manifest_and_release(tmp_path):
    docs = ROOT / "docs"
    manifest = json.loads((docs / "manifest.webmanifest").read_text())
    assert manifest["id"] == manifest["scope"] == manifest["start_url"] == "./"
    assert manifest["display"] == "standalone"
    for icon in manifest["icons"]:
        size = tuple(map(int, icon["sizes"].split("x")))
        with Image.open(docs / icon["src"]) as image:
            assert image.size == size
            image.verify()
    assert {(icon["sizes"], icon["purpose"]) for icon in manifest["icons"]} >= {
        ("192x192", "any"), ("512x512", "any"), ("512x512", "maskable")
    }
    html = (docs / "index.html").read_text()
    assert re.search(r'<link[^>]* rel="manifest"[^>]* href="\./manifest.webmanifest"', html)
    assert "./assets/pwa/seal-192.png" in html
    generator = importlib.util.spec_from_file_location("build_pwa_icons", ROOT / "scripts/build_pwa_icons.py")
    module = importlib.util.module_from_spec(generator)
    generator.loader.exec_module(module)
    module.build_icons(tmp_path)
    for icon in manifest["icons"]:
        original = docs / icon["src"]
        assert (tmp_path / original.name).read_bytes() == original.read_bytes()
    version = json.loads((ROOT / "web/package.json").read_text())["version"]
    worker = (docs / "sw.js").read_text()
    assert f'const RELEASE = "{version}";' in worker
    assert len(worker.splitlines()) < 80


@pytest.fixture
def mounted_site(tmp_path):
    docs = tmp_path / "mengxi-os"
    shutil.copytree(ROOT / "docs", docs)
    sibling = tmp_path / "another-project"
    sibling.mkdir()
    (sibling / "index.html").write_text("<!doctype html><title>Other project</title>")
    class Handler(SimpleHTTPRequestHandler):
        def log_message(self, *_):
            pass
        def end_headers(self):
            self.send_header("Cache-Control", "no-cache")
            super().end_headers()
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(Handler, directory=str(tmp_path)))
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    yield docs, f"http://127.0.0.1:{server.server_port}/"
    server.shutdown()
    server.server_close()
    thread.join(timeout=3)


def wait_for_cached_route(page, name, base):
    # Cache API writes can complete shortly after the browser paints. Wait for
    # every requested script/style/data/font on this route rather than a single
    # sentinel while other stream branches are still being stored.
    page.wait_for_function(r"""async arg => {
        const wanted = [...new Set(performance.getEntriesByType("resource")
            .map(entry => entry.name)
            .filter(url => url.startsWith(arg.base) && !url.endsWith("/sw.js")
                && /\.(?:js|css|json|woff2)(?:\?|$)/.test(url)))];
        const cache = await caches.open(arg.name);
        const keys = new Set((await cache.keys()).map(request => request.url));
        return wanted.length > 2 && wanted.every(url => keys.has(url));
    }""", arg={"name": name, "base": base}, timeout=20_000)


def test_pwa_offline_seen_article_learning_and_version_update(mounted_site):
    docs, origin = mounted_site
    base = origin + "mengxi-os/"
    scope = "%2Fmengxi-os%2F"
    version = json.loads((ROOT / "web/package.json").read_text())["version"]
    current = f"mengxi-cache-{scope}-{version}"
    old = f"mengxi-cache-{scope}-0.0.1"
    other = ["unrelated-app", "mengxi-cache-%2Fanother-project%2F-0.0.1"]
    manuscript = docs / f"data/chronicles/{SLUG}.json"
    expected_quotes = [quote["zh"] for quote in json.loads(manuscript.read_text())["highlight_quotes"]][:4]
    with sync_playwright() as pw:
        browser = launch(pw)
        context = browser.new_context(viewport={"width": 390, "height": 844}, service_workers="allow")
        sibling = context.new_page()
        sibling.goto(origin + "another-project/")
        sibling.evaluate("""async names => {
            for (const name of names) await caches.open(name);
            localStorage.setItem("mengxi-journey-pwa-sentinel", "unchanged");
        }""", [old, *other])

        # First-ever visit arrives through a static share URL, not a warmed home.
        page = context.new_page()
        page.goto(base + f"chronicles/{SLUG}/")
        expect(page.locator(".chr-prose p").first).to_be_visible()
        page.wait_for_function("!!navigator.serviceWorker.controller")
        assert page.evaluate("navigator.serviceWorker.controller.scriptURL") == base + "sw.js"
        page.evaluate("document.fonts.ready")
        page.wait_for_function("performance.getEntriesByName('mengxi-offline-warm-complete').length > 0",
                               timeout=25_000)
        page.wait_for_function("""async arg => {
            const cache = await caches.open(arg.current);
            const urls = (await cache.keys()).map(request => request.url);
            return urls.includes(arg.base) && urls.includes(arg.manuscript)
              && urls.some(url => /app-shell-[\\w-]+\\.js$/.test(url))
              && urls.some(url => /chunk-chronicles-[\\w-]+\\.js$/.test(url))
              && urls.some(url => url.endsWith(".woff2"))
              && urls.some(url => url.includes("/chronicles.css?v="));
        }""", arg={"current": current, "base": base, "manuscript": base + f"data/chronicles/{SLUG}.json"}, timeout=20_000)
        wait_for_cached_route(page, current, base)
        cached_urls = page.evaluate("async name => (await (await caches.open(name)).keys()).map(r=>r.url)", current)
        assert not any("journey-questions" in url or "song-museum.json" in url for url in cached_urls)
        assert not any("/data/chronicles/" in url and f"{SLUG}.json" not in url for url in cached_urls)
        assert set(page.evaluate("caches.keys()")) >= {current, *other}
        assert old not in page.evaluate("caches.keys()")

        # A visited article and its actually used fonts survive a true offline
        # reload. A bookmarked/static share is recoverable even if it redirected
        # before the worker was installed.
        context.set_offline(True)
        page.reload(wait_until="domcontentloaded")
        expect(page.locator(".chr-prose p").first).to_be_visible()
        assert page.locator(".chr-quote-panel blockquote").all_text_contents() == expected_quotes
        assert page.evaluate("""async () => {
            const loaded = await document.fonts.load('450 18px "Noto Serif SC Variable"', '沈括青瓷');
            return loaded.length > 0 && loaded.every(font => font.status === "loaded");
        }""")
        page.goto(base + f"chronicles/{SLUG}/", wait_until="domcontentloaded")
        expect(page.locator(".chr-prose p").first).to_be_visible()
        assert page.locator(".chr-quote-panel blockquote").all_text_contents() == expected_quotes
        assert page.evaluate("localStorage.getItem('mengxi-journey-pwa-sentinel')") == "unchanged"

        context.set_offline(False)
        # Editorial updates within the same release refresh cached data without
        # installing a different service worker or discarding learning progress.
        content = json.loads(manuscript.read_text())
        content["_pwa_refresh_test"] = "new"
        manuscript.write_text(json.dumps(content, ensure_ascii=False))
        page.evaluate("url => fetch(url).then(response=>response.json())", base + f"data/chronicles/{SLUG}.json")
        page.wait_for_function("""async url => {
            const hit = await caches.match(url);
            return hit && (await hit.json())._pwa_refresh_test === "new";
        }""", arg=base + f"data/chronicles/{SLUG}.json")

        page.goto(base + "?view=learn&lang=zh")
        expect(page.locator(".reading-story")).to_be_visible()
        story = page.locator(".reading-story").inner_text()
        page.wait_for_function(r"""async name => (await (await caches.open(name)).keys())
            .some(request => /vernacular(?:-v1)?\.json$/.test(request.url))""", arg=current)
        wait_for_cached_route(page, current, base)
        context.set_offline(True)
        page.reload(wait_until="domcontentloaded")
        expect(page.locator(".reading-story")).to_have_text(story)
        assert page.evaluate("localStorage.getItem('mengxi-journey-pwa-sentinel')") == "unchanged"
        context.set_offline(False)

        # An actual online 404 is never rewritten to the cached shell.
        response = page.goto(base + "this-page-does-not-exist")
        assert response.status == 404
        assert sibling.evaluate("!navigator.serviceWorker.controller")

        # A new release waits rather than breaking a running old shell. Once
        # its clients close, the worker removes only this project's old cache.
        new_version = "9.8.7"
        worker = docs / "sw.js"
        worker.write_text(worker.read_text().replace(f'const RELEASE = "{version}";', f'const RELEASE = "{new_version}";'))
        page.evaluate("async () => (await navigator.serviceWorker.getRegistration()).update()")
        page.wait_for_function("async () => (await navigator.serviceWorker.getRegistration()).waiting !== null")
        assert current in page.evaluate("caches.keys()")
        page.close()
        new_cache = f"mengxi-cache-{scope}-{new_version}"
        sibling.wait_for_function("""async arg => {
            const keys = await caches.keys();
            const registration = await navigator.serviceWorker.getRegistration(arg.base);
            return registration?.active?.state === "activated" && !registration.waiting
              && keys.includes(arg.newCache) && !keys.includes(arg.current);
        }""", arg={"base":base, "current":current, "newCache":new_cache})
        assert set(sibling.evaluate("caches.keys()")) >= {new_cache, *other}
        assert sibling.evaluate("localStorage.getItem('mengxi-journey-pwa-sentinel')") == "unchanged"
        context.close()
        browser.close()
