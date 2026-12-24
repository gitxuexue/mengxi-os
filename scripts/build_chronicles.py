"""Compile original Chronicles Markdown into deterministic article shards, SEO pages and feeds.

Frontmatter deliberately supports a small JSON-compatible YAML subset. It uses
only the Python standard library and never executes Markdown or HTML.
"""
from __future__ import annotations

import argparse
from datetime import date, datetime, time, timedelta, timezone
from email.utils import format_datetime
import hashlib
from html import escape
import json
import math
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
SERIES = {
    "朝堂奇人": "Court & character",
    "文坛巨匠": "Literary masters",
    "隐秘造物者": "Hidden makers",
    "大宋异数": "Singular lives",
}
BASE_URL = "https://gitxuexue.github.io/mengxi-os/"
INDEX_BUDGET = 20_000
RIGHTS_NOTICE = {
    "zh": "本站原创散文及其英文译文按授权发布，不因代码许可而自动获准转载或再许可。",
    "en": "Original essays and English translations are published by authorization; the code license does not automatically grant redistribution or relicensing rights.",
}
FEEDS = {
    "zh": ("rss.xml", "梦溪别录 · DreamPool Chronicles", "大宋人物与文明长文", "zh-CN"),
    "en": ("rss-en.xml", "DreamPool Chronicles · 梦溪别录", "Original essays on the people and civilization of Song China", "en"),
}
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*\Z")
KEY = re.compile(r"([a-z][a-z0-9_]*):\s*(.*)\Z")
REQUIRED = {
    "slug", "order", "published_at", "series", "figure_id", "year_anchor",
    "title_zh", "subtitle_zh", "subtitle_en", "contrast_slugs", "related_entries",
    "highlight_quotes", "cover", "annotations",
}
OPTIONAL = {"featured", "emphasis"}
UNSAFE = re.compile(r"<\s*/?\s*[a-zA-Z!]|(?:javascript|vbscript|data):", re.IGNORECASE)


def require(condition, message):
    if not condition:
        raise ValueError(message)


def text(value, label):
    require(isinstance(value, str) and value.strip(), f"{label} must be nonempty text")
    require(not UNSAFE.search(value) and all(ord(c) >= 32 or c in "\n\t" for c in value),
            f"{label} contains unsupported HTML, script URL or control characters")
    return value


def scalar(raw):
    """One YAML-compatible value: JSON literals or plain text, no tags/aliases."""
    raw = raw.strip()
    if not raw:
        return None
    if raw.startswith(('"', '[', '{')) or re.fullmatch(r"-?\d+|true|false|null", raw.split(" #", 1)[0]):
        try:
            val, offset = json.JSONDecoder().raw_decode(raw)
        except json.JSONDecodeError as e:
            raise ValueError(f"invalid JSON-compatible frontmatter value: {raw[:45]}") from e
        tail = raw[offset:].strip()
        require(not tail or tail.startswith("#"), "unexpected text after frontmatter value")
        return val
    if raw.startswith(("!", "&", "*", "|", ">", "'", "@", "`")):
        raise ValueError("unsupported frontmatter syntax; use a JSON-quoted string")
    return raw.split(" #", 1)[0].strip()


def split_frontmatter(raw):
    require(raw.startswith(b"---\n"), "expected leading --- frontmatter delimiter")
    head, delimiter, body = raw[4:].partition(b"\n---\n")
    require(bool(delimiter), "missing closing --- frontmatter delimiter")
    meta = {}
    lines = head.decode("utf-8").splitlines()
    i = 0
    while i < len(lines):
        line = lines[i]
        i += 1
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        m = KEY.fullmatch(line)
        require(m is not None, f"invalid frontmatter line: {line[:45]}")
        key, val = m.groups()
        require(key not in meta, f"duplicate frontmatter key: {key}")
        if not val.strip():
            values = []
            while i < len(lines) and re.match(r"^ +[-] ", lines[i]):
                values.append(scalar(lines[i].strip()[2:]))
                i += 1
            meta[key] = values
        else:
            meta[key] = scalar(val)
    return meta, body


def utf16_length(value):
    """JavaScript String.slice uses UTF-16 offsets, not Python code points."""
    return len(value.encode("utf-16-le")) // 2


def inline_emphasis(value):
    """Parse a small safe Markdown strong subset without HTML or a parser dependency.

    Each paired **...** emits a range into the visible text. Other inline text
    remains literal. Ambiguous runs/unpaired markers fail visibly at build time.
    """
    if "**" not in value:
        return value, []
    require("***" not in value and "\\**" not in value,
            "unsupported or ambiguous strong marker; use paired **text**")
    parts = value.split("**")
    require(len(parts) % 2 == 1, "unpaired Markdown strong marker")
    offset = 0
    ranges = []
    for i, part in enumerate(parts):
        end = offset + utf16_length(part)
        if i % 2:
            require(part.strip() and part == part.strip(), "empty or whitespace-padded Markdown strong span")
            ranges.append({"start": offset, "end": end})
        offset = end
    visible = "".join(parts)
    text(visible, "Markdown visible text")
    return visible, ranges


def text_block(kind, value, **attrs):
    visible, ranges = inline_emphasis(value)
    block = {"type": kind, "text": visible, **attrs}
    if ranges:
        block["emphasis"] = ranges
    return block


