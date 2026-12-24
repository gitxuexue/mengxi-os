"""Source-linked bilingual exhibit assets, SDK, CLI and negative contract checks."""
from copy import deepcopy
import importlib.util
import json
from pathlib import Path
import subprocess
import sys

import pytest
from mengxi import SongPanorama

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ("ceramics", "lifestyle", "governance")
DOCS = ROOT / "docs/data"
spec = importlib.util.spec_from_file_location("song_asset_builder", ROOT / "scripts/build_song_panorama.py")
builder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(builder)


def raw(asset):
    return json.loads((DOCS / f"song-{asset}.json").read_text(encoding="utf8"))


def items(data):
    return [item for group in data["sections"] for item in group["items"]]


@pytest.mark.parametrize("asset", ASSETS)
def test_exhibition_asset_mirror_validation(asset):
    source = ROOT / "data/song" / f"song_{asset}.json"
    public = DOCS / f"song-{asset}.json"
    assert source.read_bytes() == public.read_bytes()
    data = raw(asset)
    builder.validate_exhibition(asset, data, builder.exhibition_references())
    assert len(data["sections"]) >= 1
    assert len(items(data)) >= 6

    if asset == "ceramics":
        assert len(items(data)) == 6
        for item in items(data):
            assert item["colors"]
            assert {"glaze", "body", "technique"} <= set(item)
    elif asset == "lifestyle":
        lengths = {group["id"]: len(group["items"]) for group in data["sections"]}
        assert lengths["arts"] == 4
        assert lengths["foods"] == 12
        assert lengths["tea-prep"] == lengths["tea-pours"] == 7
    else:
        assert len(data["sections"]) >= 3


@pytest.mark.parametrize("asset", ASSETS)
def test_exhibition_localised_bounded_bilingual_search(asset):
    panorama = SongPanorama()
    method = getattr(panorama, asset)
    data = raw(asset)
    all_items = items(data)
    first = all_items[0]
    section = data["sections"][0]
    en, zh = method(language="en"), method(language="zh")
    assert en["total"] == zh["total"] == len(all_items)
    assert en["returned"] == zh["returned"] == min(30, len(all_items))
    for lang, answer in (("zh", zh), ("en", en)):
        assert answer["title"] == data["title"][lang]
        assert items(answer)[0]["title"] == first["title"][lang]
        assert items(answer)[0]["locator"] == first["locator"][lang]
        assert answer["sources"][0]["title"] == data["sources"][0]["title"][lang]
        exact = method(section=section["title"][lang], language=lang, limit=1)
        assert exact["total"] == len(section["items"])
        assert exact["returned"] == len(items(exact)) == 1
        assert exact["sections"][0]["id"] == section["id"]

    # Search the other language, but present the response only in the requested one.
    opposite = method(first["title"]["zh"], language="en")
    assert first["id"] in {it["id"] for it in items(opposite)}
    assert next(it for it in items(opposite) if it["id"] == first["id"])["title"] == first["title"]["en"]
    no_result = method("not-present-in-any-exhibit-42")
    assert no_result["total"] == no_result["returned"] == 0
    assert no_result["sections"] == []
    assert method(limit=1)["returned"] == 1

    # Cached bilingual data is never mutated by consumers of a localised response.
    zh["sections"][0]["items"][0]["title"] = "mutation"
    assert items(method())[0]["title"] == first["title"]["zh"]
    assert panorama.dataset(asset, "en")["sections"][0]["items"][0]["title"] == first["title"]["en"]

    for bad in ({"language":"fr"}, {"limit":0}, {"limit":31}, {"limit":True},
                {"section":"../unknown"}, {"query":"x"*161}, {"query":123}):
        with pytest.raises(ValueError):
            method(**bad)


@pytest.mark.parametrize("asset", ASSETS)
def test_cli_reads_new_exhibits(asset):
    output = subprocess.check_output(
        [sys.executable, "-m", "mengxi.cli", "song-" + asset, "--language", "en", "--limit", "1"],
        encoding="utf8",
    )
    answer = json.loads(output)
    assert answer["returned"] == 1
    assert items(answer)[0]["title"] == items(raw(asset))[0]["title"]["en"]
    complete = subprocess.check_output(
        [sys.executable, "-m", "mengxi.cli", "song-data", asset], encoding="utf8")
    assert len(items(json.loads(complete))) == len(items(raw(asset)))


@pytest.mark.parametrize("defect", (
    "missing-source", "duplicate-source", "duplicate-item", "missing-localisation",
    "insecure-source", "dead-museum", "dead-essay", "dead-atlas", "duplicate-link",
    "invalid-glaze", "invalid-image",
))
def test_builder_rejects_bad_historical_asset_contract(defect):
    data = deepcopy(raw("ceramics"))
    section = data["sections"][0]
    first = section["items"][0]
    if defect == "missing-source":
        first["source"] = "unknown"
    elif defect == "duplicate-source":
        data["sources"].append(deepcopy(data["sources"][0]))
    elif defect == "duplicate-item":
        section["items"].append(deepcopy(first))
    elif defect == "missing-localisation":
        del first["locator"]["en"]
    elif defect == "insecure-source":
        data["sources"][0]["url"] = "http://insecure.example"
    elif defect == "dead-museum":
        first["museumIds"] = ["not-in-museum"]
    elif defect == "dead-essay":
        first["essayIds"] = ["MX620"]
    elif defect == "dead-atlas":
        first["placeId"] = "nowhere"
    elif defect == "duplicate-link":
        first["essayIds"] = ["MX001", "MX001"]
    elif defect == "invalid-glaze":
        first["colors"] = ["url(https://unknown.example/image)"]
    elif defect == "invalid-image":
        first["referenceImage"] = {"path": "assets/../data/original.json"}
    with pytest.raises(ValueError, match="ceramics:"):
        builder.validate_exhibition("ceramics", data, builder.exhibition_references())
