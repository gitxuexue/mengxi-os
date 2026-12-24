"""Prevent mixed cached app/stylesheet bytes across static releases."""
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
import json

ROOT = Path(__file__).resolve().parents[1]


class Entries(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = []

    def handle_starttag(self, tag, attrs):
        props = dict(attrs)
        if tag == "script" and props.get("type") == "module" and props.get("src"):
            self.links.append(props["src"])
        elif tag == "link" and props.get("rel") == "stylesheet":
            self.links.append(props["href"])


def test_published_theme_and_app_use_exact_release_asset_urls():
    version = json.loads((ROOT / "web/package.json").read_text())["version"]
    p = Entries()
    p.feed((ROOT / "docs/index.html").read_text())
    expected = {"assets/v4/app.js", "tokens.css", "base.css", "components.css", "chronicles.css", "chronicles-graph.css"}
    found = set()
    for href in p.links:
        url = urlsplit(href)
        name = url.path.removeprefix("./")
        assert name in expected and name not in found, href
        found.add(name)
        digest = sha256((ROOT / "docs" / name).read_bytes()).hexdigest()[:12]
        assert parse_qs(url.query) == {"v": [version + "-" + digest]}
    assert found == expected
