"""Verify lazy boundaries from the real browser's cold network requests."""
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from test_graph_timeline_browser import base, launch


def test_cold_gallery_routes_request_only_their_own_application(base):
    # Use fresh contexts (no warm-cache credit). This complements the catalog
    # tests, which check language and data shards rather than code and CSS.
    routes = [
        ("", "#home-learn", set(), {"tokens.css", "base.css", "shell-home.css"}),
        ("?lang=zh#/chronicles/shen-kuo-1096", ".chr-prose", {"chronicles"},
         {"tokens.css", "base.css", "shell-home.css", "chronicles.css"}),
        ("?view=learn&lang=en", ".reading-story", {"journey"},
         {"tokens.css", "base.css", "shell-home.css", "journey.css"}),
        ("?view=experience&lang=zh", ".ex-museum-card", {"panorama"},
         {"tokens.css", "base.css", "shell-home.css", "panorama.css"}),
        ("?view=essays&lang=zh", ".ex-object", {"panorama"},
         {"tokens.css", "base.css", "shell-home.css", "panorama.css"}),
    ]
    with sync_playwright() as pw:
        browser = launch(pw)
        try:
            for suffix, selector, expected_modules, expected_styles in routes:
                context = browser.new_context(viewport={"width": 390, "height": 844})
                page = context.new_page()
                requested = set()
                requested_shells = []
                errors = []

                def record_request(request):
                    path = urlsplit(request.url).path
                    requested.add(path)
                    filename = path.rsplit("/", 1)[-1]
                    if (filename.startswith("app-shell-") and filename.endswith(".js")) or filename == "app.js":
                        requested_shells.append(request.url)

                page.on("request", record_request)
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(base + suffix, wait_until="domcontentloaded")
                page.locator(selector).first.wait_for()
                page.wait_for_load_state("networkidle")
                modules = {
                    path.rsplit("/", 1)[-1].split("-")[1]
                    for path in requested
                    if "/assets/v4/chunk-" in path and path.endswith(".js")
                }
                names = {path.rsplit("/", 1)[-1] for path in requested}
                assert len(requested_shells) == 1, (suffix, requested_shells)
                shell = urlsplit(requested_shells[0])
                assert "/assets/v4/app-shell-" in shell.path and not shell.query, requested_shells
                assert modules == expected_modules, (suffix, modules, requested)
                assert expected_styles <= names, (suffix, expected_styles - names)
                if expected_modules != {"chronicles"}:
                    assert "chronicles.css" not in names
                if expected_modules != {"journey"}:
                    assert "journey.css" not in names
                if expected_modules != {"panorama"}:
                    assert "panorama.css" not in names
                assert "components.css" not in names
                assert "command-palette.css" not in names
                if "view=experience" not in suffix:
                    assert not any(name.startswith("knowledge-graph-") for name in names)
                assert not errors, errors
                context.close()
        finally:
            browser.close()
