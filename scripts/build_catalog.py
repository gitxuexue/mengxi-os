"""Compile an auditable, deterministic catalog from the frozen ancient-text transcription.
No network, model keys or modern translation content is needed."""
from pathlib import Path
import collections
import hashlib
import json
import random
import re
import urllib.parse

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
OUT = ROOT / "docs" / "data"
ENGINE_NAMES = {
    "scilab": ("格物实验室", "从日月运行到百工巧技，沿着沈括的观察逐一动手探究。"),
    "court": ("辨证书院", "翻看古书、寻找证据，重走沈括辨名考据之路。"),
    "strategy": ("大宋政事馆", "循着官署、公文、税赋与制度，看大宋朝廷如何运转。"),
    "theater": ("名士小剧场", "走近士人生活，听那些流传在宋代的谈笑与轶闻。"),
    "audio": ("律吕声坊", "从钟磬琴瑟到律吕音高，听一听宋人的乐律知识。"),
    "artifact": ("器物书画馆", "从精巧器物与历代绘画中，领略匠人的心思和笔墨的妙处。"),
    "xfiles": ("梦溪异志", "收录雷电怪迹、异物与梦境，随沈括一起探寻其中的疑问。"),
    "atlas": ("大宋博物志", "沿山川湖海看自然物产与四时风土，读一部宋代博物志。"),
}
CAT_ROUTE = {
 "故事":"strategy","辨证":"court","乐律":"audio","象数":"scilab","人事":"theater",
 "官政":"strategy","权智":"strategy","艺文":"theater","书画":"artifact","技艺":"scilab",
 "器用":"artifact","神奇":"xfiles","异事（异疾附）":"xfiles","异事":"xfiles",
 "谬误（谲诈附）":"court","讥谑（谬误附）":"theater","杂志一":"atlas","杂志二":"atlas",
 "杂志":"atlas","药议":"atlas","续笔谈":"theater"
}
EN_SECTION={"正编":"Main text","补笔谈":"Supplement","续笔谈":"Continuation"}
CN="一二三四五六七八九"
PRIMARY_TRAIL={"故事":"capital","辨证":"law","乐律":"sound","象数":"sky","人事":"scholar","官政":"government","权智":"government","艺文":"poetry","书画":"paint","技艺":"craft","器用":"craft","神奇":"mystery","异事（异疾附）":"mystery","异事":"mystery","谬误（谲诈附）":"law","讥谑（谬误附）":"humor","杂志一":"nature","杂志二":"nature","杂志":"nature","药议":"medicine","续笔谈":"continuation"}
LENSES = {
    "scilab": ("观察记录", "沈括亲眼看见了怎样的现象？不妨顺着他的观察想一想。"),
    "court": ("找出证据", "沈括依据哪一条旧记载，又作出了怎样的判断？"),
    "strategy": ("制度档案", "这里有哪些人物、官署和规矩？理解事情的来龙去脉。"),
    "theater": ("人物与语境", "留意人物在原文中的言行，体会这一段故事的妙处。"),
    "audio": ("听见文字", "从原文找出乐器、音高与节奏的记载，试着想象当年的声音。"),
    "artifact": ("展品档案", "细看沈括记录的器物形制、材料或画面，从实物线索入手。"),
    "xfiles": ("证词档案", "哪些是沈括见到的，哪些是旁人传说的，他自己又怎么想？"),
    "atlas": ("博物卡", "留意笔记中的地点、物产及四时风物，沿线索追寻。"),
}

def load(name): return json.loads((DATA/name).read_text(encoding="utf8"))
def dump(name, data): OUT.mkdir(parents=True,exist_ok=True); (OUT/name).write_text(json.dumps(data,ensure_ascii=False,separators=(",",":"))+"\n",encoding="utf8")
def volume_num(vol):
 s=vol.removeprefix("卷")
 if "十" in s:
  a,b=s.split("十"); return (CN.index(a)+1 if a else 1)*10+(CN.index(b)+1 if b else 0)
 return CN.index(s)+1
def source_url(e):
 part=f"卷{volume_num(e['volume']):02}" if e["section"]=="正编" else {"补笔谈":"補筆談","续笔谈":"續筆談"}[e["section"]]
 return "https://zh.wikisource.org/zh-hans/"+urllib.parse.quote("夢溪筆談/"+part)
def split_terms(s): return s.split("|")
def excerpts(t):
 out=[s.strip() for s in re.split(r"(?<=[。！？；])|\n",t) if len(s.strip())>=7]
 if not out:out=[t.strip()]
 return out
def excerpt(t):
 s=excerpts(t)[0]
 return s[:54]+("…" if len(s)>54 else "")
