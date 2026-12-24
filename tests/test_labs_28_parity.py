"""V4 contract: all legacy numeric outputs and new educational kernels align."""
from __future__ import annotations
import datetime
import json
import math
from pathlib import Path
import random
import subprocess
import pytest
from mengxi.labs import compute_lab, twelve_qi_date, weiqi_exact
ROOT=Path(__file__).resolve().parents[1]
LABS=json.loads((ROOT/"data/labs.json").read_text(encoding="utf-8"))
LEGACY_IDS=("printing","declination","pinhole","moon","layers","segment","density","erosion","waterlock","stability","string","inverseSquare","solar","polar","tides","rainbow","baseline","perspective","tuning","beats","gnomon","frustum","lever","flow")
NEW_IDS=("weiqi","junliang","twelve_qi_cal","water_clock")
NODE_EVAL="""import fs from 'node:fs';
import {computeLab,exactWeiQi,twelveQiDate} from './web/src/labs/lab-engine.js';
const cases=JSON.parse(fs.readFileSync(0,'utf8'));
let result=cases.map(c=>{try{return {value:computeLab(c.lab,c.params)}}catch(e){return {error:true}}});
console.log(JSON.stringify(result));"""
def js(cases):
    return json.loads(subprocess.check_output(["node","--input-type=module","-e",NODE_EVAL],cwd=ROOT,input=json.dumps(cases,ensure_ascii=False),text=True))

def test_28_catalog_contract():
    assert tuple(x["id"] for x in LABS)==LEGACY_IDS+NEW_IDS
    assert all(x["v4"]["historical"]["zh"] and x["v4"]["historical"]["en"] for x in LABS)
    assert all(x["v4"]["limitations"]["zh"] and x["v4"]["limitations"]["en"] for x in LABS)
    assert all(x["entries"] for x in LABS)
    # Old public parameter/output signatures remain frozen.
    assert [(x["id"],tuple(p["key"] for p in x["params"]),tuple(o["key"] for o in x["outputs"])) for x in LABS[:24]]==[
      ("printing",("setup","copies","print"),("total","per")),
      ("declination",("heading","delta"),("magnetic",)),
      ("pinhole",("height","u","v"),("image","magnification")),
      ("moon",("day",),("lit","angle")),
      ("layers",("n",),("count",)),
      ("segment",("radius","theta"),("area","arc")),
      ("density",("mass","volume"),("density",)),
      ("erosion",("rate","years"),("depth",)),
      ("waterlock",("a","b","h1","h2"),("level","exchange")),
      ("stability",("width","height"),("angle",)),
      ("string",("length","tension","density"),("frequency",)),
      ("inverseSquare",("intensity","distance"),("lux",)),
      ("solar",("longitude","tilt"),("decl","sector")),
      ("polar",("radius","phase"),("x","y")),
      ("tides",("amp","hour"),("height",)),
      ("rainbow",("angle","index"),("angleOut",)),
      ("baseline",("before","after"),("growth","ratio")),
      ("perspective",("height","distance","focal"),("projected",)),
      ("tuning",("base","steps"),("frequency","ratio")),
      ("beats",("a","b"),("beat",)),
      ("gnomon",("height","alt"),("shadow",)),
      ("frustum",("a","b","h"),("volume",)),
      ("lever",("mass","left","right"),("mass2",)),
      ("flow",("width","depth","velocity"),("flow",)),
    ]
    ledger=next(x for x in LABS if x["id"]=="junliang")
    assert {p["key"] for p in ledger["params"]}=={"guests","servings","stock"}

def cases_for(lab):
    default={m["key"]:m["default"] for m in lab["params"]}
    result=[default]+[{m["key"]:m[key] for m in lab["params"]} for key in ("min","max")]
    for m in lab["params"]:
        for key in ("min","max"):
            result.append({**default,m["key"]:m[key]})
        result.append({**default,m["key"]:m["min"]+(m["max"]-m["min"])*.5})
    rng=random.Random(1139)
    for _ in range(16):
        params={}
        for m in lab["params"]:
            n=round((m["max"]-m["min"])/m["step"])
            value=min(m["max"],m["min"]+rng.randint(0,n)*m["step"])
            params[m["key"]]=int(value) if all(isinstance(m[k],int) for k in ("min","max","step")) else value
        result.append(params)
    if lab["id"] in NEW_IDS:
        keys={
            "weiqi":{"size"},
            "junliang":{"guests","servings","stock"},
            "twelve_qi_cal":{"year","month","day"},
            "water_clock":set(),
        }[lab["id"]]
        result=[p for p in result if all(p[k]==int(p[k]) for k in keys)]
    if lab["id"]=="twelve_qi_cal":
        valid=[]
        for p in result:
            try:datetime.date(int(p["year"]),int(p["month"]),int(p["day"]));valid.append(p)
            except ValueError:pass
        result=valid+[{"year":2000,"month":2,"day":29},{"year":2099,"month":12,"day":31},{"year":1901,"month":1,"day":1}]
    return result

