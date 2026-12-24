"""The calendar model, UTC+08 date boundary and badge agree across entry points."""
from datetime import datetime, timezone, date
from pathlib import Path
import json, subprocess, sys
from xml.etree import ElementTree as ET

from mengxi import SongPanorama

ROOT=Path(__file__).resolve().parents[1]

def test_shared_calendar_fixture(tmp_path):
    song=SongPanorama()
    for t,civil in [(datetime(2026,12,23,15,59,tzinfo=timezone.utc),'2026-12-23'),
                    (datetime(2026,12,23,16,0,tzinfo=timezone.utc),'2026-12-24')]:
        m=song.today(now=t)
        assert m['isoDate']==civil and m['timezone']=='UTC+08:00'
        params=list(map(int,civil.split('-')))
        js='import {twelveQiDate} from "./web/src/labs/lab-engine.js"; console.log(JSON.stringify(twelveQiDate(...JSON.parse(process.argv[1]))));'
        r=json.loads(subprocess.check_output(['node','--input-type=module','-e',js,json.dumps(params)],text=True,cwd=ROOT))
        assert (m['modelYear'],m['month'],m['day'])==(r['modelYear'],r['month'],r['day'])
        out=tmp_path/civil
        subprocess.check_call([sys.executable,str(ROOT/'scripts/generate_daily_badges.py'),'--date',civil,'--out',str(out)])
        badge=ET.parse(out/'today-12qi.svg').getroot()
        assert civil in badge.get('aria-label')
        assert f'{m["modelYear"]} · {m["monthName"]} {m["day"]:02d}日' in badge.get('aria-label')
        assert m['dailyReading']['id'] in ET.parse(out/'daily-song.svg').getroot().get('aria-label')
