"""Render the dial, map, and grouping legend in their actual themed state."""
import re
import pytest
from playwright.sync_api import sync_playwright, expect
from test_graph_timeline_browser import base, launch, assert_width, PEOPLE


def rgb(value):
    nums = re.findall(r"[0-9.]+", value)
    assert value.startswith("rgb(") and len(nums) == 3, value
    return [float(v)/255 for v in nums]


def luminance(value):
    return sum(
        ((c + .055)/1.055)**2.4 * k if c > .04045 else c/12.92 * k
        for c, k in zip(rgb(value), (.2126,.7152,.0722))
    )


def contrast(a, b):
    x, y = sorted((luminance(a), luminance(b)))
    return (y+.05)/(x+.05)


def style(locator, attr):
    return locator.evaluate("(node, attr)=>getComputedStyle(node)[attr]", attr)


@pytest.mark.parametrize("lang,width", [("zh",390),("en",1460)])
def test_dial_map_and_graph_use_readable_semantic_pigments(base, lang, width, tmp_path):
    with sync_playwright() as p:
        browser = launch(p)
        page = browser.new_page(viewport={"width":width,"height":900}, reduced_motion="reduce")
        page.goto(base + f"?view=experience&lang={lang}")
        dial = page.locator("#pa-hour-dial")
        dial.wait_for()
        assert dial.locator(".pa-hour-segment").count() == dial.locator(".pa-hour-label").count() == 12
        # Inspect physical SVG colors, not just a declared token or hue range.
        rim = style(dial.locator(".pa-dial-rim"), "fill")
        assert luminance(rim) >= .65, rim
        static_fills = set()
        for idx in range(12):
            label = dial.locator(f'.pa-hour-label[data-hour="{idx}"]')
            sector = dial.locator(f'.pa-hour-segment[data-hour="{idx}"]')
            assert contrast(style(label, "fill"), style(sector, "fill")) >= 4.5
            if not sector.evaluate("n=>n.classList.contains('active')"):
                static_fills.add(style(sector, "fill"))
        assert len(static_fills) == 4, static_fills
        readout = page.locator("#pa-hour-center")
        assert readout.evaluate("(n)=>!n.closest('svg')")
        assert readout.bounding_box()["y"] >= dial.bounding_box()["y"] + dial.bounding_box()["height"] - 1
        phase_fills = set()
        for i, moment in [(0,"night"),(3,"dawn"),(5,"day"),(9,"dusk")]:
            page.locator("#pa-hour-range").fill(str(i))
            expect(dial).to_have_attribute("data-daylight",moment)
            expect(dial.locator(".pa-hour-segment.active")).to_have_attribute("data-hour",str(i))
            expect(dial.locator(".pa-hour-label.active")).to_have_attribute("data-hour",str(i))
            phase_fills.add(style(dial.locator(".pa-dial-inner"),"fill"))
            assert contrast(style(dial.locator(".pa-hour-label.active"), "fill"),style(dial.locator(".pa-hour-segment.active"),"fill"))>=4.5
            assert ":" in readout.inner_text()
        assert len(phase_fills)==4
        page.locator("#pa-hour-range").fill("4")
        expect(readout).to_have_text("07:00–09:00")
        page.locator("#ex-hours").evaluate("e=>e.scrollIntoView({block:'start',behavior:'instant'})")
        page.screenshot(path=tmp_path/f"dial-{lang}-{width}.png")

        graph = page.locator("#pa-people-graph")
        graph.locator(".pa-force-node").first.wait_for()
        legend = {}
        for g in PEOPLE["groups"]:
            group = g["id"]
            dot = page.locator(f'.pa-person-groups button[data-id="{group}"] .pa-group-dot')
            color = style(dot,"backgroundColor")
            assert contrast(color,"rgb(255, 255, 255)") >= 3
            legend[group]=color
            # The group mark and actual nonselected diagram node share its pigment.
            for person in PEOPLE["people"]:
                if person["group"] != group:
                    continue
                node = graph.locator(f'.pa-force-node[data-id="{person["id"]}"]:not(.selected)')
                if node.count():
                    assert style(node.locator(".pa-node-core"),"fill") == color
                    break
            else:
                pytest.fail(f"No nonselected person in group {group}")
        assert len(set(legend.values()))==6
        assert graph.locator(".pa-force-node").count() == 133
        assert graph.locator(".pa-edge-hit").count() == 109

        map_colors = set()
        for group in ("shen","industry","trade","essays"):
            key=page.locator(f'.pa-map-legend .pa-map-key[data-kind="{group}"]')
            color=style(key,"backgroundColor")
            nodes=page.locator(f'.pa-map-node[data-kind="{group}"]:not(.selected):visible')
            if group == "essays":
                # All essay places also belong to another layer; the primary
                # layer pigment changes when those other filters are turned off.
                for other in ("shen","industry","trade"):
                    button=page.locator(f'button[data-pa-action="map-layer"][data-id="{other}"]')
                    if button.get_attribute("aria-pressed") == "true":
                        button.click()
                expect(nodes.first).to_be_visible()
            assert nodes.count() > 0, group
            node=nodes.first
            assert style(node.locator(".pa-map-dot"),"fill")==color
            assert contrast(style(node.locator(".pa-map-label-text"),"fill"),style(node.locator(".pa-map-label"),"fill"))>=4.5
            map_colors.add(color)
        assert len(map_colors)==4
        assert_width(page)
        browser.close()
