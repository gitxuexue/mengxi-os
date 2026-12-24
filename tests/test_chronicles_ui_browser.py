"""End-to-end publication UI, free exploration and real quotation PNG export."""
from io import BytesIO
from pathlib import Path
import json
from PIL import Image
import pytest
from playwright.sync_api import expect, sync_playwright
from test_graph_timeline_browser import base, launch, assert_width

ROOT=Path(__file__).resolve().parents[1]

@pytest.mark.parametrize("lang,width,height", [("zh",1366,768),("en",390,844)])
def test_chronicles_publication_reader_and_export(base, lang,width,height):
    articles=json.loads((ROOT/"docs/data/chronicles-index.json").read_text())["articles"]
    with sync_playwright() as pw:
        browser=launch(pw)
        context=browser.new_context(viewport={"width":width,"height":height},accept_downloads=True)
        page=context.new_page()
        context.grant_permissions(["clipboard-read","clipboard-write"])
        requests,errors=[],[]
        page.on("request",lambda req: requests.append(req.url))
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.goto(base+f"?lang={lang}")
        page.locator("#home-chronicles").wait_for()
        marker=page.evaluate("""() => {
            localStorage.setItem("mengxi-journey-chronicles-test","unchanged");
            return Object.fromEntries(Object.entries(localStorage).filter(([key])=>key.startsWith("mengxi-journey-")))
        }""")
        # The preview is below the home destination cards, no article bodies are eagerly loaded.
        assert not any("/data/chronicles/" in u for u in requests)
        page.locator("#home-latest").scroll_into_view_if_needed()
        expect(page.locator(".chr-pinned-home")).to_have_attribute("data-chr-nav","shen-kuo-1096")
        latest=sorted(articles,key=lambda a:(a["published_at"],a["order"]),reverse=True)[:3]
        expect(page.locator(".chr-latest-grid .chr-card")).to_have_count(3)
        assert page.locator(".chr-latest-grid [data-chr-nav]").evaluate_all("ns=>ns.map(n=>n.dataset.chrNav)")==[a["slug"] for a in latest]
        page.locator("#home-chronicles").click()
        page.locator(".chr-cover").wait_for()
        expect(page.locator("#chronicles .chr-card")).to_have_count(len(articles))
        expect(page.locator(".chr-cover-art img")).to_be_visible()
        expect(page.locator(".chr-cover [data-chr-nav]")).to_have_attribute("data-chr-nav", "shen-kuo-1096")
        page.locator("[data-series='朝堂奇人']").click()
        expect(page.locator("#chronicles .chr-card")).to_have_count(sum(a["series"]=="朝堂奇人" for a in articles))
        expect(page.locator(".chr-cover [data-chr-nav]")).to_have_attribute("data-chr-nav","shen-kuo-1096")
        page.locator("[data-series='all']").click()
        page.locator("[data-chr-sort]").select_option("lifespan")
        expect(page.locator("[data-chr-sort]")).to_have_value("lifespan")
        page.locator("[data-chr-action='rss']").click()
        assert page.evaluate("navigator.clipboard.readText()").endswith("/rss.xml")
        assert not any("/data/chronicles/" in u for u in requests)
        assert_width(page)
        page.locator("#chronicles .chr-card [data-chr-nav='shen-kuo-1096']").click()
        page.locator(".chr-reader-head").wait_for()
        expect(page.locator(".chr-prose p").first).to_be_visible()
        assert page.locator(".chr-prose p").count()>10
        assert not page.locator(".chr-language-note").count()
        expect(page.locator(".chr-all-notes .chr-pair a")).to_have_count(2)
        expect(page.locator(".chr-all-notes .chr-pair a").first).not_to_be_visible()
        assert page.locator("#chronicles .chr-card").count()==0
        family = page.locator(".chr-prose").evaluate("n=>getComputedStyle(n).fontFamily")
        assert ("Noto Serif SC Variable" in family if lang=="zh" else "Georgia" in family)
        assert page.locator("#chr-local-serif").count()==1
        if lang=="zh":
            assert page.evaluate("""async()=>{const loaded=await document.fonts.load('450 18px "Noto Serif SC Variable"','沈括青瓷');return loaded.length>0 && loaded.every(f=>f.status==="loaded")}""")
        manuscript=json.loads((ROOT/"docs/data/chronicles/shen-kuo-1096.json").read_text())
        expected_quotes=[q[lang] for q in manuscript["highlight_quotes"]][:4]
        assert 2<=len(expected_quotes)<=4
        quotes=page.locator(".chr-quote-panel blockquote")
        expect(quotes).to_have_count(len(expected_quotes))
        assert quotes.all_text_contents()==expected_quotes
        assert quotes.evaluate_all("ns=>ns.every(n=>n.scrollHeight<=n.clientHeight+1 && getComputedStyle(n).webkitLineClamp==='none' && n.parentElement.scrollHeight<=n.parentElement.clientHeight+1)")
        expect(page.locator("#chr-quote-heading")).to_be_visible()
        assert page.locator("[data-chr-quote-next],.chr-notes-count").count()==0
        assert page.locator(".chr-prose .chr-excerpt-list").count()==0
        color=quotes.first.evaluate("n=>getComputedStyle(n).color")
        assert color=="rgb(168, 75, 8)"
        for button in page.locator(".chr-quote-item [data-chr-action='quote']").all():
            assert "chr-excerpt-text-" in button.get_attribute("aria-describedby")
        assert sum("/data/chronicles/shen-kuo-1096.json" in u for u in requests)==1
        assert not any("/data/chronicles/" in u and "shen-kuo-1096.json" not in u for u in requests)
        assert page.locator(".chr-prose a,.chr-prose details,.chr-prose [data-chr-destination],.chr-prose .chr-note,.chr-margin,.chr-live-note").count()==0
        assert page.locator(".chr-prose").bounding_box()["width"]<=681
        assert page.locator(".chr-prose").evaluate("n=>{const b=n.getBoundingClientRect();return Math.abs((b.left+b.right)/2-innerWidth/2)<2}")
        assert page.locator(".chr-all-notes").get_attribute("open") is None
        assert page.locator(".chr-all-notes [data-chr-destination]").count()>0
        expect(page.locator(".chr-all-notes [data-chr-destination]").first).not_to_be_visible()
        page.locator(".chr-all-notes summary").click()
        assert page.locator(".chr-all-notes .chr-note").count()>0
        expect(page.locator(".chr-all-notes [data-chr-destination]").first).to_be_visible()
        expect(page.locator(".chr-all-notes .chr-note").first).to_be_visible()
        expect(page.locator(".chr-all-notes .chr-pair a").first).to_be_visible()
        page.locator(".chr-all-notes summary").click()
        assert_width(page)
        with page.expect_download() as export:
            page.locator("[data-chr-action='quote'][data-chr-quote-index='1']").click()
        download=export.value
        assert download.suggested_filename.endswith("-quote-2.png")
        image=Image.open(BytesIO(Path(download.path()).read_bytes()))
        assert image.format=="PNG" and image.size==(1080,1440)
        assert len(image.getcolors(1080*1440))>200
        assert any(c==(168,75,8) for _,c in image.convert("RGB").getcolors(1080*1440))
        assert page.evaluate("""() => Object.fromEntries(Object.entries(localStorage).filter(([key])=>key.startsWith("mengxi-journey-")))""")==marker
        assert not errors,errors
        context.close()
        browser.close()