def has_terms(t,terms):return [a for a in split_terms(terms) if a in t]
def main():
 raw=load("original.json"); ex=load("exhibitions.json"); feat=load("featured.json"); labs=load("labs.json")
 assert len(raw)==619 and collections.Counter(e["section"] for e in raw)=={"正编":517,"补笔谈":91,"续笔谈":11}
 ids={e["id"] for e in raw}; entries=[]; entities={}; memberships=collections.defaultdict(list)
 for typ, rows in (("person",ex["people"]),("place",ex["places"]),("concept",ex["concepts"])):
  for i,row in enumerate(rows,1):
   k=f"{typ}-{i:02}";name,aliases,*details=row
   en={"id":k,"name":name,"type":typ,"aliases":split_terms(aliases)}
   if typ=="place":en.update(lat=details[0],lon=details[1],context=details[2])
   elif typ=="person":en.update(period=details[0],context=details[1])
   entities[k]=en
 lab_by_id={l["id"]:l for l in labs}
 trails={row[0]:{"id":row[0],"name":row[1],"description":row[2],"keywords":split_terms(row[3]),"fallback_category":row[4],"entries":[]} for row in ex["trails"]}
 for e in raw:
  text=e["text"];c=e["category"];engine=CAT_ROUTE[c];f=feat.get(e["id"],{})
  if e["id"] in ("MX440","MX424","MX436","MX214","MX554"):engine="scilab"
  if e["id"]=="MX360":engine="xfiles"
  if re.search(r"弩机|神臂弓|兵车|军器监|火药",text): # historical reading only
   if engine=="scilab":engine="court"
  entry={**e,"engine":engine,"title":f.get("title",excerpt(text).rstrip("。！？；…")[:23]),"summary":f.get("description",excerpt(text)),"curated":bool(f),"subtitle":f.get("subtitle",f"{e['section']} · {c} · {ENGINE_NAMES[engine][0]}"),"section_en":EN_SECTION[e["section"]],"source_url":source_url(e),"reading_minutes":max(1,round(len(text)/140)),"lens":LENSES[engine][0],"prompt":LENSES[engine][1]}
  if f.get("category_en"):entry["title_en"]=f["category_en"]
  if f.get("lab"):entry["lab"]=f["lab"]
  matched=[]
  for k,entity in entities.items():
   ms=[alias for alias in entity["aliases"] if alias in text]
   if ms:matched.append({"id":k,"terms":ms});memberships[k].append(e["id"])
  entry["entities"]=matched
  trails_found=[]
  primary=PRIMARY_TRAIL[c]
  if e["section"]!="正编" and e["section"]=="续笔谈": primary="continuation"
  for k,tr in trails.items():
   hits=sum(key in text for key in tr["keywords"])
   if hits>=2 or k==primary:trails_found.append((k,hits))
  if e["section"]!="正编" and "continuation" not in [k for k,_ in trails_found]:trails_found.append(("continuation",0))
  trail_ids=[primary]+[k for k,_ in sorted(trails_found,key=lambda row:(-row[1],row[0])) if k!=primary][:5]
  entry["trails"]=list(dict.fromkeys(trail_ids))
  for k in entry["trails"]:trails[k]["entries"].append(e["id"])
  entry["evidence"]=excerpts(text)[:4]
  entries.append(entry)
 by_id={e["id"]:e for e in entries}
 for e in entries:
  # Same-category distractors are real source excerpts from other articles.
  rng=random.Random(e["id"]);options=[r for r in entries if r["id"]!=e["id"] and r["category"]==e["category"]]
  if len(options)<3:options += [r for r in entries if r["id"]!=e["id"] and r not in options]
  options=[r for r in options if excerpt(r["text"]).rstrip("…") not in e["text"]]
  correct=excerpt(e["text"])
  choices=[{"entry":e["id"],"quote":correct}]+[{"entry":r["id"],"quote":excerpt(r["text"])} for r in rng.sample(options,3)]
  rng.shuffle(choices);e["quiz"]={"question":"哪一段原典确实出自本条？","choices":choices,"answer":next(i for i,r in enumerate(choices) if r["entry"]==e["id"])}
  a={r["id"] for r in e["entities"]}
  def score(r):
   b={q["id"] for q in r["entities"]}; shared=a&b
   return (len(shared)*4/(max(1,len(a|b))) + (r["category"]==e["category"])*0.7+len(set(r["trails"])&set(e["trails"]))*0.1)
  candidates=sorted((r for r in entries if r["id"]!=e["id"]),key=lambda r:(-score(r),r["id"]))[:6]
  e["related"]=[{"id":r["id"],"shared":sorted(a&{q["id"] for q in r["entities"]})[:4],"basis":"共现词与分类"} for r in candidates]
  assert e["trails"] and len(e["related"])==6 and len(e["quiz"]["choices"])==4
  if e.get("lab"):assert e["lab"] in lab_by_id
 for lab in labs:
  assert set(lab["entries"])<=ids and lab["entries"]
 for k,en in entities.items():en["entries"]=memberships[k]
 # Only include entities actually mentioned; modern geographic points are schematic.
 entities={k:v for k,v in entities.items() if v["entries"]}
 stats={"entries":len(entries),"sections":dict(collections.Counter(e["section"] for e in entries)),"categories":dict(collections.Counter(e["category"] for e in entries)),"engines":dict(collections.Counter(e["engine"] for e in entries)),"glyph_entries":sum(bool(e["glyphs"]) for e in entries),"descriptive_glyph_entries":sum(e["glyph_note"] for e in entries),"curated":sum(e["curated"] for e in entries),"labs":len(labs),"trails":len(trails),"entities":len(entities),"entity_links":sum(len(e["entities"]) for e in entries),"related_links":sum(len(e["related"]) for e in entries)}
 assert len(stats["engines"])==8 and all(t["entries"] for t in trails.values())
 for k,tr in trails.items():tr["entries"]=sorted(set(tr["entries"]))
 dump("catalog.json",{"version":"1.0.0","stats":stats,"engines":{k:{"name":v[0],"description":v[1]}for k,v in ENGINE_NAMES.items()},"entries":entries,"entities":list(entities.values()),"trails":list(trails.values()),"labs":labs,"provenance":{"source":"沈括《梦溪笔谈》古籍正文；依据底本条目边界分为619条，辅助维基文库异本校对生僻字。未收录现代译注。","cross_edition":"source_url 为卷级公共异本，文字与标点可能有异。","annotations":"自动生成的索引、标题、主题、选择题和共现关联均是阅读工具；专题导读为原创编辑文字。","verified_original_sha256":hashlib.sha256((DATA/"original.json").read_bytes()).hexdigest(),"dates":"地图坐标为现代近似地点，不是历史疆域；候选地名可能同名。"} })
 print(json.dumps(stats,ensure_ascii=False,indent=2))

if __name__=="__main__":main()