def list_block(items, ordered):
    visible_items = []
    ranges = []
    offset = 0
    for item in items:
        visible, spans = inline_emphasis(item)
        visible_items.append(visible)
        ranges.extend({"start": s["start"]+offset, "end": s["end"]+offset} for s in spans)
        offset += utf16_length(visible) + 1
    block = {"type":"list", "text":"\n".join(visible_items), "items":visible_items, "ordered":ordered}
    if ranges:
        block["emphasis"] = ranges
    return block


def find_emphasis(blocks, phrase, language):
    text(phrase, f"{language} emphasis")
    require(phrase == phrase.strip() and "\n" not in phrase,
            f"{language} emphasis must be a nonempty, single-line exact phrase")
    matches = []
    for index, block in enumerate(blocks):
        if block["type"] not in {"paragraph","blockquote","list"}:
            continue
        value = block["text"]
        # Capture every occurrence (including overlapping repetitions) to reject
        # ambiguous editorial phrases, rather than selecting one arbitrarily.
        start = value.find(phrase)
        while start != -1:
            matches.append((index, start, start+len(phrase)))
            start = value.find(phrase, start+1)
    require(len(matches) == 1, f"{language} emphasis phrase must match exactly one body passage: {phrase[:60]}")
    index, start, end = matches[0]
    value = blocks[index]["text"]
    return index, {"start":utf16_length(value[:start]),"end":utf16_length(value[:end])}


def add_emphasis(block, span):
    ranges = [*block.get("emphasis", []), span]
    ranges.sort(key=lambda x: x["start"])
    require(all(a["end"] <= b["start"] for a,b in zip(ranges,ranges[1:])),
            "overlapping emphasis spans")
    block["emphasis"] = ranges


def editorial_emphasis(markers, blocks, blocks_en, translated):
    require(isinstance(markers,list), "emphasis must be a list")
    for mark in markers:
        expected = {"zh","en"} if translated else {"zh"}
        require(isinstance(mark,dict) and set(mark) == expected,
                "emphasis needs zh and en exact phrases when a translation exists; otherwise only zh")
        i,z = find_emphasis(blocks,mark["zh"],"Chinese")
        if translated:
            j,e = find_emphasis(blocks_en,mark["en"],"English")
            require(i==j, "emphasis phrases must correspond to the same bilingual block")
            add_emphasis(blocks_en[j],e)
        add_emphasis(blocks[i],z)


def quote_match(blocks, phrase, language):
    """Locate a unique complete sentence (or contiguous complete sentences)."""
    text(phrase, f"{language} highlight quote")
    require(phrase == phrase.strip() and "\n" not in phrase, "quote must be single-line exact text")
    punctuation = "。？！" if language == "Chinese" else ".!?"
    matches = []
    for index, block in enumerate(blocks):
        if block["type"] != "paragraph":
            continue
        value = block["text"]
        start = value.find(phrase)
        while start >= 0:
            end = start + len(phrase)
            matches.append((index, start, end, value))
            start = value.find(phrase, start+1)
    require(len(matches) == 1, f"{language} quote must match exactly one body passage")
    index, start, end, value = matches[0]
    before = value[:start].rstrip().rstrip('”’"\'')
    last = phrase.rstrip('”’"\'')
    require((start == 0 or (before and before[-1] in punctuation)) and last and last[-1] in punctuation
            and (end == len(value) or language == "Chinese" or value[end].isspace()),
            f"{language} quote must contain complete sentences")
    return index


def compile_quotes(quotes, blocks, blocks_en, translated):
    """Legacy strings select entire paragraphs; bilingual objects select exact sentences."""
    require(isinstance(quotes, list) and 0 < len(quotes) <= 4, "one to four exact source quotes required")
    rows = []
    for quote in quotes:
        if isinstance(quote, str):
            text(quote, "highlight quote")
            matches = [i for i,b in enumerate(blocks) if b["type"] == "paragraph" and b["text"] == quote]
            require(len(matches) == 1, "quote must match exactly one complete source paragraph")
            row = {"zh": quote, "en": blocks_en[matches[0]]["text"]}
        else:
            require(isinstance(quote, dict) and (set(quote)=={"zh","en"} or (not translated and set(quote)=={"zh"})),
                    "sentence quote must supply exact bilingual text when translated")
            i = quote_match(blocks, quote["zh"], "Chinese")
            if translated:
                j = quote_match(blocks_en, quote["en"], "English")
                require(i == j, "quote sentences must correspond to the same bilingual paragraph")
            elif "en" in quote:
                text(quote["en"], "unpublished English highlight quote")
            row = {"zh": quote["zh"], "en": quote["en"] if translated else quote["zh"]}
        require(all(old["zh"] != row["zh"] and old["en"] != row["en"] for old in rows), "duplicate highlight quote")
        rows.append(row)
    return rows


