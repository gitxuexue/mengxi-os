<div align="center">

<img src="docs/assets/seal.svg" width="88" height="88" alt="DreamPool seal">

# DreamPool OS · 梦溪万象

**One book, an entire Song dynasty.**

A source-first, interactive digital museum built around Shen Kuo's *Dream Pool Essays* (《梦溪笔谈》).

[![Open museum](https://img.shields.io/badge/开卷-Visit%20the%20museum-315e55)](https://gitxuexue.github.io/mengxi-os/)
[![CI](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml/badge.svg)](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml)
[![License](https://img.shields.io/badge/Code-MIT-a44735)](LICENSE)
[![Release](https://img.shields.io/github/v/release/gitxuexue/mengxi-os)](https://github.com/gitxuexue/mengxi-os/releases)

[简体中文](README_ZH.md) · [Live museum](https://gitxuexue.github.io/mengxi-os/) · [Complete corpus](docs/data/catalog.json) · [Methodology](docs/data/README.md)

<img src="docs/assets/museum-home.webp" alt="DreamPool OS museum homepage" width="100%">

</div>

## Explore every entry

The full corpus comprises **517 main-text entries, 91 supplements and 11 continuations**. Every entry is searchable in original Chinese, has a stable identifier, a primary reading gallery, source-linked evidence, a recognition quiz, topic trails and related entries. Bookmark or mark reading progress locally; no login, hosted model, tracker or paid service is required.

| Exhibit | Experience |
|---|---|
| 8 galleries | Investigate scientific observations, reasoning, institutions, literati, musical acoustics, art, wonder, and natural history |
| 24 curated trails | Song capital, exams, trade, printing, calendars, landscapes, poetry, cuisine, materia medica and more |
| 24 modern science models | Adjust parameters, inspect formulas, compare outputs and read the source anchor |
| Song knowledge atlas | 619 clickable entry nodes, explicit person/place/topic matches, modern geographic index, historical context timeline |
| Polymath challenge | Source-recognition exercises for every entry, progress tracking, shareable exhibit and study cards |

<img src="docs/assets/museum-demo.gif" alt="Real local browser walkthrough: museum, full corpus, original entry, lab, atlas and quiz" width="100%">

## Start

**Web:** [open the museum](https://gitxuexue.github.io/mengxi-os/). Pages serves static HTML, CSS, ES modules and a frozen JSON corpus. No API calls to third-party model providers.

**Local:**

```sh
git clone https://github.com/gitxuexue/mengxi-os.git
cd mengxi-os
python -m http.server 8765 --directory docs
# http://localhost:8765/
```

**CLI / SDK:** install from source or the GitHub Release wheel.

```sh
pip install -e .
mengxi stats
mengxi search 毕昇
mengxi entry MX309
mengxi lab moon --params '{"day":7.4}'
mengxi build-index dreampool.sqlite
```

**MCP:** twelve read-only tools, four resources and four prompts, including full-text search, entries, source-linked trails, related records and bounded model calculations. Install the optional extra with `pip install -e '.[mcp]'`, then configure a stdio client with command `mengxi-mcp`. It uses the bundled local archive and starts no remote service.

## Architecture

```mermaid
flowchart LR
  A["619 original-text entries"] --> B["Deterministic catalog compiler"]
  G["Editorial gazetteer + model specs"] --> B
  B --> C["Static JSON archive"]
  C --> W["GitHub Pages museum"]
  C --> P["Python CLI / SDK"]
  C --> M["Read-only MCP"]
  C --> D["JSONL / SQLite dataset"]
  L["24 bounded calculation kernels"] --> W
  L --> P
  L --> M
```

The catalog is source-first. Cross-edition links and marked rare-glyph readings support further collation. Original text remains separate from the automatically indexed labels and manually curated interpretations. The modern physics and mathematics models are educational idealizations, not historical-device reconstructions, and map points are approximate modern coordinates, not assertions about historical borders. See [data notes](docs/data/README.md) and [model methodology](docs/models.md).

## Reproduce

```sh
python scripts/build_catalog.py
pip install -e '.[mcp,test]'
pytest -q tests/test_catalog.py
python -m http.server 8765 --directory docs
# in another shell after playwright install chromium:
python tests/browser_smoke.py
```

Release assets include a reproducible local SDK, JSONL/SQLite archive and checksums. The [MCP manifest](server.json) is a manual-installation descriptor; npm/PyPI/hosted services are not required. Contributions to glyph collation, sources, translations and rigorously tested models are welcome.
