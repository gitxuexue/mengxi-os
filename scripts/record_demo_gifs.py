"""Record a silent 15-second README loop from real browser interactions.

Install Pillow and Playwright, then `python -m playwright install chromium`.
CHROMIUM_PATH may point to a compatible Chromium binary. No audio is recorded
or triggered. The app's controls, screenshots and published art supply all
frames; there are no synthetic UI slides or overlays.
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
FRAME_MS = 100
TICKS = 15_000 // FRAME_MS


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def record(out: Path, language: str, docs: Path = ROOT / 'docs') -> None:
    server = ThreadingHTTPServer(
        ('127.0.0.1', 0), partial(Quiet, directory=str(docs))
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
            page.goto(f'http://127.0.0.1:{server.server_port}/?lang={language}',
                      wait_until='networkidle')
            page.locator('#home-explore').wait_for(timeout=30000)
            page.evaluate('document.fonts.ready')

            def scroll(selector: str, offset: int) -> None:
                page.locator(selector).first.evaluate(
                    '(el, offset) => {const safe=Number.parseFloat(getComputedStyle(document.querySelector("#experience")).getPropertyValue("--ex-scroll-offset"))||0;window.scrollTo({top: el.getBoundingClientRect().top + scrollY - Math.max(offset,safe), behavior:"instant"})}',
                    offset
                )

            def shot() -> Image.Image:
                # Use the real app viewport, not a stitched screenshot.
                with Image.open(BytesIO(page.screenshot())) as image:
                    return image.convert('RGB').resize(SIZE, Image.Resampling.LANCZOS)

            def hold(count: int, pause: int = 200) -> None:
                """Give a stable interaction enough screen time to be read."""
                page.wait_for_timeout(pause)
                frames.extend([shot()] * count)

            def capture(count: int) -> None:
                """Retain the actual intermediate frames of moving content."""
                for _ in range(count):
                    page.wait_for_timeout(FRAME_MS)
                    frames.append(shot())

            # I. The new home: all primary routes fit into the real viewport.
            for selector in ('#home-learn', '#home-learn-gallery', '#home-explore', '#home-essays', '#home-chronicles'):
                assert page.locator(selector).is_visible(), selector
                bounds = page.locator(selector).bounding_box()
                assert bounds and bounds['y'] + bounds['height'] <= 1050, bounds
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.mouse.move(45, 95)
            hold(16)
            # The homepage also separates the permanent cover from the
            # chronological three latest issues (loaded as it enters view).
            page.locator('#home-latest').scroll_into_view_if_needed()
            pinned = page.locator('.chr-pinned-home')
            pinned.wait_for(timeout=15000)
            assert pinned.get_attribute('data-chr-nav') == 'shen-kuo-1096'
            assert page.locator('.chr-latest-grid .chr-latest-card').count() == 3
            page.evaluate('window.scrollTo({top:0,behavior:"instant"})')

            # II. The genuine twelve-hour dial (three distinct times of day).
            page.locator('#home-explore').click()
            page.locator('#pa-hour-dial').wait_for(timeout=30000)
            for hour in (1, 4, 10):
                page.locator('#pa-hour-range').fill(str(hour))
                scroll('#ex-hours', 30)
                page.mouse.move(45, 95)
                assert page.locator('#pa-hour-dial').get_attribute('aria-valuenow') == str(hour)
                hold(5)

            # Follow an actual source from the selected time of day, then
            # use the contextual return; the original gallery and hour must
            # be restored, rather than leaving the reader at the top.
            source = page.locator('#pa-hour-detail [data-ex-action="show-entry"]').first
            source.scroll_into_view_if_needed()
            original_y = source.bounding_box()['y']
            entry = source.get_attribute('data-id')
            source.click()
            page.locator(f'.ex-object[data-entry="{entry}"][open]').wait_for()
            contextual_return = page.locator('.ex-context-return-button')
            contextual_return.wait_for()
            assert contextual_return.evaluate('el=>el===document.activeElement')
            bounds = contextual_return.bounding_box()
            masthead = page.locator('#masthead').bounding_box()
            assert bounds and masthead and bounds['y'] >= masthead['height'] - 2
            assert bounds['y'] + bounds['height'] <= 1050
            page.mouse.move(45, 95)
            hold(6)
            contextual_return.click()
            source.wait_for(timeout=15000)
            page.wait_for_function(
                'id=>document.activeElement?.dataset.id===id && document.activeElement?.dataset.exAction==="show-entry"', arg=entry
            )
            assert page.locator('#pa-hour-range').input_value() == '10'
            assert abs(source.bounding_box()['y'] - original_y) <= 6
            page.mouse.move(45, 95)
            hold(5)

            # III. Physics workshops: detune the visual string response
            # without activating synthesized sound, then move an object
            # through the real concave-mirror model's focal distance.
            page.locator('.global-nav [data-action=essays]').click()
            page.locator('#pa-lab-select').wait_for()
            page.locator('#pa-lab-select').select_option('string')
            page.locator('.labx[data-workshop-id="string"]').wait_for()
            scroll('#pa-lab-body', 90)
            detune = page.locator('[data-labx-control="detune"]')
            assert detune.count() == 1
            page.mouse.move(45, 95)
            hold(3)
            detune.click()
            assert detune.get_attribute('aria-pressed') == 'true'
            scroll('#pa-lab-body', 90)
            page.mouse.move(45, 95)
            hold(3)
            detune.click()
            assert detune.get_attribute('aria-pressed') == 'false'
            scroll('#pa-lab-body', 90)
            page.mouse.move(45, 95)
            hold(3)

            page.locator('#pa-lab-select').select_option('pinhole')
            page.locator('.labx[data-workshop-id="pinhole"]').wait_for()
            page.locator('[data-labx-control="mirror"]').click()
            for u in (70, 30, 20):
                page.locator('input[type="number"][data-pa-lab-param="u"]').fill(str(u))
                scroll('#pa-lab-body', 90)
                assert page.locator('[data-labx-control="mirror"]').get_attribute('aria-pressed') == 'true'
                page.mouse.move(45, 95)
                hold(3)

            # IV. Three ceramic traditions from the real exhibit. Selecting
            # an actual exhibit tab (rather than rebuilding display cards)
            # exercises bilingual labels, linked objects and glaze clues.
            page.locator('.global-nav [data-action=experience]').click()
            page.locator('#ex-ceramics').wait_for(timeout=30000)
            for kiln in ('ru', 'ding', 'jian'):
                page.locator(f'[data-pa-action="gallery-kiln"][data-id="{kiln}"]').click()
                page.locator(f'#pa-kiln-detail[data-id="{kiln}"]').wait_for()
                scroll('#ex-ceramics', 30)
                # Lazy-loading exhibit photos must be ready for capture.
                page.locator('#pa-kiln-detail').evaluate("""async el=>{
                  await Promise.all([...el.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));
                }""")
                # Lazy sections can expand as their images decode. Re-align
                # after each render, so the heading and selected artifact
                # remain together even when earlier gallery cards settle.
                for _ in range(4):
                    scroll('#ex-ceramics', 30)
                    page.wait_for_timeout(200)
                    heading = page.locator('#ex-ceramics .ex-section-heading').bounding_box()
                    masthead = page.locator('#masthead').bounding_box()
                    if heading and masthead and masthead['height'] - 1 <= heading['y'] <= masthead['height'] + 100:
                        break
                else:
                    raise AssertionError(('ceramics viewport alignment', kiln, heading))
                page.mouse.move(45, 95)
                hold(6, 100)

            # V. The complete, continuous force network. Click named nodes,
            # retain every person/relationship, and show a real edge tooltip.
            page.locator('#pa-people-graph').wait_for()
            scroll('#pa-people-graph', 195)
            for person in ('wang', 'shen'):
                node = page.locator(f'.pa-person-node[data-id="{person}"] .pa-node-name')
                node.scroll_into_view_if_needed()
                box = node.bounding_box()
                assert box
                page.mouse.click(box['x'] + box['width']/2, box['y'] + box['height']/2)
                assert page.locator('.pa-person-node.selected').get_attribute('data-id') == person
                assert page.locator('.pa-person-node').count() == 133
                assert page.locator('.pa-graph-edges line').count() == 109
                scroll('#pa-people-graph', 195)
                if person == 'shen':
                    # Show the force simulation itself: real pointer-drag,
                    # release and observe connected nodes move.
                    node = page.locator('.pa-person-node[data-id="shen"] .pa-node-name')
                    box = node.bounding_box()
                    assert box
                    x, y = box['x'] + box['width']/2, box['y'] + box['height']/2
                    page.mouse.move(x, y)
                    page.mouse.down()
                    page.mouse.move(x+28, y+15, steps=7)
                    capture(3)
                    page.mouse.up()
                    page.mouse.move(45, 95)
                    capture(5)
                else:
                    page.mouse.move(45, 95)
                    capture(8)

            point = page.locator('#pa-people-graph').evaluate("""svg=>{
              for(const hit of svg.querySelectorAll('.pa-edge-hit')){
                const len=hit.getTotalLength(),m=hit.getScreenCTM();
                for(const t of [.5,.4,.6,.3,.7,.2,.8,.12,.88]){
                  const p=hit.getPointAtLength(len*t).matrixTransform(m);
                  if(document.elementFromPoint(p.x,p.y)===hit)return [p.x,p.y];
                }
              }
              return null;
            }""")
            assert point, 'no hit-testable highlighted relationship'
            page.mouse.move(*point)
            page.locator('#pa-edge-tooltip').wait_for()
            hold(6)

            # VI. The graph's featured essay backlink is a genuine route
            # into the modern long-form collection, not an original MX entry.
            page.mouse.move(45, 95)
            portrait = page.locator('.pa-chronicle-card[data-id="shen-kuo-1096"]').first
            portrait.wait_for(timeout=15000)
            assert page.locator('.pa-person-node[data-id="shen"] .pa-chronicle-ring').count() == 1
            portrait.click()
            page.locator('.chr-reader-head h1').wait_for(timeout=15000)
            assert page.evaluate('location.hash==="#/chronicles/shen-kuo-1096"'), page.url
            assert page.locator('.chr-prose').get_attribute('lang') == ('en' if language == 'en' else 'zh-CN')
            page.evaluate("""async () => {
              await Promise.all([...document.querySelectorAll('.chr-reader-art img')]
                .map(img => img.decode().catch(()=>{})));
              window.scrollTo({top:0,behavior:'instant'});
            }""")
            page.mouse.move(45, 95)
            hold(9)

            # The prose is uninterrupted. All historical notes and links
            # appear only in a collapsed references section after the text.
            assert page.locator('.chr-prose a, .chr-margin, .chr-live-note').count() == 0
            references = page.locator('.chr-all-notes')
            assert references.count() == 1
            assert references.get_attribute('open') is None
            assert references.evaluate(
                'el=>!!(document.querySelector(".chr-prose").compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING)'
            )
            # Demonstrate a real chapter click with the locally loaded body face.
            page.evaluate("async()=>{await document.fonts.ready}")
            chapters = page.locator('.chr-chapters [data-chr-section]')
            assert chapters.count() >= 2
            if page.locator('.chr-chapters').get_attribute('open') is None:
                page.locator('.chr-chapters summary').click()
            chapters.nth(1).click()
            assert page.locator('.chr-prose strong').count() > 0
            assert page.evaluate('location.hash==="#/chronicles/shen-kuo-1096"')
            page.mouse.move(45, 95)
            hold(8)
            # The four source excerpts are visible together, in the warm accent.
            scroll('.chr-quote-panel', 115)
            assert page.locator('.chr-quote-panel blockquote').count() == 4
            assert page.locator('.chr-quote-panel button, .chr-quote-panel output, .chr-quote-panel h2').count() == 0
            assert page.locator('.chr-quote-panel blockquote').first.evaluate("el=>getComputedStyle(el).color") == 'rgb(168, 75, 8)'
            assert not references.locator('.chr-note').first.is_visible()
            page.mouse.move(45, 95)
            hold(4)
            references.locator('summary').click()
            assert references.get_attribute('open') is not None
            link = references.locator('[data-chr-destination="entry"]').first
            assert link.is_visible()
            scroll('.chr-all-notes', 115)
            page.mouse.move(45, 95)
            hold(7)

            # Follow a reference from the end notes, not from the essay body.
            target = link.get_attribute('data-chr-target')
            link.click()
            page.locator(f'.ex-object[data-entry="{target}"][open]').wait_for()
            return_to_chronicle = page.locator('#context-return [data-action="chronicle-return"]')
            return_to_chronicle.wait_for()
            page.mouse.move(45, 95)
            hold(6)
            return_to_chronicle.click()
            page.locator('.chr-reader-head h1').wait_for()
            assert page.evaluate('location.hash==="#/chronicles/shen-kuo-1096"')
            page.locator('.chr-reader-footer [data-chr-nav=""]').click()
            page.locator('.chr-overview .chr-cover').wait_for()
            assert page.evaluate('location.hash==="#/chronicles"'), page.url
            assert page.locator('.chr-cover [data-chr-nav]').get_attribute('data-chr-nav') == 'shen-kuo-1096'
            assert page.locator('.chr-grid .chr-card').count() >= 5
            page.evaluate("""async () => {
              await Promise.all([...document.querySelectorAll('.chr-cover img')]
                .map(img => img.decode().catch(()=>{})));
              window.scrollTo({top:0,behavior:'instant'});
            }""")
            page.mouse.move(45, 95)
            hold(10)
            category = page.locator('[data-chr-action="series"][data-series="文坛巨匠"]')
            category.click()
            assert category.get_attribute('aria-pressed') == 'true'
            assert 0 < page.locator('.chr-grid .chr-card').count() < 5
            assert page.locator('.chr-cover [data-chr-nav]').get_attribute('data-chr-nav') == 'shen-kuo-1096'
            scroll('.chr-catalog-heading', 110)
            page.evaluate("""async () => {
              await Promise.all([...document.querySelectorAll('.chr-grid img')]
                .map(img => img.decode().catch(()=>{})));
            }""")
            page.mouse.move(45, 95)
            hold(6)
            assert not errors, errors
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

    assert len(frames) == TICKS, len(frames)
    # Shared palette from all actual surfaces, preserving pictorial
    # colors. Repeated hold frames share references and are quantized once;
    # GIF encoding can coalesce them into a single longer frame.
    sample_size = (300, 219)
    indexes = range(0, TICKS, 10)
    palette_source = Image.new('RGB', (sample_size[0]*5, sample_size[1]*3))
    for i, index in enumerate(indexes):
        palette_source.paste(frames[index].resize(sample_size),
                             ((i % 5)*sample_size[0], (i // 5)*sample_size[1]))
    palette = palette_source.quantize(colors=256, method=Image.Quantize.MEDIANCUT)
    cache: dict[int, Image.Image] = {}
    indexed = []
    for frame in frames:
        if id(frame) not in cache:
            cache[id(frame)] = frame.quantize(palette=palette, dither=Image.Dither.FLOYDSTEINBERG)
        indexed.append(cache[id(frame)])
    out.parent.mkdir(parents=True, exist_ok=True)
    indexed[0].save(out, save_all=True, append_images=indexed[1:], optimize=True,
                    duration=FRAME_MS, loop=0, disposal=1)
    with Image.open(out) as gif:
        duration = 0
        for index in range(gif.n_frames):
            gif.seek(index)
            duration += gif.info['duration']
        assert duration == 15_000, duration
        assert gif.n_frames >= 16, gif.n_frames
        print(f'{out}: {gif.size}, {gif.n_frames} distinct frames, {duration / 1000:.1f} seconds, {out.stat().st_size:,} bytes')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path)
    parser.add_argument('--language', choices=('en', 'zh'), default='en')
    parser.add_argument('--docs', type=Path, default=ROOT / 'docs')
    args = parser.parse_args()
    default_name = 'song-v4-demo-zh.gif' if args.language == 'zh' else 'song-v4-demo.gif'
    record(args.output or ROOT / '.github/assets' / default_name, args.language, args.docs)
