<div align="center">

<img src="docs/assets/seal.svg" width="88" height="88" alt="DreamPool seal">

# DreamPool OS · 梦溪万象

**Your story begins in Song China.**

A bilingual knowledge adventure through Shen Kuo's *Dream Pool Essays* (《梦溪笔谈》), with a playable story campaign, accessible reading, and all 619 classical entries.

[![Play now](https://img.shields.io/badge/Play-The%20Song%20Adventure-a44735)](https://gitxuexue.github.io/mengxi-os/campaign.html)
[![Explore library](https://img.shields.io/badge/Explore-619%20essays-315e55)](https://gitxuexue.github.io/mengxi-os/)
[![CI](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml/badge.svg)](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml)
[![Release](https://img.shields.io/github/v/release/gitxuexue/mengxi-os)](https://github.com/gitxuexue/mengxi-os/releases)

[简体中文](README_ZH.md) · [Start the campaign](https://gitxuexue.github.io/mengxi-os/campaign.html) · [Read the full corpus](https://gitxuexue.github.io/mengxi-os/#explore)

<img src="docs/assets/museum-home.webp" alt="DreamPool OS world" width="100%">

</div>

## Play, discover, understand

Begin as a seeker in the Northern Song. Investigate historical accounts, choose how to pursue knowledge, allocate resources, build a reputation and work toward a scholar's legacy. The campaign is a fictional learning framework grounded in a real collection of essays.

| World | Experience |
|---|---|
| Story campaign | Eight regions, three professions, 619 investigative cases, 24 timed expeditions, three branching endings and persistent local saves |
| Bilingual library | All 619 essays, independently written accessible Chinese and English accounts, with expandable complete classical Chinese sources |
| 24 thematic trails | The capital, exams, trade, printing, calendars, landscapes, literature, natural history and more |
| 24 scientific models | Distinct hands-on orders use real calculation kernels; 18 are mandatory phases in their linked cases |
| Knowledge atlas | 619 clickable nodes, people, places, topics and a historical timeline |
| Personal journal | Search, bookmark, mark reading and export study cards |

<img src="docs/assets/museum-demo.gif" alt="Real browser walkthrough of the DreamPool world and campaign" width="100%">

## Start

**Web:** [play on GitHub Pages](https://gitxuexue.github.io/mengxi-os/). The static app needs no account, backend or model credentials. Language and game progress are saved locally.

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
mengxi find "Bi Sheng" --language en
mengxi entry MX309 --language en
mengxi entry MX309 --language zh
mengxi entry MX309
mengxi lab moon --params '{"day":7.4}'
mengxi build-index dreampool.sqlite
```

**MCP:** optional local stdio integration provides 12 read-only tools, four resources and four prompts; search and entry retrieval accept optional zh/en reading accounts. Install with `pip install -e '.[mcp]'`, then run `mengxi-mcp`. The server uses local bundled data.

## Architecture

```mermaid
flowchart LR
  A["619 classical entries"] --> B["Deterministic catalog compiler"]
  G["Gazetteer + teaching models"] --> B
  B --> C["Frozen source archive"]
  T["Independent zh/en reading accounts"] --> W["Bilingual static world"]
  C --> W
  C --> P["Python CLI / SDK / MCP"]
  T --> P
  C --> D["JSONL / SQLite dataset"]
  T --> D
  W --> R["Story campaign"]
  L["24 bounded calculations"] --> W
  L --> P
```

Accessible accounts are independently written reading summaries, not line-by-line scholarly translations. The original comprises 517 main entries, 91 supplements and 11 continuations. Original sources stay intact; rare-glyph uncertainty is marked. Fictional campaign characters and economic mechanics are educational inventions, and modern models are simplified demonstrations. See [sources and method](docs/data/README.md) and [model methodology](docs/models.md).

## Reproduce

```sh
python scripts/build_catalog.py
pip install -e '.[mcp,test]'
pytest -q tests/test_catalog.py tests/test_readings.py
node tests/campaign_rules.mjs
python -m playwright install chromium
python -m http.server 8765 --directory docs
# in another shell:
python tests/browser_smoke.py
python tests/campaign_browser.py
```

Release assets include the local SDK, bilingual JSONL/SQLite archive and checksums. Contributions to accessible interpretation, historical collation, campaign content and tested models are welcome.
