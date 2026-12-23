"""The 24 explicit, bounded, non-operational educational model kernels."""
from math import sin,cos,pi,sqrt,atan,asin,tan,radians,degrees,log2,floor,isfinite
from typing import Any

def _printing(p):
    t=p["setup"]+p["copies"]*p["print"];return {"total":t,"per":t/p["copies"]}
def _water(p):
    h=(p["a"]*p["h1"]+p["b"]*p["h2"])/(p["a"]+p["b"]);return {"level":h,"exchange":abs(p["a"]*(p["h1"]-h))}
def _tuning(p):
    r=1.5**p["steps"];r/=2**floor(log2(r));return {"frequency":p["base"]*r,"ratio":r}
KERNELS={
 "printing":_printing,
 "declination":lambda p:{"magnetic":(p["heading"]-p["delta"])%360},
 "pinhole":lambda p:{"image":-p["height"]*p["v"]/p["u"],"magnification":p["v"]/p["u"]},
 "moon":lambda p:{"lit":100*(1-cos(2*pi*p["day"]/29.53059))/2,"angle":360*p["day"]/29.53059},
 "layers":lambda p:{"count":p["n"]*(p["n"]+1)*(2*p["n"]+1)/6},
 "segment":lambda p:{"area":p["radius"]**2*(radians(p["theta"])-sin(radians(p["theta"])))/2,"arc":p["radius"]*radians(p["theta"])},
 "density":lambda p:{"density":p["mass"]/p["volume"]},
 "erosion":lambda p:{"depth":p["rate"]*p["years"]/1000},
 "waterlock":_water,
 "stability":lambda p:{"angle":degrees(atan(p["width"]/(2*p["height"])))},
 "string":lambda p:{"frequency":sqrt(p["tension"]/p["density"])/(2*p["length"])},
 "inverseSquare":lambda p:{"lux":p["intensity"]/p["distance"]**2},
 "solar":lambda p:{"decl":degrees(asin(sin(radians(p["tilt"]))*sin(radians(p["longitude"])))),"sector":floor(p["longitude"]/15)},
 "polar":lambda p:{"x":p["radius"]*cos(radians(p["phase"])),"y":p["radius"]*sin(radians(p["phase"]))},
 "tides":lambda p:{"height":p["amp"]*cos(2*pi*p["hour"]/12.42)},
 "rainbow":lambda p:{"angleOut":degrees(asin(sin(radians(p["angle"]))/p["index"]))},
 "baseline":lambda p:{"growth":(p["after"]/p["before"]-1)*100,"ratio":p["after"]/p["before"]},
 "perspective":lambda p:{"projected":p["focal"]*p["height"]/p["distance"]},
 "tuning":_tuning,
 "beats":lambda p:{"beat":abs(p["a"]-p["b"])},
 "gnomon":lambda p:{"shadow":p["height"]/tan(radians(p["alt"]))},
 "frustum":lambda p:{"volume":pi*p["h"]*(p["a"]**2+p["a"]*p["b"]+p["b"]**2)/3},
 "lever":lambda p:{"mass2":p["mass"]*p["left"]/p["right"]},
 "flow":lambda p:{"flow":p["width"]*p["depth"]*p["velocity"]}
}
def compute_lab(lab: dict[str, Any], params: dict[str, float] | None=None) -> dict[str, float]:
    values=params or {}
    if set(values)-{x["key"] for x in lab["params"]}:raise ValueError("unknown parameter")
    p={}
    for m in lab["params"]:
        v=values.get(m["key"],m["default"])
        if not isinstance(v,(int,float)) or isinstance(v,bool) or not isfinite(v) or not m["min"]<=v<=m["max"]:raise ValueError("parameter out of range: "+m["key"])
        p[m["key"]]=v
    result=KERNELS[lab["id"]](p)
    if not all(isfinite(v) for v in result.values()):raise ValueError("nonfinite output")
    return result
