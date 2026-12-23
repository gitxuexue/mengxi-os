"""Mirror versioned Song panorama source JSON into static assets deterministically."""
from pathlib import Path
import argparse
import json

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data/song"
PUBLIC = ROOT / "docs/data"
DIRECT = {
    "museum_treasures.json": "song-museum.json",
    "twelve_hours.json": "song-hours.json",
    "geo_atlas.json": "song-map.json",
    "song_canon.json": "song-books.json",
}

def render(value):
    return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")

def assets():
    for src, dst in DIRECT.items():
        raw = (SOURCE / src).read_bytes()
        json.loads(raw)  # ensure the mirror is valid JSON
        yield PUBLIC / dst, raw
    combined = json.loads((SOURCE / "figures_and_timeline.json").read_text(encoding="utf-8"))
    yield PUBLIC / "song-people.json", render(combined["figure_data"])
    yield PUBLIC / "song-timeline.json", render(combined["timeline_data"])

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    mismatches = []
    for path, raw in assets():
        if args.check:
            if not path.exists() or path.read_bytes() != raw:
                mismatches.append(str(path.relative_to(ROOT)))
        else:
            path.write_bytes(raw)
    if mismatches:
        parser.error("outdated assets: " + ", ".join(mismatches))

if __name__ == "__main__":
    main()
