"""Real-browser acceptance for the Song knowledge campaign (local static server)."""
from playwright.sync_api import sync_playwright
import os, pathlib, json
BASE=os.getenv("BASE_URL","http://127.0.0.1:8765/").rstrip('/')+'/'
OUT=pathlib.Path(os.getenv("ARTIFACT_DIR","/tmp/dreampool-campaign"));OUT.mkdir(exist_ok=True,parents=True)
errors=[]
with sync_playwright() as p:
    kw={"headless":True,"args":["--no-sandbox"]}
    if os.getenv("CHROMIUM_PATH"):kw["executable_path"]=os.environ["CHROMIUM_PATH"]
    elif os.path.exists("/usr/lib/chromium/chromium"):kw["executable_path"]="/usr/bin/chromium"
    b=p.chromium.launch(**kw)
    d=b.new_page(viewport={"width":1440,"height":1000})
    d.on("pageerror",lambda e:errors.append(str(e)))
    d.goto(BASE+"campaign.html?essay=MX001",wait_until="networkidle")
    d.locator('[data-a="new:scribe"]').wait_for()
    assert 'MX001' in d.locator('.ongoing').inner_text()
    d.screenshot(path=str(OUT/'prologue.png'))
    d.locator('[data-a="new:scribe"]').click()
    d.locator('.dossier').wait_for();assert 'MX001' in d.locator('.dossier .eyebrow').inner_text()
    assert not d.locator('.dossier details').evaluate("e=>e.open")
    d.locator('[data-a="route:desk"]').click()
    q=d.evaluate("""async()=>{const C=await import('./campaign-core.mjs'),e=(await(await fetch('./data/catalog.json')).json()).entries;return C.challenge(e.find(x=>x.id==='MX001'),e)}""")
    d.locator('[data-a="answer:'+str((q['answer']+1)%4)+'"]').click()
    assert d.locator('.evidence-card.correct').count()==1
    d.locator('[data-a="retry"]').click();d.locator('[data-a="answer:'+str(q['answer'])+'"]').click()
    d.locator('[data-a="publish:archive"]').click()
    assert '1 / 619' in d.locator('.ending').inner_text()
    d.locator('[data-a="view:map"]').last.click();d.locator('.region').first.wait_for()
    assert d.locator('.region').count()==8
    assert d.locator('.region.open').count()==4
    d.screenshot(path=str(OUT/'map.png'))
    d.locator('#language').click();assert d.locator('html').get_attribute('lang')=='en'
    d.locator('[data-a="view:expeditions"]').click();assert d.locator('.case').count()==24
    d.locator('[data-a^="expedition:"]:enabled').first.click();d.locator('.expedition-active').wait_for()
    d.screenshot(path=str(OUT/'expeditions.png'))
    d.locator('[data-a^="expedition-case:"]').first.click();d.locator('.dossier').wait_for()
    assert d.locator('.dossier .eyebrow').inner_text().startswith('CASE')
    d.locator('[data-a="route:field"]').click();d.locator('.stagebar').wait_for()
    d.reload(wait_until='networkidle');d.locator('.stagebar').wait_for()
    assert d.locator('html').get_attribute('lang')=='en'
    q=d.evaluate("""async()=>{const C=await import('./campaign-core.mjs'),e=(await(await fetch('./data/catalog.json')).json()).entries,s=JSON.parse(localStorage.getItem('mengxi-odyssey-v1'));return C.challenge(e.find(x=>x.id===s.active.id),e)}""")
    d.locator('[data-a="answer:'+str(q['answer'])+'"]').click()
    d.locator('[data-a="publish:workshop"]').click()
    assert 'Investigation filed' in d.locator('h1').inner_text()
    d.locator('[data-a="view:journal"]').click()
    assert d.locator('.file-list a').count()==2
    with d.expect_download() as download:
        d.locator('#export-save').click()
    assert download.value.suggested_filename=='dreampool-odyssey-save.json'
    d.locator('[data-a="view:lodge"]').click();d.locator('[data-a="rest"]').click()
    d.locator('[data-a="commission"]').click();assert d.locator('[data-a="commission"]').is_disabled()
    # Actual numerical workshops: reject defaults, then validate actual input settings and rewards.
    d.locator('[data-a="view:workshops"]').click();assert d.locator('.case').count()==24
    for model,settings in [('printing',{'setup':25,'copies':200,'print':.3}),('moon',{'day':7.4}),('waterlock',{'a':40,'b':60,'h1':6,'h2':1})]:
        d.locator('[data-a="lab:'+model+'"]').click();d.locator('#workshop-console').wait_for()
        assert d.locator('#lab-submit').is_disabled()
        assert d.locator('#workshop-viz svg').count()==1
        for key,value in settings.items():
            d.locator('[data-labkey="'+key+'"][data-labcontrol="number"]').fill(str(value))
        assert d.locator('#lab-submit').is_enabled(),model
        if model=='printing':d.screenshot(path=str(OUT/'printing.png'))
        d.locator('#lab-submit').click()
    assert d.evaluate("Object.keys(JSON.parse(localStorage.getItem('mengxi-odyssey-v1')).labSolved).length")==3
    # A linked archive case cannot be filed without passing its actual workshop.
    linked=b.new_page(viewport={"width":1440,"height":1000})
    linked.on("pageerror",lambda e:errors.append(str(e)))
    linked.goto(BASE+"campaign.html",wait_until="networkidle")
    linked.evaluate("""async()=>{const C=await import('./campaign-core.mjs'),L=await import('./campaign-labs.mjs'),c=await(await fetch('./data/catalog.json')).json();let s=C.fresh('scribe');for(const e of c.entries.filter(x=>x.engine==='strategy').slice(0,12)){if(s.energy<1)s=C.rest(s);s=C.start(s,e,'desk');s=C.answer(s,e,c.entries,C.challenge(e,c.entries).answer);if(s.active.stage==='experiment')s=C.completeLab(s,c.labs.find(l=>l.id===e.lab),L.GOALS[e.lab].solution,c.entries);s=C.publish(s,e,c.entries,'archive')}localStorage.setItem('mengxi-odyssey-v1',JSON.stringify(s));localStorage.setItem('mengxi-language','en')}""")
    linked.goto(BASE+"campaign.html?essay=MX309",wait_until="networkidle")
    linked.locator('[data-a="route:desk"]').click()
    q=linked.evaluate("""async()=>{const C=await import('./campaign-core.mjs'),c=await(await fetch('./data/catalog.json')).json();return C.challenge(c.entries.find(e=>e.id==='MX309'),c.entries)}""")
    linked.locator('[data-a="answer:'+str(q['answer'])+'"]').click()
    linked.locator('#workshop-console').wait_for();assert linked.locator('[data-a="publish:archive"]').count()==0
    for key,value in {'setup':25,'copies':200,'print':.3}.items():linked.locator('[data-labkey="'+key+'"][data-labcontrol="number"]').fill(str(value))
    linked.locator('#lab-submit').click()
    linked.locator('[data-a="publish:archive"]').click();assert linked.locator('.ending h1').inner_text()=='Investigation filed'
    # Mobile layout, English toggle and playable expedition.
    m=b.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
    m.on("pageerror",lambda e:errors.append(str(e)))
    m.goto(BASE+"campaign.html",wait_until='networkidle')
    m.locator('[data-a="new:traveler"]').click()
    assert m.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
    m.screenshot(path=str(OUT/'mobile-map.png'))
    m.locator('#language').click();m.locator('[data-a="region:atlas"]').click()
    assert m.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
    m.locator('[data-a^="case:"]').first.click();assert m.evaluate("document.documentElement.scrollWidth<=window.innerWidth")
    m.screenshot(path=str(OUT/'mobile-case.png'))
    b.close()
assert not errors,errors
print("Campaign Chromium: bilingual, query deep link, stage/retry/rewards, map and regional gates, expedition start, reload persistence, journal, export, economy, three actual numerical orders, linked workshop gate, mobile.")
