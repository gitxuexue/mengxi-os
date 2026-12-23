# 梦溪万象 · DreamPool OS

**一部奇书，万象大宋。**

[展开长卷 →](https://gitxuexue.github.io/mengxi-os/) · [English](README.md)

从汴京市井到星辰山河，沿着沈括《梦溪笔谈》的长卷走进北宋。在故事里读懂知识，在调查、回忆、实作和考据中完成求知之旅。

| 内容 | 玩法 |
|---|---|
| 全本 619 条 | 白话与英文解说为正文，完整古文原典随时展开 |
| 八卷 · 66 小节 | 政事、人物、山河、百工、声律、辨证、异闻、格物 |
| 1,937 次挑战 | 即时回忆、交错复习、章末考核与跨卷会试，答错纠正与补测 |
| 24 个工坊 | 在唯一主线内完成有明确目标的动手实验 |
| 知识行囊 | 声望、知识印章、首次答对率、检索掌握度与存档 |

[进入大宋求知之旅](https://gitxuexue.github.io/mengxi-os/)

## 本地运行

```sh
git clone https://github.com/gitxuexue/mengxi-os.git
cd mengxi-os
python -m http.server 8765 --directory docs
```

网页版无需账户、后端或模型密钥，语言与进度保存在本机。

## 命令行、SDK 与 MCP

```sh
pip install -e '.[mcp]'
mengxi stats
mengxi entry MX309 --language zh
mengxi find "Bi Sheng" --language en
mengxi lab moon --params '{"day":7.4}'
mengxi-mcp
```

[数据来源](docs/data/README.md) · [实验模型](docs/models.md)
