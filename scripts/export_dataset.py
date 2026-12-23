"""Export deterministic, offline corpus exchange files (no model or secrets)."""
from pathlib import Path
import json, argparse, zipfile, hashlib
from mengxi import Catalog, SongPanorama
from mengxi import __version__
from mengxi.catalog import load_readings
parser=argparse.ArgumentParser()
parser.add_argument("destination",type=Path)
parser.add_argument("--parquet",action="store_true",help="optional pyarrow export")
a=parser.parse_args(); a.destination.mkdir(parents=True,exist_ok=True)
c=Catalog()
song=SongPanorama()
panorama_counts={"treasures":len(song.dataset("museum")["treasures"]),"hours":len(song.dataset("hours")["hours"]),"places":len(song.dataset("map")["places"]),"people":len(song.dataset("people")["people"]),"relations":len(song.dataset("people")["relations"]),"events":len(song.dataset("timeline")["events"]),"books":len(song.dataset("books")["books"])}
out=a.destination
entries=out/"dream-pool-619.jsonl"
readings = {lang: load_readings(lang) for lang in ("zh","en")}
records=[{**e, "accessible_accounts":{lang:rd.get(e["id"]) for lang,rd in readings.items()}} for e in c.entries.values()]
entries.write_text("".join(json.dumps(e,ensure_ascii=False,separators=(",",":"))+"\n" for e in records),encoding="utf8")
meta=out/"dataset-card.json"
meta.write_text(json.dumps({"name":"DreamPool OS 619-entry corpus","version":__version__,"stats":c.data["stats"],"provenance":c.data["provenance"],"language":["zh","en"],"reading_counts":{lang:len(rd) for lang,rd in readings.items()},"panorama_counts":panorama_counts,"notes":"Classical original text plus independently authored plain-language reading accounts, separate from the original. No modern-edition translation or annotation is distributed. Models are separate educational illustrations."},ensure_ascii=False,indent=2)+"\n",encoding="utf8")
db=out/"dreampool.sqlite";c.build_sqlite(db)
import sqlite3
with sqlite3.connect(db) as con:
    con.execute("CREATE TABLE accessible_accounts(entry_id TEXT NOT NULL,language TEXT NOT NULL,title TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(entry_id,language),FOREIGN KEY(entry_id) REFERENCES entries(id))")
    con.executemany("INSERT INTO accessible_accounts VALUES (?,?,?,?)",[(eid,lang,a["title"],a["text"]) for lang,rd in readings.items() for eid,a in rd.items()])

questions = Path(__file__).resolve().parents[1] / "docs/data/journey-questions.json"
question_bank = json.loads(questions.read_text(encoding="utf8"))
if set(question_bank) != set(c.entries):
    raise ValueError("Question bank coverage must match the frozen catalog")
files=[entries,meta,db,questions]
if a.parquet:
    import pyarrow as pa
    import pyarrow.parquet as pq
    p=out/"dream-pool-619.parquet"
    pq.write_table(pa.Table.from_pylist([{"id":e["id"],"section":e["section"],"volume":e["volume"],"category":e["category"],"engine":e["engine"],"title":e["title"],"text":e["text"],"metadata_json":json.dumps(e,ensure_ascii=False)} for e in records]),p)
    files.append(p)
with zipfile.ZipFile(out/f"mengxi-os-{__version__}-dataset.zip","w",compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for p in files:z.write(p,p.name)
    for p in sorted((Path(__file__).resolve().parents[1] / "data/song").glob("*.json")):
        z.write(p, "song/"+p.name)
print("exported",len(c.entries),"entries")
