"""Deterministically generate small gallery previews from retained source art."""
from pathlib import Path
import json
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
SCENES = ("experience-rivers.webp", "experience-observatory.webp", "experience-workshop.webp")

def build(docs=DOCS):
    museum = json.loads((docs / "data/song-museum.json").read_text(encoding="utf-8"))
    sources = [docs / item["image"] for item in museum["treasures"]]
    sources += [docs / "assets" / item for item in SCENES]
    target = docs / "assets/thumbs"
    target.mkdir(exist_ok=True)
    names = {source.name for source in sources}
    assert len(names) == len(sources), "Duplicate thumbnail names"
    for candidate in target.glob("*.webp"):
        if candidate.name not in names:
            candidate.unlink()
    for source in sorted(sources):
        with Image.open(source) as original:
            image = ImageOps.exif_transpose(original).convert("RGB")
            if image.width > 560:
                height = round(image.height * 560 / image.width)
                image = image.resize((560, max(1, height)), Image.Resampling.LANCZOS)
            image.save(target / source.name, format="WEBP", quality=78, method=6)
    print(f"{len(sources)} gallery thumbnails: {sum((target/name).stat().st_size for name in names):,} bytes")

if __name__ == "__main__":
    build()
