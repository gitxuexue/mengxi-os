"""Real Chromium acceptance through the free workshop panorama, without progress writes."""
import functools
import http.server
import json
import os
import pathlib
import threading
import pytest
from playwright.sync_api import sync_playwright

ROOT=pathlib.Path(__file__).resolve().parents[1]
LABS=json.loads((ROOT/"data/labs.json").read_text(encoding="utf-8"))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

@pytest.fixture(scope="module")
def base():
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(ROOT/"docs")))
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    yield f"http://127.0.0.1:{server.server_port}/"
    server.shutdown();server.server_close();thread.join(timeout=3)

def test_28_live_canvases_and_audio(base,tmp_path):
    errors=[]
    with sync_playwright() as p:
        args={"headless":True,"args":["--no-sandbox","--disable-gpu"]}
        if os.environ.get("CHROMIUM_PATH"):args["executable_path"]=os.environ["CHROMIUM_PATH"]
        elif pathlib.Path("/usr/lib/chromium/chromium").is_file():args["executable_path"]="/usr/bin/chromium"
        browser=p.chromium.launch(**args)
        page=browser.new_page(viewport={"width":1460,"height":940},reduced_motion="reduce")
        page.add_init_script("""(()=>{window.__audioVerification={buffers:0,oscillators:0,nonzero:false};const A=window.AudioContext||window.webkitAudioContext;if(A){const buffer=A.prototype.createBuffer,osc=A.prototype.createOscillator;A.prototype.createBuffer=function(...x){window.__audioVerification.buffers++;const b=buffer.apply(this,x);window.__audioBuffer=b;return b};A.prototype.createOscillator=function(...x){window.__audioVerification.oscillators++;return osc.apply(this,x)}}})()""")
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.goto(base+"?view=essays",wait_until="networkidle")
        select=page.locator("#pa-lab-select");select.wait_for(timeout=20000)
        assert select.locator("option").count()==28
        # Each actual panorama selector loads a DPI-backed canvas in both languages.
        for lang in ("zh","en"):
            if lang=="en":
                page.locator('[data-action="language"]').click()
                # Locale, corpus and hall rendering are async. The old selector
                # can remain briefly visible, so wait for the new localized view.
                english_title=json.loads((ROOT/"docs/data/locale-en.json").read_text())["labs"]["printing"]["title"]
                page.wait_for_function("(title) => document.querySelector('#pa-lab-select option[value=printing]')?.textContent === title", arg=english_title)
                select.wait_for()
            for lab in LABS:
                select.select_option(lab["id"]);widget=page.locator('.labx[data-workshop-id="'+lab["id"]+'"]');widget.wait_for()
                canvas=widget.locator("canvas[data-lab-canvas]")
                canvas.wait_for(state="visible")
                assert canvas.is_visible(),lab["id"]
                assert widget.locator(".labx-metric").count()>=2,lab["id"]
                # A non-empty picture: several colors besides the paper background.
                stats=canvas.evaluate("""c=>{const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data,set=new Set();for(let i=0;i<p.length;i+=Math.max(4,Math.floor(p.length/7000/4)*4)){set.add([p[i],p[i+1],p[i+2]].join(','));if(set.size>20)break;}return {w:c.width,h:c.height,colors:set.size}}""")
                assert stats["w"]>=240 and stats["h"]>=110 and stats["colors"]>=8,(lab["id"],stats)
                if lang=="en":assert widget.locator(".labx-heading b").inner_text()=="WORKSHOP · LIVE DIAGRAM"
            assert page.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
        # New controls operate in actual panorama and preserve progress separation.
        select.select_option("weiqi")
        page.locator('input[type="number"][data-pa-lab-param="size"]').fill("19")
        page.wait_for_function("document.querySelector('.labx-bigint')?.textContent.length===173")
        assert page.locator(".labx-bigint").inner_text()==str(3**361)
        select.select_option("pinhole")
        page.locator('[data-labx-control="mirror"]').click()
        assert page.locator('[data-labx-control="mirror"]').get_attribute("aria-pressed")=="true"
        page.locator('input[type="number"][data-pa-lab-param="u"]').fill("30")
        page.locator('.labx[data-workshop-id="pinhole"]').wait_for()
        assert "Parallel rays" in page.locator(".labx-metrics").inner_text()
        assert page.locator('[data-labx-control="mirror"]').get_attribute("aria-pressed")=="true"
        select.select_option("waterlock")
        page.locator('[data-labx-control="gate"]').click()
        assert page.locator('[data-labx-control="gate"]').get_attribute("aria-pressed")=="false"
        # No audio graph until a human action. Genuine pluck buffer and sine graphs.
        select.select_option("string")
        assert page.evaluate("window.__audioVerification.buffers===0&&window.__audioVerification.oscillators===0")
        page.locator('[data-labx-control="audio-pluck"]').click()
        page.wait_for_function("document.querySelector('.labx-audio')?.dataset.audioState==='running'")
        assert page.evaluate("window.__audioVerification.buffers>0&&window.__audioBuffer.getChannelData(0).some(v=>Math.abs(v)>0.0001)")
        page.locator('[data-labx-control="audio-stop"]').click()
        assert page.locator(".labx-audio").get_attribute("data-audio-state")=="stopped"
        select.select_option("beats")
        page.locator('[data-labx-control="audio-beats"]').click()
        page.wait_for_function("document.querySelector('.labx-audio')?.dataset.audioState==='running'")
        assert page.evaluate("window.__audioVerification.oscillators>=2")
        page.locator('[data-labx-control="audio-stop"]').click()
        select.select_option("tuning")
        page.locator('[data-labx-control="audio-compare"]').click()
        page.wait_for_function("document.querySelector('.labx-audio')?.dataset.audioState==='running'")
        assert "Cents difference" in page.locator(".labx-metrics").inner_text()
        page.locator('[data-labx-control="audio-stop"]').click()
        select.select_option("water_clock")
        page.locator('[data-labx-control="audio-clock"]').click()
        page.wait_for_function("document.querySelector('.labx-audio')?.dataset.audioState==='running'")
        page.locator('[data-labx-control="audio-stop"]').click()
        page.screenshot(path=str(tmp_path/"workshops-desktop.png"))
        # Actual 320px and 390px narrow viewports, including the longest exact integer.
        for width in (320,390):
            page.set_viewport_size({"width":width,"height":844})
            select.select_option("weiqi")
            page.locator('input[type="number"][data-pa-lab-param="size"]').fill("25")
            page.wait_for_function("document.querySelector('.labx-bigint')?.textContent.length===299")
            assert page.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
            assert page.locator(".labx-bigint").evaluate("x=>x.scrollWidth<=x.clientWidth+1")
        assert not errors,errors
        # Free panorama does not initialize or advance the sole learning journey.
        keys=page.evaluate("Object.keys(localStorage)")
        assert not any(k.startswith('mengxi-journey') for k in keys),keys
        browser.close()
