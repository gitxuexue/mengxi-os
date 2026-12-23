<div align="center">
<img src="docs/assets/journey-seal.svg" width="88" height="88" alt="DreamPool seal">

# DreamPool OS · 梦溪万象

**One extraordinary book. A whole world.**

[![Begin the journey](https://img.shields.io/badge/Play-Begin%20the%20journey-963d30)](https://gitxuexue.github.io/mengxi-os/)
[![CI](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml/badge.svg)](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml)
[![Release](https://img.shields.io/github/v/release/gitxuexue/mengxi-os)](https://github.com/gitxuexue/mengxi-os/releases)

[简体中文](README_ZH.md)

<a href="https://gitxuexue.github.io/mengxi-os/"><img src="docs/assets/song-world.webp" alt="Illustrated Song dynasty city" width="100%"></a>

</div>

## Two ways into Song China

Choose guided learning or leisurely exploration from the home page. Learn through eight chapters, investigate from memory, practise workshops and earn seals; or unroll the panorama, enlarge Song-inspired paintings and browse the complete bilingual collection at your own pace. Return home at any time and resume the exact learning step.

| Journey | Experience |
|---|---|
| 619 essays | Modern Chinese and English reading accounts; classical Chinese sources on demand |
| 8 chapters · 66 lessons | Institutions, people, landscapes, craft, music, evidence, marvels and science |
| 1,937 challenges | Immediate recall, interleaved revision and chapter assessment, and a cross-chapter final with feedback and retries |
| 24 workshops | Interactive calculations integrated into the journey, with achievable commission targets |
| Free exploration | Four Song-inspired panoramas, four museum objects, eight galleries, 24 themes and a searchable collection of all 619 essays |
| Knowledge seals | Journal, renown, first-pass accuracy, retrieval completion and portable saves |

**[Begin the journey →](https://gitxuexue.github.io/mengxi-os/)**

## Start

```sh
git clone https://github.com/gitxuexue/mengxi-os.git
cd mengxi-os
python -m http.server 8765 --directory docs
# http://localhost:8765/
```

No account, backend or model credentials are required for the web journey. Progress and language are saved locally.

## CLI, SDK and MCP

```sh
pip install -e '.[mcp]'
mengxi stats
mengxi find "Bi Sheng" --language en
mengxi entry MX309 --language en
mengxi entry MX309 --language zh
mengxi lab moon --params '{"day":7.4}'
mengxi build-index dreampool.sqlite
mengxi-mcp
```

The local SDK and MCP expose the source archive, bilingual readings, indexes and scientific models. [Data sources](docs/data/README.md) · [Models](docs/models.md).

## Reproduce and test

```sh
python scripts/build_catalog.py
pip install -e '.[mcp,test]'
pytest -q tests/test_catalog.py tests/test_readings.py
node tests/journey_rules.mjs
python -m playwright install chromium
python -m http.server 8765 --directory docs
# In a second shell:
python tests/journey_browser.py
```

Release assets include the Python package, bilingual JSONL/SQLite dataset and checksums.
