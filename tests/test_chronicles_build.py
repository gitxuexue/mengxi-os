"""The Markdown-only Chronicles CMS is deterministic, safe and faithful to source."""
from __future__ import annotations

from copy import deepcopy
from datetime import date, timedelta
from email.utils import parsedate_to_datetime
import hashlib
import importlib.util
import json
from pathlib import Path
import shutil
import xml.etree.ElementTree as ET

import pytest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location("build_chronicles",ROOT/"scripts/build_chronicles.py")
cms=importlib.util.module_from_spec(spec)
spec.loader.exec_module(cms)

def get(path):
    return json.loads(path.read_text(encoding="utf-8"))

def load_index(root):
    data=get(root/"docs/data/chronicles-index.json")
    rows=list(data["articles"])
    for page in data.get("more_pages",[]):
        rows.extend(get(root/"docs/data"/page)["articles"])
    return sorted(rows,key=lambda x:x["order"])


def write_source(path,meta,body):
    front="---\n"+"\n".join(k+": "+json.dumps(v,ensure_ascii=False,separators=(",",":")) for k,v in meta.items())+"\n---\n"
    path.write_bytes(front.encode()+body)

def test_each_author_source_and_translation_match_published_shard():
    people,timeline,entries=cms.registry(ROOT)
    sources=sorted(p for p in (ROOT/"data/chronicles").glob("[0-9]*.md") if not p.name.endswith(".en.md"))
    assert len(sources)>=5
    for p in sources:
        meta,body=cms.split_frontmatter(p.read_bytes())
        idx,article=cms.compile_article(p,ROOT,people,timeline,entries)
        assert article["source_sha256"]==hashlib.sha256(body).hexdigest()
        assert idx["title_zh"]==body.decode().splitlines()[0][2:]
        published=get(ROOT/"docs/data/chronicles"/f"{meta['slug']}.json")
        assert published==article
        assert type(idx["featured"]) is bool
        assert idx["featured"] is meta.get("featured", False)
        assert len(article["blocks_en"])==len(article["blocks_zh"])
        if article["translation_status"]=="unavailable":
            assert article["blocks_en"]==article["blocks_zh"]
        else:
            assert idx["title_en"]!=idx["title_zh"]
        assert all(isinstance(a["anchor"], int) and 0<=a["anchor"]<len(article["blocks_zh"]) for a in article["annotations"])
        assert "highlight_quotes" not in idx and "excerpt_zh" not in idx and "excerpt_en" not in idx
        for quote in article["highlight_quotes"]:
            matches=[i for i,(z,e) in enumerate(zip(article["blocks_zh"],article["blocks_en"]))
                     if z["type"]=="paragraph" and quote["zh"] in z["text"] and quote["en"] in e["text"]]
            assert len(matches)==1

def test_mirrors_reverse_map_actual_ids_and_context_notes():
    cms.build(check=True)
    data=get(ROOT/"docs/data/chronicles-index.json")
    assert data["schema_version"]==2
    assert data["people_count"]==len(cms.registry(ROOT)[0])
    full=load_index(ROOT)
    assert len(full)==data["article_count"]
    assert len(full)>=5
    assert [r["slug"] for r in full if r["featured"]] == ["shen-kuo-1096"]
    # Budget the first publication without preventing 20+ future articles.
    initial = {"shen-kuo-1096","wang-anshi-zhongshan","zhang-dun-cliff","mi-fu-madness","li-qingzhao-courtyard"}
    assert len(cms.json_bytes({"schema_version":2,"articles":[r for r in full if r["slug"] in initial]})) < 6_000
    assert (ROOT/"docs/data/chronicles-index.json").stat().st_size < 20_000
    assert all("blocks_zh" not in r and "blocks_en" not in r for r in full)
    by=get(ROOT/"docs/data/chronicles-by-figure.json")
    assert "shen-kuo-1096" in by["shen"]
    assert "wang-anshi-zhongshan" in by["wang"]
    assert "zhang-dun-cliff" in by["zhang_dun"]
    assert "mi-fu-madness" in by["mi_fu"]
    assert "li-qingzhao-courtyard" in by["li_qz"]
    people,timeline,entries=cms.registry(ROOT)
    for row in full:
        assert row["figure_id"] in people
        assert row["slug"] in by[row["figure_id"]]
        assert all(eid in entries for eid in row["related_entries"])
        assert all(eid in timeline for eid in row["timeline_event_ids"])


