"""Compile the 619 authoritative bilingual Markdown reading cards.

The classical text is frozen; cards link to it by ID. After a one-time
migration, only data/readings/MXnnn.md is edited. The two historical JSON
paths are generated for the static site and Python SDK without dependencies.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import stat
import tempfile
from typing import Any

if __package__:
    from .build_catalog import source_url
else:
    from build_catalog import source_url

ROOT = Path(__file__).resolve().parents[1]
ORIGINAL = ROOT / "data" / "original.json"
CARDS = ROOT / "data" / "readings"
OUTPUT = ROOT / "docs" / "data"
ORIGINAL_SHA256 = "c41e8557d236f45413a5573be0bf2d070e18f362102b8703bc7eb985169e011c"
LANGUAGE_FILES = {"zh": "vernacular.json", "en": "english.json"}
MANDATORY = (
    ("中文题目", "zh", "title"),
    ("中文正文", "zh", "text"),
    ("English title", "en", "title"),
    ("English body", "en", "text"),
)
WITH_NOTE = (
    ("中文题目", "zh", "title"),
    ("中文正文", "zh", "text"),
    ("今人旁注", "zh", "modernNote"),
    ("English title", "en", "title"),
    ("English body", "en", "text"),
    ("Present-day note", "en", "modernNote"),
)
HEADING = re.compile(r"^## ([^\n]+)\n\n", re.MULTILINE)
RESERVED_HEADING = re.compile(r"^##(?:\s|$)", re.MULTILINE)


def unique_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    obj: dict[str, Any] = {}
    for key, value in pairs:
        if key in obj:
            raise ValueError(f"Duplicate JSON key: {key}")
        obj[key] = value
    return obj


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_object)


def frozen_records() -> dict[str, dict]:
    raw = ORIGINAL.read_bytes()
    if hashlib.sha256(raw).hexdigest() != ORIGINAL_SHA256:
        raise ValueError("Frozen data/original.json SHA-256 changed")
    records = json.loads(raw, object_pairs_hook=unique_object)
    expected = [f"MX{i:03d}" for i in range(1, 620)]
    ids = [entry["id"] for entry in records]
    if ids != expected:
        raise ValueError("Frozen source must contain sequential MX001–MX619 exactly once")
    return {entry["id"]: entry for entry in records}


def card_header(entry: dict) -> str:
    eid, section, volume, category = (
        entry["id"], entry["section"], entry["volume"], entry["category"]
    )
    return (
        f"# {eid}\n\n"
        f"- 篇章 / Section: {section} · {volume} · {category}\n"
        f"- 原典定位 / Original: [`{eid}` in data/original.json](../original.json)\n"
        f"- 版本对照 / Source: [维基文库 · Wikisource, {volume}]({source_url(entry)})\n\n"
    )


def check_field(eid: str, language: str, field: str, value: Any) -> None:
    if not isinstance(value, str) or not value or value.strip() != value:
        raise ValueError(f"{eid} {language}.{field}: expected nonempty, trimmed text")
    if "\r" in value or re.search(r"[\x00-\x08\x0b-\x1f\x7f]", value):
        raise ValueError(f"{eid} {language}.{field}: invalid control character")
    if field == "title" and "\n" in value:
        raise ValueError(f"{eid} {language}.title: title must be one line")
    if RESERVED_HEADING.search(value):
        raise ValueError(f"{eid} {language}.{field}: level-two Markdown headings are reserved")
    if field == "text" and len(value.strip()) < 15:
        raise ValueError(f"{eid} {language}.text: unexpectedly short body")
    if field == "modernNote" and len(value.strip()) < 10:
        raise ValueError(f"{eid} {language}.modernNote: unexpectedly short note")


def validate_pair(eid: str, zh: dict, en: dict, entry: dict) -> None:
    for language, account in (("zh", zh), ("en", en)):
        if not isinstance(account, dict) or not (
            {"title", "text"} <= set(account) <= {"title", "text", "modernNote"}
        ):
            raise ValueError(f"{eid} {language}: expected title, text and only optional modernNote")
        for field, value in account.items():
            check_field(eid, language, field, value)
        if account["text"] == entry["text"]:
            raise ValueError(f"{eid} {language}: reading body duplicates the classical original")
        if "modernNote" in account and account["modernNote"] in account["text"]:
            raise ValueError(f"{eid} {language}: note also appears in the reading body")
    if ("modernNote" in zh) != ("modernNote" in en):
        raise ValueError(f"{eid}: present-day notes must exist in both languages or neither")


def validate_bundles(records: dict, bundles: dict[str, dict]) -> None:
    expected = set(records)
    for language in LANGUAGE_FILES:
        data = bundles.get(language)
        if not isinstance(data, dict) or set(data) != expected:
            got = set(data or {}) if isinstance(data, dict) else set()
            missing, extra = sorted(expected - got), sorted(got - expected)
            raise ValueError(f"{language}: expected 619 IDs, missing={missing}, unexpected={extra}")
    bodies = {"zh": {}, "en": {}}
    for eid, entry in records.items():
        zh, en = bundles["zh"][eid], bundles["en"][eid]
        validate_pair(eid, zh, en, entry)
        for language, account in (("zh", zh), ("en", en)):
            text = account["text"]
            if text in bodies[language]:
                raise ValueError(f"{eid} {language}: identical body to {bodies[language][text]}")
            bodies[language][text] = eid


def render_card(entry: dict, zh: dict, en: dict) -> str:
    validate_pair(entry["id"], zh, en, entry)
    accounts = {"zh": zh, "en": en}
    sections = WITH_NOTE if "modernNote" in zh else MANDATORY
    return card_header(entry) + "\n\n".join(
        f"## {heading}\n\n{accounts[language][field]}"
        for heading, language, field in sections
    ) + "\n"


def parse_card(text: str, entry: dict) -> tuple[dict, dict]:
    # CRLF-edited Markdown is valid; generated JSON always uses UTF-8 LF.
    text = text.replace("\r\n", "\n")
    header = card_header(entry)
    if not text.startswith(header):
        raise ValueError(f"{entry['id']}: ID or frozen original source metadata does not match")
    rest = text[len(header):]
    matches = list(HEADING.finditer(rest))
    headings = [match.group(1) for match in matches]
    expected = None
    for format_ in (MANDATORY, WITH_NOTE):
        if headings == [h for h, _, _ in format_]:
            expected = format_
            break
    if not expected or not matches or matches[0].start() != 0:
        raise ValueError(
            f"{entry['id']}: missing, repeated or misordered bilingual sections; "
            "notes must be paired; see data/READING_CARDS.md"
        )
    accounts: dict[str, dict] = {"zh": {}, "en": {}}
    for i, (_, language, field) in enumerate(expected):
        end = matches[i + 1].start() if i + 1 < len(matches) else len(rest)
        block = rest[matches[i].end():end]
        delimiter = "\n\n" if i + 1 < len(matches) else "\n"
        if not block.endswith(delimiter):
            raise ValueError(f"{entry['id']} {language}.{field}: missing blank-line separator")
        value = block[:-len(delimiter)]
        check_field(entry["id"], language, field, value)
        accounts[language][field] = value
    validate_pair(entry["id"], accounts["zh"], accounts["en"], entry)
    return accounts["zh"], accounts["en"]


def compile_cards(cards: Path, records: dict | None = None) -> dict[str, dict]:
    if records is None:
        records = frozen_records()
    expected = {f"{eid}.md" for eid in records}
    if not cards.is_dir() or cards.is_symlink():
        raise ValueError(f"Reading source directory not found: {cards}")
    paths = {item.name: item for item in cards.iterdir()}
    missing, extra = sorted(expected - set(paths)), sorted(set(paths) - expected)
    if missing or extra:
        raise ValueError(f"Card filenames must match all 619 source IDs: missing={missing}, unexpected={extra}")
    bundles: dict[str, dict] = {"zh": {}, "en": {}}
    for eid, entry in records.items():
        path = paths[f"{eid}.md"]
        if not path.is_file() or path.is_symlink():
            raise ValueError(f"{eid}: card must be an ordinary UTF-8 Markdown file")
        zh, en = parse_card(path.read_text(encoding="utf-8"), entry)
        bundles["zh"][eid], bundles["en"][eid] = zh, en
    validate_bundles(records, bundles)
    return bundles


def json_bytes(data: dict) -> bytes:
    return (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode("utf-8")


def read_generated(output: Path) -> dict[str, dict]:
    return {language: read_json(output / filename) for language, filename in LANGUAGE_FILES.items()}


def migrate(cards: Path, output: Path) -> dict[str, dict]:
    """Create only the initial corpus; never overwrite a maintained card."""
    if cards.exists() or cards.is_symlink():
        raise ValueError(f"Refusing migration: authoritative source path already exists: {cards}")
    records = frozen_records()
    previous = read_generated(output)
    validate_bundles(records, previous)
    cards.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".reading-cards-", dir=cards.parent) as temporary:
        staged = Path(temporary) / "readings"
        staged.mkdir()
        for eid, entry in records.items():
            (staged / f"{eid}.md").write_bytes(
                render_card(entry, previous["zh"][eid], previous["en"][eid]).encode("utf-8")
            )
        result = compile_cards(staged, records)
        if result != previous:
            raise ValueError("Lossless JSON→Markdown→JSON round-trip failed")
        # Destination is new; no existing authoritative card can be overwritten.
        if cards.exists() or cards.is_symlink():
            raise ValueError(f"Refusing migration: source path appeared while staging: {cards}")
        staged.rename(cards)
    return result


def atomic_write(path: Path, raw: bytes) -> None:
    if path.exists() and path.read_bytes() == raw:
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temp = tempfile.mkstemp(prefix=f".{path.name}.", dir=path.parent)
    try:
        with os.fdopen(fd, "wb") as stream:
            stream.write(raw)
        mode = stat.S_IMODE(path.stat().st_mode) if path.exists() else 0o644
        os.chmod(temp, mode)
        os.replace(temp, path)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)


def compare_generated(output: Path, bundles: dict[str, dict]) -> None:
    differences = [
        str(output / filename)
        for language, filename in LANGUAGE_FILES.items()
        if not (output / filename).is_file()
        or (output / filename).read_bytes() != json_bytes(bundles[language])
    ]
    if differences:
        raise ValueError(
            "Generated reading JSON is stale: " + ", ".join(differences)
            + "; run python scripts/build_readings.py"
        )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="validate cards and require byte-identical generated JSON")
    mode.add_argument("--migrate", action="store_true", help="one-time lossless import of prior JSON into a nonexistent card directory")
    parser.add_argument("--cards-dir", type=Path, default=CARDS, help="source card directory")
    parser.add_argument("--output-dir", type=Path, default=OUTPUT, help="generated JSON directory")
    args = parser.parse_args()
    try:
        if args.migrate:
            bundles = migrate(args.cards_dir, args.output_dir)
            action = "Migrated losslessly"
        else:
            bundles = compile_cards(args.cards_dir)
            if args.check:
                compare_generated(args.output_dir, bundles)
                action = "Verified"
            else:
                for language, filename in LANGUAGE_FILES.items():
                    atomic_write(args.output_dir / filename, json_bytes(bundles[language]))
                compare_generated(args.output_dir, bundles)
                action = "Compiled"
        notes = sum("modernNote" in account for account in bundles["zh"].values())
        print(f"{action}: 619 bilingual Markdown cards; {notes} paired present-day notes; frozen original SHA-256 {ORIGINAL_SHA256}")
    except (ValueError, OSError, TypeError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()
