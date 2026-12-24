"""Read-only Song panorama data and Gregorian/teaching-calendar conversions.

No network access, geolocation, or write operations. Language-specific callers receive
localised values while canonical data remains bilingual.
"""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from functools import lru_cache
from importlib.resources import files
from pathlib import Path
import json
import re
from typing import Any

from .catalog import bound, load_readings
from .labs import twelve_qi_date

ASSETS = {
    "museum": "song-museum.json",
    "hours": "song-hours.json",
    "map": "song-map.json",
    "people": "song-people.json",
    "timeline": "song-timeline.json",
    "books": "song-books.json",
    "ceramics": "song-ceramics.json",
    "lifestyle": "song-lifestyle.json",
    "governance": "song-governance.json",
}
BEIJING = timezone(timedelta(hours=8))
_MONTH_ZH = ["孟春", "仲春", "季春", "孟夏", "仲夏", "季夏", "孟秋", "仲秋", "季秋", "孟冬", "仲冬", "季冬"]
_MONTH_EN = [
    "Early spring", "Mid-spring", "Late spring", "Early summer", "Mid-summer",
    "Late summer", "Early autumn", "Mid-autumn", "Late autumn", "Early winter",
    "Mid-winter", "Late winter",
]

def _language(language: str) -> str:
    if language not in ("zh", "en"):
        raise ValueError("language must be zh or en")
    return language

def _localise(value: Any, language: str) -> Any:
    """Resolve bilingual leaf dictionaries without mutating cached source data."""
    if isinstance(value, dict):
        if set(value) == {"zh", "en"}:
            return value[language]
        return {k: _localise(v, language) for k, v in value.items()}
    if isinstance(value, list):
        return [_localise(v, language) for v in value]
    return value

def _query(value: str | None, label: str) -> str:
    if value is None:
        return ""
    if not isinstance(value, str) or len(value) > 160:
        raise ValueError(f"{label} must contain at most 160 characters")
    return value.strip().casefold()

@lru_cache(maxsize=len(ASSETS))
def _raw(asset: str) -> dict[str, Any]:
    name = ASSETS[asset]
    bundled = files("mengxi").joinpath(name)
    path = bundled if bundled.is_file() else Path(__file__).resolve().parents[2] / "docs/data" / name
    value = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(value, dict):
        raise ValueError(f"invalid panorama asset: {asset}")
    return value

def _has(value: Any, needle: str) -> bool:
    if isinstance(value, dict):
        return any(_has(v, needle) for v in value.values())
    if isinstance(value, list):
        return any(_has(v, needle) for v in value)
    return isinstance(value, str) and needle in value.casefold()

