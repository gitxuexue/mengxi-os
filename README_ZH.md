<div align="center">

<img src="docs/assets/illustrations/brand.webp" width="84" height="84" alt="梦溪万象印章">

# 梦溪万象 · DreamPool OS

**一部奇书，万象大宋。**

[**展开长卷，进入大宋 →**](https://gitxuexue.github.io/mengxi-os/) · [English](README.md)

[![CI](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml/badge.svg)](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml)
[![正式发行](https://img.shields.io/github/v/release/gitxuexue/mengxi-os)](https://github.com/gitxuexue/mengxi-os/releases)
[![MIT 许可](https://img.shields.io/badge/License-MIT-3b6e7c.svg)](LICENSE)

<a href="https://gitxuexue.github.io/mengxi-os/"><img src="docs/assets/song-v4-demo-zh.gif" alt="实机展示：十二时辰圆盘、琴弦共振与凹面镜、宋画国宝细节鉴赏、水墨山河舆图与群星力导向关系图" width="100%"></a>

</div>

## 走进大宋

从沈括的《梦溪笔谈》出发，读一部奇书，认识一个时代。全本 **619 条**皆有白话讲述与英文译述，古文原典与今人旁注单独收纳，随心展开。在学习之旅中循序读书，也可随时切换到两册独立展卷，自由欣赏宋代风貌与笔谈中的万物。

| 学习之旅 | 大宋风华 | 梦溪笔谈 |
|---|---|---|
| 八卷 66 节，1,937 次检索挑战 | 27 件馆藏真迹，十二时辰生活志 | 八个阅读展厅、24 个专题漫游 |
| 阅读、回忆、交错复习与跨卷会试 | 48 处写意水墨山河地名 | 619 条原典与双语讲述，可检索开读 |
| 知识印章与本机学习进度 | 133 位人物、109 条关系；宋与世界左右对照编年，八部宋代典籍 | 28 项自由互动工坊 |

明亮宣纸、墨色与朱砂铺开长卷，侧边目录直达每一处风景。读人物图谱时，点击姓名点亮关联，悬停或轻触点亮的连线便能查阅史料关系。山河舆图的每一处地名都能独立点选。时代坐标以高幅时间对照和独立事件详览呈现历史。从纸人应弦到阳燧成像，从毕昇活字到苏颂水钟，互动工坊让古人的观察与可操作的数学、物理模型相遇。

[**展开大宋长卷 →**](https://gitxuexue.github.io/mengxi-os/)

## 本地运行

```sh
git clone https://github.com/gitxuexue/mengxi-os.git
cd mengxi-os
python -m http.server 8765 --directory docs
# http://localhost:8765/
```

网页版无需账户、后台服务或模型密钥。同一版本的学习进度与工坊参数存于当前浏览器 Local Storage，语言可切换；需要从头学习时，点击「重置学习进度」。开发新版独立开始。

## 命令行、SDK 与 MCP

```sh
pip install -e '.[mcp]'
mengxi stats
mengxi entry MX309 --language zh
mengxi find "活字" --language zh
mengxi lab moon --params '{"day":7.4}'
mengxi song-museum --language zh --limit 5
mengxi song-hour 17 --language zh
mengxi song-atlas qiantang --language zh
mengxi twelve-qi 2026-12-23 --language zh
mengxi build-index dreampool.sqlite
mengxi-mcp
```

Python SDK、命令行与 MCP 服务统一提供原典、双语解说、科学模型和大宋文明数据。MCP 服务通过 stdio 接入，提供 16 个工具、6 项资源（含模板）与 4 个提示词。[正式发行制品](https://github.com/gitxuexue/mengxi-os/releases) · [数据来源](docs/data/README.md) · [科学模型](docs/models.md)。

## 把一抹宋韵带进 GitHub

每日十二气历模型与宋代风物徽章。

[![十二气历](https://gitxuexue.github.io/mengxi-os/badges/today-12qi.svg)](https://gitxuexue.github.io/mengxi-os/)

[![每日宋韵](https://gitxuexue.github.io/mengxi-os/badges/daily-song.svg)](https://gitxuexue.github.io/mengxi-os/)

复制以下任意一行到你的 GitHub 个人主页 README：

```md
[![十二气历](https://gitxuexue.github.io/mengxi-os/badges/today-12qi.svg)](https://gitxuexue.github.io/mengxi-os/)
[![每日宋韵](https://gitxuexue.github.io/mengxi-os/badges/daily-song.svg)](https://gitxuexue.github.io/mengxi-os/)
```

## 开发与验证

619 篇 [独立双语 Markdown 知识卡片](data/readings/) 为唯一正文编辑源，按 MX 编号精确修改，再运行 `python scripts/build_readings.py` 生成网页与 SDK 数据。详见 [卡片维护指南](data/READING_CARDS.md) 和 [构建与测试](README.md#develop-and-test)。

[参与贡献](CONTRIBUTING.md) · [MIT 许可](LICENSE)
