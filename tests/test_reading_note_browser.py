"""Real browser acceptance of optional historical context in both reading paths."""
import functools
import http.server
from browser_source import route_canonical_test_helpers
import json
import os
from pathlib import Path
import threading

ROOT = Path(__file__).resolve().parents[1]
SAVE_KEY = "mengxi-journey-" + json.loads((ROOT/"web/package.json").read_text())["version"]


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def test_optional_notes_do_not_change_learning():
    from playwright.sync_api import sync_playwright

    readings = {
        "zh": json.loads((ROOT / "docs/data/vernacular.json").read_text()),
        "en": json.loads((ROOT / "docs/data/english.json").read_text()),
    }
    notes = {eid for eid, row in readings["zh"].items() if row.get("modernNote")}
    assert notes
    server = http.server.ThreadingHTTPServer(
        ("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "docs"))
    )
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}/"
    try:
        with sync_playwright() as p:
            cfg = {"headless": True, "args": ["--no-sandbox"]}
            if os.environ.get("CHROMIUM_PATH"):
                cfg["executable_path"] = os.environ["CHROMIUM_PATH"]
            elif Path("/usr/bin/chromium").exists():
                cfg["executable_path"] = "/usr/bin/chromium"
            browser = p.chromium.launch(**cfg)
            for language in ("zh", "en"):
                page = browser.new_page(viewport={"width": 390, "height": 844})
                route_canonical_test_helpers(page)
                errors = []
                page.on("pageerror", lambda err: errors.append(str(err)))
                page.goto(base + "?lang=" + language)
                page.locator("#home-learn").wait_for()
                # Generate a valid contiguous learning prefix using the real engine,
                # stopping just before the first available note in the actual corpus.
                eid = page.evaluate("""async () => {
                  const J = await import('./__test_source__/journey/journey-core.mjs');
                  const {GOALS} = await import('./__test_source__/journey/campaign-labs.mjs');
                  const loader = await import('./__test_source__/journey/corpus.mjs');
                  const read = name=>fetch('./data/'+name+'.json').then(r=>r.json());
                  const [catalog, zh, en, bank] = await Promise.all([
                    loader.loadCatalog(), read('vernacular'), read('english'),
                    fetch('./__test_source__/journey-questions.json').then(r=>r.json())
                  ]);
                  const course=J.buildJourney(catalog,zh,en,bank);
                  let s=J.createJourney();
                  for(let i=0;i<3000;i++){
                    const step=J.nextStep(s,course);
                    if(step.kind==='learn' && zh[step.entryId].modernNote){
                      localStorage.setItem(J.STORAGE_KEY,JSON.stringify({started:true,state:s}));
                      return step.entryId;
                    }
                    if(step.kind==='learn')s=J.markRead(s,course);
                    else if(step.kind==='quiz')s=J.answerStep(s,course,J.getQuestion(step,course,'zh').answerId);
                    else if(step.kind==='lab')s=J.completeLab(s,course,GOALS[step.labId].solution);
                    else if(step.kind==='chapter')s=J.advanceChapter(s,course);
                    else throw Error('No optional note reached');
                  }
                  throw Error('No optional note reached in course');
                }""")
                assert eid in notes
                entry = readings[language][eid]
                page.goto(base + "?view=learn&lang=" + language)
                page.locator(".reading-story").wait_for()
                assert page.locator(".reading-story").inner_text() == entry["text"]
                note = page.locator(".lesson-card details.reading-note")
                assert note.count() == 1 and note.get_attribute("open") is None
                assert note.locator("p").is_hidden()
                state = page.evaluate("(key)=>localStorage.getItem(key)", SAVE_KEY)
                note.locator("summary").click()
                assert note.locator("p").is_visible()
                assert note.locator("p").inner_text() == entry["modernNote"]
                assert page.evaluate("(key)=>localStorage.getItem(key)", SAVE_KEY) == state
                page.reload()
                note.locator("summary").wait_for()
                assert note.get_attribute("open") is None
                page.goto(base + "?lang=" + language + "#entry/" + eid)
                card = page.locator(f'.ex-object[open][data-entry="{eid}"]')
                card.wait_for()
                assert card.locator(".ex-story").inner_text() == entry["text"]
                note = card.locator("details.reading-note")
                assert note.get_attribute("open") is None and note.locator("p").is_hidden()
                note.locator("summary").click()
                assert note.locator("p").inner_text() == entry["modernNote"]
                assert page.evaluate("(key)=>localStorage.getItem(key)", SAVE_KEY) == state
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                assert not errors, (language, errors)
                page.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
