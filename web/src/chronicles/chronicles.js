import { wrapText } from "../share/share-card.mjs";
import { VISUAL_PALETTE as P } from "../share/visual-palette.mjs";

const mounts = new WeakMap();
const seriesNames = [
  ["朝堂奇人", "Court & character"],
  ["文坛巨匠", "Literary masters"],
  ["隐秘造物者", "Hidden makers"],
  ["大宋异数", "Singular lives"],
];
const esc = (s = "") =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const validSlug = (s) =>
  typeof s === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
const href = (slug) => "#/chronicles" + (validSlug(slug) ? "/" + slug : "");
const label = (lang, zh, en) => (lang === "en" ? en : zh);
const local = (article, field, lang) =>
  article?.[field + "_" + lang] ||
  article?.[field + "_zh"] ||
  article?.[field] ||
  "";
const allYear = (article) =>
  Object.hasOwn(article, "figure_birth_year")
    ? Number(article.figure_birth_year || 9999)
    : Number(
        String(article.figure_lifespan || "").match(/^\d{3,4}/)?.[0] ||
          article.year_anchor ||
          9999,
      );
const coverSource = (cover) => {
  const src = typeof cover === "string" ? cover : cover?.src || cover?.path;
  return typeof src === "string" &&
    /^(?:\.\/)?assets\/[a-z0-9/_-]+\.(?:webp|jpg|jpeg|png|svg)$/i.test(src) &&
    !src.includes("..")
    ? src
    : "./assets/illustrations/book.webp";
};

export function curateArticles(
  articles,
  { series = "all", sort = "latest" } = {},
) {
  return (Array.isArray(articles) ? articles : [])
    .filter(
      (a) => validSlug(a?.slug) && (series === "all" || a.series === series),
    )
    .sort((a, b) =>
      sort === "lifespan"
        ? allYear(a) - allYear(b) ||
          (a.order || 0) - (b.order || 0) ||
          a.slug.localeCompare(b.slug)
        : String(b.published_at || "").localeCompare(
            String(a.published_at || ""),
          ) ||
          (b.order || 0) - (a.order || 0) ||
          a.slug.localeCompare(b.slug),
    );
}

const fetchJson = async (path) => {
  const response = await fetch(path);
  if (!response.ok) throw new Error("Chronicles content unavailable");
  return response.json();
};
let indexPromise;
const index = () => {
  if (!indexPromise) {
    indexPromise = fetchJson("./data/chronicles-index.json")
      .then((data) => {
        if (!Array.isArray(data.articles))
          throw new Error("Invalid Chronicles index");
        return data.articles;
      })
      .catch((error) => {
        indexPromise = undefined;
        throw error;
      });
  }
  return indexPromise;
};
const article = (slug) => fetchJson("./data/chronicles/" + slug + ".json");

function begin(root, options) {
  unmountChronicles(root);
  const state = {
    root,
    language: options.language === "en" ? "en" : "zh",
    options,
    series: "all",
    sort: "latest",
    valid: true,
  };
  mounts.set(root, state);
  return state;
}
function current(state) {
  return state.valid && mounts.get(state.root) === state;
}
export function unmountChronicles(root) {
  const state = mounts.get(root);
  if (!state) return;
  state.valid = false;
  if (state.listener) root.removeEventListener("click", state.listener);
  if (state.change) root.removeEventListener("change", state.change);
  if (state.observer) state.observer.disconnect();
  mounts.delete(root);
}
function setHTML(state, html) {
  if (current(state)) state.root.innerHTML = html;
}
function art(a, lang, css = "") {
  const credit =
    local(a.cover, "credit", lang) || local(a.cover, "attribution", lang);
  // Cover art illustrates the era rather than claiming a likeness.
  return `<figure class="chr-art ${css}"><img src="${esc(coverSource(a.cover))}" alt="${esc(local(a.cover, "alt", lang) || label(lang, "宋韵配图", "Song-era illustration"))}" loading="${css ? "eager" : "lazy"}" ${css === "chr-cover-art" ? 'fetchpriority="high"' : ""} decoding="async">${credit ? `<figcaption>${esc(credit)}</figcaption>` : ""}</figure>`;
}
const meta = (a, lang) =>
  `<span class="chr-series">${esc(lang === "en" ? a.series_en || seriesNames.find((s) => s[0] === a.series)?.[1] || a.series : a.series)}</span><span class="chr-date">${esc(a.figure_lifespan || a.year_anchor)}</span>`;
