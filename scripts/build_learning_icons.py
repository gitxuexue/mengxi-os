"""Generate tiny DPR-aware previews of the existing Song-style illustrations."""
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
LEARNING_ICONS = (
    "armillary", "book", "brand", "canon", "court", "guqin", "landscape",
    "lantern", "map", "quill", "scholar", "seal", "workshop",
)
SIZES = (64, 96)

def build(docs=DOCS):
    originals = docs / "assets/illustrations"
    target = docs / "assets/chapter-thumbs"
    target.mkdir(exist_ok=True)
    sources = [originals / f"{name}.webp" for name in LEARNING_ICONS]
    sources += sorted(originals.glob("badge-*.webp"))
    expected = {f"{source.stem}-{size}.webp" for source in sources for size in SIZES}
    for prior in target.glob("*.webp"):
        if prior.name not in expected:
            prior.unlink()
    for source in sources:
        with Image.open(source) as original:
            image = ImageOps.exif_transpose(original).convert("RGBA")
            if image.width != image.height or image.width < 96:
                raise ValueError(f"Unexpected icon dimensions: {source}")
            for size in SIZES:
                smaller = image.resize((size, size), Image.Resampling.LANCZOS)
                smaller.save(target / f"{source.stem}-{size}.webp", format="WEBP", quality=84, method=6)
    print(f"{len(expected)} icon previews: {sum((target/name).stat().st_size for name in expected):,} bytes")

if __name__ == "__main__":
    build()
