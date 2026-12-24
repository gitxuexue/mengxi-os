"""Verify the tall dual-track timeline and permanent adjacent reading pane."""
from playwright.sync_api import sync_playwright
import pytest

from test_graph_timeline_browser import TIMELINE, base, launch, assert_width


@pytest.mark.parametrize("lang", ["zh", "en"])
@pytest.mark.parametrize("width", [320, 390, 768, 1280, 1920])
def test_dual_track_timeline(base, lang, width, tmp_path):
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
        sheet = timeline.locator(".pa-timeline-sheet")
        wide = detail.bounding_box()["x"] > sheet.bounding_box()["x"] + sheet.bounding_box()["width"] - 1
        if width >= 1280:
            assert wide
        if width <= 390:
            assert not wide
        assert rows.evaluate("el => el.clientHeight") >= (630 if wide else 520)
        assert timeline.locator(".pa-timeline-event").count() == 33
        assert rows.evaluate("el => el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY==='auto'")
        assert detail.evaluate("el => el.previousElementSibling.classList.contains('pa-timeline-sheet') && el.parentElement.classList.contains('pa-timeline-workspace')")
        assert detail.evaluate("el => getComputedStyle(el).overflowY==='visible' && el.scrollHeight<=el.clientHeight+1")
        if wide:
            assert abs(sheet.bounding_box()["y"] - detail.bounding_box()["y"]) <= 1
        else:
            assert detail.bounding_box()["y"] >= sheet.bounding_box()["y"] + sheet.bounding_box()["height"]
        assert len(timeline.locator(".pa-timeline-event:visible").all()) == 33
        matches = page.locator("#pa-timeline-match")
        range_control = page.locator("#pa-timeline-year")
        period = page.locator("#pa-timeline-period")
        # Shared-year records remain separate, accessible buttons.
        range_control.fill("1088")
        selected = timeline.locator('.pa-timeline-event[aria-pressed="true"]')
        # Slider location keeps the selected event near the middle of the
        # tall left pane, not hidden at its bottom beyond the page fold.
        assert selected.evaluate("el=>{const b=el.getBoundingClientRect(), r=el.closest('#pa-timeline-rows').getBoundingClientRect(); return Math.abs((b.top+b.bottom-r.top-r.bottom)/2)<=2}")
        same_year = page.locator('.pa-timeline-event[data-year="1088"]')
        assert same_year.count() == 2
        for button in same_year.all():
            event_id = button.get_attribute("data-id")
            event = next(x for x in TIMELINE["events"] if x["id"] == event_id)
            button.scroll_into_view_if_needed()
            before=button.bounding_box()
            button.click()
            assert detail.evaluate("el=>el.previousElementSibling.classList.contains('pa-timeline-sheet')")
            if wide:
                assert abs(button.bounding_box()["y"]-before["y"])<=2
            else:
                # A narrow-screen event opens the article in view, with a
                # direct route back to the selected row.
                assert detail.locator("h3").evaluate("el=>document.activeElement===el")
                assert detail.locator("h3").evaluate("el=>{const b=el.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight}")
                detail.locator(".pa-timeline-return").click()
                assert button.evaluate("el=>document.activeElement===el")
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
        page.locator('[data-pa-action="timeline-jump"]').click()
        assert selected.evaluate("(el) => document.activeElement === el")
        assert selected.evaluate("el=>{const b=el.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight}")
        assert detail.get_attribute("data-id") == selected.get_attribute("data-id")
        assert detail.locator(".pa-timeline-detail-year").inner_text() == "1279"
        prev = detail.locator('.pa-timeline-neighbor[data-direction="prev"]')
        previous_id = prev.get_attribute("data-id")
        prev.click()
        assert detail.get_attribute("data-id") == previous_id
        assert detail.locator(".pa-timeline-neighbor[data-direction=next]").count() == 1
        assert timeline.locator(".pa-timeline-event[aria-pressed=true]").get_attribute("data-id") == previous_id
        detail.locator(".pa-timeline-neighbor[data-direction=next]").click()
        assert detail.get_attribute("data-id") == TIMELINE["events"][-1]["id"]
        # Moving between different years does not move the right-hand article.
        # Wide screens keep the clicked card stationary; narrow screens
        # deliberately bring the selected article into view.
        range_control.fill("960")
        later=timeline.locator('.pa-timeline-event[data-year="1088"]').first
        later.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
        y=later.bounding_box()["y"]
        later.click()
        if wide:
            assert abs(later.bounding_box()["y"]-y)<=2
        else:
            assert detail.locator("h3").evaluate("el=>document.activeElement===el")
        assert detail.locator(".pa-timeline-detail-year").inner_text() == "1088"
        assert detail.evaluate("el=>el.previousElementSibling.classList.contains('pa-timeline-sheet')")
        assert_width(page)
        assert not errors
        if width in (390, 1280):
            timeline.screenshot(path=str(tmp_path / f"timeline-{width}-{lang}.png"))
        browser.close()