def parse_markdown(raw):
    """Plain text block AST; title is an exact separate H1. No HTML interpretation."""
    markdown = raw.decode("utf-8")
    require("\r" not in markdown and "\x00" not in markdown, "use UTF-8 LF Markdown")
    first, sep, body = markdown.partition("\n")
    require(sep and re.fullmatch(r"# \S.*", first), "one H1 title required at start")
    title = text(first[2:], "title")
    require("**" not in title, "H1 title is already emphasized; omit inline strong markers")
    require(body.startswith("\n"), "blank line required after title")
    blocks = []
    for part in re.split(r"\n[ \t]*\n+", body[1:]):
        part = part.rstrip("\n")
        if not part.strip():
            continue
        text(part, "Markdown block")
        if re.fullmatch(r"#{2,4} [^\n]+", part):
            marks, heading = part.split(" ", 1)
            blocks.append(text_block("heading", heading, level=len(marks)))
        elif part == "---":
            blocks.append({"type": "rule", "text": "---"})
        elif all(line.startswith("> ") for line in part.splitlines()):
            blocks.append(text_block("blockquote", "\n".join(line[2:] for line in part.splitlines())))
        elif all(re.match(r"^(?:[-*] |\d+\. )", line) for line in part.splitlines()):
            lines = part.splitlines()
            ordered = bool(re.match(r"^\d+\. ", lines[0]))
            require(all(bool(re.match(r"^\d+\. ", line)) == ordered for line in lines), "mixed list style")
            items = [re.sub(r"^(?:[-*] |\d+\. )", "", line) for line in lines]
            blocks.append(list_block(items, ordered))
        else:
            require(not any(re.match(r"^(?:#|>|[-*] |\d+\. )", line) for line in part.splitlines()),
                    "unsupported or mixed Markdown block")
            blocks.append(text_block("paragraph", part))
    require(blocks and blocks[0]["type"] == "paragraph", "article requires opening paragraph")
    require(any(b["type"] == "heading" for b in blocks), "article requires sections")
    return title, blocks


