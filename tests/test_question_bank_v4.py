"""Contract for the authored recall corpus and source-linked practice variants."""
import json
import re
from collections import Counter
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data" / "generated"
LANGUAGES = ("zh", "en")
VARIANTS = ("recall", "review", "exam", "final")
QUESTION_TYPES = {
    "fact_recall", "courtroom_debunk", "policy_dilemma", "literati_wit",
}


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def compact(value):
    return re.sub(r"\s+", "", value)


def test_all_619_have_unique_bilingual_authored_recall():
    bank = load("journey-questions.json")
    ids = {f"MX{i:03d}" for i in range(1, 620)}
    assert set(bank) == ids
    seen = {lang: set() for lang in LANGUAGES}
    for entry_id, record in bank.items():
        assert record["entryId"] == entry_id
        assert record["origin"] == "authored"
        assert record["variants"]["recall"]["choiceEntries"] == [
            entry_id, None, None, None,
        ]
        for lang in LANGUAGES:
            question = record["variants"]["recall"][lang]
            assert record[lang] == question
            prompt = compact(question["prompt"])
            # One topic-specific stem per reading, not a recurring category template.
            assert prompt and prompt not in seen[lang], (entry_id, lang)
            seen[lang].add(prompt)
            assert question["clue"] == ""
            assert len({compact(x) for x in question["choices"]}) == 4
    assert {lang: len(stems) for lang, stems in seen.items()} == {
        "zh": 619, "en": 619,
    }
    assert set(Counter(r["type"] for r in bank.values())) == QUESTION_TYPES


def test_sources_and_review_variants_remain_compatible():
    bank = load("journey-questions.json")
    catalog = {entry["id"]: entry for entry in load("catalog.json")["entries"]}
    assert set(bank) == set(catalog)
    for entry_id, record in bank.items():
        entry = catalog[entry_id]
        assert record["source"] == entry["source_url"]
        assert record["originalBasis"]
        original = compact(entry["text"])
        assert all(compact(evidence) in original for evidence in record["originalBasis"])
        assert set(record["variants"]) == set(VARIANTS)
        for mode in VARIANTS:
            variant = record["variants"][mode]
            assert len(variant["choiceEntries"]) == 4
            assert variant["choiceEntries"][0] == entry_id
            assert all(x is None or x in catalog for x in variant["choiceEntries"])
            for lang in LANGUAGES:
                item = variant[lang]
                assert item["prompt"].strip() and item["scene"].strip()
                assert len(item["choices"]) == 4
                assert all(isinstance(x, str) and x.strip() for x in item["choices"])
                assert len({compact(x) for x in item["choices"]}) == 4