def test_rss_rfc822_canonical_links_order_and_freshness():
    root=ET.parse(ROOT/"docs/rss.xml").getroot()
    assert root.tag=="rss" and root.get("version")=="2.0"
    items=root.findall("./channel/item")
    index=load_index(ROOT)
    expected=sorted(index,key=lambda a:(a["published_at"],a["order"]),reverse=True)
    assert len(items)==len(expected)
    for item,row in zip(items,expected):
        assert item.findtext("title")==row["title_zh"]
        assert item.findtext("link")==cms.article_link(row["slug"])==item.findtext("guid")
        assert item.findtext("description")==cms.summary(get(ROOT/"docs/data/chronicles"/f"{row['slug']}.json"),"zh")
        assert parsedate_to_datetime(item.findtext("pubDate")).date().isoformat()==row["published_at"]


@pytest.fixture
def sandbox(tmp_path):
    for rel in ("data/original.json","data/song/figures_and_timeline.json"):
        dst=tmp_path/rel;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ROOT/rel,dst)
    shutil.copytree(ROOT/"data/chronicles",tmp_path/"data/chronicles")
    for p in (tmp_path/"data/chronicles").glob("[0-9]*.md"):
        if p.name.endswith(".en.md"):continue
        meta,_=cms.split_frontmatter(p.read_bytes())
        path=Path("docs")/meta["cover"]["src"]
        dst=tmp_path/path;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ROOT/path,dst)
        derivative=Path("docs/assets/chronicles-og") / Path(meta["cover"]["src"]).relative_to("assets").with_suffix(".jpg")
        if (ROOT/derivative).is_file():
            dst=tmp_path/derivative;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(ROOT/derivative,dst)
    return tmp_path

@pytest.mark.parametrize("explicit_false",[True,False])
def test_drop_in_new_article_and_absent_translation_fallback(sandbox,explicit_false):
    p=sandbox/"data/chronicles/01-shen-kuo-1096.md"
    original_meta,body=cms.split_frontmatter(p.read_bytes())
    # Do not assume the catalog always contains five articles. This fixture
    # remains valid during future Markdown-only publications.
    existing = [cms.split_frontmatter(q.read_bytes())[0] for q in p.parent.glob("[0-9]*.md")
                if not q.name.endswith(".en.md")]
    order=max(m["order"] for m in existing)+1
    newest=(max(date.fromisoformat(m["published_at"]) for m in existing)+timedelta(days=1)).isoformat()
    meta={**original_meta,"slug":"new-article","order":order,"published_at":newest,
          "contrast_slugs":["shen-kuo-1096"]}
    meta.pop("emphasis",None) # a new plain Markdown article needs no emphasis metadata
    if explicit_false: meta["featured"]=False
    else: meta.pop("featured")
    new=p.with_name(f"{order:02}-new-article.md")
    write_source(new,meta,body)
    cms.build(sandbox)
    cms.build(sandbox,check=True)
    row=get(sandbox/"docs/data/chronicles/new-article.json")
    assert row["translation_status"]=="unavailable"
    assert not (sandbox/"docs/chronicles/en/new-article/index.html").exists()
    assert all(not item.findtext("link").endswith("/new-article/") for item in ET.parse(sandbox/"docs/rss-en.xml").findall("./channel/item"))
    assert row["blocks_zh"]==row["blocks_en"] and row["title_zh"]==row["title_en"]
    assert row["featured"] is False
    assert all("emphasis" not in b for b in row["blocks_zh"])
    index=load_index(sandbox)
    assert [x["slug"] for x in index if x["featured"]] == ["shen-kuo-1096"]
    assert index[-1]["slug"]=="new-article"
    assert get(sandbox/"docs/data/chronicles/shen-kuo-1096.json")["featured"] is True
    assert cms.split_frontmatter(p.read_bytes()) == (original_meta,body)
    by=get(sandbox/"docs/data/chronicles-by-figure.json")["shen"]
    assert by[0]=="new-article" and "shen-kuo-1096" in by
    assert ET.parse(sandbox/"docs/rss.xml").findtext("./channel/item/guid")==cms.article_link("new-article")
    # A duplicate featured manuscript is rejected before generated assets
    # change. Ordinary publishing with the marker omitted remains allowed.
    previous=(sandbox/"docs/data/chronicles-index.json").read_bytes()
    write_source(new,{**meta,"featured":True},body)
    with pytest.raises(ValueError,match="exactly one Chronicles article must be featured"):
        cms.build(sandbox)
    assert (sandbox/"docs/data/chronicles-index.json").read_bytes()==previous
    new.unlink()
    with pytest.raises(ValueError,match="outdated Chronicles"):
        cms.build(sandbox,check=True)
    cms.build(sandbox)
    assert not (sandbox/"docs/data/chronicles/new-article.json").exists()
    assert not (sandbox/"docs/chronicles/new-article/index.html").exists()
    cms.build(sandbox,check=True)


