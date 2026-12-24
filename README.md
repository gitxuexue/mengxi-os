<div align="center">

<img src="docs/assets/illustrations/brand.webp" width="84" height="84" alt="DreamPool seal">

# DreamPool OS · 梦溪万象

**An eleventh-century book. A living museum. Science you can try.**

[**Enter Song China →**](https://gitxuexue.github.io/mengxi-os/) · [简体中文](README_ZH.md)

[![CI](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml/badge.svg)](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml)
[![Release](https://img.shields.io/github/v/release/gitxuexue/mengxi-os)](https://github.com/gitxuexue/mengxi-os/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-184E77.svg)](LICENSE)

<a href="https://gitxuexue.github.io/mengxi-os/"><img src="docs/assets/song-v4-demo.gif" alt="A real browser journey through the Song China home, twelve-hour dial, essay reading with contextual return, science workshops, ceramic kiln gallery and continuous historical relationship network" width="100%"></a>

**619 essays · 28 interactive science workshops · 133 historical figures**

</div>

## Try three ideas from 1088

Shen Kuo wrote about a calendar based on the seasons, the astonishing number of possible Go-board arrangements, and Bi Sheng's reusable clay type. Each has a runnable model.

```sh
git clone https://github.com/gitxuexue/mengxi-os.git
cd mengxi-os
pip install -e '.[mcp]'
```

```sh
mengxi twelve-qi 2026-12-24 --language en
mengxi lab weiqi --params '{"size":19}'
mengxi lab printing --params '{"setup":40,"copies":100,"print":0.5}'
```

| Experiment | Example result |
|---|---|
| Twelve-Qi mean-solar-year calendar | 2026-12-24 → model date `qi:2026-11-20` |
| 19 × 19 Go board, three states per intersection | 3³⁶¹ has 173 decimal digits |
| Illustrative movable-type printing run | 100 copies, 90 minutes total, 0.9 min/copy |

These are reproducible teaching models; the calendar is not an astronomical ephemeris, Go counts all placements rather than legal positions, and printing times are illustrative.

Start the stdio MCP service with `mengxi-mcp`. Or embed a piece of this world in your [GitHub profile](#a-little-song-china-for-your-github-profile).

## Three ways into Song China

Shen Kuo’s *Dream Pool Essays* opens a window onto the world in which he lived. Read all **619 essays** in conversational modern Chinese or English. Classical originals and optional present-day notes sit in separate, collapsed panels, leaving the stories to speak for themselves.

| Learning journey | Song China | Dream Pool Essays |
|---|---|---|
| Eight chapters, 66 lessons and 1,937 retrieval challenges | 27 museum objects, historic ceramics, twelve hours and the arts of daily life | Eight reading galleries and 24 curated trails |
| Read, recall, revisit and pass the final examination | Ink-wash atlas with 48 historical places; 133 people and 109 recorded relationships | All 619 essays, searchable and ready to read |
| Earn seals and track your own mastery | Parallel Song/world chronology, eight historical books and the examinations and government gallery | 28 hands-on science workshops |

White porcelain, ink, cinnabar and lapis frame the illustrated galleries. Follow the side directory to compare kiln traditions, revisit tea and dining culture, or explore Song official life. Select a name in the continuous force-directed network; hover or tap a highlighted line to read its documented relationship. The atlas has independently selectable labels, and the chronology presents events alongside parallel timelines. Follow a related essay and return to the same exhibit, selection and reading position without losing your place.

**[Open the adventure →](https://gitxuexue.github.io/mengxi-os/)**

## Run the web experience locally

```sh
python -m http.server 8765 --directory docs
# http://localhost:8765/
```

The static website needs no account, backend or model credentials. Learning progress and workshop parameters are stored locally in the browser for the current edition. Select **Start over** to reset your learning. Take the independent three-minute Song culture quiz, then save a bilingual keepsake identity card. It is just for fun and does not change your learning progress.

## CLI, SDK and MCP

```sh
mengxi stats
mengxi entry MX309 --language en
mengxi find "Bi Sheng" --language en
mengxi song-museum --language en --limit 5
mengxi song-hour 17 --language en
mengxi song-atlas qiantang --language en
mengxi song-ceramics --language en
mengxi song-lifestyle --language en
mengxi song-governance --language en
mengxi build-index dreampool.sqlite
mengxi-mcp
```

The Python SDK, command-line interface and MCP server expose the original essays, bilingual readings, educational models and structured Song civilization datasets. The stdio MCP service provides 19 tools, including the ceramics, lifestyle and government galleries. [Release packages](https://github.com/gitxuexue/mengxi-os/releases) include a wheel, dataset archive and checksums. [Data sources](docs/data/README.md) · [Scientific models](docs/models.md).

## A little Song China for your GitHub profile

The calendar badge shows a teaching approximation to Shen Kuo’s calendar, alongside a rotating essay badge.

[![Twelve Qi calendar](https://gitxuexue.github.io/mengxi-os/badges/today-12qi.svg)](https://gitxuexue.github.io/mengxi-os/)

[![Daily Song culture](https://gitxuexue.github.io/mengxi-os/badges/daily-song.svg)](https://gitxuexue.github.io/mengxi-os/)

Add either line to a profile or project README. A scheduled workflow generates the images for the Pages site.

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
