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
        for quote in idx["highlight_quotes"]:
            assert quote["zh"] in [b["text"] for b in article["blocks_zh"]]
            assert quote["en"] in [b["text"] for b in article["blocks_en"]]

def test_mirrors_reverse_map_actual_ids_and_context_notes():
    cms.build(check=True)
    data=get(ROOT/"docs/data/chronicles-index.json")
    assert data["schema_version"]==1
    assert len(data["articles"])>=5
    assert [r["slug"] for r in data["articles"] if r["featured"]] == ["shen-kuo-1096"]
    # Budget the first publication without preventing 20+ future articles.
    initial = {"shen-kuo-1096","wang-anshi-zhongshan","zhang-dun-cliff","mi-fu-madness","li-qingzhao-courtyard"}
    assert len(cms.json_bytes({"schema_version":1,"articles":[r for r in data["articles"] if r["slug"] in initial]})) < 15_000
    assert all("blocks_zh" not in r and "blocks_en" not in r for r in data["articles"])
    by=get(ROOT/"docs/data/chronicles-by-figure.json")
    assert "shen-kuo-1096" in by["shen"]
    assert "wang-anshi-zhongshan" in by["wang"]
    assert "zhang-dun-cliff" in by["zhang_dun"]
    assert "mi-fu-madness" in by["mi_fu"]
    assert "li-qingzhao-courtyard" in by["li_qz"]
    people,timeline,entries=cms.registry(ROOT)
    for row in data["articles"]:
        assert row["figure_id"] in people
        assert row["slug"] in by[row["figure_id"]]
        assert all(eid in entries for eid in row["related_entries"])
        assert all(eid in timeline for eid in row["timeline_event_ids"])


def test_rss_rfc822_canonical_links_order_and_freshness():
    root=ET.parse(ROOT/"docs/rss.xml").getroot()
    assert root.tag=="rss" and root.get("version")=="2.0"
    items=root.findall("./channel/item")
    index=get(ROOT/"docs/data/chronicles-index.json")["articles"]
    expected=sorted(index,key=lambda a:(a["published_at"],a["order"]),reverse=True)
    assert len(items)==len(expected)
    for item,row in zip(items,expected):
        assert item.findtext("title")==row["title_zh"]
        assert item.findtext("link")==cms.article_link(row["slug"])==item.findtext("guid")
        assert item.findtext("description")==row["excerpt_zh"]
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
    if explicit_false: meta["featured"]=False
    else: meta.pop("featured")
    new=p.with_name(f"{order:02}-new-article.md")
    write_source(new,meta,body)
    cms.build(sandbox)
    cms.build(sandbox,check=True)
    row=get(sandbox/"docs/data/chronicles/new-article.json")
    assert row["translation_status"]=="unavailable"
    assert row["blocks_zh"]==row["blocks_en"] and row["title_zh"]==row["title_en"]
    assert row["featured"] is False
    index=get(sandbox/"docs/data/chronicles-index.json")["articles"]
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
