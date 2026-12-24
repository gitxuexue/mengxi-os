"""Prevent mixed cached app/stylesheet bytes across static releases."""
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
import json
import re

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
    expected = {"tokens.css", "base.css", "shell-home.css"}
    shells=[]
    found = set()
    for href in p.links:
        url = urlsplit(href)
        name = url.path.removeprefix("./")
        if re.fullmatch(r"assets/v4/app-shell-[A-Za-z0-9_-]+\.js",name):
            assert not url.query and not url.fragment
            assert (ROOT/"docs"/name).is_file()
            shells.append(name)
            continue
        assert name in expected and name not in found, href
        found.add(name)
        digest = sha256((ROOT / "docs" / name).read_bytes()).hexdigest()[:12]
        assert parse_qs(url.query) == {"v": [version + "-" + digest]}
    assert found == expected
    assert len(shells)==1
    assert [p.name for p in (ROOT/"docs/assets/v4").glob("app-shell-*.js")]==[Path(shells[0]).name]
    assert not (ROOT/"docs/assets/v4/app.js").exists()

    # Every deferred route stylesheet is likewise content-addressed; the
    # browser loads it only upon opening that route or the search panel.
    manifest = (ROOT / "web/src/styles/style-assets.mjs").read_text()
    registry = json.loads(manifest.split("export const STYLE_ASSETS =",1)[1].strip().removesuffix(";"))
    names = {"tokens.css","base.css","shell-home.css","journey.css","exhibit-common.css","song-china.css","essays.css","chronicles.css","chronicles-graph.css","command-palette.css"}
    assert set(registry)==names
    for name,value in registry.items():
        assert value==version+"-"+sha256((ROOT/"docs"/name).read_bytes()).hexdigest()[:12]
