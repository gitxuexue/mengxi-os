"""Lossless editorial-card compiler and backward-compatible dataset acceptance."""
from pathlib import Path
import hashlib
import json
import sqlite3
import subprocess
import sys
import zipfile

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from build_readings import (  # noqa: E402
    CARDS, LANGUAGE_FILES, ORIGINAL, ORIGINAL_SHA256, OUTPUT,
    compare_generated, compile_cards, frozen_records, json_bytes, migrate,
    parse_card, read_generated, read_json, render_card,
)

RECORDS = frozen_records()


def fixture_pair(eid, note=False):
    # Synthetic text is restricted to the temporary unit-test corpus.
    zh = {"title": f"{eid} 测试标题", "text": f"仅用于验证格式的测试文字 {eid}，不属于正式阅读文案。\n\n独立测试第二段。"}
    en = {"title": f"{eid} fixture title", "text": f"Fixture-only reading body for {eid}; not published content.\n\nIndependent second paragraph."}
    if note:
        zh["modernNote"] = f"仅供编译测试的独立今人旁注 {eid}。"
        en["modernNote"] = f"Separate present-day fixture note for {eid}."
    return zh, en


def test_card_lossless_fields_and_provenance():
    entry = RECORDS["MX309"]
    zh, en = fixture_pair(entry["id"], note=True)
    text = render_card(entry, zh, en)
    assert text.startswith("# MX309\n\n")
    assert f"{entry['section']} · {entry['volume']} · {entry['category']}" in text
    assert "(../original.json)" in text
    assert "https://zh.wikisource.org/" in text
    assert entry["text"] not in text
    assert parse_card(text, entry) == (zh, en)
    assert parse_card(text.replace("\n", "\r\n"), entry) == (zh, en)
    assert "## 今人旁注" in text and "## Present-day note" in text
    simple = render_card(entry, *fixture_pair(entry["id"]))
    assert "## 今人旁注" not in simple and "## Present-day note" not in simple


@pytest.mark.parametrize("mutation", [
    lambda text: text.replace("# MX309", "# MX310", 1),
    lambda text: text.replace("维基文库", "Other source", 1),
    lambda text: text.replace("## English body", "## Missing body", 1),
    lambda text: text.replace("## English title", "## 中文题目", 1),
    lambda text: text.split("\n\n## Present-day note")[0] + "\n",
])
def test_card_rejects_identity_source_and_pairing_drift(mutation):
    entry = RECORDS["MX309"]
    text = render_card(entry, *fixture_pair(entry["id"], note=True))
    with pytest.raises(ValueError, match="MX309"):
        parse_card(mutation(text), entry)


def test_card_rejects_duplicate_json_keys_and_unpaired_note(tmp_path):
    path = tmp_path / "duplicate.json"
    path.write_text('{"MX001":{"title":"first","title":"second"}}')
    with pytest.raises(ValueError, match="Duplicate JSON key"):
        read_json(path)
    zh, en = fixture_pair("MX001", note=True)
    en.pop("modernNote")
    with pytest.raises(ValueError, match="both languages"):
        render_card(RECORDS["MX001"], zh, en)


