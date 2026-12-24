"""Self-hosted reading font: complete licensed, versioned, on-demand assets."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FONT = ROOT / "docs/assets/fonts/noto-serif-sc-5.3.2"
INITIAL = ("shen-kuo-1096", "wang-anshi-zhongshan", "zhang-dun-cliff",
           "mi-fu-madness", "li-qingzhao-courtyard")


def test_local_variable_serif_and_license():
    css = (FONT / "index.css").read_text()
    filenames = re.findall(r"url\(\./files/([^\)]+)\)", css)
    assert len(filenames) == len(set(filenames)) == 101
    assert not re.search(r"url\(\s*['\"]?(?:https?:|//)", css)
    assert css.count("font-display: swap") == 101
    assert css.count("font-weight: 200 900") == 101
    assert all((FONT / "files" / name).read_bytes()[:4] == b"wOF2" for name in filenames)
    assert set(filenames) == {p.name for p in (FONT / "files").glob("*.woff2")}
    assert "SIL OPEN FONT LICENSE Version 1.1" in (FONT / "LICENSE").read_text()
    assert json.loads((FONT / "metadata.json").read_text())["license"]["type"] == "OFL-1.1"


def test_initial_chinese_portraits_are_fully_covered_by_unicode_ranges():
    css = (FONT / "index.css").read_text()
    covered = set()
    for group in re.findall(r"unicode-range: ([^;]+)", css):
        for part in group.split(","):
            low, _, high = part.strip()[2:].partition("-")
            covered.update(range(int(low, 16), int(high or low, 16) + 1))
    for slug in INITIAL:
        article = json.loads((ROOT / "docs/data/chronicles" / (slug + ".json")).read_text())
        body = article["title_zh"] + "\n".join(b.get("text", "") for b in article["blocks_zh"])
        assert not {c for c in body if not c.isspace() and ord(c) not in covered}, slug