@pytest.mark.parametrize("lab",LABS,ids=[l["id"] for l in LABS])
def test_python_js_default_extrema_edges_and_seeded_parity(lab):
    ps=cases_for(lab)
    expected=[compute_lab(lab,p) for p in ps]
    actual=js([{"lab":lab,"params":p} for p in ps])
    assert len(expected)==len(actual) and len(ps)>=15
    for p,py,web in zip(ps,expected,actual):
        assert not web.get("error"),(lab["id"],p,web)
        assert set(py)==set(web["value"])=={o["key"] for o in lab["outputs"]}
        for k,a in py.items():
            b=web["value"][k]
            assert math.isfinite(a) and math.isfinite(b)
            assert math.isclose(a,b,rel_tol=1e-9,abs_tol=1e-9),(lab["id"],p,k,a,b)

@pytest.mark.parametrize("lab",LABS,ids=[l["id"] for l in LABS])
def test_invalid_params_both_runtimes(lab):
    m=lab["params"][0]
    invalid=[{"unsupported":1},{m["key"]:m["max"]+max(1,m["step"])},{m["key"]:m["min"]-max(1,m["step"])},{m["key"]:True}]
    if lab["id"]=="weiqi":invalid.append({"size":12.5})
    if lab["id"]=="junliang":invalid.append({"guests":12.5})
    if lab["id"]=="twelve_qi_cal":invalid.extend([{"year":2025,"month":2,"day":29},{"year":2026,"month":4,"day":31},{"year":2026.5}])
    for p,result in zip(invalid,js([{"lab":lab,"params":p} for p in invalid])):
        with pytest.raises(ValueError):compute_lab(lab,p)
        assert result=={"error":True},(lab["id"],p,result)

def test_exact_integer_and_approx_calendar():
    assert weiqi_exact(2)=="81" and weiqi_exact(3)=="19683"
    assert weiqi_exact(19)==str(3**361) and len(weiqi_exact(19))==173
    code="""import {exactWeiQi,twelveQiDate} from './web/src/labs/lab-engine.js';console.log(JSON.stringify({n:exactWeiQi(19),d:twelveQiDate(2000,2,4)}));"""
    r=json.loads(subprocess.check_output(["node","--input-type=module","-e",code],cwd=ROOT,text=True))
    assert r["n"]==weiqi_exact(19)
    assert r["d"]==twelve_qi_date(2000,2,4)=={"modelYear":2000,"month":1,"day":1,"solarLongitude":315.0,"elapsed":0.0}
    assert twelve_qi_date(2000,2,3)["modelYear"]==1999
    assert twelve_qi_date(2026,6,21)["solarLongitude"]==pytest.approx(90,abs=3)
    with pytest.raises(ValueError):twelve_qi_date(2025,2,29)


def test_all_lab_boundary_contracts_batched():
    """Keep every lab's basic parity and invalid input in the fast gate with one Node startup."""
    valid = []
    invalid = []
    for lab in LABS:
        for key in ("default", "min", "max"):
            valid.append({"lab":lab,"params":{p["key"]:p[key] for p in lab["params"]}})
        m=lab["params"][0]
        invalid.extend({"lab":lab,"params":p} for p in (
            {"unsupported":1},{m["key"]:m["max"]+max(1,m["step"])},
            {m["key"]:m["min"]-max(1,m["step"])},{m["key"]:True}))
    results=js(valid+invalid)
    assert len(results)==len(valid)+len(invalid)
    for case, result in zip(valid, results):
        expected=compute_lab(case["lab"],case["params"])
        actual=result["value"]
        assert set(expected)==set(actual)=={o["key"] for o in case["lab"]["outputs"]}
        assert all(math.isfinite(x) and math.isclose(x,actual[k],rel_tol=1e-9,abs_tol=1e-9) for k,x in expected.items())
    for case, result in zip(invalid, results[len(valid):]):
        with pytest.raises(ValueError):
            compute_lab(case["lab"],case["params"])
        assert result=={"error":True}
