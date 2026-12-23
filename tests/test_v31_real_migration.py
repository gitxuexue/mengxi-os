"""Real localStorage and import migration of saves generated with v3.1.0's released engine."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
FIXTURE=json.loads((ROOT/'tests/fixtures/genuine-v31-saves.json').read_text())
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

def test_v31_real_migration(tmp_path):
    assert FIXTURE['sourceCommit'] == 'd1d9edfc2970cac261215b3951df7b9c8bc30254'
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'docs')))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    base=f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as p:
            cfg={'headless':True,'args':['--no-sandbox','--disable-dev-shm-usage']}
            if os.environ.get('CHROMIUM_PATH'): cfg['executable_path']=os.environ['CHROMIUM_PATH']
            browser=p.chromium.launch(**cfg)
            for label,fixture in FIXTURE['snapshots'].items():
                old=fixture['envelope']
                page=browser.new_page(viewport={'width':1460,'height':900})
                errors=[]
                page.on('pageerror',lambda err:errors.append(str(err)))
                page.goto(base+'?lang=zh')
                page.locator('#home-learn').wait_for()
                page.evaluate('(value)=>localStorage.setItem("mengxi-journey-v3",value)',json.dumps(old))
                page.goto(base+'?view=learn&lang=zh')
                page.locator('.lesson-card').wait_for()
                migrated=page.evaluate('JSON.parse(localStorage.getItem("mengxi-journey-v4")).state')
                assert migrated['v']==2
                assert len(migrated['pending'])==len(old['state']['pending'])
                for key in ('result','read','labs','lessons','chapters','attempts','correct','firstAttempts','firstCorrect'):
                    assert migrated[key]==old['state'][key],(label,key)
                assert json.loads(page.evaluate('localStorage.getItem("mengxi-journey-v3")'))==old
                if label=='correction':
                    assert page.locator('.feedback.incorrect').is_visible()
                if label in ('prefix300','prefix1700','fully-complete'):
                    assert migrated['catchup']
                    assert page.locator('#lab-submit').is_visible()
                page.locator('.global-nav [data-action=experience]').click()
                page.locator('#ex-search').fill('MX309')
                page.locator('.global-nav [data-action=start]').click()
                assert page.evaluate('JSON.parse(localStorage.getItem("mengxi-journey-v4")).state')==migrated
                if label=='correction':
                    assert page.locator('.feedback.incorrect').is_visible()
                if label=='pending':
                    # Import actual v3 export format, not a v4 save with a downgraded version number.
                    file=tmp_path/'v3-export.json'
                    file.write_text(json.dumps({'format':'mengxi-journey-v3','state':old['state']}))
                    page.locator('#import-file').set_input_files(str(file))
                    page.get_by_text('存档载入成功。').wait_for()
                    assert page.evaluate('JSON.parse(localStorage.getItem("mengxi-journey-v4")).state')==migrated
                assert not errors,(label,errors)
                page.close()
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
