"""Bounded read-only access to the frozen, searchable 619-entry archive."""
from importlib.resources import files
from pathlib import Path
from functools import lru_cache
from typing import Any
import json
import sqlite3

@lru_cache(maxsize=1)
def load_catalog() -> dict[str, Any]:
    bundled = files("mengxi").joinpath("catalog.json")
    if bundled.is_file():
        data = json.loads(bundled.read_text(encoding="utf-8"))
    else:
        data = json.loads((Path(__file__).resolve().parents[2] / "docs/data/catalog.json").read_text(encoding="utf-8"))
    if len(data["entries"]) != 619:
        raise ValueError("corpus integrity: expected 619 records")
    return data

def bound(limit: int, max_limit: int = 30) -> int:
    if not isinstance(limit, int) or isinstance(limit, bool) or not 1 <= limit <= max_limit:
        raise ValueError(f"limit must be an integer 1–{max_limit}")
    return limit

def summary(x: dict) -> dict:
    return {k:x[k] for k in ("id","title","section","volume","category","engine","summary","source_url")}

class Catalog:
    def __init__(self):
        self.data=load_catalog()
        self.entries={x["id"]:x for x in self.data["entries"]}
        self.entities={x["id"]:x for x in self.data["entities"]}
        self.trails={x["id"]:x for x in self.data["trails"]}
        self.labs={x["id"]:x for x in self.data["labs"]}
    def search(self, query: str, section: str="", category: str="", limit: int=12) -> list[dict]:
        bound(limit)
        if not isinstance(query,str) or len(query)>200:raise ValueError("query must be at most 200 characters")
        tokens=query.casefold().split()
        results=[]
        for e in self.entries.values():
            if section and e["section"]!=section or category and e["category"]!=category:continue
            names=" ".join(self.entities[m["id"]]["name"]+" "+" ".join(m["terms"]) for m in e["entities"])
            text=" ".join([e["id"],e["title"],e["text"],e["summary"],e["category"],names]).casefold()
            if all(t in text for t in tokens):
                score=sum((4 if t in e["title"].casefold() else 0)+(2 if t in names.casefold() else 0)+text.count(t) for t in tokens)
                results.append((score,e))
        return [summary(e) for _,e in sorted(results,key=lambda r:(-r[0],r[1]["id"]))[:limit]]
    def entry(self, entry_id: str) -> dict:
        if entry_id not in self.entries:raise ValueError("entry not found")
        return self.entries[entry_id]
    def related(self, entry_id: str) -> list[dict]:
        e=self.entry(entry_id)
        return [{**summary(self.entry(r["id"])),"shared":r["shared"],"basis":r["basis"]} for r in e["related"]]
    def list_entries(self, section: str="", category: str="", engine: str="", offset: int=0, limit: int=20) -> dict:
        bound(limit)
        if not isinstance(offset,int) or isinstance(offset,bool) or not 0<=offset<=619:raise ValueError("invalid offset")
        es=[e for e in self.entries.values() if (not section or e["section"]==section) and (not category or e["category"]==category) and (not engine or e["engine"]==engine)]
        return {"total":len(es),"offset":offset,"entries":[summary(e) for e in es[offset:offset+limit]]}
    def trail(self, trail_id: str, offset: int=0, limit: int=20) -> dict:
        if trail_id not in self.trails:raise ValueError("trail not found")
        bound(limit)
        if not 0<=offset<=619:raise ValueError("invalid offset")
        t=self.trails[trail_id]
        return {"id":trail_id,"name":t["name"],"description":t["description"],"total":len(t["entries"]),"entries":[summary(self.entry(k)) for k in t["entries"][offset:offset+limit]]}
    def entity(self, entity_id: str, limit: int=20) -> dict:
        if entity_id not in self.entities:raise ValueError("entity not found")
        bound(limit)
        en=self.entities[entity_id]
        return {**{k:v for k,v in en.items() if k!="entries"},"total":len(en["entries"]),"entries":[summary(self.entry(k)) for k in en["entries"][:limit]]}
    def build_sqlite(self, target: Path) -> None:
        """Build a local single-file SQLite FTS5 catalog, including literal text."""
        target=Path(target)
        if target.exists():raise FileExistsError("target exists; choose a fresh database")
        with sqlite3.connect(target) as db:
            db.execute("CREATE TABLE entries(id TEXT PRIMARY KEY,title TEXT, section TEXT, category TEXT, volume TEXT, engine TEXT, body TEXT)")
            db.execute("CREATE VIRTUAL TABLE fulltext USING fts5(id UNINDEXED,title,body,tokenize='trigram')")
            db.executemany("INSERT INTO entries VALUES(?,?,?,?,?,?,?)",[(e["id"],e["title"],e["section"],e["category"],e["volume"],e["engine"],e["text"]) for e in self.entries.values()])
            db.execute("INSERT INTO fulltext SELECT id,title,body FROM entries")
