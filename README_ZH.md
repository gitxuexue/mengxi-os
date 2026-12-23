# 梦溪万象 · DreamPool OS

**你的一生，从大宋开始。**

[进入大宋冒险 →](https://gitxuexue.github.io/mengxi-os/campaign.html) · [白话/英文全本图书馆 →](https://gitxuexue.github.io/mengxi-os/)

以沈括《梦溪笔谈》为核心的双语知识冒险。踏进北宋的书院、市井、作坊与山河，在角色成长、研究委托、证据核对和知识探索中走进宋代文明。

| 内容 | 玩法 |
|---|---|
| 大宋冒险 | 八大知识区域、三职业、619宗调查、24限时远行、资源声望、分支结局与本地存档 |
| 全本 619 条 | 正编517、补91、续11；独立白话解说、英文解说与折叠古文原典 |
| 24 条专题 | 汴京、科举、商业、天文、印刷、河渠、山水、饮食等 |
| 24 个教学模型 | 24项有明确目标的实操订单，18宗对应案件必须达标才能结案 |
| 山河人物图谱 | 619 个条目点位、人物主题地点索引与历史时间轴 |
| 个人档案 | 搜索、收藏、阅读进度、知识挑战和分享卡 |

[数据与来源](docs/data/README.md) · [实验模型](docs/models.md) · [English](README.md)

## 本地运行

```sh
git clone https://github.com/gitxuexue/mengxi-os.git
cd mengxi-os
python -m http.server 8765 --directory docs
```

Python 本地 SDK、命令行和 MCP 支持独立白话/英文解说及完整原典查询，例如：

```sh
pip install -e '.[mcp]'
mengxi entry MX309 --language zh
mengxi find "Bi Sheng" --language en
mengxi-mcp
```

本项目的通俗解说为独立写作的阅读概述，并非逐句学术译注；古文原典完整保留，展开即可核对。游戏剧情、身份与经济系统属于知识学习的虚构框架，科学模型是教学示意。
