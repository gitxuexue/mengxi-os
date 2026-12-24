<div align="center">

<img src="docs/assets/illustrations/brand.webp" width="84" height="84" alt="梦溪万象印章">

# 梦溪万象 · DreamPool OS

**一部《梦溪笔谈》，万象大宋。读沈括的古书，观风物，亲手格物，再听一段宋人的往事。**

[**展开长卷，进入大宋 →**](https://gitxuexue.github.io/mengxi-os/) · [梦溪别录](https://gitxuexue.github.io/mengxi-os/chronicles/) · [English](README.md)

[![CI](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml/badge.svg)](https://github.com/gitxuexue/mengxi-os/actions/workflows/ci-pages.yml)
[![正式发行](https://img.shields.io/github/v/release/gitxuexue/mengxi-os)](https://github.com/gitxuexue/mengxi-os/releases)
[![MIT 许可](https://img.shields.io/badge/License-MIT-184E77.svg)](LICENSE)

<a href="https://gitxuexue.github.io/mengxi-os/"><img src=".github/assets/song-v4-demo-zh.gif" alt="实机展示：四主馆、十二时辰圆盘、原典阅读与原位返回、格物工坊、宋瓷鉴赏、群星人物图谱及梦溪别录纯净长文、文末可展开线索与专题筛选" width="100%"></a>

**619 则笔谈 · 28 座格物工坊 · 133 位宋代人物 · 原创人物长文持续刊载**

</div>

### 三条入门路径

[在线探索大宋](https://gitxuexue.github.io/mengxi-os/) · [阅读梦溪别录](https://gitxuexue.github.io/mengxi-os/chronicles/) · 用 [uv](https://docs.astral.sh/uv/) 接入智能体。

```sh
uvx --from "mengxi-os[mcp] @ https://github.com/gitxuexue/mengxi-os/releases/download/v6.1.0/mengxi_os-6.1.0-py3-none-any.whl" mengxi-mcp
```

支持 JSON 配置的 MCP 客户端也可直接填写：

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

安装包来自 GitHub 正式发行，而非 PyPI；无需配置模型 API 密钥。

梦溪万象以北宋沈括的《梦溪笔谈》（繁体《夢溪筆談》，英文 *Dream Pool Essays*，拼音 Mengxi Bitan）为起点，把古籍阅读、宋代历史、科学实验和人物知识图谱连成一座中英双语的数字博物馆。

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

## 四座主馆，走进一座大宋

从沈括的《梦溪笔谈》出发，读一部奇书，认识一个时代。全本 **619 条**皆有白话讲述与英文译述，文言原典与今人旁注单独收纳，想看的时候再展开。「梦溪别录」收录现代原创人物散文，与沈括原典分属两册，可沿人物和史料线索往来阅读。

| 学习 | 大宋风华 | 梦溪笔谈 | 梦溪别录 |
|---|---|---|---|
| 动手格物 | 观物知世 | 精读原典 | 细品人心 |
| 八卷 66 节，1,937 次回忆挑战，28 座互动工坊 | 27 件馆藏真迹、宋瓷、十二时辰与风雅生活 | 619 则双语笔谈、八个阅读展厅、24 个专题漫游 | 沈括、王安石、章惇、米芾、李清照等原创人物长文 |
| 学习、回忆、交错复习，收集知识印章 | 水墨山河、133 位人物与 109 条史料关系、宋与世界对照编年 | 检索原文、白话讲述与英文译述 | 文末关联线索、人物对照连读与 RSS 订阅 |

瓷白、徽墨、朱砂与石青铺开整座展厅。去细看宋瓷釉色，在点茶、焚香与宋宴中体味风雅，也可沿群星图谱追寻人物之间的往事。顺着展品、时辰或人物打开笔谈，读完再原位返回。梦溪别录以讲述沈括生平的《万物为邻》作为固定卷首头条，另外陈列最新三篇。散文使用本地托管的 Noto Serif SC（思源宋体同源）阅读字体、克制的重点加粗和章节目录；逐章阅读时轻量标记已阅，阅读标记仅存于当前会话。正文不插入注解或跳转链接，文末以暖橙色呈现数则真实原句，读毕可按需展开文末的原典、人物与年代线索，继续游览展馆；图谱中的人物也可反向打开相关长文。

学习进度只在「学习」主馆中记录；其余三馆可随心漫游，不会改变学习存档。

点击检索图标，或使用 **Ctrl / Cmd + K** 跨馆查找笔谈、宋代人物、工坊与别录长文。

[**展开大宋长卷 →**](https://gitxuexue.github.io/mengxi-os/) · [阅读梦溪别录 →](https://gitxuexue.github.io/mengxi-os/chronicles/)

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
mengxi list-chronicles --language zh
mengxi get-chronicle-context shen-kuo-1096 --language zh
mengxi build-index dreampool.sqlite
mengxi-mcp
```

Python SDK、命令行与 MCP 服务统一提供原典、双语讲述、格物模型和结构化宋代文明数据。stdio MCP 服务提供 21 个工具，包括宋瓷、风雅生活、科举官制及别录引荐。别录接口提供篇名、导语、史料线索与所选真实原句，不提供批量原创散文全文；见[文字权利说明](data/chronicles/RIGHTS.md)。[正式发行制品](https://github.com/gitxuexue/mengxi-os/releases) 提供安装包、数据集及校验文件。[数据来源](docs/data/README.md) · [科学模型](docs/models.md)。

## 把一抹宋韵带进 GitHub

今日十二气历教学模型，每日一则宋代风物。

[![十二气历](https://gitxuexue.github.io/mengxi-os/badges/today-12qi.svg)](https://gitxuexue.github.io/mengxi-os/)

[![每日宋韵](https://gitxuexue.github.io/mengxi-os/badges/daily-song.svg)](https://gitxuexue.github.io/mengxi-os/)

复制任意一行到 GitHub 个人主页或项目 README 即可。项目设有每日生成徽章的定时工作流。

```md
[![十二气历](https://gitxuexue.github.io/mengxi-os/badges/today-12qi.svg)](https://gitxuexue.github.io/mengxi-os/)
[![每日宋韵](https://gitxuexue.github.io/mengxi-os/badges/daily-song.svg)](https://gitxuexue.github.io/mengxi-os/)
```

## 梦溪别录 · 发稿与订阅

把中文原稿与英文译稿放入 [data/chronicles/](data/chronicles/) 目录，填写标题、刊载日期、人物及史料关联等 Markdown 元数据，使用现有配图时，只提交这两份 Markdown 的合并请求即可。构建程序自动生成精简目录、阅读数据、人物反向索引、独立文章着陆页与双语 RSS。分享[卷首直达链接](https://gitxuexue.github.io/mengxi-os/chronicles/shen-kuo-1096/)即可获得单篇专属标题与配图，旧的 Hash 深链仍然有效。它与 619 条原典的编辑源互相独立，日常续刊无需改动前端代码；新稿进入最新刊载，不会替换固定卷首。

[详细发稿指南](CONTRIBUTING.md#梦溪别录发稿指南) · [中文 RSS](https://gitxuexue.github.io/mengxi-os/rss.xml) · [English RSS](https://gitxuexue.github.io/mengxi-os/rss-en.xml)

## 开发与验证

只增改别录 Markdown（及可选别录生成镜像）时走快速刊载流程：编译、专项校验目录、文章、反向索引、着陆页与双语 RSS，直接部署验收产物，不重构 JavaScript、不跑全站浏览器矩阵、不另发软件版本。有代码、样式、资源或其他变化才自动走核心工程门禁；重复压力与更多设备组合的深度回归独立运行。

619 篇 [独立双语 Markdown 知识卡片](data/readings/) 是唯一正文编辑源，按 MX 编号精准修改，再运行 `python scripts/build_readings.py` 生成网页与 SDK 数据。详见 [卡片维护指南](data/READING_CARDS.md) 和 [构建与测试](README.md#develop-and-test)。

[参与贡献](CONTRIBUTING.md) · [代码 MIT 许可](LICENSE) · [梦溪别录文字权利说明](data/chronicles/RIGHTS.md)