const title = (a, lang) => esc(local(a, "title", lang));
const subtitle = (a, lang) => esc(local(a, "subtitle", lang));
const readTime = (a, lang) => {
  const value =
    typeof a.reading_minutes === "object"
      ? a.reading_minutes[lang] || a.reading_minutes.zh
      : a.reading_minutes;
  return value ? `${esc(value)} ${label(lang, "分钟阅读", "min read")}` : "";
};
const figure = (a, lang) => local(a, "figure_name", lang);
const card = (a, lang, css = "") =>
  `<article class="chr-card ${css}"><a href="${href(a.slug)}" data-chr-nav="${esc(a.slug)}">${art(a, lang)}<div class="chr-card-copy"><div class="chr-meta">${css === "chr-latest-card" ? `<span class="chr-issue">${label(lang, "新刊", "NEW")}</span>` : ""}${meta(a, lang)}</div><h3>${title(a, lang)}</h3><p>${subtitle(a, lang)}</p><footer><span>${esc(figure(a, lang))}${readTime(a, lang) ? " · " + readTime(a, lang) : ""}${a.related_entries?.length ? " · " + esc(a.related_entries.length) + label(lang, " 条原典线索", " source links") : ""}${a.related_people?.length ? " · " + esc(a.related_people.length) + label(lang, " 位关联人物", " related people") : ""}</span><span aria-hidden="true">→</span></footer></div></a></article>`;
