"""Export deterministic, offline corpus exchange files (no model or secrets)."""
from pathlib import Path
import json, argparse, zipfile, hashlib
from mengxi import Catalog
from mengxi import __version__
parser=argparse.ArgumentParser()
parser.add_argument("destination",type=Path)
parser.add_argument("--parquet",action="store_true",help="optional pyarrow export")
a=parser.parse_args(); a.destination.mkdir(parents=True,exist_ok=True)
c=Catalog()
out=a.destination
entries=out/"dream-pool-619.jsonl"
entries.write_text("".join(json.dumps(e,ensure_ascii=False,separators=(",",":"))+"\n" for e in c.entries.values()),encoding="utf8")
meta=out/"dataset-card.json"
meta.write_text(json.dumps({"name":"DreamPool OS 619-entry corpus","version":__version__,"stats":c.data["stats"],"provenance":c.data["provenance"],"language":["zh"],"notes":"Original classical Chinese source, automatically derived metadata and curated reading guides. No modern-edition translation or annotation. Models are separate educational illustrations."},ensure_ascii=False,indent=2)+"\n",encoding="utf8")
db=out/"dreampool.sqlite";c.build_sqlite(db)
files=[entries,meta,db]
if a.parquet:
    import pyarrow as pa
    import pyarrow.parquet as pq
    p=out/"dream-pool-619.parquet"
    pq.write_table(pa.Table.from_pylist([{"id":e["id"],"section":e["section"],"volume":e["volume"],"category":e["category"],"engine":e["engine"],"title":e["title"],"text":e["text"],"metadata_json":json.dumps(e,ensure_ascii=False)} for e in c.entries.values()]),p)
    files.append(p)
with zipfile.ZipFile(out/f"mengxi-os-{__version__}-dataset.zip","w",compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
    for p in files:z.write(p,p.name)
print("exported",len(c.entries),"entries")
