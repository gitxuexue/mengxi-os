"""The quiz derives from source-authoritative data, not copied 619 reading text."""
import importlib.util
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("quiz_compiler", ROOT/"scripts/build_song_quick_quiz.py")
compiler = importlib.util.module_from_spec(spec)
spec.loader.exec_module(compiler)


def test_quick_quiz_snapshot_is_small_and_deterministic():
    raw = (ROOT/"docs/data/song-quick-quiz.json").read_bytes()
    expected = (json.dumps(compiler.compose(), ensure_ascii=False, separators=(",", ":"))+"\n").encode()
    assert raw == expected
    assert len(raw) < 30_000
    questions = json.loads(raw)["questions"]
    assert len(questions) == len({q["id"] for q in questions}) == 32
    assert {q["group"] for q in questions} == {"sky","craft","city","books"}
    assert all(sum(q["group"]==g for q in questions)==8 for g in compiler.GROUPS)
    assert len([q for q in questions if q.get("entryId")]) == 24
    assert len([q for q in questions if q.get("evidence")]) == 8
    assert all(q["source"].startswith("https://") for q in questions)


def test_reused_quiz_records_match_original_bank_and_immutable_source():
    bank = json.loads((ROOT/"data/generated/journey-questions.json").read_text())
    catalog = {e["id"]: e for e in json.loads((ROOT/"data/generated/catalog.json").read_text())["entries"]}
    for q in compiler.compose()["questions"]:
        if "entryId" not in q:
            continue
        id = q["entryId"]
        authored = bank[id]["variants"]["recall"]
        assert q["source"] == bank[id]["source"] == catalog[id]["source_url"]
        assert q["answer"] == 0
        for lang in ("zh", "en"):
            assert q["prompt"][lang] == authored[lang]["prompt"]
            assert [c[lang] for c in q["choices"]] == authored[lang]["choices"]