function loading(state) {
  setHTML(
    state,
    `<div class="chr-status" role="status">${label(state.language, "正在展开卷册……", "Opening the scroll…")}</div>`,
  );
}
function failed(state, slug) {
  if (!current(state)) return;
  setHTML(
    state,
    `<section class="chr-error"><h2>${label(state.language, "这卷书暂时无法打开", "Unable to open this volume")}</h2><p>${label(state.language, "请稍后重试，或返回别录目录。", "Please try again or return to the Chronicles index.")}</p><button class="chr-button" data-chr-action="retry">${label(state.language, "重试", "Try again")}</button> <a class="chr-link" data-chr-nav="" href="${href()}">${label(state.language, "返回目录", "Chronicles index")}</a></section>`,
  );
  bind(state, () => renderChronicles({ ...state.options, slug }));
}
function bind(state, retry) {
  const { root, options, language: lang } = state;
  const navigate = (slug, ev) => {
    if (!options.onNavigate) return;
    ev.preventDefault();
    options.onNavigate(slug || null);
  };
  state.listener = (ev) => {
    if (
      !current(state) ||
      ev.defaultPrevented ||
      ev.metaKey ||
      ev.ctrlKey ||
      ev.shiftKey ||
      ev.altKey ||
      (ev.button !== undefined && ev.button !== 0)
    )
      return;
    const node = ev.target?.closest?.(
      "[data-chr-nav],[data-chr-action],[data-chr-destination]",
    );
    if (!node || !root.contains(node)) return;
    if (node.hasAttribute("data-chr-nav"))
      return navigate(node.dataset.chrNav, ev);
    if (node.dataset.chrDestination) {
      const fn = {
        entry: options.onEntry,
        person: options.onPerson,
        timeline: options.onTimeline,
      }[node.dataset.chrDestination];
      if (fn) {
        ev.preventDefault();
        fn(node.dataset.chrTarget);
      }
      return;
    }
    const action = node.dataset.chrAction;
    if (action === "series") {
      state.series = node.dataset.series;
      renderOverview(state);
      root
        .querySelector(`[data-chr-action="series"][aria-pressed="true"]`)
        ?.focus();
    } else if (action === "retry") retry?.();
    else if (action === "home" && options.onHome) {
      ev.preventDefault();
      options.onHome();
    } else if (action === "return" && options.onReturn) {
      ev.preventDefault();
      options.onReturn();
    } else if (action === "rss") copyRSS(state, node);
    else if (action === "quote") exportQuote(state, node);
  };
  root.addEventListener("click", state.listener);
  state.change = (ev) => {
    if (current(state) && ev.target?.matches?.("[data-chr-sort]")) {
      state.sort = ev.target.value;
      renderOverview(state);
      root.querySelector("[data-chr-sort]")?.focus();
    }
  };
  root.addEventListener("change", state.change);
}
function overviewIntro(lang) {
  return `<header class="chr-intro"><div class="chr-overline">${label(lang, "梦溪万象 · 连载文集", "DREAMPOOL OS · A CONTINUING SERIES")}</div><h1>${label(lang, "梦溪别录", "Chronicles")}</h1><p>${label(lang, "千载之后，仍有故人在纸上相逢。沿着北宋人的人生、心事与选择，重读一个时代。", "A thousand years on, their lives still meet ours on the page. Read the Song through the hopes, choices and dilemmas of its extraordinary people.")}</p></header>`;
}
function renderOverview(state) {
  if (!current(state)) return;
  const lang = state.language;
  const articles = curateArticles(state.articles);
  const lead = articles[0];
  const selection = curateArticles(state.articles, {
    series: state.series,
    sort: state.sort,
  });
  const series = [
    ["all", label(lang, "全部", "All")],
    ...seriesNames.map(([zh, en]) => [
      zh,
      lang === "en"
        ? articles.find((a) => a.series === zh)?.series_en || en
        : zh,
    ]),
  ];
  setHTML(
    state,
    `<section class="chr-shell chr-overview">${overviewIntro(lang)}
    ${lead ? `<article class="chr-cover"><a href="${href(lead.slug)}" data-chr-nav="${esc(lead.slug)}"><div class="chr-cover-copy"><div class="chr-overline chr-new">${label(lang, "封面头条 · 最新刊载", "COVER STORY · NEW ISSUE")}</div><div class="chr-meta">${meta(lead, lang)}</div><h2>${title(lead, lang)}</h2><p class="chr-cover-subtitle">${subtitle(lead, lang)}</p><p class="chr-excerpt">${esc(local(lead, "excerpt", lang))}</p><span class="chr-cover-cta">${label(lang, "展开这一卷", "Open this story")} <span aria-hidden="true">→</span></span></div>${art(lead, lang, "chr-cover-art")}</a></article>` : ""}
    <div class="chr-catalog-heading"><div><div class="chr-overline">${label(lang, "共读大宋", "THE COLLECTION")}</div><h2>${label(lang, "人物与时代", "Lives and times")}</h2></div><label class="chr-sort">${label(lang, "排序", "Sort by")} <select data-chr-sort><option value="latest" ${state.sort === "latest" ? "selected" : ""}>${label(lang, "最新刊载", "Latest published")}</option><option value="lifespan" ${state.sort === "lifespan" ? "selected" : ""}>${label(lang, "按生卒年代", "Birth year")}</option></select></label></div>
    <div class="chr-filter" role="group" aria-label="${label(lang, "专题筛选", "Filter by series")}">${series.map(([v, l]) => `<button type="button" data-chr-action="series" data-series="${esc(v)}" aria-pressed="${state.series === v}">${esc(l)}</button>`).join("")}</div>
    <div class="chr-count" aria-live="polite">${selection.length} ${label(lang, "篇刊载", "stories")}</div>
    <div class="chr-grid">${selection.map((a) => card(a, lang)).join("")}</div>${selection.length ? "" : `<p class="chr-status">${label(lang, "这一专题尚未刊载新篇。", "No essays have been published in this series yet.")}</p>`}
    <footer class="chr-rss"><div><h2>RSS · ${label(lang, "订阅梦溪别录", "Follow Chronicles")}</h2><p>${label(lang, "将订阅地址加入阅读器，后续新篇便会送到你手中。", "Add this feed to your reader to receive new stories as they are published.")}</p></div><div><button type="button" class="chr-button" data-chr-action="rss">${label(lang, "复制 RSS 地址", "Copy RSS address")}</button><a class="chr-link" href="./rss.xml">RSS XML ↗</a><output class="chr-copy-status" aria-live="polite"></output></div></footer></section>`,
  );
}
function rssURL() {
  return new URL("./rss.xml", document.baseURI).href;
}
async function copyRSS(state, node) {
  const url = rssURL(),
    status = state.root.querySelector(".chr-copy-status");
  try {
    await navigator.clipboard.writeText(url);
    if (current(state) && status)
      status.textContent = label(state.language, "已复制", "Copied");
  } catch {
    if (!current(state) || !status) return;
    // Explicit, selectable actual address where browser clipboard is denied.
    status.innerHTML = `<label>${label(state.language, "请复制此地址", "Copy this address")} <input readonly value="${esc(url)}"></label>`;
    status.querySelector("input")?.select();
  }
}
function destination(a, lang) {
  const target = String(a.target ?? "");
  if (a.kind === "entry" && /^MX\d{3}$/.test(target))
    return "?view=essays&lang=" + lang + "#entry/" + target;
  if (a.kind === "person" && /^[a-z0-9]+(?:[_-][a-z0-9]+)*$/.test(target))
    return (
      "?view=experience&lang=" + lang + "&person=" + encodeURIComponent(target)
    );
  if (a.kind === "timeline" && /^(?:\d{3,4}|t\d{2,4})$/.test(target))
    return (
      "?view=experience&lang=" +
      lang +
      "&timeline=" +
      encodeURIComponent(target)
    );
  return null;
}
function annotation(a, lang, i, tag = "li") {
  const link = destination(a, lang);
  return `<${tag} class="chr-note" data-chr-note="${i}" data-chr-anchor="${esc(a.anchor ?? "")}"><div class="chr-note-kind">${esc({ entry: label(lang, "梦溪笔谈", "Source essay"), person: label(lang, "宋人星图", "Person"), timeline: label(lang, "时代坐标", "Chronology"), note: label(lang, "编者边注", "Editor's note") }[a.kind] || label(lang, "边注", "Note"))}</div><h3>${link ? `<a href="${esc(link)}" data-chr-destination="${esc(a.kind)}" data-chr-target="${esc(a.target)}">${esc(local(a, "label", lang) || a.target)} <span aria-hidden="true">↗</span></a>` : esc(local(a, "label", lang) || a.target)}</h3><p>${esc(local(a, "description", lang))}</p></${tag}>`;
}
function blockMarkup(block, i) {
  const id = "chr-block-" + i,
    text = esc(block.text);
  const attr = ` id="${id}" data-chr-block="${i}"`;
  if (block.type === "heading") return `<h2${attr}>${text}</h2>`;
  if (block.type === "blockquote")
    return `<blockquote${attr}>${text}</blockquote>`;
  if (block.type === "rule") return `<hr${attr}>`;
  if (block.type === "list") {
    const items = Array.isArray(block.items)
      ? block.items
      : String(block.text || "").split("\n");
    return `<ul${attr}>${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  }
  return `<p${attr}>${text}</p>`;
}
function inlineNotes(notes, i, lang) {
  const linked = notes.filter((n) => n.anchor === i);
  if (!linked.length) return "";
  return `<div class="chr-inline-notes">${linked
    .map((n) => {
      const url = destination(n, lang),
        name = esc(local(n, "label", lang) || n.target);
      return url
        ? `<a href="${esc(url)}" data-chr-destination="${esc(n.kind)}" data-chr-target="${esc(n.target)}">${name} <span aria-hidden="true">↗</span></a>`
        : `<details><summary>${name}</summary><p>${esc(local(n, "description", lang))}</p></details>`;
    })
    .join("")}</div>`;
}
function quoteText(q, lang) {
  return typeof q === "object"
    ? q[lang] || q["text_" + lang] || q.zh || q.text_zh || q.text || ""
    : q;
}
function renderReader(state) {
  const { language: lang, article: a, options } = state;
  const translated =
    lang === "en" &&
    a.translation_status !== "unavailable" &&
    Array.isArray(a.blocks_en) &&
    a.blocks_en.length > 0;
  const blocks = (translated ? a.blocks_en : a.blocks_zh) || [];
  const contrasts = (a.contrast_slugs || [])
    .map((slug) => state.articles.find((x) => x.slug === slug))
    .filter(Boolean)
    .slice(0, 2);
  const notes = Array.isArray(a.annotations) ? a.annotations : [];
  const firstLiving = notes.findIndex(n=>n.kind !== "note");
  const quotes = (a.highlight_quotes || [])
    .map((q) => quoteText(q, lang))
    .filter(Boolean);
  setHTML(
    state,
    `<section class="chr-shell chr-reader"><nav class="chr-reader-nav" aria-label="${label(lang, "返回与导航", "Return and navigation")}">
  ${options.onReturn ? `<button class="chr-button chr-return" data-chr-action="return">${esc(options.returnLabel || label(lang, "← 返回来源", "← Return to previous view"))}</button>` : ""}
  <a class="chr-link" href="${href()}" data-chr-nav="">← ${label(lang, "梦溪别录", "Chronicles index")}</a><span>${label(lang, "人物别传", "Portraits")} · ${esc(figure(a, lang))}</span></nav>
  <header class="chr-reader-head"><div class="chr-overline">${label(lang, "梦溪别录 · 人物篇", "CHRONICLES · PORTRAITS")}</div><div class="chr-meta">${meta(a, lang)}<span>${readTime(a, lang)}</span></div><h1>${title(a, lang)}</h1><p class="chr-deck">${subtitle(a, lang)}</p><div class="chr-byline"><span>${label(lang, "站主原创散文", "Original site essay")}</span><span>${label(lang, "人物：", "Portrait: ")}${esc(figure(a, lang))}</span><span>${esc(a.published_at)}</span>${translated ? "<span>English translation</span>" : ""}</div></header>
  ${art(a, lang, "chr-reader-art")}
  <div class="chr-reader-layout"><article class="chr-prose" lang="${translated ? "en" : "zh-CN"}">
  ${lang === "en" && !translated ? '<p class="chr-language-note" lang="en">This essay has not yet been translated. The complete original Chinese text follows.</p>' : ""}
  ${blocks.map((b, i) => blockMarkup(b, i) + inlineNotes(notes, i, lang)).join("")}</article>
  <aside class="chr-margin" aria-label="${label(lang, "活态边注", "Living annotations")}"><div class="chr-margin-inner"><div class="chr-overline">${label(lang, "文中线索", "THREADS TO EXPLORE")}</div><h2>${label(lang, "活态边注", "In the margins")}</h2><p class="chr-margin-intro">${label(lang, "从一段人生，回到宋代的实物、原典与人物。", "Follow the essay into the original sources, people and times of Song China.")}</p><div class="chr-live-note">${firstLiving >= 0 ? annotation(notes[firstLiving], lang, firstLiving, "div") : ""}</div><details class="chr-all-notes"><summary>${label(lang, "浏览全部边注", "Browse all annotations")} · ${notes.length}</summary><ol>${notes.map((n, i) => annotation(n, lang, i)).join("")}</ol></details></div></aside></div>
  ${quotes.length ? `<section class="chr-quote-panel"><div class="chr-overline">${label(lang, "一页书摘", "A PAGE TO KEEP")}</div><h2>${label(lang, "把这一句话收入行囊", "Take a passage with you")}</h2><blockquote>${esc(quotes[0])}</blockquote><div class="chr-quote-actions"><label>${label(lang, "选取书摘", "Choose a passage")}<select data-chr-quote>${quotes.map((q, i) => `<option value="${i}">${esc(q)}</option>`).join("")}</select></label><button type="button" class="chr-button chr-primary" data-chr-action="quote">${label(lang, "生成书摘卡片 PNG", "Download quotation card PNG")}</button></div><output role="status" class="chr-export-status"></output></section>` : ""}
  ${contrasts.length ? `<section class="chr-pair"><div class="chr-overline">${label(lang, "同一个时代，不同的活法", "THE SAME AGE, DIFFERENT CHOICES")}</div><h2>${label(lang, "人物对照连读", "Read in counterpoint")}</h2><div class="chr-grid">${contrasts.map((x) => card(x, lang)).join("")}</div></section>` : ""}
  <footer class="chr-reader-footer"><a class="chr-link" href="${href()}" data-chr-nav="">← ${label(lang, "返回梦溪别录目录", "Back to Chronicles index")}</a></footer></section>`,
  );
  // Keep every note readable and highlight those anchored to the reading position.
  const mappings = notes
    .map((n, i) => ({
      i,
      block: Number.isInteger(n.anchor)
        ? n.anchor
        : blocks.findIndex(
            (b) => n.anchor && String(b.text || "").includes(String(n.anchor)),
          ),
    }))
    .filter((m) => m.block >= 0 && notes[m.i].kind !== "note");
  if (typeof IntersectionObserver === "function" && mappings.length) {
    state.observer = new IntersectionObserver(
      (entries) => {
        if (!current(state)) return;
        for (const entry of entries)
          if (entry.isIntersecting) {
            const active = mappings.find(
              (m) => m.block === Number(entry.target.dataset.chrBlock),
            );
            const live = state.root.querySelector(".chr-live-note");
            if (active && live && live.dataset.note !== String(active.i)) {
              live.dataset.note = String(active.i);
              live.innerHTML = annotation(
                notes[active.i],
                lang,
                active.i,
                "div",
              );
            }
            state.root
              .querySelectorAll(".chr-note.is-current")
              .forEach((n) => n.classList.remove("is-current"));
            mappings
              .filter((m) => m.block === Number(entry.target.dataset.chrBlock))
              .forEach((m) =>
                state.root
                  .querySelector(`[data-chr-note="${m.i}"]`)
                  ?.classList.add("is-current"),
              );
          }
      },
      { rootMargin: "-15% 0px -55% 0px" },
    );
    for (const m of mappings) {
      const target = state.root.querySelector(`[data-chr-block="${m.block}"]`);
      if (target) state.observer.observe(target);
    }
  }
  const quoteSelect = state.root.querySelector("[data-chr-quote]");
  quoteSelect?.addEventListener("change", () => {
    if (current(state))
      state.root.querySelector(".chr-quote-panel blockquote").textContent =
        quotes[Number(quoteSelect.value)] || quotes[0];
  });
  state.quotes = quotes;
}
export async function renderChronicles(options) {
  const { root, slug } = options;
  if (!root) return;
  const state = begin(root, options);
  loading(state);
  try {
    state.articles = await index();
    if (!current(state)) return;
    if (slug) {
      if (!validSlug(slug) || !state.articles.some((a) => a.slug === slug))
        throw new Error("Unknown article");
      state.article = await article(slug);
      if (!current(state)) return;
      if (state.article.slug !== slug) throw new Error("Invalid article");
      renderReader(state);
    } else renderOverview(state);
    bind(state);
  } catch {
    failed(state, slug);
  }
}
export async function renderChroniclesLatest(options) {
  const { root } = options;
  if (!root) return;
  const state = begin(root, options);
  try {
    const articles = curateArticles(await index()).slice(0, 3);
    if (!current(state) || !articles.length) return;
    const lang = state.language;
    setHTML(
      state,
      `<section class="chr-latest"><header><div><div class="chr-overline">${label(lang, "梦溪别录 · 连载", "CHRONICLES · SERIAL")}</div><h2>${label(lang, "最新刊载", "Latest stories")}</h2></div><a href="${href()}" class="chr-link" data-chr-nav="">${label(lang, "浏览全部", "View all")} →</a></header><div class="chr-latest-grid">${articles.map((a) => card(a, lang, "chr-latest-card")).join("")}</div></section>`,
    );
    bind(state);
  } catch {
    /* A feed failure must not obscure the rest of the home page. */
  }
}

async function exportQuote(state, node) {
  if (node.disabled) return;
  const status = state.root.querySelector(".chr-export-status"),
    lang = state.language;
  const idx = Number(state.root.querySelector("[data-chr-quote]")?.value || 0),
    quote = state.quotes?.[idx];
  if (!quote) return;
  node.disabled = true;
  try {
    const canvas = await createChroniclesCard({
      article: state.article,
      quote,
      language: lang,
    });
    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) throw Error("PNG unavailable");
    if (!current(state)) return;
    const url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download =
      "dream-pool-" + state.article.slug + "-quote-" + (idx + 1) + ".png";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    if (status)
      status.textContent = label(
        lang,
        "书摘卡片已生成。",
        "Quotation card ready.",
      );
  } catch {
    if (current(state) && status)
      status.textContent = label(
        lang,
        "暂时无法生成 PNG，请重试。",
        "Unable to generate the PNG. Please try again.",
      );
  } finally {
    if (current(state)) node.disabled = false;
  }
}

export async function createChroniclesCard({
  article: a,
  quote,
  language: lang = "zh",
}) {
  if (document.fonts?.ready) await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas unavailable");
  const SERIF = '"Songti SC","Noto Serif CJK SC","STSong",Georgia,serif',
    SANS = 'system-ui,"Microsoft YaHei","PingFang SC",sans-serif';
  const rect = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x, y, w, h);
  };
  rect(0, 0, 1080, 1440, P.white);
  rect(0, 0, 1080, 16, P.red);
  ctx.strokeStyle = P.line;
  ctx.lineWidth = 2;
  ctx.strokeRect(35, 35, 1010, 1370);
  let image;
  try {
    image = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = coverSource(a.cover);
    });
  } catch {}
  if (image) {
    const f = Math.max(980 / image.width, 250 / image.height),
      w = 980 / f,
      h = 250 / f;
    ctx.drawImage(
      image,
      (image.width - w) / 2,
      (image.height - h) / 2,
      w,
      h,
      50,
      165,
      980,
      250,
    );
  } else rect(50, 165, 980, 250, P.blueSoft);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = P.lapis;
  ctx.font = "bold 27px " + SANS;
  ctx.fillText(
    label(lang, "梦溪万象 · 梦溪别录", "DREAMPOOL OS · CHRONICLES"),
    76,
    110,
  );
  const credit = local(a.cover, "credit", lang);
  ctx.font = "500 18px " + SANS;
  ctx.fillStyle = P.muted;
  if (credit)
    wrapText(credit, 940, (t) => ctx.measureText(t).width, 2).forEach(
      (line, i) => ctx.fillText(line, 70, 441 + i * 24),
    );
  // A generous and fixed quotation area preserves the title and footer even
  // for long Chinese or English selections.
  ctx.fillStyle = P.red;
  ctx.font = "700 90px " + SERIF;
  ctx.fillText("“", 75, 545);
  let lines, size;
  for (size = 62; size >= 24; size -= 2) {
    ctx.font = "700 " + size + "px " + SERIF;
    lines = wrapText(quote, 890, (t) => ctx.measureText(t).width, 100);
    if (lines.length * size * 1.45 <= 475) break;
  }
  const step = size * 1.45,
    start = 785 - ((lines.length - 1) * step) / 2;
  ctx.fillStyle = P.ink;
  ctx.font = "700 " + size + "px " + SERIF;
  lines.forEach((line, i) => ctx.fillText(line, 95, start + i * step));
  rect(95, 1085, 85, 4, P.red);
  ctx.font = "600 33px " + SERIF;
  ctx.fillStyle = P.ink;
  wrapText(
    local(a, "title", lang),
    890,
    (t) => ctx.measureText(t).width,
    3,
  ).forEach((line, i) => ctx.fillText(line, 95, 1140 + i * 46));
  ctx.font = "500 24px " + SANS;
  ctx.fillStyle = P.muted;
  ctx.fillText(label(lang, "原作书摘", "Excerpt from the essay"), 95, 1340);
  ctx.fillText("gitxuexue.github.io/mengxi-os", 95, 1374);
  return canvas;
}
