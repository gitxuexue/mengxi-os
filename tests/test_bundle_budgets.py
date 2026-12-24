"""Small, deterministic guardrails for the hosted site's actual bytes."""
from gzip import compress
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"


def gzipped(path: Path) -> int:
    return len(compress(path.read_bytes(), mtime=0))


class InitialAssets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self.styles = []
        self.modulepreloads = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script" and attrs.get("src"):
            self.scripts.append(attrs["src"])
        if tag == "link" and "stylesheet" in attrs.get("rel", "").lower().split():
            self.styles.append(attrs["href"])
        if tag == "link" and "modulepreload" in attrs.get("rel", "").lower().split():
            self.modulepreloads.append(attrs["href"])


def local_asset(url: str) -> Path:
    resolved = urlsplit(url)
    assert not resolved.netloc and not resolved.scheme, url
    return DOCS / resolved.path.removeprefix("./")


def test_pages_excludes_readme_and_offline_only_artifacts():
    for name in ("catalog.json", "journey-questions.json"):
        assert (ROOT / "data/generated" / name).is_file()
        assert not list(DOCS.rglob(name))
    for name in ("song-v4-demo.gif", "song-v4-demo-zh.gif"):
        assert (ROOT / ".github/assets" / name).is_file()
        assert not list(DOCS.rglob(name))
    files = [p for p in DOCS.rglob("*") if p.is_file()]
    raw_bytes = sum(p.stat().st_size for p in files)
    # The original verified v5.4.1 tree was 36,264,518 bytes. This checks
    # the real deployed tree, not a compressed or selectively counted size.
    assert raw_bytes < 24_000_000, f"Pages tree: {raw_bytes:,} bytes"


def test_chronicles_index_budget_and_preview_only_schema():
    directory = DOCS / "data"
    primary = directory / "chronicles-index.json"
    rows = json.loads(primary.read_text())["articles"]
    assert primary.stat().st_size < 20_000
    # Current five-article edition is especially light. As issues accumulate,
    # the compiler's continuation pages keep the initial payload bounded.
    pages = sorted(directory.glob("chronicles-index-v2-p*.json"))
    if not pages and len(rows) <= 5:
        assert primary.stat().st_size < 6000
    forbidden = {"highlight_quotes", "excerpt_zh", "excerpt_en", "contrast_slugs",
                 "blocks_zh", "blocks_en", "annotations", "emphasis"}
    for page in [primary, *pages]:
        assert page.stat().st_size < 20_000, page.name
        assert all(not (forbidden & row.keys())
                   for row in json.loads(page.read_text())["articles"])


def test_entry_html_loads_only_the_shell_js_and_initial_styles():
    page = InitialAssets()
    page.feed((DOCS / "index.html").read_text())
    scripts = [local_asset(url) for url in page.scripts]
    assert len(scripts) == 1
    shell = scripts[0]
    assert shell.parent == DOCS / "assets/v4"
    assert re.fullmatch(r"app-shell-[A-Za-z0-9_-]+\.js", shell.name)
    # The same Vite module is imported back by route chunks. Adding an HTML
    # cache-busting query would create a second JS module identity and install
    # duplicate navigation handlers, even though both URLs served equal bytes.
    assert not urlsplit(page.scripts[0]).query
    assert not urlsplit(page.scripts[0]).fragment
    assert list(shell.parent.glob("app-shell-*.js")) == [shell]
    assert not (shell.parent / "app.js").exists()
    assert gzipped(scripts[0]) < 22 * 1024
    assert not page.modulepreloads, "route chunks must not be eagerly prefetched"
    styles = [local_asset(url) for url in page.styles]
    assert {path.name for path in styles} == {"tokens.css", "base.css", "shell-home.css"}
    assert len(styles) == 3
    raw_bytes = sum(path.stat().st_size for path in styles)
    gzip_bytes = sum(gzipped(path) for path in styles)
    # The shell currently needs about 29 KB of actual minified CSS. Keep
    # the measured improvement protected without claiming that the stricter
    # aspirational 24 KB / 6 KiB ceiling has already been reached.
    assert raw_bytes < 30_000, f"Initial CSS: {raw_bytes:,} bytes"
    assert gzip_bytes < 8 * 1024, f"Initial CSS gzip: {gzip_bytes:,} bytes"
    assert not (DOCS / "components.css").exists()
    for name in ("journey.css", "panorama.css", "chronicles.css",
                 "chronicles-graph.css", "command-palette.css"):
        assert (DOCS / name).is_file(), name


def test_all_four_route_modules_are_separate_and_size_bounded():
    directory = DOCS / "assets/v4"
    budgets = {"chronicles": 12, "journey": 28, "panorama": 45, "labs": 25}
    for name, budget in budgets.items():
        files = list(directory.glob(f"chunk-{name}-*.js"))
        assert files, f"Missing {name} route split"
        size = sum(gzipped(p) for p in files)
        assert size < budget * 1024, f"{name} route: {size:,} gzip bytes"
