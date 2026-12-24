"""Real keyboard and touch entrypoint, lazy metadata search and viewing-only routes."""
from playwright.sync_api import expect, sync_playwright
import pytest
from test_graph_timeline_browser import base, launch


@pytest.mark.parametrize("lang,width,height", [("zh",1366,768),("en",390,844)])
def test_command_palette_cross_gallery_without_learning_writes(base,lang,width,height):
    with sync_playwright() as pw:
        browser=launch(pw)
        page=browser.new_page(viewport={"width":width,"height":height})
        requests,errors=[],[]
        page.on("request",lambda req:requests.append(req.url))
        page.on("pageerror",lambda error:errors.append(str(error)))
        page.goto(base+f"?lang={lang}")
        trigger=page.locator('[data-action="global-search"]')
        expect(trigger).to_be_visible()
        assert not any("command-palette.css" in u or "/data/song-people.json" in u or "catalog-meta.json" in u for u in requests)
        marker=page.evaluate("""()=>{
          localStorage.setItem("mengxi-journey-search-sentinel","unchanged");
          return Object.fromEntries(Object.entries(localStorage).filter(([key])=>key.startsWith("mengxi-journey-")))
        }""")
        if lang=="zh":
            trigger.focus()
            page.keyboard.press("Control+k")
        else:
            trigger.click()
        dialog=page.locator("dialog.command-palette")
        box=dialog.get_by_role("combobox")
        expect(dialog).to_be_visible()
        expect(box).to_be_focused()
        box.fill("活字" if lang=="zh" else "movable type")
        entry=dialog.locator('[data-command-kind="entry"][data-command-id="MX309"]')
        chronicle=dialog.locator('[data-command-kind="chronicle"][data-command-id="shen-kuo-1096"]')
        workshop=dialog.locator('[data-command-kind="lab"][data-command-id="printing"]')
        expect(entry).to_be_visible(timeout=15000)
        expect(chronicle).to_be_visible()
        expect(workshop).to_be_visible()
        assert not any("/data/chronicles/" in u or "/data/original-v" in u or "/data/vernacular.json" in u or "/data/english.json" in u for u in requests)
        expected=page.locator('[aria-selected="true"]').first.get_attribute("id")
        page.keyboard.press("ArrowDown")
        assert box.get_attribute("aria-activedescendant")!=expected
        assert dialog.evaluate("n=>n.getBoundingClientRect().width<=innerWidth")
        page.keyboard.press("Escape")
        expect(dialog).to_have_count(0)
        expect(trigger).to_be_focused()

        trigger.click()
        box.fill("MX309")
        expect(entry).to_be_visible()
        entry.click()
        expect(dialog).to_have_count(0)
        expect(page.locator('.ex-object[data-entry="MX309"][open]')).to_be_visible(timeout=15000)
        assert page.evaluate("location.hash")== "#entry/MX309"

        trigger.click()
        box.fill("printing" if lang=="en" else "活字")
        expect(workshop).to_be_visible()
        workshop.click()
        expect(page.locator("#pa-lab-select")).to_have_value("printing",timeout=15000)

        trigger.click()
        box.fill("Su Shi" if lang=="en" else "苏轼")
        person=dialog.locator('[data-command-kind="person"][data-command-id="su_shi"]')
        expect(person).to_be_visible()
        person.click()
        expect(page.locator("#pa-person-select")).to_have_value("su_shi",timeout=15000)
        trigger.click()
        box.fill("met-39936")
        artifact=dialog.locator('[data-command-kind="artifact"][data-command-id="met-39936"]')
        expect(artifact).to_be_visible()
        artifact.click()
        expect(page.locator("#pa-museum-modal")).to_be_visible(timeout=15000)
        expect(page.locator("#pa-museum-title")).to_have_text("Finches and bamboo" if lang=="en" else "翠竹双雀图")
        page.locator("#pa-museum-close").click()

        trigger.click()
        box.fill("t08")
        event=dialog.locator('[data-command-kind="timeline"][data-command-id="t08"]')
        expect(event).to_be_visible()
        event.click()
        expect(page.locator('.pa-timeline-event[data-id="t08"]')).to_have_attribute("aria-pressed","true",timeout=15000)

        trigger.click()
        box.fill("shen-kuo-1096")
        expect(chronicle).to_be_visible()
        chronicle.click()
        expect(page.locator(".chr-reader-head h1")).to_be_visible(timeout=15000)
        assert page.evaluate("location.hash")=="#/chronicles/shen-kuo-1096"
        assert page.locator('.chr-quote-panel button,.chr-prose a').count()==0
        assert page.evaluate("""()=>Object.fromEntries(Object.entries(localStorage).filter(([key])=>key.startsWith("mengxi-journey-")))""")==marker
        assert not errors,errors
        browser.close()