@pytest.mark.parametrize("invalid",[None,False,"true",1,[],{}])
def test_featured_requires_one_boolean_and_rejects_invalid_marker(sandbox,invalid):
    cms.build(sandbox)
    previous=(sandbox/"docs/data/chronicles-index.json").read_bytes()
    p=sandbox/"data/chronicles/01-shen-kuo-1096.md"
    meta,body=cms.split_frontmatter(p.read_bytes())
    if invalid is None:
        del meta["featured"]
        error="exactly one Chronicles article must be featured"
    elif invalid is False:
        meta["featured"]=False
        error="exactly one Chronicles article must be featured"
    else:
        meta["featured"]=invalid
        error="featured must be a boolean"
    write_source(p,meta,body)
    with pytest.raises(ValueError,match=error):
        cms.build(sandbox)
    assert (sandbox/"docs/data/chronicles-index.json").read_bytes()==previous


@pytest.mark.parametrize("defect",["invalid-figure","invented-entry","invented-timeline","missing-anchor","nonliteral-quote","bad-contrast","unsafe-html","title-mismatch","invalid-cover","bad-translation","orphan-translation","bad-filename","duplicate-key"])
def test_build_rejects_invalid_source_before_publishing(sandbox,defect):
    cms.build(sandbox)
    previous=(sandbox/"docs/data/chronicles-index.json").read_bytes()
    p=sandbox/"data/chronicles/01-shen-kuo-1096.md"
    meta,body=cms.split_frontmatter(p.read_bytes())
    if defect=="invalid-figure":meta["figure_id"]="not-real"
    elif defect=="invented-entry":meta["related_entries"].append("MX999")
    elif defect=="invented-timeline":
        next(a for a in meta["annotations"] if a["kind"]=="timeline")["target"]="fake"
    elif defect=="missing-anchor":meta["annotations"][0]["anchor_text"]="a phrase not present"
    elif defect=="nonliteral-quote":meta["highlight_quotes"][0]="invented quote"
    elif defect=="bad-contrast":meta["contrast_slugs"]=["not-in-catalog"]
    elif defect=="unsafe-html":body+=b"\n\n<script>alert(1)</script>"
    elif defect=="title-mismatch":meta["title_zh"]="wrong title"
    elif defect=="invalid-cover":meta["cover"]["src"]="../private"
    elif defect=="bad-translation":p.with_name(p.stem+".en.md").write_text("# English\n\nText\n\n## Heading\n\nDifferent structure",encoding="utf-8")
    elif defect=="orphan-translation":p.with_name("06-orphan.en.md").write_text("# Orphan",encoding="utf-8")
    elif defect=="bad-filename":p.with_name("wrong.md").write_text("# Bad",encoding="utf-8")
    write_source(p,meta,body)
    if defect=="duplicate-key":
        p.write_bytes(p.read_bytes().replace(b"---\n",b"---\nslug: \"duplicated\"\n",1))
    with pytest.raises(ValueError):cms.build(sandbox)
    assert (sandbox/"docs/data/chronicles-index.json").read_bytes()==previous


