from pathlib import Path
from mengxi import Catalog
from mengxi.catalog import load_readings
import json,pytest,re,hashlib
ROOT=Path(__file__).resolve().parents[1]
@pytest.mark.parametrize("language",["zh","en"])
def test_reading_coverage(language):
    c=Catalog()
    data=load_readings(language)
    assert set(data)==set(c.entries), (language,len(data))
    assert len({a["title"]+" "+a["text"] for a in data.values()})==619
    for eid,a in data.items():
        assert {"title","text"} <= set(a) <= {"title","text","modernNote"},eid
        if "modernNote" in a:
            assert isinstance(a["modernNote"],str) and len(a["modernNote"].strip())>=10,eid
            assert a["modernNote"] not in a["text"],eid
            assert c.reading(eid,language)["interpretation"]["modernNote"]==a["modernNote"],eid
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


def test_parallel_modern_notes_and_frozen_source():
    zh,en=load_readings("zh"),load_readings("en")
    assert len(zh)==len(en)==619
    assert {k for k in zh if "modernNote" in zh[k]}=={k for k in en if "modernNote" in en[k]}
    assert hashlib.sha256((ROOT/"data/original.json").read_bytes()).hexdigest()=="c41e8557d236f45413a5573be0bf2d070e18f362102b8703bc7eb985169e011c"

@pytest.mark.parametrize(("language","term"),[("zh","肺泡"),("en","alveoli")])
def test_modern_note_is_separate_from_body_search(language,term):
    c=Catalog()
    reading=c.reading("MX490",language)["interpretation"]
    assert term in reading["modernNote"]
    assert term not in reading["text"]
    assert "MX490" not in {x["id"] for x in c.search_reading(term,language)}


def test_historical_reading_notes_are_editorial_not_blanket_disclaimers():
    """Anecdotes, period law and folklore need no generic modern instructions;
    concrete material hazards and scientific facts remain separately available."""
    zh,en=load_readings("zh"),load_readings("en")
    for eid in ("MX169","MX197","MX199","MX200","MX313","MX581","MX616"):
        assert "modernNote" not in zh[eid] and "modernNote" not in en[eid]
    assert "有毒" in zh["MX316"]["modernNote"]
    assert "toxic" in en["MX316"]["modernNote"]
    assert "河豚毒素" in zh["MX599"]["modernNote"]
    assert "tetrodotoxin" in en["MX599"]["modernNote"]
    assert "可靠证据" in zh["MX599"]["modernNote"]
    assert "reliable evidence" in en["MX599"]["modernNote"]
    assert "就医" not in zh["MX599"]["modernNote"]
    assert "seek" not in en["MX599"]["modernNote"].lower()
