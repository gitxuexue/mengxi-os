"""Crop the four original Song-style generated art sheets into transparent UI assets.

The source art is kept in the creator's private project backup. Give this
script that folder to reproduce the static web illustrations. The artwork
is contemporary illustration, not material presented as historical artifacts.
"""
from __future__ import annotations

import argparse
import base64
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/assets/illustrations"
SHEETS = (
    ("song-sheet1.png", [0, 315, 625, 942, 1254], [0, 320, 625, 940, 1254],
     ["seal", "book", "lantern", "map", "quill", "workshop", "vase", "hours",
      "armillary", "canon", "scroll", "court", "scholar", "landscape", "guqin", "balance"]),
    ("song-sheet2.png", [0, 362, 724, 1086, 1448], [0, 365, 714, 1086],
     ["badge-first-leaf", "badge-hundred", "badge-first-seal", "badge-three-hundred",
      "badge-fifty", "badge-fourteen-workshops", "badge-all-workshops", "badge-first-workshop",
      "badge-eight-seals", "badge-ink-trail", "badge-all-entries", "badge-final-exam"]),
    ("song-sheet3.png", [0, 310, 614, 920, 1230], [0, 320, 637, 940, 1278],
     ["lab-pinhole", "lab-rainbow", "lab-perspective", "lab-string",
      "lab-tuning", "lab-beats", "lab-layers", "lab-segment",
      "lab-frustum", "lab-printing", "lab-waterlock", "lab-compass",
      "lab-erosion", "lab-moon", "lab-weiqi", "lab-water-clock"]),
)


def clean_icon(im: Image.Image, size: int, margin: int) -> Image.Image:
    im = im.convert("RGBA")
    alpha = im.getchannel("A")
    # Transparent antialias noise outside the actual painting is not artwork.
    # Keep all subtle visible wash edges; discard only near-zero pixels.
    im.putalpha(alpha.point(lambda p: 0 if p < 20 else p))
    box = alpha.point(lambda p: 255 if p >= 40 else 0).getbbox()
    if not box:
        raise ValueError("empty illustration")
    x0, y0, x1, y1 = box
    im = im.crop((max(0, x0-3), max(0, y0-3),
                  min(im.width, x1+3), min(im.height, y1+3)))
    im.thumbnail((size-2*margin, size-2*margin), Image.Resampling.LANCZOS)
    square = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    square.alpha_composite(im, ((size-im.width)//2, (size-im.height)//2))
    return square


def build(source: Path, out: Path) -> None:
    out.mkdir(parents=True, exist_ok=True)
    for filename, xs, ys, names in SHEETS:
        with Image.open(source/filename) as original:
            assert original.size == (xs[-1], ys[-1]), (filename, original.size)
            for i, name in enumerate(names):
                row, col = divmod(i, len(xs)-1)
                im = clean_icon(original.crop((xs[col], ys[row], xs[col+1], ys[row+1])), 224, 10)
                im.save(out/f"{name}.webp", "WEBP", quality=87, method=6, exact=True)
    with Image.open(source/"song-brand.png") as original:
        im = clean_icon(original, 256, 8)
        im.save(out/"brand.webp", "WEBP", quality=92, method=6, exact=True)
        im.resize((96,96), Image.Resampling.LANCZOS).save(out/"brand-favicon.png", optimize=True)
    print(f"{len(list(out.glob('*.webp')))} hand-painted WebP assets + PNG favicon; "
          f"{sum(p.stat().st_size for p in out.iterdir() if p.is_file()):,} bytes")

def refresh_legacy_aliases(out: Path, assets: Path) -> None:
    """Keep historical SVG URLs functional, but render the new raster art."""
    aliases = {
        "seal.svg": "brand", "journey-seal.svg": "brand",
        "journey-book.svg": "book", "journey-map.svg": "map",
        "journey-lantern.svg": "lantern", "journey-quill.svg": "quill",
        "journey-workshop.svg": "workshop",
    }
    for filename, name in aliases.items():
        with Image.open(out/f"{name}.webp") as illustration:
            data = BytesIO()
            illustration.convert("RGBA").resize((96,96), Image.Resampling.LANCZOS).save(data, "PNG", optimize=True)
        uri = base64.b64encode(data.getvalue()).decode("ascii")
        (assets/filename).write_text(
            f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">'
            f'<title>DreamPool Song illustration</title><image width="96" height="96" href="data:image/png;base64,{uri}"/></svg>\n',
            encoding="utf-8",
        )
    with Image.open(assets/"song-world-hero.webp") as panorama:
        # Serve the identical artwork at 900px on mobile so viewport-sized
        # readers don't download the desktop-only 1440px cover.
        mobile = panorama.convert("RGB")
        mobile.thumbnail((900,506),Image.Resampling.LANCZOS)
        mobile.save(assets/"song-world-hero-mobile.webp","WEBP",quality=82,method=6,exact=True)
        data = BytesIO()
        ImageOps.fit(panorama.convert("RGB"), (1280,650), centering=(.66,.5)).save(data, "JPEG", quality=84, optimize=True)
    uri = base64.b64encode(data.getvalue()).decode("ascii")
    (assets/"scroll.svg").write_text(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 650" role="img" aria-label="宋韵长卷">'
        f'<image width="1280" height="650" href="data:image/jpeg;base64,{uri}"/></svg>\n',
        encoding="utf-8",
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="folder containing the four original PNG sheets")
    parser.add_argument("--out", type=Path, default=OUT)
    args = parser.parse_args()
    build(args.source, args.out)
    if args.out.resolve() == OUT.resolve():
        refresh_legacy_aliases(args.out, OUT.parent)