def utf16_slice(value, span):
    """Exact JavaScript slice semantics, independently verified in Python."""
    start,end=span["start"],span["end"]
    raw=value.encode("utf-16-le")
    assert type(start) is int and type(end) is int and 0<=start<end<=len(raw)//2
    return raw[start*2:end*2].decode("utf-16-le")


def test_curated_bilingual_emphasis_preserves_every_source_block_and_pairs():
    people,timeline,entries=cms.registry(ROOT)
    slugs={"shen-kuo-1096","wang-anshi-zhongshan","zhang-dun-cliff","mi-fu-madness","li-qingzhao-courtyard"}
    for p in (ROOT/"data/chronicles").glob("[0-9]*.md"):
        if p.name.endswith(".en.md"):continue
        meta,body=cms.split_frontmatter(p.read_bytes())
        if meta["slug"] not in slugs:continue
        original_sha=hashlib.sha256(body).hexdigest()
        en=p.with_name(p.stem+".en.md").read_bytes()
        _,article=cms.compile_article(p,ROOT,people,timeline,entries)
        assert article["source_sha256"]==original_sha
        for lang,raw in (("zh",body),("en",en)):
            _,original=cms.parse_markdown(raw)
            generated=article["blocks_"+lang]
            assert [{k:v for k,v in b.items() if k!="emphasis"} for b in generated]==[{k:v for k,v in b.items() if k!="emphasis"} for b in original]
            assert all("**" not in b["text"] for b in generated)
            count=0
            for b in generated:
                if b["type"]=="heading":
                    assert count<=2
                    count=0
                spans=b.get("emphasis",[])
                assert all(a["end"]<=b["start"] for a,b in zip(spans,spans[1:]))
                count+=len(spans)
            assert count<=2
        observed=[]
        for z,e in zip(article["blocks_zh"],article["blocks_en"]):
            zz=z.get("emphasis",[])
            ee=e.get("emphasis",[])
            assert len(zz)==len(ee)
            observed.extend((utf16_slice(z["text"],a),utf16_slice(e["text"],b)) for a,b in zip(zz,ee))
        assert len(observed)>=3
        assert set(observed)=={(x["zh"],x["en"]) for x in meta["emphasis"]}


def test_native_markdown_strong_is_safe_positional_and_utf16_accurate():
    raw="# 新篇\n\n😀 同样的 **字句**，字句，**字句**。\n\n## 小节\n\n> **引语**；其余\n\n- 😀 **第一**\n- 第二 **尾句**".encode()
    title,blocks=cms.parse_markdown(raw)
    assert title=="新篇"
    assert blocks[0]["text"]=="😀 同样的 字句，字句，字句。"
    assert [utf16_slice(blocks[0]["text"],a) for a in blocks[0]["emphasis"]]==["字句","字句"]
    assert blocks[0]["emphasis"][0]["start"]==7
    assert utf16_slice(blocks[2]["text"],blocks[2]["emphasis"][0])=="引语"
    assert blocks[3]["items"]==["😀 第一","第二 尾句"]
    assert [utf16_slice(blocks[3]["text"],a) for a in blocks[3]["emphasis"]]==["第一","尾句"]


@pytest.mark.parametrize("defect",["not-list","malformed","unsafe-phrase","duplicate-text","missing-text",
                                   "misaligned-language","overlap","missing-translation-selection",
                                   "unpaired-markdown","raw-html"])
def test_emphasis_rejects_ambiguous_invalid_or_unsafe_inputs_before_writing(sandbox,defect):
    cms.build(sandbox)
    previous=(sandbox/"docs/data/chronicles-index.json").read_bytes()
    p=sandbox/"data/chronicles/01-shen-kuo-1096.md"
    meta,body=cms.split_frontmatter(p.read_bytes())
    if defect=="not-list":meta["emphasis"]="bad"
    elif defect=="malformed":meta["emphasis"]=[{"zh":"因为万物从不撒谎。","en":"For things do not lie.","start":0}]
    elif defect=="unsafe-phrase":meta["emphasis"][0]["zh"]="<script>"
    elif defect=="duplicate-text":meta["emphasis"][0]["zh"]="沈括"
    elif defect=="missing-text":meta["emphasis"][0]["zh"]="不存在的文字"
    elif defect=="misaligned-language":meta["emphasis"][0]["en"]=meta["emphasis"][1]["en"]
    elif defect=="overlap":meta["emphasis"].append(meta["emphasis"][0].copy())
    elif defect=="missing-translation-selection":del meta["emphasis"][0]["en"]
    elif defect=="unpaired-markdown":body+=b"\n\n**unpaired"
    elif defect=="raw-html":body+=b"\n\n**<script>alert(1)</script>**"
    write_source(p,meta,body)
    with pytest.raises(ValueError):cms.build(sandbox)
    assert (sandbox/"docs/data/chronicles-index.json").read_bytes()==previous


