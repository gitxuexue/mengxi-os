# Contributing to DreamPool OS · 参与梦溪万象

[中文发稿指南](#梦溪别录发稿指南) · [English publishing guide](#publish-to-chronicles) · [Development and tests](README.md#develop-and-test)

## Work with the sources

DreamPool OS has two separate editorial collections:

- **Dream Pool Essays:** 619 original entries, with a bilingual reading card for each in [data/readings/](data/readings/). Use the exact MX identifier and follow the [reading-card guide](data/READING_CARDS.md). Keep the original text, modern interpretation and present-day note distinct.
- **Chronicles:** original modern essays on Song people and civilization, maintained in [data/chronicles/](data/chronicles/). These are not additional entries by Shen Kuo and do not count towards the 619 entries or the guided-learning progress. See the [prose rights notice](data/chronicles/RIGHTS.md) before redistributing modern articles or translations.

Cite reliable public sources for historical assertions. Note uncertainty and variant readings where relevant. In an authored portrait, keep the narrative free of inline annotations and navigation. Put all editorial notes and source links in the optional collapsed section at the end. Do not invent quotations, translations, relationships or source identifiers. Calculation models need explicit assumptions, units, formulas and tests in both Python and JavaScript.

## Publish to Chronicles

Adding an ordinary article requires a pair of Markdown files, not a new component or CSS rule. Start by copying an existing published file and follow its structure from top to bottom.

1. Choose a permanent, unique slug. Pick a series and publication date, and use the exact historical figure ID from [the Song people dataset](docs/data/song-people.json). Do not make up an ID from the person’s name.
2. Write the original article and its complete English translation as paired files: `NN-<slug>.md` contains the metadata and Chinese text; `NN-<slug>.en.md` contains the English H1 and translated body, with the same paragraph and heading structure. Keep the related source-entry IDs and reading recommendations consistent with both languages. Put these links and notes in the structured metadata rather than adding markers or links in the prose. Leave `featured` absent or false for ordinary new articles; the permanent opening portrait, *In the Company of All Things* (Shen Kuo), is the sole `featured: true` article.
3. Place both files in `data/chronicles/`. The public URL after publication is `/chronicles/<slug>/` in Chinese and `/chronicles/en/<slug>/` in English (the earlier `?lang=en` link still works). Legacy `/#/chronicles/<slug>` links still work.
4. Run the Chronicles build and checks from the repository root:

   ```sh
   python scripts/build_chronicles.py
   python scripts/build_chronicles.py --check
   ```

5. Open a focused pull request. Preview the article in both languages, test its links and confirm that its historical figure backlink works. The publishing pipeline validates the metadata and generates the article index, individual reading data, public landing page with sharing metadata, figure backlinks and bilingual RSS feeds. A Markdown-only contribution is sufficient if you reuse existing artwork: CI uses the fast editorial gate: compile and test the Chronicles data and deploy the verified Pages artifact after merge, with no frontend rebuild or software release. Any code, asset or other non-editorial change automatically takes the core engineering verification path; the extended regression suite runs separately. If you build locally, you may also commit the regenerated artifacts; never edit them manually.

### Article metadata

The Chinese source starts with a YAML frontmatter block between two `---` lines. Copy an existing article's block and use quoted values or JSON arrays/objects. These fields are required except where marked optional:

| Fields | What to enter |
|---|---|
| `featured` (optional, boolean) | Defaults to false. Only the permanent opening portrait of Shen Kuo, `shen-kuo-1096`, is true; publishing a new issue does not replace it. The latest three issues appear separately. The build requires exactly one true value across the collection. |
| `slug`, `order`, `published_at` | Stable lowercase identifier (letters, digits and hyphens), unique positive issue order matching the filename prefix, and date in YYYY-MM-DD format |
| `series` | One of 朝堂奇人 (Court & character), 文坛巨匠 (Literary masters), 隐秘造物者 (Hidden makers), 大宋异数 (Singular lives) |
| `figure_id`, `year_anchor` | Existing historical figure ID and a Song-era year (960–1279) |
| `title_zh`, `subtitle_zh`, `subtitle_en` | Chinese title matching the source H1 and bilingual subtitle; English title comes from the translated H1 |
| `contrast_slugs`, `related_entries` | Up to two distinct existing Chronicles slugs (not the current article); the MX identifiers must match the entry annotations |
| `highlight_quotes` | One to four exact excerpts; use a Chinese string for a complete source paragraph, or a `{"zh":"complete source sentence(s)","en":"matching complete translated sentence(s)"}` object for uniquely matched sentences in the same bilingual paragraph. For untranslated manuscripts provide only `zh`. Keep the selection compact. |
| `emphasis` (optional) | Array of `{"zh":"exact source phrase","en":"exact translated phrase"}` values. Each must match uniquely in the identical bilingual text block, without overlapping another emphasized span; omit `en` only when there is no translation. Use a few short phrases, not whole pages. Ordinary `**bold**` markup is supported too. |
| `cover` | Object with `src`, `alt_zh`, `alt_en`, `credit_zh`, `credit_en`, `source_url`; identify the source and usage rights |
| `annotations` | Array of objects with `kind`, `target`, `anchor_text`, `label_zh`, `label_en`, `description_zh`, `description_en` |

For each annotation, choose `entry` (MX identifier), `person` (figure ID), `timeline` (Song event ID from [the chronology](docs/data/song-timeline.json)), or `note` (a unique lowercase hyphenated label). The `anchor_text` must match exactly one Chinese body block; it validates the reference without adding a visible marker to the prose. For covers, use a valid image under `docs/assets/` and a public attribution URL.

Use real second-level Markdown headings (`##`) for the article’s sections; the reader builds a chapter directory from them and marks sections viewed only after their text has been brought into view. Keep emphasis sparing: authors may use paired `**bold**` in the Markdown, or add optional exact source phrases as described below; markup must never alter the wording.

The compiler derives names, lifespans, excerpts and reading times. It generates the compact `docs/data/chronicles-index.json` (and continuation pages as needed), `docs/data/chronicles-by-figure.json`, individual `docs/data/chronicles/<slug>.json`, `docs/chronicles/<slug>/index.html` and `docs/chronicles/en/<slug>/index.html`, `docs/rss.xml`, `docs/rss-en.xml`, site discovery files and the rights-aware `src/mengxi/chronicles-referrals.json` metadata used by the Python SDK and MCP. Do not edit generated files directly.

Subscribe in your preferred RSS reader: [English](https://gitxuexue.github.io/mengxi-os/rss-en.xml) or [中文](https://gitxuexue.github.io/mengxi-os/rss.xml). The public article list is at [Chronicles](https://gitxuexue.github.io/mengxi-os/chronicles/en/).

## 梦溪别录发稿指南

梦溪万象的正文分属两套编辑源，互不混写：

- `data/readings/`：619 则《梦溪笔谈》的独立双语知识卡片。修订哪一条就修改相应 MX 编号的文件，详见[知识卡片维护指南](data/READING_CARDS.md)。
- `data/chronicles/`：今人原创的宋代人物与文明散文。它们是独立刊载的文章，不增加沈括原典的条目数，也不改变学习之旅的任务和进度。转载今人散文或译文前，请阅读[文字权利说明](data/chronicles/RIGHTS.md)。

### 新增一篇

日常发稿不必编写前端代码。从目录中找一篇现有稿件作为范本，按原有格式新建 Markdown 文件即可。

1. 确定唯一且稳定的短链接标识（slug）、刊载日期、所属专题和人物。人物 ID 从[宋人数据集](docs/data/song-people.json)中查找，而不是按名字猜测。
2. 成对准备两份文件：`NN-<slug>.md` 存放元数据及完整中文原稿；`NN-<slug>.en.md` 存放英文一级标题及全文译述，中英文标题和段落结构一一对照。史料有异文、争议或年代疑点时，单列文末参考注解，不径自改写作者正文。原典关联、人物与对照连读应与正文准确对应，并统一放入结构化元数据，不插入正文标记或跳转。日常新刊不填写 `featured` 或设为 false；只有固定卷首《万物为邻》的 `featured` 为 true。
3. 将两份新稿放进 `data/chronicles/`。发布后，独立文章链接为 中文 `/chronicles/<slug>/`、英文 `/chronicles/en/<slug>/`（原 `?lang=en` 链接也有效），原有 `/#/chronicles/<slug>` 链接保持有效。
4. 如需本地预览，在项目根目录执行：

   ```sh
   python scripts/build_chronicles.py
   python scripts/build_chronicles.py --check
   python -m http.server 8765 --directory docs
   ```

   浏览 [http://localhost:8765/#/chronicles](http://localhost:8765/#/chronicles)，分别查看中英文纯净正文、文末默认收起的关联线索、对照连读和图谱反向入口。

5. 提交合并请求。发布流程将自动校验元数据、编译文章、更新目录与人物反向索引，并更新独立着陆页及双语 RSS。如果沿用现有配图，只提交两份 Markdown 源稿即可；合并后，CI 进入快速刊载：只编译并运行别录数据专项检查，再部署验收的静态产物；无需重构前端、遍历全站浏览器或发新版软件。涉及代码、样式、素材或其他变更时自动走工程核心门禁，扩展深度回归独立运行。如果在本地构建，可选择一并提交生成文件；生成产物不用手工修改。

### 发稿元数据

中文稿件开头的两行 `---` 之间是 YAML 元数据区。直接复制已刊稿件的格式，逐项更换，字符串用引号包裹，数组和对象可写成 JSON。除注明可选外，以下字段必填：

| 字段 | 填写内容 |
|---|---|
| `featured`（可选，布尔值） | 默认 false。只有固定卷首《万物为邻》（`shen-kuo-1096`）设为 true；续刊不改变卷首，最新三篇另列。构建校验全馆恰有一篇为 true。 |
| `slug`、`order`、`published_at` | 小写字母、数字和连字符组成的稳定短链接；唯一正整数刊序须与文件名前缀一致；YYYY-MM-DD 刊载日期 |
| `series` | 朝堂奇人、文坛巨匠、隐秘造物者、大宋异数，四选一 |
| `figure_id`、`year_anchor` | 宋人星图中的已有 ID、宋代年份（960—1279） |
| `title_zh`、`subtitle_zh`、`subtitle_en` | 与原稿一级标题一致的中文标题及双语副题；英文标题取自译文的一级标题 |
| `contrast_slugs`、`related_entries` | 最多两篇已刊文章的 slug（不含本篇）；MX 编号数组须与原典关联线索一致 |
| `highlight_quotes` | 一至四则精确书摘；可用中文完整段落字符串，或 `{"zh":"完整原句","en":"对应完整译句"}` 对象选择同一双语段落中唯一、逐字对应的完整句子；未译稿件只填 `zh`。少量精选择句即可。 |
| `emphasis`（可选） | `{"zh":"原文短语","en":"译文短语"}` 对象数组，两语须在相同文本块内各自唯一匹配，不能重叠；未有翻译的原稿可省略 `en`。少量精准强调即可；也可直接使用 Markdown 的成对 `**加粗**`。 |
| `cover` | 包含 `src`、`alt_zh`、`alt_en`、`credit_zh`、`credit_en`、`source_url` 的封面对象，标明图像出处及使用权 |
| `annotations` | 文末关联线索对象数组，字段为 `kind`、`target`、`anchor_text`、`label_zh`、`label_en`、`description_zh`、`description_en` |

文末线索类型 `kind` 为 `entry`（MX 编号）、`person`（人物 ID）、`timeline`（[编年数据](docs/data/song-timeline.json)中的宋代事件 ID）、`note`（自定义小写连字符标识）四种。原文锚点 `anchor_text` 只能匹配中文正文的一个段落或结构块，仅供编译校验，不在正文中显示。封面使用 `docs/assets/` 下的有效图片，并提供公开来源链接。

真实二级 Markdown 标题（`##`）自动成为章节目录，阅读过的小章逐一标记。不要为目录生造章节；正文的强调只是排版，不改变原句，文末线索仍默认收起。

人物名称、生卒年份、摘要与阅读时间由程序生成。精简目录 `docs/data/chronicles-index.json`（需要时含续页）、人物反向表 `docs/data/chronicles-by-figure.json`、单篇数据 `docs/data/chronicles/<slug>.json`、双语独立着陆页 `docs/chronicles/<slug>/index.html` 和 `docs/chronicles/en/<slug>/index.html`、双语 RSS `docs/rss.xml` 与 `docs/rss-en.xml`、站点发现文件，以及遵守文字权利边界的 SDK/MCP 引荐元数据 `src/mengxi/chronicles-referrals.json` 都是编译产物，不要直接编辑。

[梦溪别录](https://gitxuexue.github.io/mengxi-os/chronicles/) · [中文 RSS](https://gitxuexue.github.io/mengxi-os/rss.xml) · [English RSS](https://gitxuexue.github.io/mengxi-os/rss-en.xml)

## Verify a change

Run the [documented build and test commands](README.md#develop-and-test) before requesting review. Submit a focused change with exact source anchors, worked examples and any relevant browser test evidence. We welcome contributions in medieval Chinese literature, history, digital humanities, accessible design and mathematical modeling.

### Verification profiles / 测试分层

* **Editorial / 快速刊载**: manuscript-only Chronicles changes use the trusted-base classifier and full editorial source/schema, malformed-content, source-anchor, static landing page, RSS, output and size-budget checks. The exact comparison base must have passed the main deployment workflow; absent/failed/unverifiable bases, mixed code/asset changes and tags take engineering verification. The deployed artifact is produced by that verified workflow, never blindly from the current branch.
* **Engineering / 日常工程**: `pytest --core -q tests tests/panorama_browser.py` runs every data/build/security contract, all 28 labs' default/min/max and invalid-input parity (batched into one Node process), representative seeded physics cases, real MCP stdio discovery and calls, and independent browser features in both languages on mobile and desktop. Repeated size/font matrices are reduced, not disabled; new unclassified tests run in core automatically. All Vitest, rule checks and reproducible static-build checks still run. The guided-learning script uses `MENGXI_TEST_PROFILE=core python tests/journey_browser.py` against a local static HTTP server; it preserves the full journey and uses fewer repeated viewport combinations.
* **Release / 正式版本**: a version tag always performs engineering verification, builds and installs its wheel in an isolated environment with no dependencies, verifies version and 619 entries, then publishes release artifacts and the official Registry metadata. A failed gate cannot deploy or release.
* **Deep / 完整深检**: run `pytest -q --durations=20 tests tests/panorama_browser.py` (default, no flag) and `python tests/journey_browser.py` against the local static server to retain every viewport, font, full seeded Python/JS parity, invalid-input stress case and exhaustive MCP surface test. GitHub Actions → **Deep regression (no deployment)** → **Run workflow** starts it manually; weekly Monday 02:30 Beijing runs it automatically. It has read-only repository permissions and never deploys or publishes.
* **Daily badges / 每日宋历**: only refresh from an exact main SHA whose main validation/deploy workflow already succeeded. Recompile Chronicles from that commit before refreshing the badges, so a failed engineering push or previously uncommitted publication mirror cannot overwrite the live museum.

The core profile is explicitly selected in CI; the ordinary local test command remains the complete suite. Selection policy lives in `tests/ci_profiles.py`, is itself unit-tested, and must keep unique feature, bilingual, and safety coverage when the suite changes.
