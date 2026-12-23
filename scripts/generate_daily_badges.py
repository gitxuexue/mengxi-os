"""Generate deterministic daily Song badges for the static Pages deployment."""
from __future__ import annotations
import argparse
import base64
from datetime import date, datetime
from html import escape
import json,sys
from pathlib import Path
from zoneinfo import ZoneInfo
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'src'))
from mengxi.labs import twelve_qi_date

def badge(title: str, value: str, secondary: str, *, accent: str='#3b6e7c') -> str:
    title,value,secondary=map(escape,(title,value,secondary))
    logo=base64.b64encode((ROOT/'docs/assets/illustrations/brand-favicon.png').read_bytes()).decode('ascii')
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="540" height="108" viewBox="0 0 540 108" role="img" aria-label="{title}: {value}; {secondary}">
<title>{title} · {value}</title>
<rect x="1" y="1" width="538" height="106" rx="8" fill="#faf8f5" stroke="#d5c8b3" stroke-width="2"/>
<image x="12" y="9" width="84" height="90" href="data:image/png;base64,{logo}"/>
<path d="M103 16 V92" fill="none" stroke="{accent}" stroke-opacity=".3"/>
<g font-family="'Noto Sans CJK SC','Microsoft YaHei',sans-serif"><text x="110" y="26" fill="#52675d" font-size="13" letter-spacing=".5">{title}</text><text x="110" y="56" font-family="Georgia,'Noto Serif CJK SC',serif" font-weight="bold" fill="#203c35" font-size="23">{value}</text><text x="110" y="80" font-size="14" fill="#3b6e7c">{secondary}</text></g>
</svg>'''
def render(day: date,destination:Path):
    cal=twelve_qi_date(day.year,day.month,day.day)
    months=['孟春','仲春','季春','孟夏','仲夏','季夏','孟秋','仲秋','季秋','孟冬','仲冬','季冬']
    readings=json.loads((ROOT/'docs/data/vernacular.json').read_text())
    ids=sorted(readings)
    key=ids[(day-date(2000,1,1)).days%len(ids)]
    name=readings[key]['title']
    # Limit rendered title width; no arbitrary rich HTML or user fields.
    name=name[:15]+('…' if len(name)>15 else '')
    destination.mkdir(parents=True,exist_ok=True)
    a=badge('沈括十二气历 · Twelve Qi (model)',f"{cal['modelYear']} · {months[cal['month']-1]} {cal['day']:02d}日",f"{day.isoformat()} · 教学近似 / approximate model")
    b=badge('每日大宋风物 · Daily Song',f"{key} · {name}",f"{day.isoformat()} · 今日一则，温故知新",accent='#b83b2a')
    for filename,content in [('today-12qi.svg',a),('daily-song.svg',b)]:
        (destination/filename).write_text(content+'\n',encoding='utf-8')
    return key
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--date',type=date.fromisoformat);parser.add_argument('--out',type=Path,default=ROOT/'docs/badges');args=parser.parse_args()
    d=args.date or datetime.now(ZoneInfo('Asia/Shanghai')).date()
    print(d,render(d,args.out))
