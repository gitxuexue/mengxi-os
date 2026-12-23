"""Real Chromium smoke, desktop and mobile, against a running local HTTP server."""
from playwright.sync_api import sync_playwright
import os
import pathlib
import json

BASE = os.getenv("BASE_URL", "http://127.0.0.1:8765/")
OUT = pathlib.Path(os.getenv("ARTIFACT_DIR", "/tmp/dreampool-smoke"))
OUT.mkdir(exist_ok=True, parents=True)
errors=[]
with sync_playwright() as p:
 config={"headless":True,"args":["--no-sandbox"]}
 if os.getenv("CHROMIUM_PATH"):
  config["executable_path"]=os.environ["CHROMIUM_PATH"]
 elif os.path.exists("/usr/lib/chromium/chromium"):
  config["executable_path"]="/usr/bin/chromium"
 browser=p.chromium.launch(**config)
 desktop=browser.new_page(viewport={"width":1440,"height":1000})
 desktop.on("pageerror",lambda e:errors.append(str(e)))
 desktop.goto(BASE,wait_until="networkidle")
 desktop.get_by_text("八座展馆，六百十九件展品").wait_for()
 assert desktop.locator(".room").count()==8
 desktop.screenshot(path=str(OUT/"home.png"),full_page=False)
 desktop.goto(BASE+"#explore",wait_until="networkidle")
 desktop.locator("#query").wait_for()
 assert "619" in desktop.locator(".result-line").inner_text()
 desktop.locator("#query").fill("毕昇")
 assert "1 条" in desktop.locator(".result-line").inner_text()
 desktop.locator("a[href='#entry/MX309']").first.click()
 desktop.locator("#original-text").wait_for()
 assert "毕昇" in desktop.locator("#original-text").inner_text()
 desktop.locator("[data-save='MX309']").first.click()
 desktop.locator("[data-read='MX309']").click()
 choices=desktop.locator(".quiz-option")
 assert choices.count()==4
 choices.first.click()
 assert desktop.locator(".quiz-feedback").inner_text()
 desktop.screenshot(path=str(OUT/"entry.png"))
 desktop.goto(BASE+"#explore",wait_until="networkidle")
 desktop.locator("#query").wait_for(); desktop.screenshot(path=str(OUT/"library.png"))
 desktop.goto(BASE+"#lab/moon",wait_until="networkidle")
 desktop.locator("#param-day").wait_for()
 assert desktop.locator("#metrics").inner_text()
 desktop.locator("#param-day").fill("0")
 assert "0" in desktop.locator("#metrics").inner_text()
 assert desktop.locator("#lab-viz svg circle[fill='#f2e3b6']").count()==0
 desktop.locator("#param-day").fill("7.4"); desktop.screenshot(path=str(OUT/"lab.png"))
 for route,selector,count in [("trails",".trail-card",24),("labs",".lab-card",24),("atlas",".graph-svg",1),("challenge",".quiz-option",4),("collection",".card",1)]:
  desktop.goto(BASE+"#"+route,wait_until="networkidle")
  desktop.locator(selector).first.wait_for()
  assert desktop.locator(selector).count()==count,(route,desktop.locator(selector).count())
  if route in ("trails","challenge"): desktop.screenshot(path=str(OUT/(route+".png")))
  if route=="atlas":
   assert desktop.locator(".graph-svg a[href^='#entry/']").count()==619
   desktop.screenshot(path=str(OUT/"atlas.png"))
 desktop.goto(BASE+"#entry/MX619",wait_until="networkidle")
 # Real route integrity: every hash opens its own complete source and four quiz options.
 failures=desktop.evaluate("""async () => { const data=await (await fetch('./data/catalog.json')).json(); const failures=[]; for(const e of data.entries){ if(location.hash!=='#entry/'+e.id){const changed=new Promise(resolve=>window.addEventListener('hashchange',resolve,{once:true}));location.hash='entry/'+e.id;await changed;} if(document.querySelector('#original-text')?.textContent!==e.text||document.querySelectorAll('.quiz-option[data-choice]').length!==4)failures.push(e.id); } return failures; }""")
 assert failures==[],failures
 desktop.locator("#original-text").wait_for()
 assert len(desktop.locator("#original-text").inner_text())>10
 mobile=browser.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,device_scale_factor=1)
 mobile.on("pageerror",lambda e:errors.append(str(e)))
 mobile.goto(BASE,wait_until="networkidle")
 mobile.locator(".room").first.wait_for()
 assert mobile.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
 mobile.screenshot(path=str(OUT/"mobile.png"))
 mobile.locator(".nav-toggle").click()
 mobile.get_by_role("link",name="全本图书馆",exact=True).click()
 mobile.locator("#query").wait_for()
 mobile.locator("#query").fill("磁石")
 assert int(mobile.locator(".result-line b").inner_text())>=3
 mobile.goto(BASE+"#entry/MX440",wait_until="networkidle")
 mobile.locator("#original-text").wait_for()
 assert mobile.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
 mobile.screenshot(path=str(OUT/"mobile-entry.png"))
 browser.close()
assert not errors,errors
print("Chromium: desktop and 390px mobile all visual routes, 619-node graph, source full text, filter, favorites, quiz, model controls passed; no page errors")
