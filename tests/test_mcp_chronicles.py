"""Chronicles referrals: exact editorial metadata, no manuscript redistribution."""
import asyncio
import json
import os
from pathlib import Path
import subprocess
import sys

import pytest
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from pydantic import AnyUrl

from mengxi import ChronicleCatalog
from mengxi import chronicles as module
from test_mcp_v4 import payload

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://gitxuexue.github.io/mengxi-os/chronicles/"
SLUG = "shen-kuo-1096"
SUMMARY_FIELDS = {
    "slug", "title", "series", "figure_id", "figure_name", "figure_lifespan",
    "figure_birth_year", "year_anchor", "published_at", "summary", "translation_status",
    "language", "requested_language", "related_entries", "related_people", "url",
    "rights",
}
REFERRAL_FIELDS = {
    "slug", "title_zh", "title_en", "subtitle_zh", "subtitle_en", "series",
    "series_en", "figure_id", "figure_name_zh", "figure_name_en",
    "figure_lifespan", "figure_birth_year", "year_anchor", "published_at", "translation_status",
    "related_entries", "related_people", "highlight_quotes",
}


def _source(slug):
    return json.loads((ROOT / "docs/data/chronicles" / f"{slug}.json").read_text(encoding="utf-8"))


def _validate_summary(item, lang):
    assert set(item) == SUMMARY_FIELDS
    source = _source(item["slug"])
    assert item["language"] == ("zh" if source["translation_status"] == "unavailable" else lang)
    assert item["requested_language"] == lang
    actual = item["language"]
    assert item["summary"] == source[f"subtitle_{actual}"]
    assert item["title"] == source[f"title_{actual}"]
    for field in ("figure_id", "figure_lifespan", "figure_birth_year", "year_anchor", "published_at", "related_entries", "related_people"):
        assert item[field] == source[field]
    assert item["figure_name"] == source[f"figure_name_{actual}"]
    assert item["series"] == source["series_en" if actual == "en" else "series"]
    assert item["url"] == SITE + ("en/" if item["language"] == "en" else "") + item["slug"] + "/"
    assert item["translation_status"] == source["translation_status"]
    notice = json.loads((ROOT / "src/mengxi/chronicles-referrals.json").read_text(encoding="utf-8"))["rights"]
    assert item["rights"] == notice[lang]
    assert "再许可" in notice["zh"] and "relicensing" in notice["en"]
    assert "highlight_quotes" not in item


def test_sdk_referral_snapshot_exact_and_not_manuscript():
    raw = json.loads((ROOT / "src/mengxi/chronicles-referrals.json").read_text(encoding="utf-8"))
    assert raw["schema_version"] == 1
    # A fresh manuscript cannot accidentally put its blocks, annotations, or
    # excerpts into the wheel when the compiler is run.
    assert all(set(row) == REFERRAL_FIELDS for row in raw["articles"])
    assert {row["slug"] for row in raw["articles"]} == {
        p.stem for p in (ROOT / "docs/data/chronicles").glob("*.json")
    }
    catalog = ChronicleCatalog()
    for lang in ("zh", "en"):
        summaries = catalog.list_chronicles(language=lang)
        assert len(summaries) == len(raw["articles"]) >= 5
        for s in summaries:
            _validate_summary(s, lang)
            item = catalog.get_chronicle_context(s["slug"], lang)
            assert set(item) == SUMMARY_FIELDS | {"highlight_quotes"}
            assert {k:v for k,v in item.items() if k != "highlight_quotes"} == s
            source = _source(s["slug"])
            expected = [q[s["language"]] for q in source["highlight_quotes"]]
            assert item["highlight_quotes"] == expected
            assert 1 <= len(expected) <= 4
            assert all(any(q in block["text"] for block in source["blocks_" + s["language"]]) for q in expected)
            # Ensure the full text and common source passages outside the
            # editorial selection are not returned.
            body = source["blocks_" + s["language"]]
            assert not any(k in item for k in ("blocks_zh", "blocks_en", "body", "text", "annotations", "excerpt_zh", "excerpt_en"))
            absent = [b["text"] for b in body if len(b["text"]) > 60 and all(b["text"] not in q for q in expected)]
            assert absent
            assert all(text not in json.dumps(item, ensure_ascii=False) for text in absent)


