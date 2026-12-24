"""The new museum, lifestyle and institutional exhibits work from the published static route."""
import re
from playwright.sync_api import sync_playwright, expect
import pytest
from test_graph_timeline_browser import base, launch, assert_width


@pytest.mark.parametrize("language", ["zh", "en"])
@pytest.mark.parametrize("width", [390, 1460])
def test_new_song_galleries(base, language, width, tmp_path):
    with sync_playwright() as p:
        browser = launch(p)
        page = browser.new_page(viewport={"width": width, "height": 900}, reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(base + f"?view=experience&lang={language}")
        detail = page.locator("#pa-kiln-detail")
        expect(detail).to_have_attribute("data-id", "ru")
        local_before = page.evaluate("JSON.stringify({...localStorage})")
        selectors = page.locator('#ex-ceramics [data-pa-action="gallery-kiln"]')
        assert selectors.count() == 6
        for name in ("guan", "ge", "jun", "ding", "jian", "ru"):
            choice = page.locator(f'#ex-ceramics [data-pa-action="gallery-kiln"][data-id="{name}"]')
            choice.click()
            expect(choice).to_have_attribute("aria-pressed", "true")
            expect(detail).to_have_attribute("data-id", name)
            expect(detail.locator(".pa-kiln-features dd")).to_have_count(3)
            expect(detail.locator("a.pa-source").first).to_have_attribute("href", re.compile("^https://"))
            if name in ("guan", "jun", "ding", "jian"):
                assert detail.locator("a.pa-source").count() == 2
            img = detail.locator("img")
            assert img.count() == 1
            img.scroll_into_view_if_needed()
            assert img.evaluate("i=>i.decode().then(()=>i.naturalWidth>0)")
            if name == "ge":
                assert "Yuan" in detail.locator("figcaption").inner_text() if language == "en" else "元代" in detail.locator("figcaption").inner_text()
                assert detail.locator('[data-pa-action="gallery-map"]').count() == 0
                assert detail.locator('[data-pa-action="gallery-museum"]').count() == 0
        museum_trigger = detail.locator('[data-pa-action="gallery-museum"]')
        museum_trigger.click()
        expect(page.locator("#pa-museum-modal")).to_be_visible()
        page.locator("#pa-museum-close").click()
        expect(museum_trigger).to_be_focused()
        detail.locator('[data-pa-action="gallery-map"]').click()
        expect(page.locator("#pa-map-place")).to_have_value("ru")
        assert_width(page)

        def choose(group, id):
            b = page.locator(f'[data-pa-action="gallery-choice"][data-group="{group}"][data-id="{id}"]')
            b.click()
            expect(b).to_have_attribute("aria-pressed", "true")
            region = page.locator("#pa-group-" + group)
            expect(region).to_have_attribute("data-id", id)
            assert region.locator("a.pa-source").count() == 1
            return region

        for group, count in (("arts", 4), ("tea-prep", 7), ("tea-pours", 7), ("foods", 12),
                             ("exams", 3), ("institutions", 7), ("career", 4)):
            assert page.locator(f'[data-pa-action="gallery-choice"][data-group="{group}"]').count() == count
        choose("arts", "incense")
        choose("tea-prep", "whisk")
        for i in range(1, 8):
            choose("tea-pours", "pour" + str(i))
        choose("foods", "crab-orange")
        choose("foods", "perilla")
        choose("exams", "palace")
        choose("institutions", "finance")
        choose("institutions", "revenue")
        career = choose("career", "yanzhou")
        assert career.locator('[data-ex-action="show-entry"]').first.get_attribute("data-id") == "MX019"
        assert page.evaluate("JSON.stringify({...localStorage})") == local_before
        assert_width(page)
        # Test real cross-route access after selection.
        career.locator('[data-ex-action="show-entry"][data-id="MX019"]').click()
        page.locator('.ex-object[data-entry="MX019"][open]').wait_for()
        assert "view=essays" in page.url
        assert page.locator("#ex-ceramics").count() == 0
        assert page.locator("#ex-lifestyle").count() == 0
        assert page.locator("#ex-governance").count() == 0
        assert_width(page)
        assert not errors, errors
        browser.close()



@pytest.mark.parametrize("language", ["zh", "en"])
def test_museum_workshop_link_opens_essay_workshop(base, language):
    with sync_playwright() as p:
        browser = launch(p)
        page = browser.new_page(viewport={"width": 1460, "height": 900}, reduced_motion="reduce")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(base + f"?view=experience&lang={language}")
        button = page.locator('[data-pa-action="museum-open"][data-id="met-40086"]')
        button.wait_for()
        before = page.evaluate("JSON.stringify({...localStorage})")
        button.click()
        page.locator('#pa-museum-modal [data-pa-action="museum-lab"][data-id="perspective"]').click()
        expect(page.locator("#pa-lab-select")).to_have_value("perspective")
        expect(page.locator('.labx[data-workshop-id="perspective"]')).to_be_visible()
        assert "view=essays" in page.url
        page.wait_for_timeout(150)
        assert page.locator("#ex-labs").bounding_box()["y"] < 200
        # Return through ordinary navigation; the previous workshop intent is consumed.
        page.locator('.global-nav [data-action="experience"]').click()
        page.locator("#pa-kiln-detail").wait_for()
        page.locator('.global-nav [data-action="essays"]').click()
        expect(page.locator("#pa-lab-select")).to_have_value("printing")
        assert page.evaluate("JSON.stringify({...localStorage})") == before
        assert not errors, errors
        browser.close()