@pytest.mark.parametrize("lang,width,height", [("zh",1366,768),("en",390,844)])
def test_chronicle_chapter_navigation_and_real_viewing(base,lang,width,height):
    manuscript=json.loads((ROOT/"docs/data/chronicles/shen-kuo-1096.json").read_text())
    blocks=manuscript["blocks_zh" if lang=="zh" else "blocks_en"]
    with sync_playwright() as pw:
        browser=launch(pw)
        page=browser.new_page(viewport={"width":width,"height":height},reduced_motion="reduce")
        page.goto(base+f"?lang={lang}#/chronicles/shen-kuo-1096")
        page.locator(".chr-prose").wait_for()
        assert page.locator(".chr-prose [data-chr-block]").count()==len(blocks)
        # Inline emphasis is purely typographic; every paragraph/heading's
        # rendered text remains identical to its manuscript block.
        for i, block in enumerate(blocks):
            if block["type"]!="rule":
                assert page.locator(f".chr-prose [data-chr-block='{i}']").text_content()==block["text"]
            for span in block.get("emphasis",[]):
                raw=block["text"].encode("utf-16-le")
                target=raw[2*span["start"]:2*span["end"]].decode("utf-16-le")
                assert target in page.locator(f".chr-prose [data-chr-block='{i}'] strong").all_text_contents()
        toc=page.locator(".chr-chapters")
        assert toc.count()==1
        chapters=toc.locator("[data-chr-section]")
        headings=[i for i,b in enumerate(blocks) if b["type"]=="heading"]
        starts=([0] if headings[0]>0 else [])+headings
        expect(chapters).to_have_count(len(starts))
        assert (toc.get_attribute("open") is not None)==(width>=1160)
        if width<1160: toc.locator("summary").click()
        # Jump past most of the article; skipped sections must not be marked.
        chapters.last.click()
        expect(page.locator(f"#chr-block-{starts[-1]}")).to_be_focused()
        page.wait_for_timeout(350)
        assert page.locator(".chr-chapters button.is-complete").count()==0
        expect(chapters.last).to_have_attribute("aria-current","location")
        if width<1160:
            assert page.locator(f"#chr-block-{starts[-1]}").evaluate("n=>n.getBoundingClientRect().top>=document.querySelector('.chr-chapter-aside').getBoundingClientRect().bottom")
        # Return to opening and simulate steady ordinary reading across each
        # visible part rather than jumping to the end.
        if width<1160:
            assert page.evaluate("scrollY>1000")
            expect(toc.locator("summary")).to_be_in_viewport()
            toc.locator("summary").click()
            expect(chapters.first).to_be_visible()
        else:
            toc.scroll_into_view_if_needed()
        chapters.first.focus()
        chapters.first.press("Enter")
        expect(page.locator("#chr-block-0")).to_be_focused()
        page.evaluate("document.fonts.ready")
        for index in range(starts[1]):
            block=page.locator(f"#chr-block-{index}")
            info=block.evaluate("""node=>{const r=node.getBoundingClientRect();return {y:r.top+scrollY,h:r.height}}""")
            for delta in range(0,max(1,int(info["h"])),max(90,height//3)):
                page.evaluate("y=>window.scrollTo({top:y,behavior:'instant'})",max(0,info["y"]+delta-190))
                page.wait_for_timeout(300)
        expect(chapters.first).to_have_class("is-complete",timeout=3000)
        assert chapters.nth(1).evaluate("n=>!n.classList.contains('is-complete')")
        assert_width(page)
        # Read marks are only tab memory; learning state is never modified.
        assert page.evaluate("Object.keys(localStorage).every(k=>!k.includes('chronicle-reading'))")
        page.reload()
        page.locator(".chr-chapters").wait_for()
        assert page.locator(".chr-chapters button.is-complete").count()==0
        browser.close()
