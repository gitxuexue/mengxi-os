"""Published portraits light only their own graph nodes and bind genuine events."""
import json
from pathlib import Path

import pytest
from playwright.sync_api import expect, sync_playwright
from test_graph_timeline_browser import base, launch, assert_width

ROOT = Path(__file__).resolve().parents[1]


@pytest.mark.parametrize("lang,width", [("zh", 1460), ("en", 390)])
def test_chronicle_graph_links_and_context_back(base, lang, width):
    data = json.loads((ROOT / "docs/data/chronicles-by-figure.json").read_text())
    index = json.loads((ROOT / "docs/data/chronicles-index.json").read_text())["articles"]
    with sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport={"width": width, "height": 900}, reduced_motion="reduce")
        page.goto(base + f"?view=experience&lang={lang}")
        graph = page.locator("#pa-people-graph")
        graph.locator(".pa-force-node").first.wait_for()
        expect(graph.locator(".pa-force-node")).to_have_count(133)
        expect(graph.locator(".pa-edge-hit")).to_have_count(109)
        rings = graph.locator(".pa-chronicle-ring")
        assert set(rings.evaluate_all("nodes=>nodes.map(n=>n.parentElement.dataset.id)")) == set(data)
        assert rings.first.evaluate("node=>getComputedStyle(node).pointerEvents") == "none"
        assert rings.first.evaluate("node=>getComputedStyle(node).stroke") == "rgb(200, 40, 30)"

        person = "zhang_dun"
        page.locator("#pa-person-select").select_option(person)
        expect(graph.locator(".pa-person-node.selected")).to_have_attribute("data-id", person)
        slug = data[person][0]
        link = page.locator(f'#pa-person-detail [data-ex-action="show-chronicle"][data-id="{slug}"]')
        expect(link).to_be_visible()
        original = graph.locator("#pa-graph-content").get_attribute("transform")
        link.scroll_into_view_if_needed()
        link.click()
        page.wait_for_url(f"**/*{slug}*")
        page.go_back()
        expect(link).to_be_focused(timeout=15000)
        expect(graph.locator(".pa-person-node.selected")).to_have_attribute("data-id", person)
        expect(graph.locator("#pa-graph-content")).to_have_attribute("transform", original)

        # 1084's actual event is the presentation of Zizhi Tongjian, not the
        # Wang Anshi/Su Shi meeting discussed as context in the chronicle.
        page.locator('.pa-timeline-event[data-id="t10"]').click()
        expect(page.locator("#pa-timeline-detail")).to_have_attribute("data-id", "t10")
        title = page.locator("#pa-timeline-detail-title").inner_text()
        assert ("资治通鉴" if lang == "zh" else "Comprehensive Mirror") in title
        linked = {a["slug"] for a in index if "t10" in a.get("timeline_event_ids", []) or a.get("year_anchor") == 1084}
        assert linked
        cards = page.locator('#pa-timeline-detail [data-ex-action="show-chronicle"]')
        assert set(cards.evaluate_all("nodes=>nodes.map(n=>n.dataset.id)")) == linked
        card = cards.first
        card_slug = card.get_attribute("data-id")
        card.click()
        page.wait_for_url(f"**/*{card_slug}*")
        page.go_back()
        expect(card).to_be_focused(timeout=15000)
        expect(page.locator("#pa-timeline-detail")).to_have_attribute("data-id", "t10")
        assert_width(page)
        browser.close()


def test_chronicle_deep_targets(base):
    with sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport={"width":1366,"height":900}, reduced_motion="reduce")
        page.goto(base + "?view=experience&person=wang")
        expect(page.locator(".pa-person-node.selected")).to_have_attribute("data-id","wang")
        expect(page.locator(".pa-force-node.selected")).to_be_focused()
        expect(page.locator(".pa-force-node.selected")).to_be_in_viewport()
        expect(page.locator("#pa-person-detail .pa-chronicle-card")).to_be_visible()
        assert page.locator("#pa-graph-content").get_attribute("transform").endswith("scale(2.1)")
        for token in ("t10", "1084"):
            page.goto(base + "?view=experience&timeline=" + token)
            expect(page.locator("#pa-timeline-detail")).to_have_attribute("data-id","t10")
            expect(page.locator(".pa-timeline-event[aria-pressed=true]")).to_be_focused()
            expect(page.locator(".pa-timeline-event[aria-pressed=true]")).to_be_in_viewport()
            expect(page.locator("#pa-timeline-year")).to_have_value("1084")
            assert "资治通鉴" in page.locator("#pa-timeline-detail-title").inner_text()
        browser.close()


def test_article_annotation_targets_real_graph_and_timeline(base):
    with sync_playwright() as pw:
        browser = launch(pw)
        page = browser.new_page(viewport={"width": 1366, "height": 900}, reduced_motion="reduce")
        page.goto(base + "#/chronicles/wang-anshi-zhongshan")
        disclosure = page.locator(".chr-all-notes summary")
        disclosure.click()
        timeline = page.locator('.chr-all-notes [data-chr-destination="timeline"][data-chr-target="t10"]')
        expect(timeline).to_be_visible(timeout=15000)
        timeline.click()
        expect(page.locator("#pa-timeline-detail")).to_have_attribute("data-id", "t10")
        expect(page.locator("#pa-timeline-year")).to_have_value("1084")
        assert "资治通鉴" in page.locator("#pa-timeline-detail-title").inner_text()
        page.go_back()
        expect(page.locator(".chr-all-notes")).to_have_attribute("open","")
        expect(timeline).to_be_focused()
        person = page.locator('.chr-all-notes [data-chr-destination="person"]').first
        expect(person).to_be_visible()
        target = person.get_attribute("data-chr-target")
        person.click()
        expect(page.locator(".pa-person-node.selected")).to_have_attribute("data-id", target)
        expect(page.locator(".pa-force-node.selected")).to_be_focused()
        assert_width(page)
        browser.close()
