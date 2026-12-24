"""Crawler-readable Chronicle landing pages and bounded serial publication.

These tests use only stdlib, so the editorial fast gate can run them without
installing application/browser/image dependencies.
"""
from datetime import date,timedelta
from html.parser import HTMLParser
import json
from pathlib import Path
from urllib.parse import urljoin,urlsplit
import xml.etree.ElementTree as ET

import pytest

from test_chronicles_build import cms,get,load_index,ROOT,sandbox,write_source


class Page(HTMLParser):
    def __init__(self,path):
        super().__init__(convert_charrefs=True)
        self.meta={}
        self.links=[]
        self.anchors=[]
        self.scripts=[]
        self._script=None
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self,tag,attrs):
        row=dict(attrs)
        if tag=="meta":
            key=row.get("name",row.get("property"))
            if key:
                self.meta[key]=row.get("content")
        elif tag=="link":
            self.links.append(row)
        elif tag=="a":
            self.anchors.append(row.get("href"))
        elif tag=="script":
            self._script={"type":row.get("type"),"text":""}

    def handle_data(self,data):
        if self._script is not None:
            self._script["text"]+=data

    def handle_endtag(self,tag):
        if tag=="script" and self._script is not None:
            self.scripts.append(self._script)
            self._script=None


def public_file(url,root=ROOT):
    assert url.startswith(cms.BASE_URL)
    parts=urlsplit(url)
    file=parts.path.removeprefix(urlsplit(cms.BASE_URL).path)
    local=root/"docs"/file
    if not file or file.endswith("/"):
        local=local/"index.html"
    assert local.is_file(),url
    return local


def seolinks(page):
    return {l["hreflang"]:l["href"] for l in page.links if l.get("rel")=="alternate" and "hreflang" in l}


def test_all_chronicle_seo_metadata_and_static_navigation():
    rows=load_index(ROOT)
    for lang in ("zh","en"):
        en=lang=="en"
        directory=Page(public_file(cms.article_link(language=lang)))
        assert {urljoin(cms.article_link(language=lang),a) for a in directory.anchors if a and a.endswith("/")} >= {
            cms.article_link(row["slug"],lang) for row in rows if not en or row["translation_status"]=="complete"}
        assert any(l.get("rel")=="canonical" and l["href"]==cms.article_link(language=lang) for l in directory.links)
        assert seolinks(directory)==cms.language_alternates()
        assert directory.meta["og:locale"]==("en_US" if en else "zh_CN")
    for row in rows:
        slug=row["slug"]
        body=get(ROOT/"docs/data/chronicles"/f"{slug}.json")
        for lang in ("zh","en"):
            en=lang=="en"
            if en and body["translation_status"]!="complete":
                continue
            canonical=cms.article_link(slug,lang)
            raw=public_file(canonical)
            page=Page(raw)
            assert len(raw.read_bytes())<9_000
            assert any(l.get("rel")=="canonical" and l["href"]==canonical for l in page.links)
            assert page.meta["og:type"]=="article"
            assert page.meta["og:url"]==canonical
            assert page.meta["og:title"]==row["title_"+lang]==page.meta["twitter:title"]
            assert 1<=len(page.meta["og:description"])<=(155 if en else 120)
            assert page.meta["description"]==page.meta["og:description"]==page.meta["twitter:description"]
            image=public_file(page.meta["og:image"])
            assert page.meta["og:image"]==page.meta["twitter:image"]
            assert page.meta["og:image:alt"]==body["cover"]["alt_"+lang]
            assert page.meta["twitter:card"]=="summary_large_image"
            assert page.meta["og:locale"]==("en_US" if en else "zh_CN")
            if body["translation_status"]=="complete":
                assert page.meta["og:locale:alternate"]==("zh_CN" if en else "en_US")
                assert seolinks(page)==cms.language_alternates(slug)
            else:
                assert not seolinks(page)
            if image.parent.name=="chronicles-og":
                assert page.meta["og:image:type"]=="image/jpeg"
                assert cms.jpeg_dimensions(image.read_bytes())==(1200,630)
                assert page.meta["og:image:width"]=="1200" and page.meta["og:image:height"]=="630"
            structured,=[json.loads(s["text"]) for s in page.scripts if s["type"]=="application/ld+json"]
            assert structured["@type"]=="Article" and structured["headline"]==row["title_"+lang]
            assert structured["datePublished"]==row["published_at"]
            assert structured["author"]["name"]==("Site author" if en else "站主原创")
            assert structured["mainEntityOfPage"]["@id"]==canonical==structured["url"]
            assert structured["image"]==page.meta["og:image"] and structured["copyrightNotice"]==cms.RIGHTS_NOTICE[lang]
            assert structured["inLanguage"]==("en" if en else "zh-CN")
            script,=[s["text"] for s in page.scripts if not s["type"]]
            assert script.index("u.search=location.search") < script.index("u.hash=")
            relative="../../../" if en else "../../"
            assert f'new URL("{relative}",location.href)' in script and f'u.hash="/chronicles/{slug}"' in script and "location.replace(u.href)" in script
            assert f'u.searchParams.set("lang","{lang}")' in script
            hrefs={urljoin(canonical,u) for u in page.anchors}
            assert cms.BASE_URL+"?lang=zh#/chronicles/"+slug in hrefs
            assert cms.BASE_URL+"?lang=en#/chronicles/"+slug in hrefs
            raw_text=raw.read_text(encoding="utf-8")
            assert f'<html lang="{"en" if en else "zh-Hans"}">' in raw_text
            assert "&lt;script" not in raw_text and row["title_"+lang] in raw_text
            assert all(b["text"] not in raw_text for b in body["blocks_"+lang][2:] if b["type"]=="paragraph" and len(b["text"])>155)


