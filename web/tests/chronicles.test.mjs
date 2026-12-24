import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import {
  curateArticles,
  emphasisMarkup,
  manuscriptSections,
  mergeVisibleRanges,
  hasViewedBlock,
} from "../src/chronicles/chronicles.js";

const articles = [
  {
    slug: "one",
    featured: true,
    series: "朝堂奇人",
    order: 1,
    published_at: "2026-12-24",
    figure_lifespan: "1031—1095",
    title_zh: "一篇",
    subtitle_zh: "副标题",
    title_en: "One",
    contrast_slugs: ["two", "three"],
    cover: {
      src: "https://untrusted.example/invalid.svg",
      alt_zh: '<img src="x">',
    },
  },
  {
    slug: "two",
    series: "文坛巨匠",
    order: 2,
    published_at: "2026-12-24",
    figure_lifespan: "1021—1086",
    title_zh: "第二篇",
    subtitle_zh: "宋人",
  },
  {
    slug: "three",
    series: "大宋异数",
    order: 3,
    published_at: "2026-12-23",
    figure_lifespan: "1084—？",
    title_zh: "第三篇",
  },
];
const content = {
  ...articles[0],
  blocks_zh: [
    { type: "heading", text: "<script>alert(1)</script>" },
    { type: "paragraph", text: "原文段落" },
  ],
  translation_status: "unavailable",
  blocks_en: [{ type: "paragraph", text: "原文段落" }],
  annotations: [
    {
      anchor: 1,
      kind: "entry",
      target: "MX001",
      label_zh: "原典",
      description_zh: "如何观物",
    },
    {
      anchor: 1,
      kind: "note",
      label_zh: "注释",
      description_zh: "不是 HTML <strong>",
    },
  ],
  highlight_quotes: [{ zh: "书摘" }, { zh: "第二则 <语句>" }, { zh: "第三则" }],
};
const makeRoot = () => ({
  innerHTML: "",
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  contains: () => true,
  querySelector: () => null,
  querySelectorAll: () => [],
});
const response = (value) => ({ ok: true, json: async () => value });
describe("Chronicles curation", () => {
  it("sorts by publication then issue order, or historical lifetime without mutating input", () => {
    expect(curateArticles(articles).map((x) => x.slug)).toEqual([
      "two",
      "one",
      "three",
    ]);
    expect(
      curateArticles(articles, { sort: "lifespan" }).map((x) => x.slug),
    ).toEqual(["two", "one", "three"]);
    expect(
      curateArticles(articles, { series: "朝堂奇人" }).map((x) => x.slug),
    ).toEqual(["one"]);
    expect(articles.map((x) => x.slug)).toEqual(["one", "two", "three"]);
    expect(curateArticles([{ slug: "../bad" }])).toEqual([]);
  });
});
describe("Chronicles view contract", () => {
  let api, fetchMock;
  beforeEach(async () => {
    vi.resetModules();
    fetchMock = vi.fn(async (path) =>
      response(
        path.includes("/chronicles/")
          ? content
          : { articles, people_count: 133 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("localStorage", {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
    });
    api = await import("../src/chronicles/chronicles.js");
  });
  afterEach(() => vi.unstubAllGlobals());
  it("shows cover, filters, cards, RSS; overview and homepage never fetch bodies", async () => {
    const root = makeRoot();
    await api.renderChronicles({ root, language: "zh" });
    expect(root.innerHTML).toContain("卷首头条 · 置顶");
    expect(root.innerHTML).toMatch(
      /class="chr-cover"><a href="\.\/chronicles\/(?:en\/)?one\/"/,
    );
    expect(root.innerHTML).toContain("./chronicles/two/");
    expect(root.innerHTML).toContain("复制 RSS 地址");
    expect(root.innerHTML).toContain("已刊 3 篇");
    expect(root.innerHTML).not.toContain("data-chr-query");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const click = root.addEventListener.mock.calls.find(
      ([x]) => x === "click",
    )[1];
    click({
      target: {
        closest: () => ({
          dataset: { chrAction: "series", series: "朝堂奇人" },
          hasAttribute: () => false,
        }),
      },
    });
    expect(root.innerHTML).toContain("1 篇刊载");
    const home = makeRoot();
    await api.renderChroniclesLatest({ root: home, language: "en" });
    expect(home.innerHTML).toContain("Latest stories");
    expect(home.innerHTML).toMatch(
      /class="chr-pinned-home" href="\.\/chronicles\/en\/one\/"/,
    );
    expect(home.innerHTML).toMatch(
      /class="chr-card chr-latest-card"><a href="\.\/chronicles\/en\/two\/"/,
    );
    expect(
      home.innerHTML.match(/class="chr-card chr-latest-card"/g),
    ).toHaveLength(3);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem).not.toHaveBeenCalled();
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });
  it("keeps a permanent cover in both languages when a future issue leads the latest shelf", async () => {
    const next = {
      ...articles[1],
      slug: "next",
      order: 4,
      published_at: "2026-12-25",
      title_zh: "新稿",
      title_en: "New issue",
    };
    fetchMock.mockImplementation(async () =>
      response({ articles: [...articles, next] }),
    );
    for (const language of ["zh", "en"]) {
      const overview = makeRoot(),
        home = makeRoot();
      await api.renderChronicles({ root: overview, language });
      expect(overview.innerHTML).toMatch(
        /class="chr-cover"><a href="\.\/chronicles\/(?:en\/)?one\/"/,
      );
      await api.renderChroniclesLatest({ root: home, language });
      expect(home.innerHTML).toMatch(
        /class="chr-pinned-home" href="\.\/chronicles\/(?:en\/)?one\/"/,
      );
      expect(home.innerHTML).toMatch(
        /class="chr-card chr-latest-card"><a href="\.\/chronicles\/(?:en\/)?next\/"/,
      );
    }
  });
  it("uses a language-specific RSS address and exposes quiet keyword filtering at six articles", async () => {
    const future = Array.from({ length: 3 }, (_, i) => ({
      ...articles[1],
      slug: "new-" + i,
      order: 3 + i,
      title_en: "New essay " + i,
      figure_id: "new" + i,
      figure_name_en: "Scholar " + i,
    }));
    fetchMock.mockImplementation(async () =>
      response({
        articles: [...articles, ...future],
        people_count: 133,
      }),
    );
    const root = makeRoot();
    await api.renderChronicles({ root, language: "en" });
    expect(root.innerHTML).toContain('href="./rss-en.xml"');
    expect(root.innerHTML).toContain("6 published");
    expect(root.innerHTML).toContain("3 / 133 people");
    expect(root.innerHTML).toContain("data-chr-query");
    expect(
      curateArticles([...articles, ...future], { query: "scholar 1" }).map(
        (a) => a.slug,
      ),
    ).toEqual(["new-1"]);
  });
  it("loads only the chosen full article, escapes text, honestly handles missing English and provides destination callbacks", async () => {
    const root = makeRoot(),
      onEntry = vi.fn();
    await api.renderChronicles({
      root,
      language: "en",
      slug: "one",
      onEntry,
      onReturn: () => {},
    });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "./data/chronicles-index.json",
      "./data/chronicles/one.json",
    ]);
    expect(root.innerHTML).toContain("has not yet been translated");
    expect(root.innerHTML).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(root.innerHTML).not.toContain("<script>");
    expect(root.innerHTML).not.toContain("untrusted.example");
    expect(root.innerHTML).toContain('data-chr-destination="entry"');
    const prose = root.innerHTML.match(
      /<article class="chr-prose"[^>]*>(.*?)<\/article>/s,
    )[1];
    expect(prose).toContain("原文段落");
    expect(prose).not.toMatch(
      /<a\b|<details|data-chr-destination|chr-inline-notes|chr-note/,
    );
    expect(root.innerHTML).toMatch(
      /<\/article><\/div><\/div>\s*<section class="chr-quote-panel"/,
    );
    expect(root.innerHTML).toContain('<details class="chr-all-notes">');
    expect(root.innerHTML).toContain("Return to previous view");
    expect(root.innerHTML).toContain("Read in counterpoint");
    expect(root.innerHTML).toMatch(/<\/details><\/section>\s*<footer class="chr-reader-footer"><nav class="chr-adjacent"/);
    expect(root.innerHTML).toContain('rel="prev" href="./chronicles/en/two/"');
    expect(root.innerHTML).toContain('rel="next" href="./chronicles/en/three/"');
    expect(root.innerHTML).toMatch(
      /<details class="chr-all-notes">.*?class="chr-pair"/s,
    );
    expect(root.innerHTML).not.toContain('class="chr-card');
    expect(root.innerHTML).not.toContain("chr-notes-count");
    expect(root.innerHTML).not.toContain("Save excerpt");
    expect(root.innerHTML).toContain("Selected passages");
    expect(
      root.innerHTML.match(/<li class="chr-quote-item"><blockquote lang=/g),
    ).toHaveLength(3);
    expect(root.innerHTML).not.toMatch(
      /data-chr-quote-index|chr-export-status|chr-quote-actions|chr-quote-heading/,
    );
    expect(root.innerHTML).toContain("第二则 &lt;语句&gt;");
    expect(root.innerHTML).not.toContain("data-chr-quote-next");
    const click = root.addEventListener.mock.calls.find(
      ([x]) => x === "click",
    )[1];
    const preventDefault = vi.fn();
    click({
      target: {
        closest: () => ({
          dataset: { chrDestination: "entry", chrTarget: "MX001" },
          hasAttribute: () => false,
        }),
      },
      preventDefault,
    });
    expect(onEntry).toHaveBeenCalledWith("MX001");
    expect(preventDefault).toHaveBeenCalled();
    expect(localStorage.setItem).not.toHaveBeenCalled();
  });
  it("loads continuation pages only when a full directory is requested", async () => {
    const page = { schema_version: 2, articles: [articles[2]] };
    fetchMock.mockImplementation(async (url) =>
      response(
        url.endsWith("chronicles-index-v2-p2.json")
          ? page
          : {
              schema_version: 2,
              people_count: 133,
              articles: articles.slice(0, 2),
              more_pages: ["chronicles-index-v2-p2.json"],
            },
      ),
    );
    const data = await import("../src/chronicles/chronicles-data.mjs");
    expect(
      (await data.loadChroniclesIndex({ latestOnly: true })).articles,
    ).toHaveLength(2);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(
      (await data.loadChroniclesIndex()).articles.map((a) => a.slug),
    ).toEqual(["one", "two", "three"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect((await data.loadChroniclesIndex()).articles).toHaveLength(3);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("does not overwrite a new view after late request resolution", async () => {
    const root = makeRoot();
    let finish;
    fetchMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const pending = api.renderChronicles({ root, language: "zh", slug: "one" });
    api.unmountChronicles(root);
    root.innerHTML = "New page";
    finish(response({ articles }));
    await pending;
    expect(root.innerHTML).toBe("New page");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("does not fetch arbitrary slugs and shows a retry affordance", async () => {
    const root = makeRoot();
    await api.renderChronicles({ root, language: "zh", slug: "../data" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(root.innerHTML).toContain("重试");
  });
});

describe("Exact text and conservatively viewed chapters", () => {
  it("emphasizes only exact escaped UTF-16 ranges and fails closed on overlap or surrogate cuts", () => {
    const source = "甲😀乙 <script> & 乙";
    expect(
      emphasisMarkup(source, [
        { start: 1, end: 3 },
        { start: 4, end: 13 },
      ]),
    ).toBe("甲<strong>😀</strong>乙<strong> &lt;script&gt;</strong> &amp; 乙");
    expect(emphasisMarkup(source, [{ start: 2, end: 3 }])).not.toContain(
      "<strong>",
    );
    expect(
      emphasisMarkup("甲乙丙", [
        { start: 0, end: 2 },
        { start: 1, end: 3 },
      ]),
    ).toBe("甲乙丙");
    expect(emphasisMarkup("abc\ndef", [{ start: 2, end: 6 }], 4, 7)).toBe(
      "<strong>de</strong>f",
    );
  });
  it("uses only original H2 headings (and existing opening), never inventing chapters", () => {
    const p = { type: "paragraph", text: "开篇正文" },
      h = { type: "heading", text: "一、旧事" };
    expect(manuscriptSections([p, p])).toEqual([
      { start: 0, end: 2, title: "全文", whole: true },
    ]);
    expect(manuscriptSections([p], "en")).toEqual([
      { start: 0, end: 1, title: "Full essay", whole: true },
    ]);
    expect(manuscriptSections([])).toEqual([]);
    const h3 = { type: "heading", level: 3, text: "小节" };
    expect(manuscriptSections([h, h3, p])).toEqual([
      { start: 0, end: 3, title: "一、旧事" },
    ]);
    expect(manuscriptSections([h3, p])).toEqual([
      { start: 0, end: 2, title: "小节" },
    ]);
    expect(manuscriptSections([p, h, p])).toEqual([
      { start: 0, end: 1, title: "开篇", intro: true },
      { start: 1, end: 3, title: "一、旧事" },
    ]);
    expect(manuscriptSections([h, p])).toEqual([
      { start: 0, end: 2, title: "一、旧事" },
    ]);
  });
  it("does not treat jumps over unseen parts as reading completion", () => {
    let seen = mergeVisibleRanges([], 0, 0.35);
    seen = mergeVisibleRanges(seen, 0.8, 1);
    expect(hasViewedBlock(seen)).toBe(false);
    seen = mergeVisibleRanges(seen, 0.3, 0.85);
    expect(hasViewedBlock(seen)).toBe(true);
  });
});
