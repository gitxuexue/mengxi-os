<div align="center">

<img src="docs/assets/illustrations/brand.webp" width="84" height="84" alt="DreamPool seal">

# DreamPool OS · 梦溪万象

**Explore Song China through Shen Kuo’s *Dream Pool Essays* (Mengxi Bitan, 梦溪笔谈 / 夢溪筆談), hands-on science and the lives of its people.**

[**Enter Song China →**](https://gitxuexue.github.io/mengxi-os/) · [Chronicles](https://gitxuexue.github.io/mengxi-os/chronicles/en/) · [简体中文](README_ZH.md)

[![CI](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml/badge.svg)](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml)
[![Release](https://img.shields.io/github/v/release/gitxuexue/mengxi-os)](https://github.com/gitxuexue/mengxi-os/releases)
[![License: MIT](https://img.shields.io/badge/License-MIT-184E77.svg)](LICENSE)

<a href="https://gitxuexue.github.io/mengxi-os/"><img src=".github/assets/song-v4-demo.gif" alt="A real browser journey through four galleries, the twelve-hour dial, original essays with contextual return, science workshops, Song ceramics, the continuous people graph and Chronicles with uninterrupted reading, optional end notes and series filters" width="100%"></a>

**619 original entries · 28 interactive science workshops · 133 historical figures · original historical longform**

</div>

### Three ways to begin

[Explore Song China](https://gitxuexue.github.io/mengxi-os/?lang=en) · [Read Chronicles](https://gitxuexue.github.io/mengxi-os/chronicles/en/) · Connect your AI agent with [uv](https://docs.astral.sh/uv/).

```sh
uvx --from "mengxi-os[mcp] @ https://github.com/gitxuexue/mengxi-os/releases/download/v6.1.0/mengxi_os-6.1.0-py3-none-any.whl" mengxi-mcp
```

For MCP clients that accept JSON configuration, use the same verified GitHub Release wheel:

```json
{
  "mcpServers": {
    "mengxi-os": {
      "command": "uvx",
      "args": ["--from", "mengxi-os[mcp] @ https://github.com/gitxuexue/mengxi-os/releases/download/v6.1.0/mengxi_os-6.1.0-py3-none-any.whl", "mengxi-mcp"]
    }
  }
}
```

This installs from the GitHub Release, not from PyPI. No model API credentials are needed.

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

## Four ways into Song China

Known also as *Brush Talks from Dream Brook*, Shen Kuo’s (沈括) *Dream Pool Essays* opens a window onto the Northern Song dynasty. DreamPool OS is a bilingual digital edition of this Chinese classic and an interactive museum of Chinese history, science and culture. Read all **619 entries** in conversational modern Chinese or English. Classical originals and optional present-day notes sit in separate, collapsed panels, leaving the stories to speak for themselves. The fourth gallery, **Chronicles**, tells the lives of Song figures in original modern prose, separately from Shen Kuo’s book.

| Learning | Song China | Essays | Chronicles |
|---|---|---|---|
| Learn by doing | Explore an age | Read the source | Meet its people |
| Eight chapters, 66 lessons, 1,937 recall challenges and 28 hands-on workshops | 27 museum objects, ceramics, the twelve hours and arts of daily life | 619 entries, eight reading galleries and 24 curated trails | Five long-form portraits: Shen Kuo, Wang Anshi, Zhang Dun, Mi Fu and Li Qingzhao |
| Read, recall and revisit; earn seals and track progress | Ink-wash atlas, 133 historical figures, 109 documented relationships and parallel Song/world chronology | Search the classical text and bilingual interpretations | Optional end notes, paired reading and RSS subscription |

White porcelain, ink, cinnabar and lapis frame the illustrated galleries. Explore kiln traditions, tea and dining culture, Song official life, and a continuous network of people and relationships. Follow an exhibit’s source entry, then return to the same selection and reading position. Chronicles begins with its permanent opening portrait of Shen Kuo, *In the Company of All Things*, while the three newest articles appear separately. Essays use a locally hosted Noto Serif SC variable reading face, restrained emphasis, and an unobtrusive chapter directory with session-only viewed markers. The continuous prose contains no inline annotations or links. A handful of authentic excerpts close the essay in a warm orange typographic treatment. Open the related sources, people and dates at the end if you wish to explore further; the figure graph also offers a route back to each portrait.

Use the search icon or press **Ctrl / Cmd + K** to find an essay, historical figure, workshop or Chronicles portrait across the galleries. Only the Learning gallery tracks formal learning progress; explore the other galleries at your own pace.

**[Open the adventure →](https://gitxuexue.github.io/mengxi-os/)** · [Read Chronicles →](https://gitxuexue.github.io/mengxi-os/chronicles/en/)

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
mengxi list-chronicles --language en
mengxi get-chronicle-context shen-kuo-1096 --language en
mengxi build-index dreampool.sqlite
mengxi-mcp
```

The Python SDK, command-line interface and MCP server expose the original essays, bilingual readings, educational models and structured Song civilization datasets. The stdio MCP service provides 21 tools, including the ceramics, lifestyle and government galleries and Chronicles referrals. Chronicles discovery returns titles, concise introductions, source links and selected authentic excerpts, not a bulk copy of the modern prose; see the [prose rights notice](data/chronicles/RIGHTS.md). [Release packages](https://github.com/gitxuexue/mengxi-os/releases) include a wheel, dataset archive and checksums. [Data sources](docs/data/README.md) · [Scientific models](docs/models.md).

## A little Song China for your GitHub profile

The calendar badge shows a teaching approximation to Shen Kuo’s calendar, alongside a rotating essay badge.

[![Twelve Qi calendar](https://gitxuexue.github.io/mengxi-os/badges/today-12qi.svg)](https://gitxuexue.github.io/mengxi-os/)

[![Daily Song culture](https://gitxuexue.github.io/mengxi-os/badges/daily-song.svg)](https://gitxuexue.github.io/mengxi-os/)

Add either line to a profile or project README. A scheduled workflow generates the images for the Pages site.

```md
[![Twelve Qi calendar](https://gitxuexue.github.io/mengxi-os/badges/today-12qi.svg)](https://gitxuexue.github.io/mengxi-os/)
[![Daily Song culture](https://gitxuexue.github.io/mengxi-os/badges/daily-song.svg)](https://gitxuexue.github.io/mengxi-os/)
```

## Publish a Chronicles essay

Chronicles is a file-based collection: add a pair of Chinese and English Markdown files to [data/chronicles/](data/chronicles/), specify the article title, publication date, figure and source links, and open a pull request. A Markdown-only contribution is sufficient when using existing artwork. The publication build creates the compact index, per-article data, figure backlinks, searchable public landing pages and bilingual RSS feeds. Share the clean [opening portrait link](https://gitxuexue.github.io/mengxi-os/chronicles/en/shen-kuo-1096/) for its article-specific preview; the original hash routes remain valid. The original 619 reading cards remain a separate collection. No front-end changes are needed for ordinary additions. New articles appear in the latest issues without replacing the fixed opening portrait.

[Chronicles contributor guide](CONTRIBUTING.md#publish-to-chronicles) · [English RSS](https://gitxuexue.github.io/mengxi-os/rss-en.xml) · [中文 RSS](https://gitxuexue.github.io/mengxi-os/rss.xml)

Content-only Markdown changes, with optional generated Chronicles mirrors, take a fast publishing gate: compile and validate Chronicles and deploy the verified static output without rebuilding the JS application, running the full browser matrix or creating a software release. Code, theme, assets or other changes automatically use the core engineering gate. Expanded browser matrices and repeated stress scenarios run in the separate deep regression workflow.

## Develop and test

Edit exactly one of the [619 bilingual Markdown reading cards](data/readings/) by its MX ID. The cards are the single editorial source for the bilingual interpretations in the static site and SDK; see the [maintenance guide](data/READING_CARDS.md).

```sh
pip install -e '.[mcp,test]'
python scripts/build_catalog.py
python scripts/build_readings.py
python scripts/build_readings.py --check
python scripts/build_chronicles.py
python scripts/build_chronicles.py --check
python scripts/build_song_panorama.py --check
node tests/campaign_rules.mjs
node tests/journey_rules.mjs
cd web && npm ci && npm run build && npm test && cd ..
python -m playwright install chromium
pytest --core -q tests tests/panorama_browser.py
# Run the full extended regression when needed:
pytest -q tests tests/panorama_browser.py
```

[Contributing](CONTRIBUTING.md) · [MIT code license](LICENSE) · [Chronicles prose rights](data/chronicles/RIGHTS.md)