def test_sitemap_robots_bilingual_feeds_and_404():
    rows=load_index(ROOT)
    namespace={"s":"http://www.sitemaps.org/schemas/sitemap/0.9","x":"http://www.w3.org/1999/xhtml"}
    urls={row.findtext("s:loc",namespaces=namespace):row
          for row in ET.parse(ROOT/"docs/sitemap.xml").getroot().findall("s:url",namespace)}
    assert set(urls)=={cms.BASE_URL,cms.article_link(),cms.article_link(language="en"),
                      *(cms.BASE_URL+"?view="+x for x in ("learn","experience","essays")),
                      *(cms.article_link(row["slug"]) for row in rows),
                      *(cms.article_link(row["slug"],"en") for row in rows if row["translation_status"]=="complete")}
    for row in rows:
        for lang in ("zh","en"):
            key=cms.article_link(row["slug"],lang)
            if key not in urls:
                continue
            assert urls[key].findtext("s:lastmod",namespaces=namespace)==row["published_at"]
            alt={l.get("hreflang"):l.get("href") for l in urls[key].findall("x:link",namespace)}
            assert alt==(cms.language_alternates(row["slug"]) if row["translation_status"]=="complete" else {})
    for url in urls:
        assert not urlsplit(url).fragment
        public_file(url)
    for lang in ("zh","en"):
        alt={l.get("hreflang"):l.get("href") for l in urls[cms.article_link(language=lang)].findall("x:link",namespace)}
        assert alt==cms.language_alternates()
    robots=(ROOT/"docs/robots.txt").read_text()
    assert "User-agent: *" in robots and "Sitemap: "+cms.BASE_URL+"sitemap.xml" in robots
    not_found=Page(ROOT/"docs/404.html")
    assert not_found.meta["robots"]=="noindex" and len(not_found.scripts)==1
    assert len(not_found.scripts[0]["text"].splitlines())<25
    assert cms.BASE_URL in not_found.anchors and cms.article_link() in not_found.anchors

    for lang in ("zh","en"):
        name,_,_,locale=cms.FEEDS[lang]
        channel=ET.parse(ROOT/"docs"/name).getroot().find("channel")
        assert channel.findtext("language")==locale
        assert channel.findtext("link")==cms.article_link(language=lang)
        assert channel.findtext("copyright")==cms.RIGHTS_NOTICE[lang]
        assert channel.find("{http://www.w3.org/2005/Atom}link").get("href")==cms.BASE_URL+name
        expected=sorted([r for r in rows if lang=="zh" or r["translation_status"]=="complete"],key=lambda r:(r["published_at"],r["order"]),reverse=True)
        items=channel.findall("item")
        assert len(items)==len(expected)
        for item,row in zip(items,expected):
            link=item.findtext("link")
            assert item.findtext("guid")==link==cms.article_link(row["slug"],lang)
            assert urlsplit(link).fragment==""
            assert public_file(link)==ROOT/"docs/chronicles"/("en" if lang=="en" else "")/row["slug"]/"index.html"
            assert item.findtext("title")==row["title_"+lang]
            assert item.findtext("category")==row["series_en" if lang=="en" else "series"]
            assert len(item.findtext("description"))<=(120 if lang=="zh" else 200)
            enclosure=item.find("enclosure")
            image=public_file(enclosure.get("url"))
            assert image.stat().st_size==int(enclosure.get("length"))
            assert enclosure.get("type") in {"image/jpeg","image/webp","image/png"}


