<div align="center">

<img src="docs/assets/illustrations/brand.webp" width="84" height="84" alt="DreamPool seal">

# DreamPool OS · 梦溪万象

**One extraordinary book. A whole world.**

[**Enter Song China (Live, Zero Install) →**](https://gitxuexue.github.io/mengxi-os/) · [简体中文](README_ZH.md)

[![CI](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml/badge.svg)](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml)
[![Release](https://img.shields.io/github/v/release/gitxuexue/mengxi-os)](https://github.com/gitxuexue/mengxi-os/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-3b6e7c.svg)](LICENSE)

<a href="https://gitxuexue.github.io/mengxi-os/"><img src="docs/assets/song-v4-demo.gif" alt="Live demonstration: the Song twelve-hour dial, resonating strings and concave-mirror optics, a Song painting with observation points, an illustrated ink-wash historical atlas, and the continuous force-directed relationship graph" width="100%"></a>

</div>

## Walk into Song China

Begin with Shen Kuo’s *Dream Pool Essays*, then explore the world in which he lived. Read all **619 essays** in conversational modern Chinese or English, with the classical text and optional present-day notes tucked away in separate panels. Follow a guided learning journey, or browse two independent albums at your own pace.

| Learning journey | Song China | Dream Pool Essays |
|---|---|---|
| Eight chapters, 66 lessons and 1,937 retrieval challenges | 27 museum objects; twelve hours of daily life | Eight reading galleries and 24 curated trails |
| Read, recall, revisit and pass the final examination | Illustrated ink-wash atlas with 48 historical places | All 619 essays, searchable and ready to read |
| Earn seals and track your own mastery | 133 people, 109 recorded relationships; parallel Song/world chronology; eight historical books | 28 interactive science workshops |

Bright paper, ink and cinnabar frame the painted illustrations. A side directory takes you directly to each gallery. Select a name in the continuous force-directed network to highlight connections; hover or tap a highlighted line to read the recorded relationship. The atlas has independently selectable place labels, and the parallel chronology pairs a tall time window with a separate event detail panel. In the workshops, historical observation meets interactive models of sympathetic strings, optics, printing, astronomy, water clocks and mathematics.

**[Open the adventure →](https://gitxuexue.github.io/mengxi-os/)**

## Start locally

```sh
git clone https://github.com/gitxuexue/mengxi-os.git
cd mengxi-os
python -m http.server 8765 --directory docs
# http://localhost:8765/
```

The browser experience requires no account, backend or model credentials. Learning progress and workshop parameters are saved in this browser’s Local Storage for the current edition; select **Start over** whenever you want a fresh journey. Development releases start independently.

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
