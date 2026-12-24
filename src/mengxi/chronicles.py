"""Read-only referrals to original Chronicles; accompanying website hosts the essays.

The generated, packaged snapshot contains only editorial metadata and selected
quotations, never the article body, annotations or Markdown source. The MCP
directory and list calls return metadata alone. Quotation access is restricted
to the existing one-to-four editorial highlights of one identified article.
"""
from __future__ import annotations

import json
import re
from functools import lru_cache
from importlib.resources import files
from typing import Any

BASE_URL = "https://gitxuexue.github.io/mengxi-os/chronicles/"
_ID = re.compile(r"[a-z0-9]+(?:[-_][a-z0-9]+)*\Z")
_SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*\Z")
_ENTRY_ID = re.compile(r"MX\d{3}\Z")
_FIELDS = frozenset({
    "slug", "title_zh", "title_en", "subtitle_zh", "subtitle_en", "series",
    "series_en", "figure_id", "figure_name_zh", "figure_name_en",
    "figure_lifespan", "figure_birth_year", "year_anchor", "published_at", "translation_status",
    "related_entries", "related_people", "highlight_quotes",
})


def _language(language: str) -> str:
    if language not in ("zh", "en"):
        raise ValueError("language must be zh or en")
    return language


def _filter(value: str, field: str) -> str:
    if not isinstance(value, str) or len(value) > 80:
        raise ValueError(f"{field} must be text of at most 80 characters")
    return value.strip()


def _required_text(value: Any) -> bool:
    return isinstance(value, str) and bool(value.strip())


@lru_cache(maxsize=1)
def _load_snapshot() -> tuple[tuple[dict[str, Any], ...], dict[str, str]]:
    """Load only the compiled referral artifact, not any manuscript or web path."""
    path = files("mengxi").joinpath("chronicles-referrals.json")
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or data.get("schema_version") != 1 or not isinstance(data.get("articles"), list):
        raise ValueError("invalid Chronicles referral snapshot")
    rights = data.get("rights")
    if not isinstance(rights, dict) or set(rights) != {"zh", "en"} or not all(_required_text(text) for text in rights.values()):
        raise ValueError("missing Chronicles rights notice")
    slugs = set()
    for article in data["articles"]:
        if not isinstance(article, dict) or set(article) != _FIELDS:
            raise ValueError("Chronicles referral must contain exactly the permitted metadata fields")
        slug = article.get("slug", "")
        if not isinstance(slug, str) or len(slug) > 80 or not _SLUG.fullmatch(slug) or slug in slugs:
            raise ValueError("invalid or repeated Chronicles slug")
        slugs.add(slug)
        status = article.get("translation_status")
        if status not in ("complete", "unavailable"):
            raise ValueError(f"invalid Chronicles translation status: {slug}")
        langs = ("zh", "en") if status == "complete" else ("zh",)
        if not all(_required_text(article.get(key)) for key in (
            "series", "series_en", "figure_id", "figure_lifespan", "published_at",
            *(f"{stem}_{lang}" for lang in langs for stem in ("title", "subtitle", "figure_name")),
        )):
            raise ValueError(f"incomplete Chronicles metadata: {slug}")
        if type(article["year_anchor"]) is not int or not 960 <= article["year_anchor"] <= 1279:
            raise ValueError(f"invalid Chronicles historical year: {slug}")
        if not _ID.fullmatch(article["figure_id"]):
            raise ValueError(f"invalid Chronicles figure: {slug}")
        for key, pattern in (("related_entries", _ENTRY_ID), ("related_people", _ID)):
            values = article.get(key)
            if not isinstance(values, list) or not all(
                isinstance(value, str) and pattern.fullmatch(value) for value in values
            ) or len(values) != len(set(values)):
                raise ValueError(f"invalid Chronicles links: {slug}")
        quotes = article.get("highlight_quotes")
        if not isinstance(quotes, list) or not 1 <= len(quotes) <= 4 or not all(
            isinstance(quote, dict) and set(quote) <= {"zh", "en"}
            and all(_required_text(quote.get(lang)) for lang in langs)
            for quote in quotes
        ) or any(len({quote[lang] for quote in quotes}) != len(quotes) for lang in langs):
            raise ValueError(f"invalid Chronicles editorial highlights: {slug}")
    return tuple(data["articles"]), rights


class ChronicleCatalog:
    """A release-local, metadata-only directory of essays, with no network access."""

    @staticmethod
    def _summary(article: dict[str, Any], language: str, rights: dict[str, str]) -> dict[str, Any]:
        available = article["translation_status"] == "complete"
        actual = language if available or language == "zh" else "zh"
        return {
            "slug": article["slug"],
            "title": article[f"title_{actual}"],
            "series": article["series_en" if actual == "en" else "series"],
            "figure_id": article["figure_id"],
            "figure_name": article[f"figure_name_{actual}"],
            "figure_lifespan": article["figure_lifespan"],
            "figure_birth_year": article.get("figure_birth_year"),
            "year_anchor": article["year_anchor"],
            "published_at": article["published_at"],
            "summary": article[f"subtitle_{actual}"],
            "translation_status": article["translation_status"],
            "language": actual,
            "requested_language": language,
            "related_entries": list(article["related_entries"]),
            "related_people": list(article["related_people"]),
            "url": BASE_URL + ("en/" if actual == "en" else "") + article["slug"] + "/",
            "rights": rights[language],
        }

    def list_chronicles(self, series: str = "", figure_id: str = "", language: str = "zh") -> list[dict[str, Any]]:
        """List referral metadata; match a series in either language and/or a main figure ID.

        Unknown, valid filters return an empty list. Neither quotations nor
        article text are included in this directory view.
        """
        language = _language(language)
        series = _filter(series, "series").casefold()
        figure_id = _filter(figure_id, "figure_id")
        if figure_id and not _ID.fullmatch(figure_id):
            raise ValueError("invalid figure_id")
        articles, rights = _load_snapshot()
        return [
            self._summary(article, language, rights)
            for article in articles
            if (not series or series in (article["series"].casefold(), article["series_en"].casefold()))
            and (not figure_id or article["figure_id"] == figure_id)
        ]

    def get_chronicle_context(self, slug: str, language: str = "zh") -> dict[str, Any]:
        """Refer to exactly one essay and its validated, editorially selected highlights."""
        language = _language(language)
        if not isinstance(slug, str) or len(slug) > 80 or not _SLUG.fullmatch(slug):
            raise ValueError("invalid Chronicles slug")
        articles, rights = _load_snapshot()
        article = next((item for item in articles if item["slug"] == slug), None)
        if article is None:
            raise ValueError("Chronicles article not found")
        result = self._summary(article, language, rights)
        # No model-written summaries, inferred quotes or full article body.
        # The compiler validated these exact passages against the source.
        result["highlight_quotes"] = [quote[result["language"]] for quote in article["highlight_quotes"]]
        return result

    def directory(self) -> dict[str, Any]:
        """Bilingual referral resource; deliberately excludes every quotation."""
        return {"zh": self.list_chronicles(language="zh"), "en": self.list_chronicles(language="en")}