def test_temporary_full_migration_and_single_card_edit(tmp_path):
    output = tmp_path / "generated"
    output.mkdir()
    accounts = {"zh": {}, "en": {}}
    for eid in RECORDS:
        zh, en = fixture_pair(eid, note=eid == "MX309")
        accounts["zh"][eid], accounts["en"][eid] = zh, en
    for language, filename in LANGUAGE_FILES.items():
        (output / filename).write_bytes(json_bytes(accounts[language]))
    cards = tmp_path / "cards"
    result = migrate(cards, output)
    assert result == accounts
    assert len(list(cards.glob("MX*.md"))) == 619
    compare_generated(output, compile_cards(cards))
    with pytest.raises(ValueError, match="Refusing migration"):
        migrate(cards, output)

    path = cards / "MX309.md"
    old = path.read_text(encoding="utf-8")
    amended = old.replace("独立测试第二段。", "单篇精确更新第二段。")
    path.write_text(amended, encoding="utf-8")
    updated = compile_cards(cards)
    assert updated["en"] == accounts["en"]
    assert {eid for eid in RECORDS if updated["zh"][eid] != accounts["zh"][eid]} == {"MX309"}
    with pytest.raises(ValueError, match="stale"):
        compare_generated(output, updated)
    path.write_text(old, encoding="utf-8")

    path.unlink()
    with pytest.raises(ValueError, match="MX309.md"):
        compile_cards(cards)
    path.write_text(old, encoding="utf-8")
    extra = cards / "MX620.md"
    extra.write_text(old, encoding="utf-8")
    with pytest.raises(ValueError, match="MX620.md"):
        compile_cards(cards)
    extra.unlink()

    duplicate_zh = {**accounts["zh"]["MX309"], "text": accounts["zh"]["MX001"]["text"]}
    path.write_text(render_card(RECORDS["MX309"], duplicate_zh, accounts["en"]["MX309"]), encoding="utf-8")
    with pytest.raises(ValueError, match="identical body"):
        compile_cards(cards)


def test_repository_cards_cover_every_source_and_match_json():
    assert hashlib.sha256(ORIGINAL.read_bytes()).hexdigest() == ORIGINAL_SHA256
    compiled = compile_cards(CARDS)
    assert compiled == read_generated(OUTPUT)
    compare_generated(OUTPUT, compiled)
    assert len(compiled["zh"]) == len(compiled["en"]) == 619
    assert {path.name for path in CARDS.iterdir()} == {f"{eid}.md" for eid in RECORDS}
    for eid, entry in RECORDS.items():
        text = (CARDS / f"{eid}.md").read_text(encoding="utf-8")
        assert parse_card(text, entry) == (compiled["zh"][eid], compiled["en"][eid])


def test_dataset_zip_contains_cards_and_compatible_sqlite(tmp_path):
    subprocess.run([sys.executable, str(ROOT / "scripts/export_dataset.py"), str(tmp_path)],
                   cwd=ROOT, check=True, capture_output=True, text=True)
    archive = next(tmp_path.glob("mengxi-os-*-dataset.zip"))
    with zipfile.ZipFile(archive) as package:
        assert {name for name in package.namelist() if name.startswith("readings/")} == {
            f"readings/{eid}.md" for eid in RECORDS
        }
        assert hashlib.sha256(package.read("original.json")).hexdigest() == ORIGINAL_SHA256
        assert package.read("READING_CARDS.md") == (ROOT / "data/READING_CARDS.md").read_bytes()
        for eid in RECORDS:
            assert package.read(f"readings/{eid}.md") == (CARDS / f"{eid}.md").read_bytes()
        meta = json.loads(package.read("dataset-card.json"))
        assert meta["reading_counts"] == {"zh": 619, "en": 619}
        assert meta["reading_cards"] == {
            "count": 619, "path": "readings/MXnnn.md", "original_sha256": ORIGINAL_SHA256,
        }
        assert {"dream-pool-619.jsonl", "dreampool.sqlite", "journey-questions.json"} <= set(package.namelist())
    compiled = compile_cards(CARDS)
    db = tmp_path / "dreampool.sqlite"
    with sqlite3.connect(db) as connection:
        assert connection.execute("SELECT COUNT(*) FROM entries").fetchone()[0] == 619
        assert connection.execute("SELECT COUNT(*) FROM accessible_accounts").fetchone()[0] == 1238
        pairs = connection.execute(
            "SELECT entry_id,language,title,body,modern_note FROM accessible_accounts"
        ).fetchall()
        for eid, lang, title, body, note in pairs:
            expected = compiled[lang][eid]
            assert (title, body, note) == (expected["title"], expected["text"], expected.get("modernNote"))
