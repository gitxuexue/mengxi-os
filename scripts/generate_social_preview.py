"""Render the bilingual, 1280×640 porcelain-and-lapis cover using existing art."""
from __future__ import annotations

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs/assets/song-v4-social.jpg'

WHITE = '#FFFFFF'
PAPER = '#F7F5F0'
INK = '#111214'
MUTED = '#5C6066'
LAPIS = '#184E77'
CINNABAR = '#C8281E'
HAIRLINE = '#E6E3DC'

SERIF_CN = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'
SANS_CN = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
SERIF_EN = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
SANS_EN = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'


def cn(size: int, serif: bool = True):
    return ImageFont.truetype(SERIF_CN if serif else SANS_CN, size, index=2)


def en(size: int, serif: bool = False):
    return ImageFont.truetype(SERIF_EN if serif else SANS_EN, size)


def render(out: Path):
    # A strong two-column editorial composition rather than a paper-tinted
    # overlay. The right panel is a crop of the project's own illustration.
    im = Image.new('RGB', (1280, 640), WHITE)
    d = ImageDraw.Draw(im)
    scene = Image.open(ROOT / 'docs/assets/song-world.webp').convert('RGB')
    art = ImageOps.fit(scene, (604, 532), centering=(0.95, 0.52))
    im.paste(art, (644, 54))
    d.rectangle((643, 53, 1248, 586), outline=HAIRLINE)
    d.rectangle((52, 52, 52 + 5, 94), fill=CINNABAR)
    brand = Image.open(ROOT / 'docs/assets/illustrations/brand.webp').convert('RGBA')
    brand.thumbnail((64, 64), Image.Resampling.LANCZOS)
    im.paste(brand, (59, 51), brand)
    d.text((135, 61), 'DREAMPOOL OS  /  1088', fill=LAPIS, font=en(21))
    d.text((135, 89), 'NORTHERN SONG', fill=MUTED, font=en(15))

    d.text((53, 151), '梦溪万象', fill=INK, font=cn(92), anchor='lt')
    d.text((57, 264), 'Song China, alive.', fill=INK, font=en(48, True), anchor='lt')
    d.text((58, 329), '一部奇书，万象大宋。', fill=MUTED, font=cn(30, False), anchor='lt')

    d.rectangle((57, 390, 604, 391), fill=HAIRLINE)
    for x, number, label, color in (
        (57, '619', 'ESSAYS', CINNABAR),
        (245, '28', 'WORKSHOPS', LAPIS),
        (444, '133', 'FIGURES', LAPIS),
    ):
        d.text((x, 414), number, fill=color, font=en(42, True), anchor='lt')
        d.text((x, 472), label, fill=MUTED, font=en(16), anchor='lt')

    d.rectangle((644, 545, 842, 586), fill=LAPIS)
    d.text((658, 555), 'WALK INTO SONG CHINA', fill=WHITE, font=en(13))
    d.text((57, 552), 'LEARN  /  EXPLORE  /  READ', fill=INK, font=en(18), anchor='lt')
    d.text((57, 581), '学习  ·  大宋风华  ·  梦溪笔谈', fill=MUTED, font=cn(22, False), anchor='lt')
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out, quality=92, optimize=True, progressive=True)
    print(f'{out}: {im.size}, {out.stat().st_size:,} bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=OUT)
    render(parser.parse_args().output)
