"""Browser acceptance: local-only quick quiz, timed and untimed, PNG and sources."""
import json
import struct

import pytest
from playwright.sync_api import sync_playwright
from test_graph_timeline_browser import ROOT, assert_width, base, launch
from test_theme_graphics_browser import POSTER_PROBE, assert_poster_paints

BANK = json.loads((ROOT/"docs/data/song-quick-quiz.json").read_text())["questions"]


def progress(page):
    return page.evaluate("Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith('mengxi-')))")

@pytest.mark.parametrize("language,width",[("zh",390),("en",1460)])
def test_quick_quiz_untimed_poster_reviews_and_route_reentry(base,language,width,tmp_path):
    with sync_playwright() as p:
        browser=launch(p)
        page=browser.new_page(viewport={"width":width,"height":900},accept_downloads=True,reduced_motion="reduce")
        page.add_init_script(POSTER_PROBE)
        errors=[]; requests=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("request",lambda r:requests.append(r.url))
        page.goto(base+f"?view=experience&lang={language}")
        quiz=page.locator("#ex-quick-quiz")
        quiz.locator('[data-sq-action="start"]').wait_for()
        assert page.locator('#pa-scroll-select option[value="ex-quick-quiz"]').count()==1
        assert not any(url.endswith("song-quick-quiz.json") for url in requests)
        before=progress(page)
        quiz.locator("[data-sq-timed]").uncheck()
        quiz.locator('[data-sq-action="start"]').click()
        quiz.locator("[data-sq-heading]").wait_for()
        assert quiz.locator("[data-sq-clock]").inner_text() in ("不限时","Untimed")
        seen=[]
        for _ in range(8):
            q=next(x for x in BANK if x["prompt"][language]==quiz.locator("[data-sq-heading]").inner_text())
            assert q["id"] not in seen
            seen.append(q["id"])
            next_button=quiz.locator('[data-sq-action="next"]')
            assert next_button.is_disabled()
            # Playwright's radio check exercises the actual accessible form.
            quiz.get_by_text(q["choices"][q["answer"]][language],exact=True).click()
            assert next_button.is_enabled()
            next_button.click()
            assert_width(page)
        assert len(seen)==8
        assert quiz.locator("#sq-result-title").is_visible()
        assert quiz.locator(".sq-score strong").inner_text().strip().replace(" ","")=="8/8"
        assert quiz.locator(".sq-metric b").all_inner_texts()==["2/2"]*4
        assert progress(page)==before
        assert len([u for u in requests if u.endswith("song-quick-quiz.json")])==1
        assert not any(u.endswith("journey-questions.json") for u in requests)
        quiz.locator(".sq-review summary").click()
        assert quiz.locator(".sq-review li").count()==8
        for source in quiz.locator(".sq-review li a").all():
            assert source.get_attribute("href").startswith("https://")
        # Trigger the local PNG and verify its actual binary header.
        with page.expect_download() as pending:
            quiz.locator('[data-sq-action="poster"]').click()
        download=pending.value
        assert download.suggested_filename=="dream-pool-song-quiz.png"
        file=tmp_path/"score.png"
        download.save_as(file)
        data=file.read_bytes()
        assert data[:8]==b'\x89PNG\r\n\x1a\n'
        assert struct.unpack(">II",data[16:24])==(1080,1440)
        assert len(data)>20_000
        assert_poster_paints(page,quiz=True)
        assert progress(page)==before
        # Re-entering the route returns to the clean intro, without scoring or storage.
        page.locator(".global-nav [data-action=essays]").click()
        assert page.locator("#ex-quick-quiz").count()==0
        page.locator(".global-nav [data-action=experience]").click()
        quiz.locator('[data-sq-action="start"]').wait_for()
        assert quiz.locator("#sq-result-title").count()==0
        assert not errors,errors
        browser.close()


def test_quick_quiz_timeout_and_retry(base):
    with sync_playwright() as p:
        browser=launch(p)
        page=browser.new_page(viewport={"width":1280,"height":900},reduced_motion="reduce",service_workers="block")
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        # First load rejects, second is allowed. The error must not poison cache.
        misses=[]
        def flaky(route):
            if not misses:
                misses.append(True)
                route.abort()
            else:
                route.continue_()
        page.route("**/data/song-quick-quiz.json",flaky)
        page.goto(base+"?view=experience&lang=zh")
        quiz=page.locator("#ex-quick-quiz")
        start=quiz.locator('[data-sq-action="start"]')
        start.click()
        quiz.locator("[role=alert]").wait_for()
        assert quiz.locator("[data-sq-timed]").is_checked()
        page.clock.install()
        start.click()
        quiz.locator("[data-sq-heading]").wait_for()
        quiz.locator(".sq-choice").first.click()
        page.clock.fast_forward(181000)
        quiz.locator("#sq-result-title").wait_for()
        assert "时间到" in quiz.locator(".sq-result .sq-kicker").inner_text()
        quiz.locator(".sq-review summary").click()
        assert len([x for x in quiz.locator(".sq-review-marker").all_inner_texts() if x=="未作答"])==7
        quiz.locator('[data-sq-action="retry"]').click()
        assert quiz.locator('[data-sq-action="start"]').is_visible()
        assert not errors,errors
        browser.close()