@pytest.mark.parametrize("explicit",[False,True])
def test_future_article_emphasis_publishes_without_english_file(sandbox,explicit):
    p=sandbox/"data/chronicles/01-shen-kuo-1096.md"
    meta,body=cms.split_frontmatter(p.read_bytes())
    existing=[cms.split_frontmatter(q.read_bytes())[0] for q in p.parent.glob("[0-9]*.md")
              if not q.name.endswith(".en.md")]
    order=max(x["order"] for x in existing)+1
    meta.update(slug="strong-only",order=order,featured=False)
    mark="因为万物从不撒谎。"
    if explicit:
        meta["emphasis"]=[{"zh":mark}]
    else:
        del meta["emphasis"]
        body=body.replace(mark.encode(),("**"+mark+"**").encode(),1)
    new=p.with_name(f"{order:02}-strong-only.md")
    write_source(new,meta,body)
    cms.build(sandbox)
    cms.build(sandbox,check=True)
    row=get(sandbox/"docs/data/chronicles/strong-only.json")
    assert row["translation_status"]=="unavailable"
    assert row["source_sha256"]==hashlib.sha256(body).hexdigest()
    assert row["blocks_zh"]==row["blocks_en"]
    selected=[utf16_slice(b["text"],a) for b in row["blocks_zh"] for a in b.get("emphasis",[])]
    assert selected==[mark]


def test_initial_essays_have_four_distinct_exact_bilingual_quotes():
    initial={"shen-kuo-1096","wang-anshi-zhongshan","zhang-dun-cliff","mi-fu-madness","li-qingzhao-courtyard"}
    for slug in initial:
        row=get(ROOT/"docs/data/chronicles"/f"{slug}.json")
        assert len(row["highlight_quotes"])==4
        assert len({q["zh"] for q in row["highlight_quotes"]})==4
        assert len({q["en"] for q in row["highlight_quotes"]})==4
        for q in row["highlight_quotes"]:
            i=cms.quote_match(row["blocks_zh"],q["zh"],"Chinese")
            j=cms.quote_match(row["blocks_en"],q["en"],"English")
            assert i==j


@pytest.mark.parametrize("defect",["five-quotes","truncated-zh","truncated-en","different-paragraph",
                                  "duplicate","unsafe-quote","missing-language","stitched"])
def test_quotes_reject_incomplete_duplicate_and_mismatched_passages(sandbox,defect):
    cms.build(sandbox)
    prior=(sandbox/"docs/data/chronicles-index.json").read_bytes()
    p=sandbox/"data/chronicles/01-shen-kuo-1096.md"
    meta,body=cms.split_frontmatter(p.read_bytes())
    q=meta["highlight_quotes"]
    pair=next(x for x in q if isinstance(x,dict))
    if defect=="five-quotes":q.append(q[0])
    elif defect=="truncated-zh":pair["zh"]=pair["zh"][1:]
    elif defect=="truncated-en":pair["en"]=pair["en"][:-1]
    elif defect=="different-paragraph":pair["en"]="For things do not lie."
    elif defect=="duplicate":q[1]=q[0]
    elif defect=="unsafe-quote":pair["zh"]="<script>alert(1)</script>"
    elif defect=="missing-language":del pair["en"]
    elif defect=="stitched":pair["zh"]="因为万物从不撒谎。"+pair["zh"]
    write_source(p,meta,body)
    with pytest.raises(ValueError):cms.build(sandbox)
    assert (sandbox/"docs/data/chronicles-index.json").read_bytes()==prior
