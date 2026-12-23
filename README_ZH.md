# 梦溪万象 · DreamPool OS

**一部书，打开一整个大宋。**

[打开静态展馆 →](https://gitxuexue.github.io/mengxi-os/)，以沈括《梦溪笔谈》为核心，连接北宋人与自然、科学、制度、艺术和生活。

| 内容 | 实际能力 |
|---|---|
| 全本 619 条 | 正编 517、补笔谈 91、续笔谈 11；全文搜索、门类、独立 URL、原典问答 |
| 八大展馆 | 格物、辨证、政事、名士、律吕、器物书画、异志、博物 |
| 24 条专题 | 汴京、科举、茶法、印刷、天文、河渠、山水、乡俗等跨卷主题 |
| 24 个教学模型 | 公式、参数、单位、动态结果与出处，Python/JavaScript 交叉验证 |
| 山河人物图谱 | 619 条星点、人物/主题/地点关联、现代近似坐标、宋代背景时间轴 |
| 本地知识挑战 | 全量原典辨识题、书签、已读、战绩与展品分享卡 |

[原文档案与数据说明](docs/data/README.md) · [实验模型](docs/models.md) · [English](README.md)

## 本地运行

```sh
git clone https://github.com/gitxuexue/mengxi-os.git
cd mengxi-os
python -m http.server 8765 --directory docs
```

Python 工具可从发行版安装，也可本地 `pip install -e '.[mcp]'` 后运行 `mengxi search 磁石`、`mengxi entry MX440`、`mengxi-mcp`。MCP 提供 12 个只读工具，4 个资源及 4 个提示。

古籍原典与现代阅读工具分层。定向词表匹配为可复核的索引，不把共现当作历史关系；古字异写保留描述性校勘标记。现代模型是教学简化，非古代器具实测复原。欢迎贡献可核对的校勘、导读、图谱资料与模型。
