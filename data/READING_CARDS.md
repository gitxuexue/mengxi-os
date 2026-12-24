# 梦溪笔谈双语知识卡片 / Bilingual reading cards

[readings/](readings/) 是 619 篇双语解说的唯一正文维护目录。每篇使用固定编号 `MX001.md` 至 `MX619.md`，和原典条目一一对应。原典全文仅保存在 [original.json](original.json)，其 SHA-256 固定不变。每张卡片开头的编号、篇章、卷号、分类及维基文库对照链接均由原典索引校验。

## 编辑一篇

1. 在 `data/readings/` 找到对应编号的 Markdown 文件。
2. 保留开头来源信息及各节名称，只修改「中文题目」「中文正文」「English title」「English body」。题目须为单行，正文可用空行分段。二级标题 `##` 专用于卡片结构，正文内可使用更低级别标题的文字，但网站读取层以纯文本显示。
3. 若需要现代知识补充，同时加入「今人旁注」和「Present-day note」，分别放在中英文正文之后；不要把同一旁注混入历史叙述。没有必要时两节都省略。旁注只补充确有价值的事实、史料语境或现代解释，简洁客观；不重复历史叙述，不写空泛的免责、劝诫和对读者的说教。涉及古代药物、毒物等，只以事实说明其历史属性与客观风险，不另写现代处方或操作指引。
4. 在仓库根目录运行：

```sh
python scripts/build_readings.py
python scripts/build_readings.py --check
```

第一条命令从 Markdown 编译确定性 JSON，第二条校验全部 619 个编号、双语配对、原典来源、可选旁注、重复正文、原典哈希及生成产物逐字节一致。提交发生变化的 Markdown 与生成的两份 JSON。切勿直接手工编辑 `docs/data/vernacular.json` 或 `docs/data/english.json`。

## 文件结构

```md
# MXnnn

- 篇章 / Section: （原典篇章、卷号、分类）
- 原典定位 / Original: （冻结原典链接与编号）
- 版本对照 / Source: （维基文库卷级链接）

## 中文题目

题目

## 中文正文

正文

## 今人旁注

可选旁注（与英文旁注成对）

## English title

Title

## English body

Body

## Present-day note

Optional paired note
```

来源信息为固定校验项，不应手动修改。古籍异本链接定位到卷级，同卷多个条目使用固定 MX 编号在 `data/original.json` 中定位。现代解说及今人旁注与原典层分离。

## Build and compatibility

Edit exactly one card in `data/readings/` and regenerate with the two commands above. The bilingual Markdown files are the sole editorial source; `docs/data/vernacular.json` and `docs/data/english.json` are deterministic build artifacts. The browser, SDK, CLI, MCP and SQLite dataset consume these established JSON paths unchanged. The dataset ZIP includes all 619 cards and one frozen source file for offline reference. Optional present-day notes must be paired in both languages and are separate from the historical bodies.
