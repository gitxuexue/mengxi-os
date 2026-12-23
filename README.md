<div align="center">

<img src="docs/assets/illustrations/brand.webp" width="84" height="84" alt="DreamPool seal">

# DreamPool OS · 梦溪万象

**One extraordinary book. A whole world.**

[**Enter Song China (Live, Zero Install) →**](https://gitxuexue.github.io/mengxi-os/) · [简体中文](README_ZH.md)

[![CI](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml/badge.svg)](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml)
[![Release](https://img.shields.io/github/v/release/gitxuexue/mengxi-os)](https://github.com/gitxuexue/mengxi-os/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-3b6e7c.svg)](LICENSE)

<a href="https://gitxuexue.github.io/mengxi-os/"><img src="docs/assets/song-v4-demo.gif" alt="Live demonstration: the Song twelve-hour dial, resonating strings and concave-mirror optics, a Song painting with observation points, and an georeferenced ink-wash historical atlas" width="100%"></a>

</div>

## Walk into Song China

A guided learning adventure through Shen Kuo's *Dream Pool Essays* and a living museum of Song civilization. Read all **619 essays** as intimate, conversational accounts in modern Chinese or English. The classical source and optional present-day notes sit in separate, folded panels; pause whenever you wish to explore paintings, places, people, books and scientific models. Return to your exact lesson at any time.

| Learn | Explore |
|---|---|
| Eight chapters, 66 lessons and 1,937 retrieval challenges | Seven realms of Song civilization |
| Read, recall, revisit and pass the final examination | 27 museum objects with zoom and observation overlays |
| 28 interactive workshop missions | Twelve hours of daily life; a geographic ink-wash atlas of 48 places; 133 historical figures |
| Earn seals and track your own mastery | Eight related texts, compact dual-track chronology, 24 curated trails and 619 searchable essays |

Song-inspired painted illustrations accompany the reading rooms, maps, badges and workshops. Open a focused, readable relationship map of a person, expand connections by degree or explore the full network, then drag, zoom or reset. The atlas uses a public-domain modern geographic base, with historical places overlaid; the timeline and individual essays can be read without losing your place. Workshops connect historical observation to modern computation: sympathetic strings and synthesized sound, pinhole and concave-mirror optics, printing, astronomy, water clocks, combinatorics and calendrical models.

**[Open the adventure →](https://gitxuexue.github.io/mengxi-os/)**

## Start locally

```sh
git clone https://github.com/gitxuexue/mengxi-os.git
cd mengxi-os
python -m http.server 8765 --directory docs
# http://localhost:8765/
```

The browser experience requires no account, backend or model credentials. Progress and language are saved on your device.

## CLI, SDK and MCP

```sh
pip install -e '.[mcp]'
mengxi stats
mengxi entry MX309 --language en
mengxi find "Bi Sheng" --language en
mengxi lab moon --params '{"day":7.4}'
mengxi song-museum --language en --limit 5
mengxi song-hour 17 --language en
mengxi song-atlas qiantang --language en
mengxi twelve-qi 2026-12-23 --language en
mengxi build-index dreampool.sqlite
mengxi-mcp
```

The Python SDK, CLI and MCP server expose the original essays, bilingual readings, scientific models and structured Song civilization datasets. The stdio MCP server provides 16 tools, six resource endpoints/templates and four prompts. [Release packages](https://github.com/gitxuexue/mengxi-os/releases) include the wheel, datasets and checksums. [Data sources](docs/data/README.md) · [Scientific models](docs/models.md).

## A little Song China for your GitHub profile

The project publishes a daily twelve-qi calendar model and a daily Song culture badge.

[![Twelve Qi calendar](https://gitxuexue.github.io/mengxi-os/badges/today-12qi.svg)](https://gitxuexue.github.io/mengxi-os/)

[![Daily Song culture](https://gitxuexue.github.io/mengxi-os/badges/daily-song.svg)](https://gitxuexue.github.io/mengxi-os/)

Add either line to your profile README:

```md
[![Twelve Qi calendar](https://gitxuexue.github.io/mengxi-os/badges/today-12qi.svg)](https://gitxuexue.github.io/mengxi-os/)
[![Daily Song culture](https://gitxuexue.github.io/mengxi-os/badges/daily-song.svg)](https://gitxuexue.github.io/mengxi-os/)
```

## Develop and test

Edit exactly one of the [619 bilingual Markdown reading cards](data/readings/) by its MX ID. The cards are the single editorial source for the static site and SDK; see the [maintenance guide](data/READING_CARDS.md).

```sh
pip install -e '.[mcp,test]'
python scripts/build_catalog.py
python scripts/build_readings.py
python scripts/build_readings.py --check
python scripts/build_song_panorama.py --check
node tests/campaign_rules.mjs
node tests/journey_rules.mjs
cd web && npm ci && npm run build && npm test && cd ..
python -m playwright install chromium
pytest -q tests tests/panorama_browser.py
```

[Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)