def test_index_expands_past_25_with_bounded_initial_request_and_no_stale_mirrors(sandbox):
    # Simulate genuine editorial publication of 27+ articles (not arbitrary
    # JSON) with real validated source, annotations and matching translation.
    p=sandbox/"data/chronicles/01-shen-kuo-1096.md"
    meta,body=cms.split_frontmatter(p.read_bytes())
    translation=p.with_name(p.stem+".en.md").read_bytes()
    existing=[cms.split_frontmatter(q.read_bytes())[0] for q in p.parent.glob("[0-9]*.md") if not q.name.endswith(".en.md")]
    order=max(x["order"] for x in existing)
    newest=max(date.fromisoformat(x["published_at"]) for x in existing)
    new=[]
    for i in range(1,23):
        slug=f"serial-fixture-{i}"
        draft=p.with_name(f"{order+i:02}-{slug}.md")
        row={**meta,"slug":slug,"order":order+i,"featured":False,"published_at":(newest+timedelta(days=i)).isoformat()}
        write_source(draft,row,body)
        translated=draft.with_name(draft.stem+".en.md")
        translated.write_bytes(translation)
        new.extend([draft,translated])
    cms.build(sandbox)
    cms.build(sandbox,check=True)
    primary=sandbox/"docs/data/chronicles-index.json"
    index=get(primary)
    assert index["article_count"]==len(existing)+22>=27
    assert primary.stat().st_size<20_000 and index["more_pages"]
    all_rows=load_index(sandbox)
    assert len(all_rows)==index["article_count"]==len({a["slug"] for a in all_rows})
    assert all(a["slug"] for a in all_rows)
    primary_slugs={row["slug"] for row in index["articles"]}
    assert {"shen-kuo-1096","serial-fixture-20","serial-fixture-21","serial-fixture-22"}<=primary_slugs
    assert all((sandbox/"docs/data"/name).stat().st_size<20_000 for name in index["more_pages"])
    assert len(ET.parse(sandbox/"docs/rss.xml").findall("./channel/item"))==len(all_rows)
    assert len(ET.parse(sandbox/"docs/rss-en.xml").findall("./channel/item"))==len(all_rows)
    assert len(get(sandbox/"src/mengxi/chronicles-referrals.json")["articles"])==len(all_rows)
    assert all((sandbox/"docs/chronicles"/a["slug"]/"index.html").is_file() for a in all_rows)
    assert all((sandbox/"docs/chronicles/en"/a["slug"]/"index.html").is_file() for a in all_rows)

    forged=sandbox/"docs/chronicles/forged/index.html"
    forged.parent.mkdir()
    forged.write_text("unrecognized generated output")
    forged_en=sandbox/"docs/chronicles/en/forged/index.html"
    forged_en.parent.mkdir()
    forged_en.write_text("unrecognized English output")
    rogue=sandbox/"docs/data/chronicles-index-v2-p99.json"
    rogue.write_text("{}")
    with pytest.raises(ValueError,match="outdated Chronicles"):
        cms.build(sandbox,check=True)
    cms.build(sandbox)
    assert not forged.exists() and not forged_en.exists() and not rogue.exists()
    for p in new:
        p.unlink()
    with pytest.raises(ValueError,match="outdated Chronicles"):
        cms.build(sandbox,check=True)
    cms.build(sandbox)
    assert len(load_index(sandbox))==len(existing)
    assert not any((sandbox/"docs/chronicles").glob("serial-fixture-*"))
    assert not any((sandbox/"docs/chronicles/en").glob("serial-fixture-*"))
    cms.build(sandbox,check=True)


def test_reviewed_source_fixes_are_specific_and_prose_untouched():
    people,_,_=cms.registry(ROOT)
    assert people["mi_fu"]["born"]==1051 and people["mi_fu"]["died"]==1107
    assert people["mi_fu"]["source"]=="metmifu"
    manuscript=ROOT/"data/chronicles/01-shen-kuo-1096.md"
    meta,body=cms.split_frontmatter(manuscript.read_bytes())
    article=get(ROOT/"docs/data/chronicles/shen-kuo-1096.json")
    anchors={a["target"]:a["anchor_text"] for a in meta["annotations"]}
    assert anchors["MX440"]=="磁偏角" and anchors["MX309"]=="毕昇的泥活字" and anchors["MX433"]=="太行山崖壁"
    assert article["related_people"]==["bi"]
    assert any(a["kind"]=="person" and a["target"]=="bi" for a in article["annotations"])
    # The other suggested names in the review are not present in the
    # author's actual essay. Link only the real textual mention.
    assert all(name in body.decode() for name in ("毕昇","磁偏角","太行山崖壁"))
