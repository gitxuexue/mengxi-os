"""Real routes request only the selected language and required original-text volume."""
import json
import re
from pathlib import Path
from urllib.parse import urlsplit
import pytest
from playwright.sync_api import expect, sync_playwright
from test_graph_timeline_browser import base, launch

ROOT = Path(__file__).resolve().parents[1]
META = json.loads((ROOT/"docs/data/catalog-meta.json").read_text())
ORIGINAL = {e["id"]:e["text"] for e in json.loads((ROOT/"data/generated/catalog.json").read_text())["entries"]}
VOLUMES = {e["id"]:e["originalVolume"] for e in META["entries"]}

@pytest.mark.parametrize("language",("zh","en"))
def test_learning_source_expands_one_volume_and_toggle_only_fetches_missing_language(base,language):
    with sync_playwright() as pw:
        browser=launch(pw)
        page=browser.new_page(viewport={"width":390,"height":844})
        requests=[]; errors=[]
        page.on("request",lambda r:requests.append(urlsplit(r.url).path.rsplit("/",1)[-1]))
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(base+f"?lang={language}&view=learn")
        page.locator(".reading-story").wait_for()
        source=page.locator("details.original")
        source.wait_for()
        other="english.json" if language=="zh" else "vernacular.json"
        other_volume=other.replace(".json","-v1.json")
        assert other not in requests and other_volume not in requests
        assert not any(x.startswith("original-v") for x in requests)
        assert "catalog.json" not in requests
        assert ("locale-en.json" in requests)==(language=="en")
        source.locator("summary").click()
        slot=source.locator("[data-original]")
        eid=slot.get_attribute("data-original")
        expect(slot).to_have_text(ORIGINAL[eid])
        assert [x for x in requests if x.startswith("original-v")] == [f"original-v{VOLUMES[eid]}.json"]
        source.locator("summary").click()
        source.locator("summary").click()
        expect(slot).to_have_text(ORIGINAL[eid])
        assert requests.count(f"original-v{VOLUMES[eid]}.json")==1
        page.locator('[data-action="language"]').click()
        expect(page.locator("html")).to_have_attribute("lang","en" if language=="zh" else "zh-Hans")
        next_account=json.loads((ROOT/"docs/data"/other).read_text())[eid]["text"]
        expect(page.locator(".reading-story p")).to_have_text(next_account)
        assert requests.count(other_volume)==1 and other not in requests
        assert requests.count("catalog-learn.json")==1
        assert "catalog-meta.json" not in requests
        assert requests.count(f"original-v{VOLUMES[eid]}.json")==1
        assert not errors
        browser.close()

def test_archive_search_keeps_full_classical_coverage_without_initial_originals(base):
    with sync_playwright() as pw:
        browser=launch(pw)
        page=browser.new_page(viewport={"width":1366,"height":768})
        requests=[]
        page.on("request",lambda r:requests.append(urlsplit(r.url).path.rsplit("/",1)[-1]))
        page.goto(base+"?view=essays&lang=zh")
        archive=page.locator("#ex-search")
        archive.wait_for()
        assert not any(x.startswith("original-v") for x in requests)
        archive.fill("MX309")
        card=page.locator('.ex-object[data-entry="MX309"]')
        expect(card).to_have_count(1)
        card.locator("summary").first.click()
        assert not any(x.startswith("original-v") for x in requests)
        card.locator(".ex-original summary").click()
        expect(card.locator("[data-original]")).to_have_text(ORIGINAL["MX309"])
        assert [x for x in requests if x.startswith("original-v")] == [f'original-v{VOLUMES["MX309"]}.json']
        # Query for a phrase only in an original source, not in selected-language
        # reading or the two compact titles. The archive must eventually find it.
        metadata=next(e for e in META["entries"] if e["id"]=="MX440")
        readable=json.loads((ROOT/"docs/data/vernacular.json").read_text())["MX440"]["text"]
        candidates=re.findall(r"[\u3400-\u9fff]{8,}",ORIGINAL["MX440"])
        phrase=next(x[:8] for x in candidates if x[:8] not in readable
                    and x[:8] not in metadata["title"] and x[:8] not in metadata["title_en"])
        archive.fill(phrase)
        expect(page.locator('.ex-object[data-entry="MX440"]')).to_have_count(1,timeout=15000)
        assert sorted(set(x for x in requests if x.startswith("original-v"))) == [f"original-v{i}.json" for i in range(1,9)]
        assert all(requests.count(f"original-v{i}.json")==1 for i in range(1,9))
        assert "english.json" not in requests and "locale-en.json" not in requests
        assert not page.evaluate("Object.keys(localStorage).some(k=>k.startsWith('mengxi-journey-'))")
        browser.close()
