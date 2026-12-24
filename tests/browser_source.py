"""Serve canonical test helpers from the checkout only in Playwright pages.

The deployed site is exercised as-is. These routes support test-only domain
state generation without publishing duplicate unbundled JavaScript sources
or the full offline question bank on GitHub Pages.
"""
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "web/src"
OFFLINE = ROOT / "data/generated"


def route_canonical_test_helpers(page):
    def provide(route):
        relative = urlsplit(route.request.url).path.split("/__test_source__/", 1)[-1]
        base = SOURCE
        content_type = "application/javascript"
        if relative == "journey-questions.json":
            base = OFFLINE
            content_type = "application/json"
        path = (base / relative).resolve()
        if not path.is_relative_to(base) or not path.is_file() or path.suffix not in {".js", ".mjs", ".json"}:
            route.abort()
            return
        route.fulfill(path=path, content_type=content_type)
    page.route("**/__test_source__/**", provide)
