from pathlib import Path
from mengxi import Catalog
from mengxi.catalog import load_readings
import json,pytest,re
ROOT=Path(__file__).resolve().parents[1]
@pytest.mark.parametrize("language",["zh","en"])
def test_reading_coverage(language):
    c=Catalog()
    data=load_readings(language)
    assert set(data)==set(c.entries), (language,len(data))
    assert len({a["title"]+" "+a["text"] for a in data.values()})==619
    for eid,a in data.items():
        assert set(a)=={"title","text"},eid
        assert isinstance(a["title"],str) and len(a["title"].strip())>=2,eid
        assert isinstance(a["text"],str) and len(a["text"].strip())>=15,eid
        assert a["text"]!=c.entry(eid)["text"],eid
        assert c.reading(eid,language)["original"]==c.entry(eid)["text"],eid
        if language=="en":
            assert re.search(r"[A-Za-z]{3}",a["text"]),eid
            assert not re.search(r"[\u3400-\u9fff]",a["title"]+a["text"]),eid
    assert c.reading("MX309",language)["interpretation"]
    assert any(a["id"]=="MX309" for a in c.search_reading("Bi Sheng" if language=="en" else "毕昇",language))
def test_locale_covers_catalog():
    c=Catalog()
    locale=json.loads((ROOT/"docs/data/locale-en.json").read_text())
    assert set(locale["engines"])==set(c.data["engines"])
    assert set(locale["trails"])==set(c.trails)
    assert set(locale["entities"])==set(c.entities)
    assert set(locale["labs"])==set(c.labs)
    for lid,l in c.labs.items():
        assert set(locale["labs"][lid]["params"])=={p["key"] for p in l["params"]}
        assert set(locale["labs"][lid]["outputs"])=={p["key"] for p in l["outputs"]}

def test_registry_description_matches_schema_limit():
    metadata=json.loads((ROOT/"server.json").read_text())
    assert 1<=len(metadata["description"])<=100
