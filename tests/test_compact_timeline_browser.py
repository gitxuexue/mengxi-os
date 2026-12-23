"""Verify the public chronology keeps its index and adjacent record stable."""
from playwright.sync_api import sync_playwright
import pytest

from test_graph_timeline_browser import TIMELINE, base, launch, assert_width


@pytest.mark.parametrize("lang", ["zh", "en"])
@pytest.mark.parametrize("width", [320, 390, 768, 1280])
def test_compact_timeline(base, lang, width, tmp_path):
    with sync_playwright() as p:
        browser = launch(p)
        page = browser.new_page(
            viewport={"width": width, "height": 900},
            reduced_motion="reduce",
        )
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(base + "?lang=" + lang)
        page.locator("#home-learn").click()
        page.locator(".reading-story").wait_for()
        page.locator(".global-nav [data-action=experience]").click()
        timeline = page.locator("#pa-timeline")
        rows = page.locator("#pa-timeline-rows")
        detail = page.locator("#pa-timeline-detail")
        rows.wait_for()
        timeline.scroll_into_view_if_needed()
        assert_width(page)
        assert rows.evaluate("(el) => el.clientHeight") <= 316
        assert timeline.locator(".pa-timeline-event").count() == 33
        assert rows.evaluate("(el) => el.scrollHeight > el.clientHeight")
        # Initial list and detail are neighbors, not inserted into a selected row.
        assert detail.evaluate("(el) => el.parentElement.classList.contains('pa-timeline-workspace')")
        assert len(timeline.locator(".pa-timeline-event:visible").all()) == 33
        matches = page.locator("#pa-timeline-match")
        range_control = page.locator("#pa-timeline-year")
        period = page.locator("#pa-timeline-period")
        # Shared-year records remain separate, accessible buttons.
        range_control.fill("1088")
        same_year = page.locator('.pa-timeline-event[data-year="1088"]')
        assert same_year.count() == 2
        for button in same_year.all():
            event_id = button.get_attribute("data-id")
            event = next(x for x in TIMELINE["events"] if x["id"] == event_id)
            before = detail.bounding_box()
            row_top = rows.bounding_box()["y"]
            page_y = page.evaluate("window.scrollY")
            button.click()
            after = detail.bounding_box()
            # Content swaps without relocating the detail or the page.
            assert abs(after["y"] - before["y"]) <= 2
            assert abs(rows.bounding_box()["y"] - row_top) <= 2
            assert abs(page.evaluate("window.scrollY") - page_y) <= 2
            assert detail.get_attribute("data-id") == event_id
            assert detail.locator("h3").inner_text() == event["title"][lang]
            assert detail.locator(".pa-main-text").inner_text() == event["description"][lang]
            assert button.get_attribute("aria-pressed") == "true"
            assert detail.locator("a.pa-source").count() == 1
        # Preserve each original filter's event coverage and allow cross-period year lookup.
        for value, start, end in [("early", 960, 1022), ("middle", 1023, 1085), ("late", 1086, 1127), ("southern", 1128, 1279)]:
            period.select_option(value)
            assert timeline.locator(".pa-timeline-event:visible").count() == sum(
                start <= x["year"] <= end for x in TIMELINE["events"]
            )
            selected = timeline.locator(".pa-timeline-event[aria-pressed=true]")
            assert start <= int(selected.get_attribute("data-year")) <= end
            assert_width(page)
        range_control.fill("970")
        assert period.input_value() == "all"
        assert page.locator("#pa-timeline-year-value").inner_text() == "970"
        assert "978" in matches.inner_text()
        assert timeline.locator(".pa-timeline-event[aria-pressed=true]").get_attribute("data-year") == "978"
        range_control.fill("1279")
        selected = timeline.locator(".pa-timeline-event[aria-pressed=true]")
        assert selected.get_attribute("data-year") == "1279"
        assert selected.evaluate("""el => {
            const a=el.getBoundingClientRect(), b=el.closest('#pa-timeline-rows').getBoundingClientRect();
            return a.top >= b.top-1 && a.bottom <= b.bottom+1;
        }""")
        page.locator('[data-pa-action="timeline-jump"]').click()
        assert selected.evaluate("(el) => document.activeElement === el")
        prev = detail.locator('.pa-timeline-neighbor[data-direction="prev"]')
        previous_id = prev.get_attribute("data-id")
        prev.click()
        assert detail.get_attribute("data-id") == previous_id
        assert detail.locator(".pa-timeline-neighbor[data-direction=next]").count() == 1
        assert timeline.locator(".pa-timeline-event[aria-pressed=true]").get_attribute("data-id") == previous_id
        detail.locator(".pa-timeline-neighbor[data-direction=next]").click()
        assert detail.get_attribute("data-id") == TIMELINE["events"][-1]["id"]
        assert_width(page)
        assert not errors
        if width in (390, 1280):
            timeline.screenshot(path=str(tmp_path / f"timeline-{width}-{lang}.png"))
        browser.close()
