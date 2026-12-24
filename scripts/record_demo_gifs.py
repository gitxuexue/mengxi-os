"""Record a 15-second, five-scene README loop from the running web app.

Install Pillow and Playwright, then `python -m playwright install chromium`.
The optional CHROMIUM_PATH names a compatible Chromium binary.
"""
from __future__ import annotations

import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import os
from pathlib import Path
from threading import Thread

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SIZE = (1200, 875)
FRAME_MS = 200


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def record(out: Path, language: str) -> None:
    server = ThreadingHTTPServer(
        ('127.0.0.1', 0), partial(Quiet, directory=str(ROOT / 'docs'))
    )
    Thread(target=server.serve_forever, daemon=True).start()
    frames: list[Image.Image] = []
    errors: list[str] = []
    try:
        with sync_playwright() as p:
            cfg = {'headless': True, 'args': ['--no-sandbox', '--disable-dev-shm-usage']}
            if os.environ.get('CHROMIUM_PATH'):
                cfg['executable_path'] = os.environ['CHROMIUM_PATH']
            browser = p.chromium.launch(**cfg)
            page = browser.new_page(viewport={'width': 1440, 'height': 1050})
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(
                f'http://127.0.0.1:{server.server_port}/?view=experience&lang={language}',
                wait_until='networkidle'
            )
            page.locator('#pa-hour-dial').wait_for(timeout=30000)
            page.evaluate('document.fonts.ready')

            def scroll(selector: str, offset: int) -> None:
                page.locator(selector).first.evaluate(
                    '(el, offset) => {const safe=Number.parseFloat(getComputedStyle(document.querySelector("#experience")).getPropertyValue("--ex-scroll-offset"))||0;window.scrollTo({top: el.getBoundingClientRect().top + scrollY - Math.max(offset,safe), behavior:"instant"})}',
                    offset
                )

            def capture(count: int, pause: int = 100) -> None:
                for _ in range(count):
                    page.wait_for_timeout(pause)
                    with Image.open(BytesIO(page.screenshot())) as shot:
                        frames.append(shot.convert('RGB').resize(SIZE, Image.Resampling.LANCZOS))

            # I. A day in Song China: the genuine hour control updates
            # the clock, daylight, linked entries and historical scene.
            for hour in (3, 5, 7, 9, 11):
                page.locator('#pa-hour-range').fill(str(hour))
                scroll('#ex-hours', 30)
                page.mouse.move(45, 95)
                assert page.locator('#pa-hour-dial').get_attribute('aria-valuenow') == str(hour)
                capture(3)

            # II. Sound and optics: pluck, detune, then move the object
            # through the concave mirror's focus. Both are real canvases.
            page.locator('.global-nav [data-action=essays]').click()
            page.locator('#pa-lab-select').wait_for()
            page.locator('#pa-lab-select').select_option('string')
            page.locator('.labx[data-workshop-id="string"]').wait_for()
            scroll('#pa-lab-body', 90)
            page.locator('[data-labx-control="audio-pluck"]').click()
            page.mouse.move(45, 95)
            capture(4)
            detune = page.locator('[data-labx-control="detune"]')
            assert detune.count() == 1, 'missing detuning control'
            detune.click()
            page.mouse.move(45, 95)
            capture(3)
            page.locator('[data-labx-control="audio-stop"]').click()
            page.locator('#pa-lab-select').select_option('pinhole')
            page.locator('.labx[data-workshop-id="pinhole"]').wait_for()
            page.locator('[data-labx-control="mirror"]').click()
            for u in (70, 35, 30, 20):
                page.locator('input[type="number"][data-pa-lab-param="u"]').fill(str(u))
                scroll('#pa-lab-body', 90)
                assert page.locator('[data-labx-control="mirror"]').get_attribute('aria-pressed') == 'true'
                page.mouse.move(45, 95)
                capture(2)

            # III. Museum: open original art; switch observation points,
            # zoom and turn to the next genuine collection object.
            page.locator('.global-nav [data-action=experience]').click()
            page.locator('.pa-museum-card').first.wait_for()
            page.locator('.pa-museum-card .ex-art-button').first.click()
            page.locator('#pa-museum-modal[open]').wait_for()
            page.locator('#pa-museum-modal img').evaluate('img=>img.decode()')
            page.mouse.move(45, 95)
            capture(3)
            page.locator('.pa-hotspot').nth(1).click()
            page.mouse.move(45, 95)
            capture(3)
            page.locator('#pa-museum-zoom').fill('1.5')
            page.mouse.move(45, 95)
            capture(3)
            page.locator('[data-pa-action="museum-next"]').click()
            page.locator('#pa-museum-modal img').evaluate('img=>img.decode()')
            page.mouse.move(45, 95)
            capture(3)
            page.keyboard.press('Escape')

            # IV. Atlas: change the selected historical place along
            # Shen Kuo's route and inspect the linked essay facts.
            for place in ('qiantang', 'kaifeng', 'yan', 'run'):
                page.locator('#pa-map-place').select_option(place)
                scroll('#ex-map', 20)
                page.mouse.move(45, 95)
                assert page.locator('.pa-map-node.selected').get_attribute('data-id') == place
                capture(4)
            # V. A continuous force graph. Choose actual names, keep all
            # recorded nodes and edges on the same sheet; change the highlight.
            scroll('#pa-people-graph', 130)
            for person in ('wang', 'lv_huiqing', 'shen'):
                node = page.locator(f'.pa-person-node[data-id="{person}"] .pa-node-name')
                node.scroll_into_view_if_needed()
                box = node.bounding_box()
                assert box
                page.mouse.click(box["x"] + box["width"]/2, box["y"] + box["height"]/2)
                assert page.locator('.pa-person-node.selected').get_attribute('data-id') == person
                assert page.locator('.pa-person-node').count() == 133
                assert page.locator('.pa-graph-edges line').count() == 109
                scroll('#pa-people-graph', 130)
                page.mouse.move(45, 95)
                if person == "shen":
                    # Find a genuinely hit-testable part of a painted
                    # relationship rather than showing an artificial caption.
                    point = page.locator("#pa-people-graph").evaluate("""svg=>{
                      for(const hit of svg.querySelectorAll('.pa-edge-hit')){
                        const len=hit.getTotalLength(),m=hit.getScreenCTM();
                        for(const t of [.5,.4,.6,.3,.7,.2,.8,.12,.88]){
                          const p=hit.getPointAtLength(len*t).matrixTransform(m);
                          if(document.elementFromPoint(p.x,p.y)===hit)return [p.x,p.y];
                        }
                      }
                      return null;
                    }""")
                    assert point
                    page.mouse.move(*point)
                    page.locator("#pa-edge-tooltip").wait_for()
                capture(5)
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

    assert len(frames) == 73, len(frames)
    # The same frame holds for the last two ticks, making an exact 15s loop.
    frames.extend([frames[-1]] * 2)
    # Build a shared palette from all five scenes, preserving the artifact's
    # pictorial colors without excessive GIF flicker or large file size.
    palette_source = Image.new('RGB', (400 * 4, 292 * 3))
    for i, index in enumerate((0, 7, 14, 20, 28, 35, 38, 43, 50, 56, 62, 70)):
        palette_source.paste(frames[index].resize((400, 292)), ((i % 4) * 400, (i // 4) * 292))
    palette = palette_source.quantize(colors=256, method=Image.Quantize.MEDIANCUT)
    indexed = [frame.quantize(palette=palette, dither=Image.Dither.FLOYDSTEINBERG) for frame in frames]
    out.parent.mkdir(parents=True, exist_ok=True)
    indexed[0].save(out, save_all=True, append_images=indexed[1:], optimize=True,
                    duration=FRAME_MS, loop=0, disposal=1)
    with Image.open(out) as gif:
        duration = 0
        for index in range(gif.n_frames):
            gif.seek(index)
            duration += gif.info['duration']
        assert duration == 15_000
        print(f'{out}: {gif.size}, {gif.n_frames} distinct frames, {duration / 1000:.1f} seconds, {out.stat().st_size:,} bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'docs/assets/song-v4-demo.gif')
    parser.add_argument('--language', choices=('en', 'zh'), default='en')
    args = parser.parse_args()
    record(args.output, args.language)
