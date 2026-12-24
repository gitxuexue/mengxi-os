"""Derive install icons from the site's existing DreamPool red-seal artwork."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs/assets/illustrations/brand.webp"
DEST = ROOT / "docs/assets/pwa"


def build_icons(dest=DEST):
    art = Image.open(SOURCE).convert("RGBA")
    dest.mkdir(parents=True, exist_ok=True)
    for size, suffix, fraction in [(192, "192", .86), (512, "512", .86), (512, "maskable-512", .70)]:
        width = round(size * fraction)
        image = Image.new("RGBA", (size, size), "#f7f5f0")
        image.alpha_composite(art.resize((width, width), Image.Resampling.LANCZOS),
                              ((size-width)//2, (size-width)//2))
        image.convert("RGB").quantize(colors=256, method=Image.Quantize.MEDIANCUT).save(
            dest / f"seal-{suffix}.png", optimize=True)


if __name__ == "__main__":
    build_icons()
