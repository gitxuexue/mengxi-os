"""Current release-only Local Storage, native reset confirmation and exact reset."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from threading import Thread

import pytest
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
RELEASE = json.loads((ROOT/"web/package.json").read_text())["version"]
SAVE = "mengxi-journey-" + RELEASE
LAB = "mengxi-lab-values-" + RELEASE

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_args): pass

@pytest.mark.parametrize("lang", ["zh", "en"])
def test_current_release_isolation_and_reset(lang, tmp_path):
    server = ThreadingHTTPServer(('127.0.0.1',0), partial(Quiet, directory=str(ROOT/'docs')))
    Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as p:
            opts={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
            if os.environ.get('CHROMIUM_PATH'): opts['executable_path']=os.environ['CHROMIUM_PATH']
            browser=p.chromium.launch(**opts)
            for width in (320,390,1460):
                page=browser.new_page(viewport={'width':width,'height':900},reduced_motion="reduce")
                errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
                page.goto(base+'?lang='+lang)
                page.locator('#home-learn').wait_for()
                # Old save and arbitrary other site settings are neither used nor deleted.
                old=json.dumps({"started":True,"state":{"v":2,"read":{"MX001":True},"cursor":1}})
                page.evaluate("([old])=>{localStorage.setItem('mengxi-journey-v4',old);localStorage.setItem('mengxi-lab-values','old-only');localStorage.setItem('other-setting','untouched')}",[old])
                page.reload()
                assert page.locator('#home-learn').inner_text() == ("学习 · 开启长卷 →" if lang=="zh" else "Learn · Begin the journey →")
                page.locator('#home-learn').click()
                page.locator('.reading-story').wait_for()
                initial=page.evaluate("k=>JSON.parse(localStorage.getItem(k))",SAVE)
                assert initial['state']['release']==RELEASE and initial['state']['cursor']==0
                page.locator('[data-action=read]').click()
                page.locator('[data-action=pick-answer], [data-action=answer]').first.wait_for()
                progressed=page.evaluate("k=>JSON.parse(localStorage.getItem(k))",SAVE)
                assert progressed['state']['cursor']>0 and progressed['state']['read']
                page.evaluate("k=>localStorage.setItem(k,'{\"string\":{\"alpha\":1}}')",LAB)
                # Cancel is non-destructive.
                page.locator('.chapter-heading [data-action=reset-learning]').click()
                page.locator('#progress-reset-dialog[open]').wait_for()
                page.locator('#progress-reset-dialog button[value=cancel]').click()
                assert page.evaluate("k=>JSON.parse(localStorage.getItem(k))",SAVE)==progressed
                assert page.evaluate("k=>localStorage.getItem(k)",LAB)
                # Confirm from the learning header; it immediately starts the first lesson.
                page.locator('.chapter-heading [data-action=reset-learning]').click()
                page.locator('#progress-reset-dialog button[value=reset]').click()
                page.locator('.reading-story').wait_for()
                fresh=page.evaluate("k=>JSON.parse(localStorage.getItem(k))",SAVE)
                assert fresh==initial and page.evaluate("k=>localStorage.getItem(k)",LAB) is None
                assert page.evaluate("localStorage.getItem('mengxi-journey-v4')")==old
                assert page.evaluate("localStorage.getItem('other-setting')")=='untouched'
                assert page.evaluate("localStorage.getItem('mengxi-language')")==lang
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
                # Also verify the home entry resets, not merely the learning header.
                page.locator('[data-action=read]').click()
                page.locator('.global-nav [data-action=home]').click()
                page.locator('#hero [data-action=reset-learning]').click()
                page.locator('#progress-reset-dialog button[value=reset]').click()
                page.locator('.reading-story').wait_for()
                assert page.evaluate("k=>JSON.parse(localStorage.getItem(k))",SAVE)==initial
                page.reload();page.locator('.reading-story').wait_for()
                assert page.evaluate("k=>JSON.parse(localStorage.getItem(k))",SAVE)==initial
                # Previous edition or a mismatched release cannot be imported.
                file=tmp_path/'old.json'
                file.write_text(json.dumps({"format":"mengxi-journey-v4","state":{"v":2,"cursor":1}}))
                page.locator('#import-file').set_input_files(str(file))
                page.get_by_text("无法载入，请使用本版本导出的存档。" if lang=="zh" else "Use a journal exported from this version.").wait_for()
                assert page.evaluate("k=>JSON.parse(localStorage.getItem(k))",SAVE)==initial
                assert not errors,errors
                page.close()
            browser.close()
    finally:
        server.shutdown();server.server_close()
