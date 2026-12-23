"""Real Chromium acceptance of bilingual reading, original source fold, atlas and labs."""
from playwright.sync_api import sync_playwright
import os,pathlib,json
BASE=os.getenv("BASE_URL","http://127.0.0.1:8765/")
OUT=pathlib.Path(os.getenv("ARTIFACT_DIR","/tmp/dreampool-smoke"));OUT.mkdir(exist_ok=True,parents=True)
errors=[]
with sync_playwright() as p:
 config={"headless":True,"args":["--no-sandbox"]}
 if os.getenv("CHROMIUM_PATH"):config["executable_path"]=os.environ["CHROMIUM_PATH"]
 elif os.path.exists("/usr/lib/chromium/chromium"):config["executable_path"]="/usr/bin/chromium"
 b=p.chromium.launch(**config)
 d=b.new_page(viewport={"width":1440,"height":1000})
 d.on("pageerror",lambda e:errors.append(str(e)))
 d.goto(BASE,wait_until="networkidle")
 d.get_by_text("八座展馆，六百十九件展品").wait_for()
 assert d.locator(".room").count()==8
 assert d.locator("a[href='./campaign.html']").count()>=2
 d.screenshot(path=str(OUT/"home.png"))
 d.locator("#language-toggle").click()
 assert d.locator("html").get_attribute("lang")=="en"
 assert d.get_by_text("Your story begins in Song China.").is_visible()
 d.screenshot(path=str(OUT/"home-en.png"))
 d.goto(BASE+"#explore");d.locator("#query").wait_for()
 assert d.locator(".result-line b").inner_text()=="619"
 d.locator("#query").fill("Bi Sheng")
 assert d.locator("a[href='#entry/MX309']").count()>=1
 d.locator("a[href='#entry/MX309']").first.click()
 d.locator("#modern-text").wait_for()
 assert not d.locator("#original-text").is_visible()
 assert "Bi Sheng" in d.locator("#modern-text").inner_text()
 d.locator("#source-fold summary").click()
 assert "毕昇" in d.locator("#original-text").inner_text()
 d.locator("#source-fold summary").click()
 d.locator("[data-save='MX309']").first.click()
 d.locator("[data-read='MX309']").click()
 d.locator(".quiz-option").first.click()
 assert d.locator("#quiz-feedback").inner_text()
 d.evaluate("window.scrollTo(0,0)");d.screenshot(path=str(OUT/"entry-en.png"))
 d.locator("#language-toggle").click()
 assert d.locator("html").get_attribute("lang")=="zh-Hans"
 assert "毕昇" in d.locator("#modern-text").inner_text()
 d.evaluate("window.scrollTo(0,0)");d.screenshot(path=str(OUT/"entry.png"))
 d.goto(BASE+"#explore");d.locator("#query").wait_for();d.screenshot(path=str(OUT/"library.png"))
 d.goto(BASE+"#lab/moon");d.locator("#param-day").wait_for();d.locator("#param-day").fill("0")
 assert "0" in d.locator("#metrics").inner_text()
 assert d.locator("#lab-viz svg circle[fill='#f2e3b6']").count()==0
 d.locator("#param-day").fill("7.4");d.screenshot(path=str(OUT/"lab.png"))
 for route,sel,count in [("trails",".trail-card",24),("labs",".lab-card",24),("atlas",".graph-svg",1),("challenge",".quiz-option",4),("collection",".card",1)]:
  d.goto(BASE+"#"+route);d.locator(sel).first.wait_for()
  assert d.locator(sel).count()==count,(route,d.locator(sel).count())
  if route in ("trails","challenge","atlas"):d.screenshot(path=str(OUT/(route+".png")))
  if route=="atlas":assert d.locator(".graph-svg a[href^='#entry/']").count()==619
 # Each language must resolve all 619 routes with exact original, collapsed by default.
 for lang in ("zh","en"):
  if (d.locator("html").get_attribute("lang")=="en")!=(lang=="en"):d.locator("#language-toggle").click()
  fails=d.evaluate("""async () => {const data=await (await fetch('./data/catalog.json')).json(),failures=[];const language=document.documentElement.lang==='en'?'english':'vernacular';const text=await(await fetch('./data/'+language+'.json')).json();for(const e of data.entries){if(location.hash!=='#entry/'+e.id){const changed=new Promise(r=>window.addEventListener('hashchange',r,{once:true}));location.hash='entry/'+e.id;await changed}if(document.querySelector('#original-text')?.textContent!==e.text||document.querySelector('#source-fold')?.open||document.querySelectorAll('.quiz-option[data-choice]').length!==4||document.querySelector('#modern-text')?.textContent!==(text[e.id]?.text??document.querySelector('#modern-text')?.textContent))failures.push(e.id)}return failures}""")
  assert not fails,(lang,fails)
 # English reload persistence and all 24 models.
 d.reload(wait_until="networkidle");assert d.locator("html").get_attribute("lang")=="en"
 d.goto(BASE+"#labs");d.locator(".lab-card").first.wait_for()
 urls=d.locator(".lab-card").evaluate_all("els=>els.map(e=>e.getAttribute('href'))")
 for url in urls:
  d.goto(BASE+url);d.locator("#metrics").wait_for();assert d.locator("#metrics .metric").count()>0
 mobile=b.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,device_scale_factor=1)
 mobile.on("pageerror",lambda e:errors.append(str(e)))
 mobile.goto(BASE,wait_until="networkidle");mobile.locator(".room").first.wait_for()
 assert mobile.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
 mobile.screenshot(path=str(OUT/"mobile.png"))
 mobile.locator(".nav-toggle").click();mobile.get_by_role("link",name="全本图书馆",exact=True).click();mobile.locator("#query").wait_for()
 mobile.locator("#query").fill("磁石");assert int(mobile.locator(".result-line b").inner_text())>=3
 mobile.goto(BASE+"#entry/MX440");mobile.locator("#modern-text").wait_for()
 assert mobile.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
 mobile.screenshot(path=str(OUT/"mobile-entry.png"))
 mobile.locator("#language-toggle").click();assert mobile.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
 b.close()
assert not errors,errors
print("Chromium: two languages x 619 routes, folded exact source, 24 models, 619-node graph, search, bookmarks, quiz, mobile and language persistence passed")