def test_sdk_filter_validation_and_immutable_results(monkeypatch):
    catalog = ChronicleCatalog()
    zh = catalog.list_chronicles(figure_id="shen")
    assert zh and zh[0]["slug"] == SLUG
    assert catalog.list_chronicles("Hidden makers") == catalog.list_chronicles("隐秘造物者")
    assert catalog.list_chronicles("not a series") == []
    assert catalog.list_chronicles(figure_id="unknown") == []
    assert catalog.list_chronicles("Court & character", figure_id="shen") == []
    assert catalog.list_chronicles("Hidden makers", figure_id="shen")
    zh[0]["related_entries"].clear()
    assert catalog.get_chronicle_context(SLUG)["related_entries"]
    result = catalog.get_chronicle_context(SLUG)
    result["highlight_quotes"].clear()
    assert catalog.get_chronicle_context(SLUG)["highlight_quotes"]
    for bad in ("fr", "", None):
        with pytest.raises(ValueError):
            catalog.list_chronicles(language=bad)
        with pytest.raises(ValueError):
            catalog.get_chronicle_context(SLUG, language=bad)
    for bad in ("../../shen", "*", "", "x"*81, "missing-article", None):
        with pytest.raises(ValueError):
            catalog.get_chronicle_context(bad)
    with pytest.raises(ValueError):
        catalog.list_chronicles(figure_id="../shen")
    with pytest.raises(ValueError):
        catalog.list_chronicles(series="x"*81)

    # Missing future translation must be honestly labeled and use the actual
    # existing Chinese text, not leak unpublished English metadata/quotes.
    rows, rights = module._load_snapshot()
    article = dict(rows[0], translation_status="unavailable")
    monkeypatch.setattr(module, "_load_snapshot", lambda: ((article,), rights))
    result = catalog.get_chronicle_context(article["slug"], "en")
    assert result["language"] == "zh" and result["requested_language"] == "en"
    assert result["title"] == article["title_zh"] and result["summary"] == article["subtitle_zh"]
    assert result["highlight_quotes"] == [q["zh"] for q in article["highlight_quotes"]]


def test_cli_referrals_bilingual_and_errors():
    list_args = ["list-chronicles", "--language", "en", "--figure-id", "shen", "--series", "Hidden makers"]
    call_args = ["get-chronicle-context", SLUG, "--language", "zh"]
    invoke = [sys.executable, "-m", "mengxi.cli"]
    found = json.loads(subprocess.check_output(invoke + list_args, text=True))
    assert len(found) >= 1 and found[0]["slug"] == SLUG
    _validate_summary(found[0], "en")
    context = json.loads(subprocess.check_output(invoke + call_args, text=True))
    assert context == ChronicleCatalog().get_chronicle_context(SLUG, "zh")
    error = subprocess.run(invoke + ["get-chronicle-context", "unknown"], capture_output=True, text=True)
    assert error.returncode != 0 and "not found" in error.stderr and not error.stdout


def test_mcp_chronicles_stdio_referral_contract():
    async def run():
        params = StdioServerParameters(command=sys.executable, args=["-m", "mengxi.mcp_server"], env=dict(os.environ))
        async with stdio_client(params) as (reader, writer):
            async with ClientSession(reader, writer) as session:
                await session.initialize()
                tools = {t.name:t for t in (await session.list_tools()).tools}
                assert len(tools) == 21
                for name in ("list_chronicles", "get_chronicle_context"):
                    assert tools[name].annotations.readOnlyHint is True
                    assert tools[name].annotations.destructiveHint is False
                    assert tools[name].annotations.openWorldHint is False
                listed = payload(await session.call_tool("list_chronicles", {"series": "Hidden makers", "figure_id": "shen", "language": "en"}))
                assert listed == ChronicleCatalog().list_chronicles("Hidden makers", "shen", "en")
                context = payload(await session.call_tool("get_chronicle_context", {"slug": SLUG, "language": "zh"}))
                assert context == ChronicleCatalog().get_chronicle_context(SLUG)
                assert 1 <= len(context["highlight_quotes"]) <= 4
                resource = await session.read_resource(AnyUrl("mengxi://chronicles/index"))
                directory = json.loads(resource.contents[0].text)
                assert directory == ChronicleCatalog().directory()
                for lang, rows in directory.items():
                    for item in rows:
                        _validate_summary(item, lang)
                for tool, args in [
                    ("get_chronicle_context", {"slug": "*"}),
                    ("get_chronicle_context", {"slug": "absent"}),
                    ("list_chronicles", {"language": "fr"}),
                    ("list_chronicles", {"figure_id": "../shen"}),
                ]:
                    res = await session.call_tool(tool, args)
                    assert res.isError
    asyncio.run(run())