def json_bytes(data):
    return (json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")


def public_url(value, label):
    text(value, label)
    parts = urlsplit(value)
    require(parts.scheme == "https" and parts.hostname and not parts.username and not parts.password,
            f"{label} must be an HTTPS source URL")


def unique_strings(value, label):
    require(isinstance(value, list) and all(isinstance(x, str) and x for x in value), f"{label} must be a string list")
    require(len(value) == len(set(value)), f"{label} contains duplicates")
    return value


def registry(root):
    song = json.loads((root / "data/song/figures_and_timeline.json").read_text(encoding="utf-8"))
    people = {r["id"]: r for r in song["figure_data"]["people"]}
    timeline = {r["id"]: r for r in song["timeline_data"]["events"] if r["track"] == "song"}
    entries = {r["id"] for r in json.loads((root / "data/original.json").read_text(encoding="utf-8"))}
    return people, timeline, entries


def compile_article(path, root, people, timeline, entries):
    meta, body = split_frontmatter(path.read_bytes())
    missing = REQUIRED - set(meta)
    unknown = set(meta) - REQUIRED - OPTIONAL
    require(not missing and not unknown, f"missing or unknown frontmatter fields: {sorted(missing | unknown)}")
    featured = meta.get("featured", False)
    require(type(featured) is bool, "featured must be a boolean (true or false)")
    title, blocks = parse_markdown(body)
    slug = meta["slug"]
    require(isinstance(slug, str) and SLUG.fullmatch(slug) and len(slug) <= 80 and slug != "en", "invalid or reserved slug")
    order = meta["order"]
    require(type(order) is int and order > 0, "order must be positive integer")
    require(path.stem == f"{order:02}-{slug}", "filename must match order and slug")
    for key in ("title_zh", "subtitle_zh", "subtitle_en", "published_at"):
        text(meta[key], key)
    require(len(meta["subtitle_zh"]) <= 120 and len(meta["subtitle_en"]) <= 240,
            "subtitle must be brief (120 Chinese / 240 English characters)")
    require(meta["title_zh"] == title, "frontmatter title_zh differs from source H1")
    require(re.fullmatch(r"\d{4}-\d{2}-\d{2}", meta["published_at"]), "published_at must be ISO date")
    date.fromisoformat(meta["published_at"])
    require(meta["series"] in SERIES, "unknown series")
    fid = meta["figure_id"]
    require(isinstance(fid, str) and fid in people, "unknown figure_id")
    f = people[fid]
    year = meta["year_anchor"]
    require(type(year) is int and 960 <= year <= 1279, "year_anchor outside Song dates")
    related = unique_strings(meta["related_entries"], "related_entries")
    require(all(x in entries for x in related), "unknown related entry")
    contrasts = unique_strings(meta["contrast_slugs"], "contrast_slugs")
    require(slug not in contrasts and len(contrasts) <= 2, "at most two distinct nonself contrast slugs")

    cover = meta["cover"]
    require(isinstance(cover, dict) and set(cover) == {"src", "alt_zh", "alt_en", "credit_zh", "credit_en", "source_url"}, "invalid cover fields")
    for key in cover:
        text(cover[key], f"cover.{key}")
    asset = cover["src"]
    ap = root / "docs" / asset
    require(asset.startswith("assets/") and "\\" not in asset and ".." not in Path(asset).parts
            and ap.resolve().is_relative_to((root / "docs/assets").resolve()) and ap.is_file()
            and ap.suffix.lower() in {".webp", ".jpg", ".jpeg", ".png"}, "invalid or missing cover asset")
    public_url(cover["source_url"], "cover.source_url")

    en_path = path.with_name(path.stem + ".en.md")
    translated = en_path.is_file()
    if translated:
        title_en, blocks_en = parse_markdown(en_path.read_bytes())
        require(len(blocks_en) == len(blocks) and
                all((a["type"], a.get("level"), a.get("ordered"), len(a.get("items", []))) ==
                    (b["type"], b.get("level"), b.get("ordered"), len(b.get("items", [])))
                    for a, b in zip(blocks, blocks_en)), "translation block structure differs from Chinese source")
    else:
        title_en, blocks_en = title, blocks
    # An absent English translation aliases the Chinese AST intentionally; do
    # not add editorial ranges twice. Source Markdown bytes remain authoritative.
    editorial_emphasis(meta.get("emphasis", []), blocks, blocks_en, translated)
    quote_rows = compile_quotes(meta["highlight_quotes"], blocks, blocks_en, translated)

    annotations = []
    require(isinstance(meta["annotations"], list), "annotations must be a list")
    seen = set()
    valid_targets = {"person": people, "timeline": timeline, "entry": entries}
    for a in meta["annotations"]:
        require(isinstance(a, dict) and set(a) == {"kind", "target", "anchor_text", "label_zh", "label_en", "description_zh", "description_en"}, "invalid annotation fields")
        for k,v in a.items():
            text(v, f"annotation.{k}")
        kind,target = a["kind"],a["target"]
        require(kind in valid_targets or kind == "note", "unsupported annotation kind")
        require((kind == "note" and SLUG.fullmatch(target)) or (kind in valid_targets and target in valid_targets[kind]),
                f"unknown annotation target: {kind}/{target}")
        anchors = [i for i,b in enumerate(blocks) if a["anchor_text"] in b["text"]]
        require(len(anchors) == 1, f'annotation anchor must match exactly one body block: {a["anchor_text"]}')
        identity = (kind,target,anchors[0])
        require(identity not in seen, "duplicate annotation")
        seen.add(identity)
        annotations.append({**{k:v for k,v in a.items() if k != "anchor_text"}, "anchor": anchors[0]})
    require(set(related) == {a["target"] for a in annotations if a["kind"] == "entry"},
            "related_entries must match entry annotations")
    annotations.sort(key=lambda a:a["anchor"])
    event_ids = list(dict.fromkeys(a["target"] for a in annotations if a["kind"] == "timeline"))
    persons = list(dict.fromkeys(a["target"] for a in annotations if a["kind"] == "person" and a["target"] != fid))
    lifespan = f'{f["born"] if f["born"] is not None else "?"}—{f["died"] if f["died"] is not None else "?"}'
    minutes = max(1, math.ceil(sum(len(re.findall(r"[\u3400-\u9fff]", b["text"])) for b in blocks) / 300))
    article = {k:meta[k] for k in ("slug","order","published_at","series","figure_id","year_anchor","title_zh",
               "subtitle_zh","subtitle_en","contrast_slugs","related_entries","cover")}
    article.update(featured=featured, series_en=SERIES[meta["series"]], figure_name_zh=f["name"]["zh"],
                   figure_name_en=f["name"]["en"], figure_lifespan=lifespan, figure_birth_year=f["born"],
                   title_en=title_en, reading_minutes=minutes, highlight_quotes=quote_rows,
                   excerpt_zh=blocks[0]["text"], excerpt_en=blocks_en[0]["text"],
                   translation_status="complete" if translated else "unavailable",
                   timeline_event_ids=event_ids, related_people=persons,
                   blocks_zh=blocks, blocks_en=blocks_en, annotations=annotations,
                   source_sha256=hashlib.sha256(body).hexdigest())
    index = {k: v for k,v in article.items() if k not in {
        "highlight_quotes","excerpt_zh","excerpt_en","contrast_slugs","blocks_zh","blocks_en","annotations","source_sha256"
    }}
    index["cover"] = {k:v for k,v in cover.items() if k != "source_url"}
    return index, article


def article_link(slug=None, language=None):
    """Stable crawler-visible bilingual URLs; legacy query URLs still redirect."""
    return BASE_URL + "chronicles/" + ("en/" if language == "en" else "") + (slug+"/" if slug else "")


def jpeg_dimensions(raw):
    """Read dimensions from JPEG SOF without adding Pillow to quick builds."""
    require(raw[:2] == b"\xff\xd8","invalid JPEG cover derivative")
    i=2
    while i < len(raw):
        if raw[i] != 0xff:
            break
        while i < len(raw) and raw[i] == 0xff:
            i += 1
        if i == len(raw):
            break
        marker=raw[i]
        i+=1
        if marker in {0xd8,0xd9,0xda}:
            break
        if marker==0x01 or 0xd0<=marker<=0xd7:
            continue
        length=int.from_bytes(raw[i:i+2],"big")
        if length<2 or i+length>len(raw):
            break
        if marker in {0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf} and length>=7:
            return (int.from_bytes(raw[i+5:i+7],"big"),int.from_bytes(raw[i+3:i+5],"big"))
        i+=length
    raise ValueError("JPEG cover derivative lacks dimensions")


def share_image(article, root):
    """Prefer a supplied standard JPEG derivative; no image dependency on quick publication."""
    cover = article["cover"]["src"]
    derivative = str(Path("assets/chronicles-og") / Path(cover).relative_to("assets").with_suffix(".jpg")).replace("\\","/")
    path = root/"docs"/derivative
    if path.is_file():
        # Use only a genuine JPEG. Cover derivatives are ordinary, pre-reviewed
        # artwork assets; a new source image can safely use its original format.
        raw = path.read_bytes()
        dims = jpeg_dimensions(raw)
        require(dims==(1200,630),"JPEG cover derivative must be 1200×630")
        return derivative, len(raw), "image/jpeg", dims
    path = root/"docs"/cover
    mime = {".webp":"image/webp",".jpg":"image/jpeg",".jpeg":"image/jpeg",".png":"image/png"}[path.suffix.lower()]
    return cover, path.stat().st_size, mime, None


def summary(article, language, limit=120):
    """A bounded editorial subtitle plus the first available complete sentence."""
    lang = "en" if language == "en" and article["translation_status"] == "complete" else "zh"
    subtitle = article["subtitle_"+lang].strip()
    excerpt = " ".join(article["excerpt_"+lang].split())
    if lang == "zh":
        first = re.split(r"(?<=[。！？])",excerpt,maxsplit=1)[0]
    else:
        first = re.split(r"(?<=[.!?])\s+",excerpt,maxsplit=1)[0]
    # Preserve entire subtitle when it fits. Add a complete sentence only
    # if it fits, avoiding a stitched/truncated excerpt.
    combined = subtitle + " " + first
    result = combined if len(combined)<=limit else subtitle
    if len(result)>limit:
        return result[:limit-1].rstrip()+"…"
    return result


def rss_bytes(articles, root, language="zh"):
    name,title,description,locale = FEEDS[language]
    feed = ET.Element("rss", {"version":"2.0"})
    channel = ET.SubElement(feed,"channel")
    ET.SubElement(channel,"title").text = title
    ET.SubElement(channel,"link").text = article_link(language=language)
    ET.SubElement(channel,"description").text = description
    ET.SubElement(channel,"language").text = locale
    ET.SubElement(channel,"copyright").text = RIGHTS_NOTICE[language]
    ET.SubElement(channel,"{http://www.w3.org/2005/Atom}link", {"href":BASE_URL+name,"rel":"self","type":"application/rss+xml"})
    for row in sorted(articles,key=lambda x:(x["published_at"],x["order"]),reverse=True):
        if language == "en" and row["translation_status"] != "complete":
            continue
        item = ET.SubElement(channel,"item")
        link = article_link(row["slug"],language)
        ET.SubElement(item,"title").text = row["title_"+language]
        ET.SubElement(item,"link").text = link
        ET.SubElement(item,"guid", {"isPermaLink":"true"}).text = link
        ET.SubElement(item,"description").text = summary(row,language,120 if language=="zh" else 200)
        ET.SubElement(item,"category").text = row["series_en" if language=="en" else "series"]
        dt = datetime.combine(date.fromisoformat(row["published_at"]),time.min,tzinfo=timezone(timedelta(hours=8)))
        ET.SubElement(item,"pubDate").text = format_datetime(dt)
        cover,length,mime,_ = share_image(row,root)
        ET.SubElement(item,"enclosure", {"url":BASE_URL+cover,"length":str(length),"type":mime})
    ET.register_namespace("atom","http://www.w3.org/2005/Atom")
    ET.indent(feed,space="  ")
    return ET.tostring(feed,encoding="utf-8",xml_declaration=True)+b"\n"


def safe_script_json(value):
    # In addition to validated fields, neutralize HTML/script delimiters.
    return json.dumps(value,ensure_ascii=False,separators=(",",":")).replace("<","\\u003c").replace(">","\\u003e").replace("&","\\u0026")


LANDING_STYLE = """body{margin:0;padding:4rem 1.5rem;background:#f7f5f0;color:#232529;font:17px/1.8 system-ui,sans-serif}main{max-width:48rem;margin:auto}h1,h2{font-family:serif;line-height:1.35}h1{font-size:clamp(1.65rem,5vw,2.6rem)}a{color:#184e77;text-underline-offset:.2em}a+a{margin-inline-start:1.2rem}small{color:#555}"""


def language_alternates(slug=None):
    return {"zh":article_link(slug), "en":article_link(slug,"en"),
            "x-default":article_link(slug)}


def landing_document(title, description, canonical, article_body, target_hash, relative_root, image,
                     image_type, dimensions, structured, article=False, alternates=None,
                     image_alt="梦溪万象", language="zh"):
    esc = escape
    locale = "en_US" if language == "en" else "zh_CN"
    document_language = "en" if language == "en" else "zh-Hans"
    html = [
        '<!doctype html>', f'<html lang="{document_language}">', '<head>',
        '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
        '<title>'+esc(title)+'</title>',
        '<meta name="description" content="'+esc(description)+'">',
        '<link rel="canonical" href="'+esc(canonical)+'">',
        '<meta property="og:type" content="'+('article' if article else 'website')+'">',
        '<meta property="og:url" content="'+esc(canonical)+'">',
        '<meta property="og:title" content="'+esc(structured.get("headline") or title)+'">',
        '<meta property="og:description" content="'+esc(description)+'">',
        '<meta property="og:image" content="'+esc(image)+'">',
        '<meta property="og:image:type" content="'+esc(image_type)+'">',
        '<meta property="og:image:alt" content="'+esc(image_alt)+'">',
        '<meta property="og:locale" content="'+locale+'">',
        '<meta name="twitter:card" content="summary_large_image">',
        '<meta name="twitter:title" content="'+esc(structured.get("headline") or title)+'">',
        '<meta name="twitter:description" content="'+esc(description)+'">',
        '<meta name="twitter:image" content="'+esc(image)+'">',
        '<meta name="twitter:image:alt" content="'+esc(image_alt)+'">',
        '<link rel="alternate" type="application/rss+xml" title="梦溪别录" href="'+BASE_URL+'rss.xml">',
        '<link rel="alternate" type="application/rss+xml" title="DreamPool Chronicles" href="'+BASE_URL+'rss-en.xml">',
    ]
    if dimensions:
        html += [f'<meta property="og:image:width" content="{dimensions[0]}"><meta property="og:image:height" content="{dimensions[1]}">']
    if alternates:
        html += ['<meta property="og:locale:alternate" content="'+("zh_CN" if language=="en" else "en_US")+'">']
        html += [f'<link rel="alternate" hreflang="{lang}" href="{esc(url)}">' for lang,url in alternates.items()]
    if article:
        html += ['<meta property="article:published_time" content="'+esc(structured["datePublished"])+'">']
    html += [
        '<script type="application/ld+json">'+safe_script_json(structured)+'</script>',
        # Keep legacy ?lang=en on Chinese landing URLs, and locale before hash.
        '<script>(()=>{const u=new URL('+safe_script_json(relative_root)+',location.href);u.search=location.search;'
        'if(!["zh","en"].includes(u.searchParams.get("lang")))u.searchParams.set("lang",'+safe_script_json(language)+');'
        'u.hash='+safe_script_json(target_hash)+';location.replace(u.href)})()</script>',
        '<style>'+LANDING_STYLE+'</style>', '</head>',
        '<body><main>'+article_body+'</main></body>','</html>',''
    ]
    return "\n".join(html).encode("utf-8")


def article_page(row, root, language="zh"):
    translated = row["translation_status"] == "complete"
    require(language != "en" or translated,"English landing requires a complete translation")
    en = language == "en"
    title = row["title_"+language]
    canonical = article_link(row["slug"],language)
    description = summary(row,language,155 if en else 120)
    cover,_,image_type,dimensions = share_image(row,root)
    image = BASE_URL + cover
    structured = {
        "@context":"https://schema.org","@type":"Article","headline":title,
        "description":description,"datePublished":row["published_at"],
        "inLanguage":"en" if en else "zh-CN",
        "author":{"@type":"Person","name":"Site author" if en else "站主原创"},"image":image,
        "url":canonical,"mainEntityOfPage":{"@type":"WebPage","@id":canonical},
        "copyrightNotice":RIGHTS_NOTICE[language],"isAccessibleForFree":True,
    }
    # Only summary and links: no duplication of an entire manuscript.
    relative_root = "../../../" if en else "../../"
    h = [f'<h1>{escape(title)}</h1>',f'<p>{escape(description)}</p>']
    other = "zh" if en else "en"
    if translated:
        h += [f'<h2 lang="{other}">{escape(row["title_"+other])}</h2><p lang="{other}">{escape(summary(row,other,155 if other=="en" else 120))}</p>']
    zh = relative_root+"?lang=zh#/chronicles/"+row["slug"]
    english = relative_root+"?lang=en#/chronicles/"+row["slug"]
    h += [f'<p><a href="{escape(zh)}" lang="zh">阅读中文原文</a> <a href="{escape(english)}" lang="en">{"Read in English" if translated else "Read the Chinese original"}</a> <a href="../">{"Chronicles index" if en else "别录目录"}</a></p>',
          '<p><small>'+escape(RIGHTS_NOTICE[language])+'</small></p>']
    return landing_document(title+(" · DreamPool Chronicles" if en else " · 梦溪别录"),description,canonical,"".join(h),
                            "/chronicles/"+row["slug"], relative_root, image,image_type,dimensions,
                            structured,article=True,alternates=language_alternates(row["slug"]) if translated else None,
                            image_alt=row["cover"]["alt_"+language],language=language)


def directory_page(articles,language="zh"):
    en = language == "en"
    canonical = article_link(language=language)
    title = "DreamPool Chronicles · 梦溪别录" if en else "梦溪别录 · DreamPool Chronicles"
    description = ("Court & character, literary masters, hidden makers and singular lives: essays on Song China."
                   if en else "朝堂奇人、文坛巨匠、隐秘造物者、大宋异数：览大宋人物与文明长文。")
    relative_root = "../../" if en else "../"
    body = ['<h1>'+("DreamPool Chronicles" if en else "梦溪别录")+'</h1>',
            '<p>'+escape(description)+'</p>',
            '<p><a href="'+relative_root+'?lang=zh#/chronicles">进入中文别录</a><a href="'+relative_root+'?lang=en#/chronicles">Browse in English</a></p>',
            '<ul>']
    for row in sorted(articles,key=lambda x:(not x["featured"],-int(x["published_at"].replace("-","")),-x["order"])):
        if en and row["translation_status"] != "complete":
            continue
        body.append('<li><a href="'+escape(row["slug"]+"/")+'">'+escape(row["title_"+language])+'</a></li>')
    body += ['</ul><p><a href="'+relative_root+'">'+("Return to DreamPool OS" if en else "返回梦溪万象")+'</a></p>']
    structured = {"@context":"https://schema.org","@type":"CollectionPage","headline":title,
                  "description":description,"url":canonical,"inLanguage":"en" if en else "zh-CN"}
    return landing_document(title,description,canonical,"".join(body),"/chronicles",relative_root,
                            BASE_URL+"assets/song-v4-social.jpg","image/jpeg",None,structured,
                            alternates=language_alternates(),image_alt="DreamPool OS" if en else "梦溪万象",language=language)


def sitemap_bytes(articles):
    ns = "http://www.sitemaps.org/schemas/sitemap/0.9"
    xhtml = "http://www.w3.org/1999/xhtml"
    ET.register_namespace("xhtml",xhtml)
    urlset = ET.Element("urlset",{"xmlns":ns})
    # Sitemap protocol excludes fragments; both language pages are canonical.
    paths = [(BASE_URL,None,None), *((BASE_URL+"?view="+name,None,None) for name in ("learn","experience","essays"))]
    for loc in (article_link(),article_link(language="en")):
        paths.append((loc,None,language_alternates()))
    for row in articles:
        translated = row["translation_status"] == "complete"
        alt = language_alternates(row["slug"]) if translated else None
        paths.append((article_link(row["slug"]),row["published_at"],alt))
        if translated:
            paths.append((article_link(row["slug"],"en"),row["published_at"],alt))
    for path,lastmod,alternates in paths:
        url = ET.SubElement(urlset,"url")
        ET.SubElement(url,"loc").text = path
        if lastmod:
            ET.SubElement(url,"lastmod").text = lastmod
        if alternates:
            for lang,href in alternates.items():
                ET.SubElement(url,"{"+xhtml+"}link",{"rel":"alternate","hreflang":lang,"href":href})
    ET.indent(urlset,space="  ")
    return ET.tostring(urlset,encoding="utf-8",xml_declaration=True)+b"\n"


def not_found_bytes(articles):
    # Resolve only known public destinations, avoiding bogus-URL soft 404s and
    # canonical redirects back to the same URL. The allowlist is compiler-owned.
    zh = sorted(row["slug"] for row in articles)
    en = sorted(row["slug"] for row in articles if row["translation_status"]=="complete")
    script = r"""(()=>{
const base="/mengxi-os/", path=location.pathname;
if(!path.toLowerCase().startsWith(base))return;
const part=path.slice(base.length).replace(/\/$/,"").toLowerCase();
const u=new URL(base,location.href);u.search=location.search;
const views={learn:"learn",experience:"experience",song:"experience",essays:"essays"};
if(Object.hasOwn(views,part)){u.searchParams.set("view",views[part]);}
else if(/^mx[0-9]{3}$/.test(part)&&+part.slice(2)>=1&&+part.slice(2)<=619){u.searchParams.delete("view");u.hash="entry/"+part.toUpperCase();}
else{
const zhSlugs=ZH_LIST, enSlugs=EN_LIST;
const m=/^chronicles(?:\/(en))?(?:\/([a-z0-9]+(?:-[a-z0-9]+)*))?$/.exec(part);
if(!m||(m[2]&&!(m[1]?enSlugs:zhSlugs).includes(m[2])))return;
u.pathname=base+"chronicles/"+(m[1]?"en/":"")+(m[2]?m[2]+"/":"");
if(u.pathname===path)return;
}
location.replace(u.href);
})()""".replace("ZH_LIST",safe_script_json(zh)).replace("EN_LIST",safe_script_json(en))
    return ('<!doctype html><html lang="zh-Hans"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            '<meta name="robots" content="noindex"><title>页面未找到 · 梦溪万象</title><style>'+LANDING_STYLE+'</style>'
            '<script>'+script+'</script></head>'
            '<body><main><h1>这页书不在此处</h1><p lang="en">This page could not be found.</p><p><a href="'+BASE_URL+'">回到梦溪万象 / Home</a>'
            '<a href="'+article_link()+'">梦溪别录 / Chronicles</a></p></main></body></html>\n').encode("utf-8")


def referral_bytes(articles):
    keys = ("slug","title_zh","title_en","subtitle_zh","subtitle_en","series","series_en","figure_id",
            "figure_name_zh","figure_name_en","figure_lifespan","figure_birth_year","published_at","year_anchor",
            "translation_status","related_entries","related_people","highlight_quotes")
    return json_bytes({"schema_version":1,"rights":RIGHTS_NOTICE,
                       "articles":[{k:a[k] for k in keys} for a in articles]})


def index_assets(docs, articles, people_count):
    """Bound the initial archive request; older catalog pages load on demand.

    The primary index includes pinned story and the three newest articles.
    All pages carry the same compact row shape and every slug appears once.
    Small catalogs keep the familiar publication-order array.
    """
    def primary(rows, pages=()):
        return json_bytes({"schema_version":2,"people_count":people_count,
                           "article_count":len(articles),"more_pages":list(pages),
                           "articles":rows})
    first = docs/"data/chronicles-index.json"
    if len(primary(articles)) < INDEX_BUDGET:
        return {first:primary(articles)}

    latest = sorted(articles,key=lambda x:(x["published_at"],x["order"]),reverse=True)
    ordered = sorted(latest,key=lambda x:not x["featured"])
    # Reserve enough room for the primary continuation list. With many
    # thousands of articles the final size assertion still remains the
    # authority; ordinary serial publication can run for years.
    pages = []
    rows = []
    def page_bytes(values):
        return json_bytes({"schema_version":2,"articles":values})
    for row in ordered:
        candidate = rows+[row]
        size = len(primary(candidate)) if not pages else len(page_bytes(candidate))
        limit = INDEX_BUDGET-1024 if not pages else INDEX_BUDGET
        if size >= limit and rows:
            pages.append(rows)
            rows = [row]
        else:
            rows = candidate
        require(len(page_bytes(rows)) < INDEX_BUDGET,"one Chronicles index record exceeds byte budget")
    if rows:
        pages.append(rows)
    # The editorial bounds should allow all four homepage pointers in the
    # first page. Fail early rather than silently losing the permanent lead.
    home = {x["slug"] for x in latest[:3]} | {x["slug"] for x in articles if x["featured"]}
    require(home <= {x["slug"] for x in pages[0]}, "Chronicles homepage records exceed index byte budget")
    names = [f"chronicles-index-v2-p{i}.json" for i in range(2,len(pages)+1)]
    raw = primary(pages[0],names)
    require(len(raw)<INDEX_BUDGET,"Chronicles primary index exceeds byte budget")
    result = {first:raw}
    for name,values in zip(names,pages[1:]):
        raw = page_bytes(values)
        require(len(raw)<INDEX_BUDGET,"Chronicles continuation index exceeds byte budget")
        result[docs/"data"/name] = raw
    return result


def compiled_assets(root=ROOT):
    people,timeline,entries = registry(root)
    source = root / "data/chronicles"
    paths = sorted(p for p in source.glob("*.md") if p.name not in {"RIGHTS.md", "README.md"})
    require(all(re.match(r"^\d+-",p.name) for p in paths),"article Markdown filename must begin with its numbered order")
    primary = [p for p in paths if not p.name.endswith(".en.md")]
    require(primary, "no Chronicles articles")
    require(not [p for p in paths if p.name.endswith(".en.md") and p.with_name(p.name[:-6]+".md") not in primary],
            "orphan English translation")
    articles = []
    shards = {}
    for p in primary:
        try:
            idx, article = compile_article(p,root,people,timeline,entries)
        except (ValueError,KeyError,TypeError,UnicodeError) as err:
            raise ValueError(f"{p.name}: {err}") from err
        require(idx["slug"] not in shards, "duplicate slug")
        articles.append(idx)
        shards[idx["slug"]] = article
    require(len({x["order"] for x in articles}) == len(articles), "duplicate order")
    require(sum(row["featured"] for row in articles) == 1, "exactly one Chronicles article must be featured")
    for row in articles:
        require(all(slug in shards for slug in shards[row["slug"]]["contrast_slugs"]),f'{row["slug"]}: unknown contrast slug')
    articles.sort(key=lambda x:x["order"])
    latest = sorted(articles,key=lambda x:(x["published_at"],x["order"]),reverse=True)
    by_figure = {}
    for row in latest:
        by_figure.setdefault(row["figure_id"],[]).append(row["slug"])
    docs = root / "docs"
    detail = [shards[r["slug"]] for r in articles]
    result = index_assets(docs,articles,len(people))
    result.update({docs/"data/chronicles-by-figure.json":json_bytes(by_figure),
                   docs/"rss.xml":rss_bytes(detail,root,"zh"),
                   docs/"rss-en.xml":rss_bytes(detail,root,"en"),
                   docs/"chronicles/index.html":directory_page(articles),
                   docs/"chronicles/en/index.html":directory_page(articles,"en"),
                   docs/"sitemap.xml":sitemap_bytes(articles),
                   docs/"robots.txt":("User-agent: *\nAllow: /\nSitemap: "+BASE_URL+"sitemap.xml\n").encode(),
                   docs/"404.html":not_found_bytes(articles),
                   root/"src/mengxi/chronicles-referrals.json":referral_bytes(detail)})
    for slug,article in shards.items():
        result[docs/"data/chronicles"/(slug+".json")] = json_bytes(article)
        result[docs/"chronicles"/slug/"index.html"] = article_page(article,root)
        if article["translation_status"] == "complete":
            result[docs/"chronicles/en"/slug/"index.html"] = article_page(article,root,"en")
    return result


def build(root=ROOT,check=False):
    assets=compiled_assets(root)
    generated=root/"docs/data/chronicles"
    stale = (set(generated.glob("*.json"))
             | {p for p in (root/"docs/data").glob("chronicles-index-v2-p*.json")
                if re.fullmatch(r"chronicles-index-v2-p(?:[2-9]|[1-9]\d+)\.json",p.name)}
             | {p for p in (root/"docs/chronicles").glob("*/index.html")
                if SLUG.fullmatch(p.parent.name)}
             | {p for p in (root/"docs/chronicles/en").glob("*/index.html")
                if SLUG.fullmatch(p.parent.name)}) - set(assets)
    mismatches=[str(p.relative_to(root)) for p,raw in assets.items() if not p.exists() or p.read_bytes()!=raw]
    if check:
        require(not mismatches and not stale,"outdated Chronicles assets: "+", ".join(mismatches+[str(p.relative_to(root)) for p in sorted(stale)]))
        return
    for p,raw in assets.items():
        if p.exists() and p.read_bytes()==raw:
            continue
        p.parent.mkdir(parents=True,exist_ok=True)
        tmp=p.with_name(p.name+".tmp")
        tmp.write_bytes(raw)
        tmp.replace(p)
    for p in stale:
        p.unlink()
        if p.name == "index.html" and not any(p.parent.iterdir()):
            p.parent.rmdir()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check",action="store_true")
    args=parser.parse_args()
    try:
        build(check=args.check)
    except (ValueError,OSError) as err:
        parser.error(str(err))


if __name__=="__main__":
    main()
