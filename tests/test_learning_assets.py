"""The miniature chapter images retain alpha, with exact DPR dimensions."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
THUMBS = ROOT / "docs/assets/chapter-thumbs"

def test_learning_icons_have_complete_small_and_medium_variants():
    key = ("court","scholar","landscape","workshop","guqin","canon","lantern","armillary","seal","quill")
    paths = sorted(THUMBS.glob("*.webp"))
    names = {path.name for path in paths}
    assert len(paths) == 50
    for identifier in key:
        assert {f"{identifier}-64.webp",f"{identifier}-96.webp"} <= names
    assert sum(p.stat().st_size for p in paths) < 220_000
    for path in paths:
        size=int(path.stem.rsplit("-",1)[-1])
        with Image.open(path) as image:
            assert image.size==(size,size)
            assert size in (64,96)
            assert image.mode=="RGBA"
