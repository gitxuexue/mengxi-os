"""The 28 explicit, bounded, non-operational educational model kernels."""
from math import sin,cos,pi,sqrt,atan,asin,tan,radians,degrees,log2,log10,floor,isfinite
from typing import Any
from datetime import date

def _printing(p):
    t=p["setup"]+p["copies"]*p["print"];return {"total":t,"per":t/p["copies"]}
def _water(p):
    h=(p["a"]*p["h1"]+p["b"]*p["h2"])/(p["a"]+p["b"]);return {"level":h,"exchange":abs(p["a"]*(p["h1"]-h))}
def _tuning(p):
    r=1.5**p["steps"];r/=2**floor(log2(r));return {"frequency":p["base"]*r,"ratio":r}
def weiqi_exact(size: int) -> str:
    """Three-state configuration count (not legal Go positions)."""
    if type(size) is not int or not 2 <= size <= 25:
        raise ValueError("board size must be an integer from 2 to 25")
    return str(3 ** (size * size))


def twelve_qi_date(year: int, month: int, day: int) -> dict[str, float]:
    """Mean solar-year teaching approximation, NOT an astronomical ephemeris.

    Epoch 2000-02-04 anchors the start-of-spring month; the year is 365.2422 days,
    divided into twelve equal intervals. The conventional first longitude is
    315 degrees, but actual solar terms require an ephemeris and time zone.
    """
    if any(type(v) is not int for v in (year,month,day)) or not 1901 <= year <= 2099:
        raise ValueError("invalid teaching calendar date")
    civil=date(year,month,day)
    y=365.2422
    offset=(civil-date(2000,2,4)).days
    cycle=floor(offset/y)
    elapsed=offset-cycle*y
    segment=y/12
    month0=min(11,floor(elapsed/segment))
    return {"modelYear":2000+cycle,"month":month0+1,
            "day":floor(elapsed-month0*segment)+1,
            "solarLongitude":(315+elapsed/y*360)%360,"elapsed":elapsed}


def _whole(p,key):
    x=p[key]
    if not isinstance(x,(int,float)) or x != int(x):raise ValueError("integer required: "+key)
    return int(x)


def _weiqi(p):
    n=_whole(p,"size")
    log=n*n*log10(3)
    whole=floor(log)
    return {"statesLog10":log,"digits":whole+1,"mantissa":10**(log-whole)}


def _travel_ledger(p):
    guests,servings,stock=(_whole(p,k) for k in ("guests","servings","stock"))
    required=guests*servings
    return {"required":required,"balance":stock-required,"coverage":min(100,stock/required*100)}


def _water_clock(p):
    period=p["volume"]/p["rate"]
    # Epsilon handles the same mathematically exact bucket boundary in both runtimes.
    ticks=floor(p["elapsed"]*p["rate"]/p["volume"]+1e-12)
    fill=max(0,min(p["volume"],p["elapsed"]*p["rate"]-ticks*p["volume"]))
    return {"period":period,"ticks":ticks,"fill":fill,"phase":fill/p["volume"]*100}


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
 "flow":lambda p:{"flow":p["width"]*p["depth"]*p["velocity"]},
 "weiqi":_weiqi,
 "junliang":_travel_ledger,
 "twelve_qi_cal":lambda p:twelve_qi_date(*(_whole(p,k) for k in ("year","month","day"))),
 "water_clock":_water_clock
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
