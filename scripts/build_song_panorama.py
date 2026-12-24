"""Mirror versioned Song panorama source JSON into static assets deterministically."""
from pathlib import Path
import argparse
import json
import re
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data/song"
PUBLIC = ROOT / "docs/data"
DIRECT = {
    "museum_treasures.json": "song-museum.json",
    "twelve_hours.json": "song-hours.json",
    "geo_atlas.json": "song-map.json",
    "song_canon.json": "song-books.json",
}

EXHIBITIONS = {
    "song_ceramics.json": "song-ceramics.json",
    "song_lifestyle.json": "song-lifestyle.json",
    "song_governance.json": "song-governance.json",
}
DIRECT.update(EXHIBITIONS)


def read_source(name):
    return json.loads((SOURCE / name).read_text(encoding="utf-8"))


def exhibition_references():
    """The existing corpus, atlas, and museum registries are the only cross-link targets."""
    original = json.loads((ROOT / "data/original.json").read_text(encoding="utf-8"))
    return {
        "essayIds": {r["id"] for r in original},
        "museumIds": {r["id"] for r in read_source("museum_treasures.json")["treasures"]},
        "placeId": {r["id"] for r in read_source("geo_atlas.json")["places"]},
    }


def validate_exhibition(name, data, references):
    """Validate the source registry and prevent dead links in the new exhibitions."""
    def require(condition, message):
        if not condition:
            raise ValueError(f"{name}: {message}")

    def bilingual(value, context):
        require(isinstance(value, dict) and set(value) == {"zh", "en"} and
                all(isinstance(v, str) and v.strip() for v in value.values()),
                f"{context} must contain nonempty zh and en strings")

    def records(value, context):
        require(isinstance(value, list) and value and
                all(isinstance(r, dict) for r in value),
                f"{context} must be a nonempty list of records")
        return value

    def collect_ids(rows, context):
        ids = [r.get("id") for r in rows]
        require(all(isinstance(x, str) and x.strip() for x in ids),
                f"{context} has a missing/invalid id")
        require(len(set(ids)) == len(ids), f"{context} has duplicate ids")
        return set(ids)

    def public_url(url, context):
        require(isinstance(url, str), f"{context} has no URL")
        parts = urlsplit(url)
        require(parts.scheme == "https" and bool(parts.netloc) and
                parts.username is None and parts.password is None,
                f"{context} must have a public HTTPS URL")

    def check_bilingual_leaves(value, context):
        if isinstance(value, dict):
            if "zh" in value or "en" in value:
                bilingual(value, context)
            else:
                for key, child in value.items():
                    check_bilingual_leaves(child, f"{context}.{key}")
        elif isinstance(value, list):
            for i, child in enumerate(value):
                check_bilingual_leaves(child, f"{context}[{i}]")

    require(isinstance(data, dict), "expected an object")
    bilingual(data.get("title"), "title")
    bilingual(data.get("intro"), "intro")
    sources = records(data.get("sources"), "sources")
    source_ids = collect_ids(sources, "sources")
    for source in sources:
        sid = source["id"]
        bilingual(source.get("title"), f"source {sid} title")
        public_url(source.get("url"), f"source {sid}")

    sections = records(data.get("sections"), "sections")
    collect_ids(sections, "sections")
    all_items = []
    for section in sections:
        sid = section["id"]
        bilingual(section.get("title"), f"section {sid} title")
        all_items.extend(records(section.get("items"), f"section {sid} items"))
    collect_ids(all_items, "items")

    for item in all_items:
        item_id = item["id"]
        for key in ("title", "description", "locator"):
            bilingual(item.get(key), f"item {item_id} {key}")
        source = item.get("source")
        require(isinstance(source, str) and source in source_ids,
                f"item {item_id} has unknown source")
        for field in ("museumIds", "essayIds", "additionalSources"):
            if field in item:
                targets = item[field]
                valid_ids = source_ids if field == "additionalSources" else references[field]
                require(isinstance(targets, list) and
                        all(isinstance(ref, str) and ref in valid_ids for ref in targets) and
                        len(set(targets)) == len(targets),
                        f"item {item_id} has invalid or duplicate {field}")
        if "placeId" in item:
            require(isinstance(item["placeId"], str) and item["placeId"] in references["placeId"],
                    f"item {item_id} has unknown atlas place")
        if "colors" in item:
            colors = item["colors"]
            require(isinstance(colors, list) and colors and
                    all(isinstance(c, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", c) for c in colors),
                    f"item {item_id} has invalid glaze swatches")
        if "referenceImage" in item:
            image = item["referenceImage"]
            require(isinstance(image, dict), f"item {item_id} has invalid reference image")
            asset = image.get("path")
            require(isinstance(asset, str) and asset.startswith("assets/") and
                    ".." not in Path(asset).parts and "\\" not in asset,
                    f"item {item_id} has invalid reference image path")
            path = (PUBLIC.parent / asset).resolve()
            require(path.is_relative_to((PUBLIC.parent / "assets").resolve()) and path.is_file(),
                    f"item {item_id} reference image is missing")
            bilingual(image.get("credit"), f"item {item_id} image credit")
            for field in ("sourceUrl", "catalogUrl"):
                public_url(image.get(field), f"item {item_id} image {field}")
            license = image.get("license")
            require(isinstance(license, str) and
                    ("public domain" in license.casefold() or "cc0" in license.casefold()),
                    f"item {item_id} image requires public-domain or CC0 metadata")
            require(all(type(image.get(dim)) is int and image[dim] > 0 for dim in ("width", "height")),
                    f"item {item_id} has invalid image dimensions")
    check_bilingual_leaves(data, "exhibition")


def render(value):
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")

def assets():
    references = exhibition_references()
    for src, dst in DIRECT.items():
        raw = (SOURCE / src).read_bytes()
        value = json.loads(raw)  # ensure the mirror is valid JSON
        if src in EXHIBITIONS:
            validate_exhibition(src, value, references)
        yield PUBLIC / dst, raw
    combined = json.loads((SOURCE / "figures_and_timeline.json").read_text(encoding="utf-8"))
    yield PUBLIC / "song-people.json", render(combined["figure_data"])
    yield PUBLIC / "song-timeline.json", render(combined["timeline_data"])

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    mismatches = []
    # Validate all inputs before writing any mirror; malformed exhibits cannot
    # leave the static publication partially refreshed.
    try:
        compiled = list(assets())
    except (OSError, ValueError) as exc:
        parser.error(str(exc))
    for path, raw in compiled:
        if args.check:
            if not path.exists() or path.read_bytes() != raw:
                mismatches.append(str(path.relative_to(ROOT)))
        else:
            path.write_bytes(raw)
    if mismatches:
        parser.error("outdated assets: " + ", ".join(mismatches))

if __name__ == "__main__":
    main()
