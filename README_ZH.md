<div align="center">

<img src="docs/assets/illustrations/brand.webp" width="84" height="84" alt="梦溪万象印章">

# 梦溪万象 · DreamPool OS

**一部奇书，万象大宋。读得进，也玩得起来。**

[**展开长卷，进入大宋 →**](https://gitxuexue.github.io/mengxi-os/) · [English](README.md)

[![CI](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml/badge.svg)](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml)
[![正式发行](https://img.shields.io/github/v/release/gitxuexue/mengxi-os)](https://github.com/gitxuexue/mengxi-os/releases)
[![MIT 许可](https://img.shields.io/badge/License-MIT-184E77.svg)](LICENSE)

<a href="https://gitxuexue.github.io/mengxi-os/"><img src="docs/assets/song-v4-demo-zh.gif" alt="实机展示：首页宋韵长卷、十二时辰圆盘、原典阅读与原位返回、格物工坊、宋瓷鉴赏台与群星力导向人物关系图" width="100%"></a>

**619 则笔谈 · 28 座格物工坊 · 133 位宋代人物**

</div>

## 试一试沈括笔下的三个奇思妙想

让月份紧跟四季，而不是追着圆月变化？围棋盘上一共有多少种摆法？毕昇怎样让同一枚活字印出百册书？这三个问题，都可以动手算一算。

```sh
git clone https://github.com/gitxuexue/mengxi-os.git
cd mengxi-os
pip install -e '.[mcp]'
```

```sh
mengxi twelve-qi 2026-12-24 --language zh
mengxi lab weiqi --params '{"size":19}'
mengxi lab printing --params '{"setup":40,"copies":100,"print":0.5}'
```

| 格物小实验 | 示例结果 |
|---|---|
| 十二气历均值太阳年模型 | 2026-12-24 → 气历模型日期 `qi:2026-11-20` |
| 十九路棋盘，每个交点三种状态 | 3³⁶¹ 是一个 173 位的整数 |
| 活字印刷理想估算 | 100 份共需 90 分钟，平均每份 0.9 分钟 |

这些是可重复计算的教学模型：气历不是精确天文历算，围棋计数不等于合法棋局数，印刷所需时间采用示例参数。

运行 `mengxi-mcp` 便可启动 stdio MCP 服务。也可以把一抹宋韵放进你的 [GitHub 个人主页](#把一抹宋韵带进-github)。

## 三扇门，走进一座大宋

从沈括的《梦溪笔谈》出发，读一部奇书，认识一个时代。全本 **619 条**皆有白话讲述与英文译述，文言原典与今人旁注单独收纳，想看的时候再展开。在学习之旅中循序读书，也可以随时切换到两册独立展卷，自由探索。

| 学习之旅 | 大宋风华 | 梦溪笔谈 |
|---|---|---|
| 八卷 66 节，1,937 次检索挑战 | 27 件馆藏真迹、宋瓷、十二时辰与风雅生活 | 八个阅读展厅、24 个专题漫游 |
| 阅读、回忆、交错复习与跨卷会试 | 48 处水墨山河地名；133 位人物、109 条史料关系 | 619 条原典与双语讲述，可检索开读 |
| 知识印章与本机学习进度 | 宋与世界左右对照编年、八部宋代典籍、科举与官制 | 28 项自由互动工坊 |

瓷白、徽墨、朱砂与石青铺开整座展厅。沿侧边目录去细看宋瓷釉色，在点茶、焚香与宋宴中体味风雅，再读一读大宋科举和官职。点亮群星图谱中的姓名，悬停或轻触高亮连线便能查看人物关系。山河舆图各处地名皆可独立选择，时代坐标让宋与世界的历史并列展开。沿展品、时辰、人物等线索阅读笔谈后，可返回原来的展览位置，继续刚才的漫游。从纸人应弦到阳燧成像，从毕昇活字到十二气历，工坊让古人的发现变成可以亲手体验的小实验。

[**展开大宋长卷 →**](https://gitxuexue.github.io/mengxi-os/)

## 本地运行网页版

```sh
python -m http.server 8765 --directory docs
# http://localhost:8765/
```

纯前端网页，无需账户、后台服务或模型密钥。同一版本的学习进度与工坊参数存于当前浏览器 Local Storage，点击「重置学习进度」即可从头开始。三分钟大宋通才快测可保存宋韵身份卡，独立于学习之旅，不修改主线存档。

## 命令行、Python SDK 与 MCP

```sh
mengxi stats
mengxi entry MX309 --language zh
mengxi find "活字" --language zh
mengxi song-museum --language zh --limit 5
mengxi song-hour 17 --language zh
mengxi song-atlas qiantang --language zh
mengxi song-ceramics --language zh
mengxi song-lifestyle --language zh
mengxi song-governance --language zh
mengxi build-index dreampool.sqlite
mengxi-mcp
```

Python SDK、命令行与 MCP 服务统一提供原典、双语讲述、格物模型和结构化宋代文明数据。stdio MCP 服务提供 19 个工具，包括宋瓷、风雅生活及科举官制的新展厅数据。[正式发行制品](https://github.com/gitxuexue/mengxi-os/releases) 提供安装包、数据集及校验文件。[数据来源](docs/data/README.md) · [科学模型](docs/models.md)。

## 把一抹宋韵带进 GitHub

今日十二气历教学模型，每日一则宋代风物。

[![十二气历](https://gitxuexue.github.io/mengxi-os/badges/today-12qi.svg)](https://gitxuexue.github.io/mengxi-os/)

[![每日宋韵](https://gitxuexue.github.io/mengxi-os/badges/daily-song.svg)](https://gitxuexue.github.io/mengxi-os/)

复制任意一行到 GitHub 个人主页或项目 README 即可。项目设有每日生成徽章的定时工作流。

```md
[![十二气历](https://gitxuexue.github.io/mengxi-os/badges/today-12qi.svg)](https://gitxuexue.github.io/mengxi-os/)
[![每日宋韵](https://gitxuexue.github.io/mengxi-os/badges/daily-song.svg)](https://gitxuexue.github.io/mengxi-os/)
```

## 开发与验证

619 篇 [独立双语 Markdown 知识卡片](data/readings/) 是唯一正文编辑源，按 MX 编号精准修改，再运行 `python scripts/build_readings.py` 生成网页与 SDK 数据。详见 [卡片维护指南](data/READING_CARDS.md) 和 [构建与测试](README.md#develop-and-test)。

[参与贡献](CONTRIBUTING.md) · [MIT 许可](LICENSE)