class SongPanorama:
    """Structured local panorama; each response is bounded by its finite dataset."""

    def dataset(self, asset: str, language: str = "zh") -> dict:
        _language(language)
        if asset not in ASSETS:
            raise ValueError("unknown panorama asset")
        return _localise(_raw(asset), language)

    def museum(self, category: str | None = None, query: str | None = None,
               language: str = "zh", limit: int = 12) -> dict:
        _language(language)
        bound(limit)
        aliases = {
            "painting": "painting", "宋画": "painting", "画": "painting",
            "ceramics": "ceramics", "瓷器": "ceramics", "陶瓷": "ceramics",
            "artifact": "artifact", "器物": "artifact", "文房": "artifact",
        }
        category = _query(category, "category")
        if category and category not in aliases:
            raise ValueError("unrecognised museum category")
        category = aliases.get(category, "")
        needle = _query(query, "query")
        data = _raw("museum")
        rows = [r for r in data["treasures"] if
                (not category or r["category"] == category) and
                (not needle or _has({k: r.get(k) for k in
                  ("id", "title", "artist", "medium", "description", "museum", "category")}, needle))]
        return _localise({"total": len(rows), "treasures": rows[:limit],
                          "sources": data["sources"]}, language)

    def daily_hour(self, shichen_or_hour: str | int, language: str = "zh") -> dict:
        _language(language)
        data = _raw("hours")
        hours = data["hours"]
        if type(shichen_or_hour) is int:
            clock = shichen_or_hour
        elif isinstance(shichen_or_hour, str):
            val = _query(shichen_or_hour, "hour")
            if re.fullmatch(r"[0-9]{1,2}(:[0-9]{2})?", val):
                clock = int(val.split(":")[0])
                if ":" in val and not 0 <= int(val.split(":")[1]) < 60:
                    raise ValueError("invalid clock minute")
            else:
                row = next((h for h in hours if val in
                            (h["id"].casefold(), h["name"]["zh"], h["name"]["zh"][0],
                             h["name"]["en"].casefold(), h["name"]["en"].split(" ")[0].casefold())), None)
                if row is None:
                    raise ValueError("unknown shichen or clock hour")
                return _localise({**row, "sources": [s for s in data["sources"] if s["id"] == row["source"]],
                                  "note": data["note"]}, language)
        else:
            raise ValueError("hour must be a shichen name or an integer from 0 to 23")
        if not 0 <= clock <= 23:
            raise ValueError("clock hour outside 0–23")
        row = hours[((clock + 1) // 2) % 12]
        return _localise({**row, "sources": [s for s in data["sources"] if s["id"] == row["source"]],
                          "note": data["note"]}, language)

    def atlas_and_timeline(self, place_or_year: str | int | None = None,
                           layer: str | None = None, language: str = "zh") -> dict:
        _language(language)
        atlas, timeline = _raw("map"), _raw("timeline")
        layer_id = _query(layer, "layer")
        if layer_id:
            layer_row = next((x for x in atlas["layers"] if layer_id in
                              (x["id"], x["name"]["zh"].casefold(), x["name"]["en"].casefold())), None)
            if layer_row is None:
                raise ValueError("unknown atlas layer")
            layer_id = layer_row["id"]
        places = [p for p in atlas["places"] if not layer_id or layer_id in p["layers"]]
        events = timeline["events"]
        query = _query(str(place_or_year) if type(place_or_year) is int else place_or_year,
                       "place_or_year")
        year = None
        if query and re.fullmatch(r"[0-9]{3,4}", query):
            year = int(query)
            if not timeline["start"] <= year <= timeline["end"]:
                raise ValueError("year outside Song timeline")
            # Return the selected year and nearest ten-year neighbourhood, not falsely precise events.
            events = [e for e in events if abs(e["year"] - year) <= 10]
            if not layer_id:
                places = []
        elif query:
            places = [p for p in places if _has({k: p[k] for k in ("id", "name", "description")}, query)]
            events = [e for e in events if _has({k: e[k] for k in ("title", "description")}, query)]
        visible_ids = {p["id"] for p in places}
        sources = {s["id"]: s for s in atlas["sources"] + timeline["sources"]}
        used = ({p["source"] for p in places} | {e["source"] for e in events} |
                {s for e in events for s in e.get("additionalSources", [])})
        result = {
            "places": places, "layers": atlas["layers"], "events": events,
            "start": timeline["start"], "end": timeline["end"], "tracks": timeline["tracks"],
            "route": [p for p in atlas["route"] if p in visible_ids],
            "year": year, "eventWindowYears": 10 if year is not None else None,
            "mapNote": atlas["note"], "timelineNote": timeline["note"],
            "sources": [sources[s] for s in sorted(used)],
        }
        return _localise(result, language)

    def canon(self, book_id: str, language: str = "zh") -> dict:
        _language(language)
        key = _query(book_id, "book_id")
        data = _raw("books")
        row = next((b for b in data["books"] if key in
                    (b["id"], b["title"]["zh"].casefold(), b["title"]["en"].casefold())), None)
        if row is None:
            raise ValueError("unknown Song canon book")
        return _localise({**row, "sources": [s for s in data["sources"] if s["id"] == row["source"]]}, language)

    def _exhibition(self, asset: str, query: str | None, section: str | None,
                    language: str, limit: int) -> dict:
        """Return a bounded local selection of authored, source-linked exhibition items.

        Filters match either original language regardless of response language.
        The source registry remains available for the exhibit's contextual introduction.
        """
        _language(language)
        bound(limit)
        needle = _query(query, "query")
        section_key = _query(section, "section")
        data = _raw(asset)
        sections = data["sections"]
        if section_key:
            sections = [
                row for row in sections if section_key in (
                    row["id"].casefold(),
                    row["title"]["zh"].casefold(),
                    row["title"]["en"].casefold(),
                )
            ]
            if not sections:
                raise ValueError("unknown exhibition section")
        selected = []
        total = returned = 0
        for group in sections:
            rows = [
                item for item in group["items"]
                if not needle or _has(item, needle)
            ]
            total += len(rows)
            rows = rows[:limit - returned]
            if rows:
                selected.append({**group, "items": rows})
                returned += len(rows)
        return _localise({**data, "sections": selected,
                          "total": total, "returned": returned}, language)

    def ceramics(self, query: str | None = None, section: str | None = None,
                 language: str = "zh", limit: int = 30) -> dict:
        """Explore six Song ceramic kiln traditions with linked sources and artifacts."""
        return self._exhibition("ceramics", query, section, language, limit)

    def lifestyle(self, query: str | None = None, section: str | None = None,
                  language: str = "zh", limit: int = 30) -> dict:
        """Explore the arts, tea preparation and food traditions of Song China."""
        return self._exhibition("lifestyle", query, section, language, limit)

    def governance(self, query: str | None = None, section: str | None = None,
                   language: str = "zh", limit: int = 30) -> dict:
        """Explore historical examinations, central institutions and Shen Kuo's offices."""
        return self._exhibition("governance", query, section, language, limit)

    def calendar(self, iso_date: str, language: str = "zh") -> dict:
        """Gregorian YYYY-MM-DD or model date qi:YYYY-MM-DD, within 1901–2099.

        Inverse results represent matching *civil dates* in the same deterministic
        teaching model, not historically established dates or an ephemeris.
        """
        _language(language)
        if not isinstance(iso_date, str) or not re.fullmatch(r"(?:qi:)?\d{4}-\d{2}-\d{2}", iso_date):
            raise ValueError("expected YYYY-MM-DD or qi:YYYY-MM-DD")
        if iso_date.startswith("qi:"):
            y, m, d = map(int, iso_date[3:].split("-"))
            if not (1900 <= y <= 2099 and 1 <= m <= 12 and 1 <= d <= 31):
                raise ValueError("invalid model calendar date")
            # scan at most two civil calendar years. Predecessor/next year is
            # necessary because model year begins in February.
            start = max(date(y, 1, 1), date(1901, 1, 1))
            end = min(date(y + 2, 1, 1), date(2100, 1, 1))
            candidates = []
            cur = start
            while cur < end:
                value = twelve_qi_date(cur.year, cur.month, cur.day)
                if (value["modelYear"], value["month"], value["day"]) == (y, m, d):
                    candidates.append(cur.isoformat())
                cur += timedelta(days=1)
            if not candidates:
                raise ValueError("model date has no matching civil day in the supported range")
            return {"modelDate": iso_date[3:], "gregorianDates": candidates,
                    "calendarKind": "mean-solar-teaching-model", "note": self._calendar_note(language)}
        civil = date.fromisoformat(iso_date)
        value = twelve_qi_date(civil.year, civil.month, civil.day)
        return {"isoDate": civil.isoformat(), **value,
                "monthName": (_MONTH_ZH if language == "zh" else _MONTH_EN)[value["month"] - 1],
                "modelDate": f'qi:{value["modelYear"]:04d}-{value["month"]:02d}-{value["day"]:02d}',
                "calendarKind": "mean-solar-teaching-model",
                "note": self._calendar_note(language)}

    @staticmethod
    def _calendar_note(language: str) -> str:
        return ("十二气历教学模型：以2000-02-04为立春锚点，365.2422日均值太阳年，十二等长段；非天文精确节气或历史历法复原。"
                if language == "zh" else
                "Teaching model: February 4, 2000 spring anchor, mean solar year of 365.2422 days and twelve equal intervals; not an astronomical ephemeris or historical calendar reconstruction.")

    def today(self, language: str = "zh", *, now: datetime | None = None) -> dict:
        _language(language)
        if now is not None and now.tzinfo is None:
            raise ValueError("now must include a time zone")
        current = datetime.now(BEIJING) if now is None else now.astimezone(BEIJING)
        readings = load_readings(language)
        ids = sorted(readings)
        key = ids[(current.date() - date(2000, 1, 1)).days % len(ids)]
        return {**self.calendar(current.date().isoformat(), language),
                "timezone": "UTC+08:00", "hour": self.daily_hour(current.hour, language),
                "dailyReading": {"id": key, "title": readings[key]["title"],
                                  "text": readings[key]["text"]}}
