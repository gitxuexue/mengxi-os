"""Compile original Chronicles Markdown into deterministic static article shards and RSS.

Frontmatter deliberately supports a small JSON-compatible YAML subset. It uses
only the Python standard library and never executes Markdown or HTML.
"""
from __future__ import annotations

import argparse
from datetime import date, datetime, time, timedelta, timezone
from email.utils import format_datetime
import hashlib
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
    require(isinstance(slug, str) and SLUG.fullmatch(slug) and len(slug) <= 80, "invalid slug")
    order = meta["order"]
    require(type(order) is int and order > 0, "order must be positive integer")
    require(path.stem == f"{order:02}-{slug}", "filename must match order and slug")
    for key in ("title_zh", "subtitle_zh", "subtitle_en", "published_at"):
        text(meta[key], key)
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
    index = {k:meta[k] for k in ("slug","order","published_at","series","figure_id","year_anchor","title_zh",
             "subtitle_zh","subtitle_en","contrast_slugs","related_entries","cover")}
    index.update(featured=featured, series_en=SERIES[meta["series"]], figure_name_zh=f["name"]["zh"], figure_name_en=f["name"]["en"],
                 figure_lifespan=lifespan, figure_birth_year=f["born"], title_en=title_en,
                 reading_minutes=minutes, highlight_quotes=quote_rows,
                 excerpt_zh=blocks[0]["text"], excerpt_en=blocks_en[0]["text"],
                 translation_status="complete" if translated else "unavailable",
                 timeline_event_ids=event_ids, related_people=persons)
    article = {**index, "blocks_zh": blocks, "blocks_en": blocks_en, "annotations": annotations,
               "source_sha256": hashlib.sha256(body).hexdigest()}
    return index, article


def article_link(slug):
    return BASE_URL + "#/chronicles/" + slug


def rss_bytes(articles):
    feed = ET.Element("rss", {"version":"2.0"})
    channel = ET.SubElement(feed,"channel")
    ET.SubElement(channel,"title").text = "梦溪别录 · DreamPool Chronicles"
    ET.SubElement(channel,"link").text = BASE_URL + "#/chronicles"
    ET.SubElement(channel,"description").text = "大宋人物与文明长文 / Essays on the people and civilization of Song China"
    ET.SubElement(channel,"language").text = "zh-CN"
    ET.SubElement(channel,"{http://www.w3.org/2005/Atom}link", {"href":BASE_URL+"rss.xml","rel":"self","type":"application/rss+xml"})
    for row in sorted(articles,key=lambda x:(x["published_at"],x["order"]),reverse=True):
        item = ET.SubElement(channel,"item")
        link = article_link(row["slug"])
        ET.SubElement(item,"title").text = row["title_zh"]
        ET.SubElement(item,"link").text = link
        ET.SubElement(item,"guid", {"isPermaLink":"true"}).text = link
        ET.SubElement(item,"description").text = row["excerpt_zh"]
        ET.SubElement(item,"category").text = row["series"]
        dt = datetime.combine(date.fromisoformat(row["published_at"]),time.min,tzinfo=timezone(timedelta(hours=8)))
        ET.SubElement(item,"pubDate").text = format_datetime(dt)
    ET.register_namespace("atom","http://www.w3.org/2005/Atom")
    ET.indent(feed,space="  ")
    return ET.tostring(feed,encoding="utf-8",xml_declaration=True)+b"\n"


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
        require(all(slug in shards for slug in row["contrast_slugs"]),f'{row["slug"]}: unknown contrast slug')
    articles.sort(key=lambda x:x["order"])
    latest = sorted(articles,key=lambda x:(x["published_at"],x["order"]),reverse=True)
    by_figure = {}
    for row in latest:
        by_figure.setdefault(row["figure_id"],[]).append(row["slug"])
    docs = root / "docs"
    result = {docs/"data/chronicles-index.json":json_bytes({"schema_version":1,"articles":articles}),
              docs/"data/chronicles-by-figure.json":json_bytes(by_figure),docs/"rss.xml":rss_bytes(articles)}
    for slug,article in shards.items():
        result[docs/"data/chronicles"/(slug+".json")] = json_bytes(article)
    return result


def build(root=ROOT,check=False):
    assets=compiled_assets(root)
    generated=root/"docs/data/chronicles"
    stale=set(generated.glob("*.json"))-set(assets)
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
