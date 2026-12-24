"""Real static entry-point checks: volume-only loading, retries and final exam."""
import functools
import http.server
import json
import os
from pathlib import Path
import re
import subprocess
import threading
from urllib.parse import urlsplit

import pytest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DOCS = Path(os.environ.get("MENGXI_BROWSER_DOCS", ROOT / "docs"))
KEY = "mengxi-journey-" + json.loads((ROOT / "web/package.json").read_text())["version"]
VOLUME_URL = re.compile(r"/data/journey-questions-v\d+\.json(?:\?|$)")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@pytest.fixture(scope="module")
def site():
    server = http.server.ThreadingHTTPServer(
        ("127.0.0.1", 0), functools.partial(Quiet, directory=str(DOCS))
    )
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield f"http://127.0.0.1:{server.server_port}/"
    finally:
        server.shutdown()
        server.server_close()


@pytest.fixture(scope="module")
def browser():
    with sync_playwright() as p:
        options = {"headless": True, "args": ["--no-sandbox", "--disable-dev-shm-usage"]}
        if os.environ.get("CHROMIUM_PATH"):
            options["executable_path"] = os.environ["CHROMIUM_PATH"]
        browser = p.chromium.launch(**options)
        yield browser
        browser.close()


def collect(page):
    banks, errors = [], []
    page.on("request", lambda req: banks.append(Path(urlsplit(req.url).path).name)
            if "/data/journey-questions" in req.url else None)
    page.on("pageerror", lambda error: errors.append(str(error)))
    return banks, errors


def test_delayed_volume_survives_language_and_route_changes(site, browser):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    banks, errors = collect(page)
    held = []
    page.route(VOLUME_URL, lambda route: held.append(route))
    try:
        page.goto(site + "?lang=en")
        page.locator("#home-learn").click()
        page.locator(".reading-story").wait_for()
        page.locator("details.original summary").click()
        assert page.locator("details.original").get_attribute("open") is not None
        # Read without the question payload; only the answer stage waits.
        page.locator('[data-action="read"]').click()
        page.get_by_text("Preparing this volume’s questions…").wait_for()
        page.wait_for_timeout(100)
        assert len(held) == 1 and banks == ["journey-questions-v1.json"]
        progress = page.evaluate("(key)=>localStorage.getItem(key)", KEY)
        page.locator('[data-action="language"]').click()
        page.get_by_text("正在准备这一卷的题目…").wait_for()
        assert len(held) == 1 and len(banks) == 1
        page.locator('.global-nav [data-action="essays"]').click()
        page.locator("#ex-search").fill("MX309")
        page.locator('.ex-object[data-entry="MX309"]').wait_for()
        assert page.locator(".ex-object").count() == 1
        with page.expect_response(VOLUME_URL):
            held[0].continue_()
        page.wait_for_timeout(100)
        assert page.locator("#experience").is_visible()
        assert page.locator("#ex-search").input_value() == "MX309"
        assert page.locator(".ex-object").count() == 1
        page.locator('.global-nav [data-action="start"]').click()
        page.locator(".options button").first.wait_for()
        assert page.evaluate("(key)=>localStorage.getItem(key)", KEY) == progress
        assert banks == ["journey-questions-v1.json"]
        assert not errors
    finally:
        page.close()


def test_failed_or_partial_volume_has_local_retry_and_keeps_progress(site, browser):
    page = browser.new_page(viewport={"width": 390, "height": 844})
    banks, errors = collect(page)
    attempts = []

    def intercept(route):
        attempts.append(route.request.url)
        if len(attempts) == 1:
            route.fulfill(status=503, body="temporarily unavailable")
        elif len(attempts) == 2:
            route.fulfill(status=200, content_type="application/json", body="{}")
        else:
            route.continue_()

    page.route(VOLUME_URL, intercept)
    try:
        page.goto(site + "?view=learn&lang=en")
        page.locator(".reading-story").wait_for()
        page.locator('[data-action="read"]').click()
        page.locator(".question-load-error").wait_for()
        before = page.evaluate("(key)=>localStorage.getItem(key)", KEY)
        assert json.loads(before)["state"]["cursor"] == 1
        page.locator('[data-action="retry-questions"]').click()
        page.locator(".question-load-error").wait_for()
        assert len(attempts) == 2
        assert page.evaluate("(key)=>localStorage.getItem(key)", KEY) == before
        page.locator('[data-action="retry-questions"]').click()
        page.locator(".options button").first.wait_for()
        assert len(attempts) == 3
        assert page.evaluate("document.activeElement.id") == "lesson"
        assert page.evaluate("(key)=>localStorage.getItem(key)", KEY) == before
        assert banks == ["journey-questions-v1.json"] * 3 and not errors
    finally:
        page.close()


def final_prefix():
    """Create a genuine contiguous save externally, never fetching a bank in the test browser."""
    script = """
      import {readFileSync} from 'node:fs';
      import * as J from './web/src/journey/journey-core.mjs';
      import {GOALS} from './web/src/journey/campaign-labs.mjs';
      const read=n=>JSON.parse(readFileSync((['catalog','journey-questions'].includes(n)?'data/generated/':'docs/data/')+n+'.json','utf8'));
      const course=J.buildJourney(...['catalog','vernacular','english','journey-questions'].map(read));
      let state=J.createJourney();
      for(let i=0;i<3000;i++){
        const s=J.nextStep(state,course);
        if(s.kind==='quiz'&&s.mode==='final'){
          console.log(JSON.stringify({save:{started:true,state},entries:course.finalEntries.slice(0,8)}));break;
        }
        if(s.kind==='learn'||s.kind==='correction')state=J.markRead(state,course);
        else if(s.kind==='quiz')state=J.answerStep(state,course,J.getQuestion(s,course).answerId);
        else if(s.kind==='lab')state=J.completeLab(state,course,GOALS[s.labId].solution);
        else if(s.kind==='chapter')state=J.advanceChapter(state,course);
        else throw Error('No final exam reached');
      }
    """
    return json.loads(subprocess.check_output(
        ["node", "--input-type=module", "-e", script], cwd=ROOT, text=True))


def test_resume_final_exam_loads_the_eight_entry_volumes_not_the_last_chapter(site, browser):
    prefix = final_prefix()
    page = browser.new_page(viewport={"width": 1024, "height": 768})
    banks, errors = collect(page)
    try:
        page.goto(site)
        page.evaluate("([key,save])=>localStorage.setItem(key,JSON.stringify(save))", [KEY, prefix["save"]])
        page.goto(site + "?view=learn&lang=en")
        for volume, entry in enumerate(prefix["entries"], 1):
            option = page.locator(f'[data-choice="{entry}:0"]')
            option.wait_for()
            assert banks == [f"journey-questions-v{i}.json" for i in range(1, volume + 1)]
            needs_commit = option.get_attribute("data-action") == "pick-answer"
            option.click()
            if needs_commit:
                page.locator('[data-action="commit-answer"]').click()
        # Next round starts in volume one again: it must reuse the cache.
        page.locator(".options button").first.wait_for()
        assert len(banks) == 8
        assert not errors
    finally:
        page.close()
