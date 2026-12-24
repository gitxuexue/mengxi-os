"""Offline validation of all locally hosted, individually documented treasures."""
from pathlib import Path
from collections import Counter
import hashlib
import json
import struct

ROOT = Path(__file__).resolve().parents[1]


def webp_dimensions(raw: bytes) -> tuple[int, int]:
    """Read dimensions without adding Pillow as a runtime dependency."""
    assert raw[:4] == b"RIFF" and raw[8:12] == b"WEBP"
    offset = 12
    while offset + 8 <= len(raw):
        typ = raw[offset:offset + 4]
        length = int.from_bytes(raw[offset + 4:offset + 8], 'little')
        b = raw[offset + 8:offset + 8 + length]
        if typ == b'VP8X':
            return (1 + int.from_bytes(b[4:7], 'little'), 1 + int.from_bytes(b[7:10], 'little'))
        if typ == b'VP8 ':
            assert b[3:6] == b'\x9d\x01\x2a'
            width,height=struct.unpack_from('<HH',b,6)
            return width & 0x3fff,height & 0x3fff
        if typ == b'VP8L':
            bits=int.from_bytes(b[1:5], 'little')
            return ((bits & 0x3fff)+1, ((bits>>14)&0x3fff)+1)
        offset += 8 + length + length % 2
    raise AssertionError('No dimensions in WebP')


def test_museum_mirror_and_artwork_assets():
    a = ROOT / 'docs/data/song-museum.json'
    b = ROOT / 'data/song/museum_treasures.json'
    assert a.read_bytes() == b.read_bytes()
    objects = json.loads(a.read_text())['treasures']
    assert len(objects) >= 24
    assert len({m['id'] for m in objects}) == len(objects)
    assert all(n >= 8 for n in Counter(m['category'] for m in objects).values())
    for m in objects:
        data = (ROOT / 'docs' / m['image']).read_bytes()
        assert hashlib.sha256(data).hexdigest() == m['sha256']
        assert webp_dimensions(data) == (m['width'], m['height'])
        assert max(m['width'],m['height']) >= 800
        assert m['license'] in ('Public Domain / Met Open Access','CC0')
        assert m['url'].startswith(('https://www.metmuseum.org/','https://www.clevelandart.org/'))
        assert m['image_source'].startswith(('https://images.metmuseum.org/','https://openaccess-cdn.clevelandart.org/'))
        assert 'Song dynasty' in m['period']
        for k in ('title','date','artist','medium','description'):
            assert m[k]['zh'] and m[k]['en']
        assert len(m['hotspots']) >= 3
        for h in m['hotspots']:
            assert 0 <= h['x'] <= 100 and 0 <= h['y'] <= 100
            assert h['title']['zh'] and h['title']['en']
            assert h['description']['zh'] and h['description']['en']
        assert m['entries'] and all(x.startswith('MX') for x in m['entries'])
    assert any(m['license']=='CC0' and 'Ru ware' in m['medium']['en'] for m in objects)


def test_gallery_thumbnails_cover_all_objects_and_preserve_originals():
    docs = ROOT / "docs"
    objects = json.loads((docs / "data/song-museum.json").read_text())["treasures"]
    sources = [docs / m["image"] for m in objects]
    sources += [docs / "assets" / f"experience-{n}.webp" for n in ("rivers", "workshop", "observatory")]
    previews = docs / "assets/thumbs"
    assert {p.name for p in previews.glob("*.webp")} == {p.name for p in sources}
    assert sum(p.stat().st_size for p in previews.glob("*.webp")) < 900_000
    for source in sources:
        thumbnail = previews / source.name
        sw, sh = webp_dimensions(source.read_bytes())
        tw, th = webp_dimensions(thumbnail.read_bytes())
        assert tw == min(560, sw) and abs(th - sh * tw / sw) <= 1
        assert thumbnail.stat().st_size < source.stat().st_size
