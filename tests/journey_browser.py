"""Real Chromium acceptance of the single guided journey and responsive layout."""
from ci_profiles import widths
import json, os, pathlib
from playwright.sync_api import sync_playwright, expect
from browser_source import route_canonical_test_helpers

SAVE_KEY = "mengxi-journey-" + json.loads((pathlib.Path(__file__).resolve().parents[1]/"web/package.json").read_text())["version"]
BASE = os.getenv("BASE_URL", "http://127.0.0.1:8765/")
OUT = pathlib.Path(os.getenv("ARTIFACT_DIR", "/tmp/dreampool-smoke"))
OUT.mkdir(parents=True, exist_ok=True)
errors = []
layout_widths = widths((320, 390, 768, 1024, 1460, 1920), (390,1460))
with sync_playwright() as p:
    cfg = {"headless": True, "args": ["--no-sandbox"]}
    if os.getenv("CHROMIUM_PATH"):
        cfg["executable_path"] = os.environ["CHROMIUM_PATH"]
    elif pathlib.Path("/usr/lib/chromium/chromium").exists():
        cfg["executable_path"] = "/usr/bin/chromium"
    browser = p.chromium.launch(**cfg)
    for width in layout_widths:
        for lang in ("zh", "en"):
            page = browser.new_page(viewport={"width": width, "height": 900})
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(BASE + "?lang=" + lang)
            page.locator('#home-learn').wait_for()
            assert page.locator('#home-learn').count() == 1 and page.locator('#home-explore').count() == 1
            assert page.locator(".hero .lead").evaluate("(el)=>el.getBoundingClientRect().width") >= min(width - 50, 300)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            if width in (390, 1460):
                page.screenshot(path=str(OUT / f"home-{width}-{lang}.png"), full_page=True)
            page.locator('#home-learn').click()
            page.locator(".reading-story").wait_for()
            assert page.locator("details.original").count() == 1
            assert page.locator("details.original").get_attribute("open") is None
            assert page.locator(".reading-story").evaluate("(el)=>el.getBoundingClientRect().width") >= min(width - 40, 320)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            assert page.locator(".chapter-list li").count() == 8
            assert page.locator(".chapter-list button,.chapter-list a").count() == 0
            if width in (390, 1460):
                page.screenshot(path=str(OUT / f"lesson-{width}-{lang}.png"), full_page=True)
            # One language toggle leaves the same entry active and preserves save.
            old = page.locator(".original summary").inner_text().split("·")[-1].strip()
            page.locator('[data-action=language]').click()
            expect(page.locator(".original summary")).to_have_text(("Original Chinese" if lang=="zh" else "古文原典")+" · "+old)
            assert page.locator(".original summary").inner_text().split("·")[-1].strip() == old
            assert page.locator("html").get_attribute("lang") == ("en" if lang == "zh" else "zh-Hans")
            page.reload()
            page.locator(".reading-story").wait_for()
            assert page.locator(".original summary").inner_text().endswith(old)
            state = page.evaluate("(key)=>localStorage.getItem(key)",SAVE_KEY)
            page.locator('.global-nav [data-action=home]').click()
            page.locator('#home-essays').click()
            assert page.locator('#experience').is_visible() and not page.locator('#journey').is_visible()
            # A cold gallery is now a deferred route chunk. Require the entire
            # original feature set once the gallery has actually hydrated.
            expect(page.locator('.ex-theme')).to_have_count(8)
            expect(page.locator('.ex-topic-card')).to_have_count(24)
            assert page.locator('#ex-count').inner_text().count('619')>=1
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            page.locator('#ex-highlights').scroll_into_view_if_needed()
            page.wait_for_function("Array.from(document.querySelectorAll('.ex-highlight-figure img')).every(x=>x.complete&&x.naturalWidth>0)")
            if width in (390,1460):
                page.screenshot(path=str(OUT / f"experience-{width}-{lang}.png"))
            page.locator('.ex-art-button').first.click()
            assert page.locator('#ex-art-dialog').get_attribute('open') is not None
            first=page.locator('#ex-art-image').get_attribute('src')
            page.keyboard.press('ArrowRight')
            assert page.locator('#ex-art-image').get_attribute('src')!=first
            page.keyboard.press('Escape')
            assert page.locator('#ex-art-dialog').get_attribute('open') is None
            page.locator(".global-nav [data-action=experience]").click()
            page.locator(".ex-museum-card").first.wait_for()
            assert page.locator('.ex-museum-card').count()>=24
            page.locator('#ex-museum').scroll_into_view_if_needed()
            page.locator('.ex-museum-card img').evaluate_all("imgs=>Promise.all(imgs.map(img=>{img.loading='eager';return img.decode()}))")
            page.locator('.ex-museum-card .ex-art-button').first.click()
            page.locator('#pa-museum-modal[open]').wait_for()
            assert page.locator('#pa-museum-modal img').first.evaluate('(img)=>img.naturalWidth>0')
            page.keyboard.press('Escape')
            page.locator('.global-nav [data-action=essays]').click()
            page.locator('#ex-search').fill('MX309')
            assert page.locator('.ex-object').count()==1
            page.locator('.ex-object > summary').click()
            assert page.locator('.ex-object[open] .ex-story').is_visible()
            assert page.locator('.ex-original').get_attribute('open') is None
            old_story=page.locator('.ex-object[open] .ex-story').inner_text()
            page.locator('[data-action=language]').click()
            expect(page.locator('.ex-object[open] .ex-story')).not_to_have_text(old_story)
            assert page.locator('#ex-search').input_value()=='MX309'
            assert page.locator('.ex-object[open]').count()==1
            assert page.evaluate("(key)=>localStorage.getItem(key)",SAVE_KEY)==state
            page.locator('.global-nav [data-action=home]').click()
            assert page.locator('#home-learn').is_visible() and page.locator('#home-explore').is_visible()
            page.locator('#home-learn').click()
            assert page.locator('.original summary').inner_text().endswith(old)
            assert page.evaluate("(key)=>localStorage.getItem(key)",SAVE_KEY)==state
            page.close()

    gallery=browser.new_page(viewport={"width":1460,"height":900})
    gallery.on("pageerror",lambda e:errors.append(str(e)))
    gallery.goto(BASE+"?view=essays&lang=en")
    gallery.locator('.ex-object').first.wait_for()
    observed=[]
    for n in range(1,36):
        if n>1:
            gallery.locator('#ex-page').fill(str(n))
            gallery.locator('[data-ex-action=jump]').click()
        observed += gallery.locator('.ex-object').evaluate_all("(els)=>els.map(e=>e.dataset.entry)")
    assert len(observed)==len(set(observed))==619
    gallery.locator('[data-ex-action=clear]').click()
    for item in gallery.locator('#ex-region option').evaluate_all("(els)=>els.filter(e=>e.value).map(e=>e.value)"):
        gallery.locator('#ex-region').select_option(item)
        assert gallery.locator('.ex-object').count()>0
    gallery.locator('[data-ex-action=clear]').click()
    for item in gallery.locator('#ex-topic option').evaluate_all("(els)=>els.filter(e=>e.value).map(e=>e.value)"):
        gallery.locator('#ex-topic').select_option(item)
        assert gallery.locator('.ex-object').count()>0
    gallery.goto(BASE+"?lang=en#entry/MX619")
    gallery.locator('.ex-object[data-entry=MX619][open]').wait_for()
    assert gallery.locator('.ex-object').count()==1
    gallery.close()

    d = browser.new_page(viewport={"width":1460,"height":900}, accept_downloads=True)
    route_canonical_test_helpers(d)
    d.on("pageerror", lambda e: errors.append(str(e)))
    d.goto(BASE+"?lang=zh")
    d.locator('#home-learn').click()
    # Expose course/state in test context only, never in production UI.
    d.evaluate("""async () => {
      window.TestJ = await import('./__test_source__/journey/journey-core.mjs');
      window.TestLab = await import('./__test_source__/journey/campaign-labs.mjs');
      const loader=await import('./__test_source__/journey/corpus.mjs'), read=n=>fetch('./data/'+n+'.json').then(r=>r.json());
      const data=await Promise.all([loader.loadCatalog(),read('vernacular'),read('english'),
        fetch('./__test_source__/journey-questions.json').then(r=>r.json())]);
      window.TestCourse=TestJ.buildJourney(...data);
    }""")
    q = """() => {const s=JSON.parse(localStorage.getItem(TestJ.STORAGE_KEY)).state;
       const n=TestJ.nextStep(s,TestCourse);
       return TestJ.getQuestion(n,TestCourse,'zh');}"""
    d.locator('[data-action=read]').click()
    question = d.evaluate(q)
    wrong = next(x["id"] for x in question["options"] if x["id"]!=question["answerId"])
    d.locator(f'[data-choice="{wrong}"]').click()
    if d.locator('[data-action=commit-answer]').count(): d.locator('[data-action=commit-answer]').click()
    assert d.locator('.feedback.incorrect').count()==1
    d.screenshot(path=str(OUT/"correction.png"),full_page=True)
    correction_state=d.evaluate("(key)=>localStorage.getItem(key)",SAVE_KEY)
    d.locator('.global-nav [data-action=essays]').click()
    d.locator('#ex-search').fill('MX309')
    assert d.locator('.ex-object').count()==1
    d.locator('.global-nav [data-action=start]').click()
    expect(d.locator('.feedback.incorrect')).to_have_count(1)
    assert d.evaluate("(key)=>localStorage.getItem(key)",SAVE_KEY)==correction_state
    d.locator('[data-action=read]').click()
    # Traverse first actual lesson with an injected mistake and retry.
    for _ in range(70):
        step=d.evaluate("()=>TestJ.nextStep(JSON.parse(localStorage.getItem(TestJ.STORAGE_KEY)).state,TestCourse)")
        if step["kind"]=="chapter":
            d.locator('[data-action=advance]').click()
            break
        if step["kind"] in ("learn","correction"):
            d.locator('[data-action=read]').click()
        elif step["kind"]=="quiz":
            answer=d.evaluate(q)["answerId"]
            d.locator(f'[data-choice="{answer}"]').click()
            if d.locator('[data-action=commit-answer]').count(): d.locator('[data-action=commit-answer]').click()
        elif step["kind"]=="lab":
            assert d.locator("#lab-submit").is_disabled()
            for k,v in d.evaluate("(id)=>TestLab.GOALS[id].solution",step["labId"]).items():
                d.locator(f'input[type=number][data-param="{k}"]').fill(str(v))
            assert d.locator("#lab-submit").is_enabled()
            d.locator("#lab-submit").click()
    else: raise AssertionError("No lesson checkpoint")
    d.locator("#journal summary").click()
    with d.expect_download() as download:
        d.locator('[data-action=export]').click()
    downloaded=OUT/"journey-save.json"
    download.value.save_as(downloaded)
    assert json.loads(downloaded.read_text())["format"]==SAVE_KEY
    d.locator("#import-file").set_input_files(downloaded)
    d.get_by_text("存档载入成功。").wait_for()
    # Fast-forward using the same domain transitions to first actual workshop.
    d.evaluate("""() => {const J=TestJ,C=TestCourse;let s=J.createJourney(),n;
      while((n=J.nextStep(s,C)).kind!=='lab'){
        if(n.kind==='learn'||n.kind==='correction')s=J.markRead(s,C);
        else if(n.kind==='quiz')s=J.answerStep(s,C,J.getQuestion(n,C,'zh').answerId);
        else if(n.kind==='chapter')s=J.advanceChapter(s,C);else throw Error('No lab');
      }
      localStorage.setItem(J.STORAGE_KEY,JSON.stringify({started:true,state:s}));
      }""")
    d.reload()
    d.locator("#lab-submit").wait_for()
    assert d.locator("#lab-submit").is_disabled()
    # Load test helper again after reload; solve actual controls.
    solution=d.evaluate("""async () => {const {GOALS}=await import('./__test_source__/journey/campaign-labs.mjs');
       const id=document.querySelector('.lesson-meta span:last-child').innerText; return GOALS[id].solution}""")
    for k,v in solution.items():
        d.locator(f'input[type=number][data-param="{k}"]').fill(str(v))
    assert d.locator("#lab-submit").is_enabled()
    d.screenshot(path=str(OUT/"workshop.png"),full_page=True)
    d.locator("#lab-submit").click()
    assert d.locator("#lab-submit").count()==0 or d.locator("#lab-submit").is_disabled()
    d.goto(BASE+"campaign.html?lang=en")
    d.locator(".lesson-card").wait_for()
    assert "campaign.html" not in d.url
    assert d.locator("html").get_attribute("lang")=="en"
    # Reconstruct a genuine near-complete save via the production state machine
    # and exercise the final assessment and conclusion in the actual UI.
    d.evaluate("""async () => {const J=await import('./__test_source__/journey/journey-core.mjs'),L=await import('./__test_source__/journey/campaign-labs.mjs');
      const loader=await import('./__test_source__/journey/corpus.mjs'), read=n=>fetch('./data/'+n+'.json').then(r=>r.json());
      const data=await Promise.all([loader.loadCatalog(),read('vernacular'),read('english'),
        fetch('./__test_source__/journey-questions.json').then(r=>r.json())]);
      const C=J.buildJourney(...data);let s=J.createJourney(),n;
      while((n=J.nextStep(s,C)).kind!=='complete'){
        if(n.kind==='chapter'&&n.boundary==='final')break;
        if(n.kind==='learn'||n.kind==='correction')s=J.markRead(s,C);
        else if(n.kind==='quiz')s=J.answerStep(s,C,J.getQuestion(n,C,'zh').answerId);
        else if(n.kind==='chapter')s=J.advanceChapter(s,C);
        else if(n.kind==='lab')s=J.completeLab(s,C,L.GOALS[n.labId].solution);
        else throw Error('Unexpected step');
      }
      localStorage.setItem(J.STORAGE_KEY,JSON.stringify({started:true,state:s}));
      }""")
    d.reload()
    d.get_by_text("Eight chapters. One completed scroll.").wait_for()
    assert d.locator(".review-grid").last.inner_text().find("80/80")>=0
    d.locator('[data-action=advance]').click()
    d.get_by_text("DreamPool · The completed scroll").wait_for()
    assert d.locator(".lesson-card").inner_text().find("619/619")>=0
    d.screenshot(path=str(OUT/"complete.png"),full_page=True)
    assert not errors, errors
    browser.close()
print(f"{len(layout_widths)*2} bilingual responsive layouts across independent learning, Song China and essay modes; browsing, return, exact learning resume, correction, save, workshop and completion passed")
