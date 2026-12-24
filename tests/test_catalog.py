import json
import math
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import pytest
from mengxi import Catalog, compute_lab
ROOT=Path(__file__).resolve().parents[1]

def test_full_corpus():
    c=Catalog()
    assert len(c.entries)==619
    assert list(c.entries)==[f"MX{i:03}" for i in range(1,620)]
    assert c.data["stats"]["sections"]=={"正编":517,"补笔谈":91,"续笔谈":11}
    assert len(c.data["engines"])==8 and len(c.trails)==24 and len(c.labs)==28
    for x in c.entries.values():
        assert x["text"].strip() and x["source_url"].startswith("https://zh.wikisource.org/")
        assert "【译文】" not in x["text"] and "【注释】" not in x["text"] and "〖image" not in x["text"]
        assert x["trails"] and all(t in c.trails for t in x["trails"])
        assert all(x["id"] in c.trails[t]["entries"] for t in x["trails"])
        assert len(x["related"])==6 and all(r["id"] in c.entries and r["id"]!=x["id"] for r in x["related"])
        quiz=x["quiz"];answer=quiz["choices"][quiz["answer"]]
        assert len(quiz["choices"])==4 and answer["entry"]==x["id"]
        assert answer["quote"].rstrip("…") in x["text"]
        for option in quiz["choices"]:
            assert option["quote"].rstrip("…") in c.entry(option["entry"])["text"]
            if option["entry"]!=x["id"]:assert option["quote"].rstrip("…") not in x["text"]
        assert all(z["id"] in c.entities for z in x["entities"])
    assert c.search("毕昇")[0]["id"]=="MX309"
    assert c.search("磁石")
    assert c.list_entries(section="续笔谈")["total"]==11
    assert len(c.related("MX309"))==6

def test_sqlite(tmp_path):
    c=Catalog();db=tmp_path/"mengxi.sqlite";c.build_sqlite(db)
    with sqlite3.connect(db) as con:
        assert con.execute("SELECT count(*) FROM entries").fetchone()[0]==619
        assert con.execute("SELECT count(*) FROM fulltext").fetchone()[0]==619
        assert con.execute("SELECT id FROM fulltext WHERE fulltext MATCH ?",("胶泥刻",)).fetchone()==("MX309",)
    with pytest.raises(FileExistsError):c.build_sqlite(db)

@pytest.mark.parametrize("lab_id", list(Catalog().labs))
def test_lab_bounds_and_parity(lab_id):
    lab=Catalog().labs[lab_id]
    for key in ("default","min","max"):
        params={m["key"]:m[key] for m in lab["params"]}
        a=compute_lab(lab,params)
        code="import {computeLab} from './web/src/labs/lab-engine.js'; const x=JSON.parse(process.argv[1]); console.log(JSON.stringify(computeLab(x.lab,x.params)));"
        b=json.loads(subprocess.check_output(["node","--input-type=module","-e",code,json.dumps({"lab":lab,"params":params},ensure_ascii=False)],cwd=ROOT,text=True))
        assert a.keys()==b.keys() and all(math.isclose(a[k],b[k],rel_tol=1e-9,abs_tol=1e-9) for k in a)
        assert set(a)=={o["key"] for o in lab["outputs"]}
    m=lab["params"][0]
    with pytest.raises(ValueError):compute_lab(lab,{m["key"]:m["max"]+1})
    with pytest.raises(ValueError):compute_lab(lab,{"unsupported":1})

def test_astronomy_and_water_sanity():
    c=Catalog()
    assert compute_lab(c.labs["moon"],{"day":0})["lit"]==0
    assert math.isclose(compute_lab(c.labs["moon"],{"day":29.53059/2})["lit"],100,abs_tol=1e-9)
    assert compute_lab(c.labs["layers"],{"n":3})["count"]==14
    p={"a":40,"b":60,"h1":4,"h2":1};r=compute_lab(c.labs["waterlock"],p)
    assert r["level"]==pytest.approx((40*4+60*1)/100)
    assert compute_lab(c.labs["declination"],{"heading":2,"delta":6})["magnetic"]==356

def test_mcp_actual_stdio():
    import asyncio
    from mcp import ClientSession, StdioServerParameters
    from mcp.client.stdio import stdio_client
    async def run():
        async with stdio_client(StdioServerParameters(command=sys.executable,args=["-m","mengxi.mcp_server"],env=dict(os.environ))) as (reader,writer):
            async with ClientSession(reader,writer) as sess:
                await sess.initialize()
                assert len((await sess.list_tools()).tools)==21
                assert len((await sess.list_resources()).resources)==6
                assert len((await sess.list_resource_templates()).resourceTemplates)==1
                assert len((await sess.list_prompts()).prompts)==4
                res=await sess.call_tool("search_entries",{"query":"毕昇"})
                assert not res.isError and "MX309" in str(res)
                lab=await sess.call_tool("run_experiment",{"lab_id":"layers","params":{"n":3}})
                assert not lab.isError and "14" in str(lab)
    asyncio.run(run())
