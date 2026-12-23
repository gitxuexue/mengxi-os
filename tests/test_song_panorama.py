from pathlib import Path
import json
import subprocess
import sys
from datetime import datetime, timezone
import pytest
from mengxi import Catalog, SongPanorama

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs/data"

def raw(name):
    return json.loads((DOCS / f"song-{name}.json").read_text(encoding="utf8"))

def bilingual(value):
    assert set(value) == {"zh", "en"}
    assert all(isinstance(s,str) and s.strip() for s in value.values())

def assert_registry(data, rows):
    sources={r["id"]:r for r in data["sources"]}
    assert len(sources)==len(data["sources"])
    for r in sources.values():
        bilingual(r["title"])
        assert r["url"].startswith("https://")
    for r in rows:
        assert r["source"] in sources
    return sources

def assert_entries(rows, required=False):
    ids=set(Catalog().entries)
    for r in rows:
        links=r["entries"]
        assert isinstance(links,list) and len(links)==len(set(links))
        assert set(links)<=ids
        if required:
            assert links

def test_mirrors_are_reproducible():
    subprocess.run([sys.executable, str(ROOT/"scripts/build_song_panorama.py"), "--check"], check=True)

def test_hours_bilingual_and_complete():
    h=raw("hours")
    rows=h["hours"]
    assert [r["id"] for r in rows]=="zi chou yin mao chen si wu wei shen you xu hai".split()
    assert_entries(rows,True)
    assert_registry(h,rows)
    for r in rows:
        for k in ("name","title","description","activity"): bilingual(r[k])
        assert 2<=len(r["entries"])<=4
        assert len(r["range"])==11
    panorama=SongPanorama()
    for hour in range(24):
        assert panorama.daily_hour(hour)["id"]==rows[((hour+1)//2)%12]["id"]
    assert panorama.daily_hour("酉")["id"]=="you"
    assert panorama.daily_hour("you","en")["name"].startswith("You")
    assert panorama.daily_hour("23:59")["id"]=="zi"
    for val in (24,-1,"noon-ish","19:70",True):
        with pytest.raises(ValueError):
            panorama.daily_hour(val)

def test_atlas_layers_and_timeline():
    a=raw("map")
    p=a["places"]
    assert len(p)==48 and len({r["id"] for r in p})==48
    ids={r["id"] for r in p}
    layers={r["id"] for r in a["layers"]}
    assert layers=={"shen","industry","trade","essays"}
    assert set(a["route"])<=ids and len(a["route"])>=6
    assert all("shen" in r["layers"] for r in p if r["id"] in a["route"])
    assert_entries(p)
    assert_registry(a,p)
    for row in p:
        assert -90<=row["lat"]<=90 and -180<=row["lon"]<=180
        assert set(row["layers"])<=layers
        assert row["layers"]
        for k in ("name","description","period"): bilingual(row[k])
        if "essays" in row["layers"]: assert row["entries"]
    timeline=raw("timeline")
    assert timeline["start"]==960 and timeline["end"]==1279
    events=timeline["events"]
    assert len(events)>=30 and len({e["id"] for e in events})==len(events)
    assert {r["track"] for r in events}=={"song","world"}
    assert all(960<=r["year"]<=1279 for r in events)
    assert [r["year"] for r in events]==sorted(r["year"] for r in events)
    assert_registry(timeline,events)
    for event in events:
        bilingual(event["title"]); bilingual(event["description"])
    song=SongPanorama()
    assert len(song.atlas_and_timeline()["places"])==48
    assert all("industry" in r["layers"] for r in song.atlas_and_timeline(layer="industry")["places"])
    assert any(r["id"]=="quanzhou" for r in song.atlas_and_timeline("泉州")["places"])
    assert song.atlas_and_timeline(1088)["eventWindowYears"]==10
    assert all(abs(e["year"]-1088)<=10 for e in song.atlas_and_timeline(1088)["events"])
    with pytest.raises(ValueError): song.atlas_and_timeline("1492")

def test_people_relations_and_canon():
    a=raw("people")
    people=a["people"]; relations=a["relations"]
    ids={r["id"] for r in people}
    assert len(ids)==len(people)>=120
    assert len({(r["from"],r["to"],r["kind"]["zh"]) for r in relations})==len(relations)>=100
    assert_entries(people)
    assert_registry(a,people+relations)
    assert len(a["groups"])==6
    for r in people:
        for k in ("name","role","description","locator"): bilingual(r[k])
        assert r["born"] is None or isinstance(r["born"],int)
        assert r["died"] is None or isinstance(r["died"],int)
        assert r["born"] is None or r["died"] is None or r["born"]<=r["died"]
    for r in relations:
        assert r["from"] in ids and r["to"] in ids and r["from"]!=r["to"]
        bilingual(r["kind"])
    b=raw("books")
    assert len(b["books"])==8
    assert_entries(b["books"],True);assert_registry(b,b["books"])
    for r in b["books"]:
        for k in ("title","date","author","description","achievement","inquiry"): bilingual(r[k])
        assert r["url"].startswith("https://")
    song=SongPanorama()
    assert "Building Standards" in song.canon("building","en")["title"]
    assert len(song.dataset("people","en")["people"])>=120

def test_museum_read_only_bilingual_and_local_assets():
    data=raw("museum")
    rows=data["treasures"]
    assert len(rows)>=24 and len({x["id"] for x in rows})==len(rows)
    assert {x["category"] for x in rows}=={"painting","ceramics","artifact"}
    for r in rows:
        for k in ("title","date","artist","medium","description"): bilingual(r[k])
        assert r["url"].startswith("https://") and r["image_source"].startswith("https://")
        assert "public domain" in r["license"].casefold() or "cc0" in r["license"].casefold()
        assert (ROOT/"docs"/r["image"]).is_file()
        assert r["width"]>0 and r["height"]>0
    assert_entries(rows)
    song=SongPanorama()
    assert song.museum(limit=1)["total"]==len(rows)
    assert len(song.museum(limit=1)["treasures"])==1
    assert all(r["category"]=="ceramics" for r in song.museum("陶瓷",language="en",limit=30)["treasures"])

def test_calendar_round_trip_and_language():
    song=SongPanorama()
    for civil in ("1901-01-01","2000-02-04","2024-02-29","2026-12-23","2099-12-31"):
        result=song.calendar(civil,"en")
        assert result["calendarKind"]=="mean-solar-teaching-model"
        assert civil in song.calendar(result["modelDate"],"en")["gregorianDates"]
    now=datetime(2026,12,23,15,tzinfo=timezone.utc)
    t=song.today(now=now)
    assert t["timezone"]=="UTC+08:00" and t["hour"]["id"]=="zi"
    for invalid in ("1900-01-01","2026-02-29","2026-1-2","qi:2026-13-01"):
        with pytest.raises(ValueError): song.calendar(invalid)
    with pytest.raises(ValueError): song.dataset("map","fr")
