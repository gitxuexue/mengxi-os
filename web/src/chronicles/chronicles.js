import { wrapText } from "../share/share-card.mjs";
import { VISUAL_PALETTE as P } from "../share/visual-palette.mjs";

const mounts = new WeakMap();
// Reading marks live only in this tab's JS memory. They are deliberately
// unrelated to the Learning館's persisted progress and do not survive reload.
const readingSessions = new Map();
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
  state.readCleanup?.();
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
    } else if (action === "section") {
      ev.preventDefault();
      state.jumpSection?.(Number(node.dataset.chrSection));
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
  const lead = articles.find((a) => a.featured === true) || articles[0];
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
    ${lead ? `<article class="chr-cover"><a href="${href(lead.slug)}" data-chr-nav="${esc(lead.slug)}"><div class="chr-cover-copy"><div class="chr-overline chr-new">${lead.featured === true ? label(lang, "卷首头条 · 置顶", "COVER STORY · PINNED") : label(lang, "封面头条 · 最新刊载", "COVER STORY · NEW ISSUE")}</div><div class="chr-meta">${meta(lead, lang)}</div><h2>${title(lead, lang)}</h2><p class="chr-cover-subtitle">${subtitle(lead, lang)}</p><p class="chr-excerpt">${esc(local(lead, "excerpt", lang))}</p><span class="chr-cover-cta">${label(lang, "展开这一卷", "Open this story")} <span aria-hidden="true">→</span></span></div>${art(lead, lang, "chr-cover-art")}</a></article>` : ""}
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
function annotation(a, lang, i) {
  const link = destination(a, lang);
  return `<li class="chr-note" data-chr-note="${i}"><div class="chr-note-kind">${esc({ entry: label(lang, "梦溪笔谈", "Source essay"), person: label(lang, "宋人星图", "Person"), timeline: label(lang, "时代坐标", "Chronology"), note: label(lang, "编者边注", "Editor's note") }[a.kind] || label(lang, "边注", "Note"))}</div><h3>${link ? `<a href="${esc(link)}" data-chr-destination="${esc(a.kind)}" data-chr-target="${esc(a.target)}">${esc(local(a, "label", lang) || a.target)} <span aria-hidden="true">↗</span></a>` : esc(local(a, "label", lang) || a.target)}</h3><p>${esc(local(a, "description", lang))}</p></li>`;
}
function exactRanges(text, emphasis) {
  if (!Array.isArray(emphasis) || !emphasis.length) return [];
  const ranges = [];
  for (const item of emphasis) {
    let start = item?.start,
      end = item?.end;
    if (typeof item === "string") {
      start = text.indexOf(item);
      end = start + item.length;
      if (!item || start < 0 || text.indexOf(item, start + 1) !== -1) return [];
    }
    const splitPair = (i) =>
      i > 0 &&
      i < text.length &&
      /[\uD800-\uDBFF]/.test(text[i - 1]) &&
      /[\uDC00-\uDFFF]/.test(text[i]);
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      end <= start ||
      end > text.length ||
      splitPair(start) ||
      splitPair(end) ||
      (item?.text != null && text.slice(start, end) !== item.text)
    )
      return [];
    ranges.push({ start, end });
  }
  ranges.sort((a, b) => a.start - b.start);
  return ranges.some((r, i) => i && r.start < ranges[i - 1].end) ? [] : ranges;
}
// Render only exact, validated source spans; never interpret manuscript HTML.
export function emphasisMarkup(
  text,
  emphasis,
  from = 0,
  to = String(text ?? "").length,
) {
  const source = String(text ?? "");
  const ranges = exactRanges(source, emphasis).filter(
    (r) => r.start < to && r.end > from,
  );
  let cursor = from,
    html = "";
  for (const range of ranges) {
    const start = Math.max(from, range.start),
      end = Math.min(to, range.end);
    html +=
      esc(source.slice(cursor, start)) +
      "<strong>" +
      esc(source.slice(start, end)) +
      "</strong>";
    cursor = end;
  }
  return html + esc(source.slice(cursor, to));
}
const headingLevel = (block) =>
  [2, 3, 4].includes(block.level) ? block.level : 2;
function blockMarkup(block, i) {
  const id = "chr-block-" + i,
    source = String(block.text ?? "");
  const attr = ` id="${id}" data-chr-block="${i}" tabindex="-1"`;
  if (block.type === "heading") {
    const level = headingLevel(block);
    return `<h${level}${attr}>${esc(source)}</h${level}>`;
  }
  if (block.type === "blockquote")
    return `<blockquote${attr}>${emphasisMarkup(source, block.emphasis)}</blockquote>`;
  if (block.type === "rule") return `<hr${attr}>`;
  if (block.type === "list") {
    const items = Array.isArray(block.items)
      ? block.items.map(String)
      : source.split("\n");
    const joined = items.join("\n");
    let offset = 0;
    return `<ul${attr}>${items
      .map((item) => {
        const result =
          joined === source
            ? emphasisMarkup(
                source,
                block.emphasis,
                offset,
                offset + item.length,
              )
            : esc(item);
        offset += item.length + 1;
        return `<li>${result}</li>`;
      })
      .join("\n")}</ul>`;
  }
  return `<p${attr}>${emphasisMarkup(source, block.emphasis)}</p>`;
}
export function manuscriptSections(blocks, lang = "zh") {
  const candidates = blocks
    .map((b, i) => ({ b, i }))
    .filter(({ b }) => b.type === "heading" && String(b.text || "").trim());
  const minimum = Math.min(...candidates.map(({ b }) => headingLevel(b)));
  const headings = candidates.filter(({ b }) => headingLevel(b) === minimum);
  if (!headings.length)
    return blocks.length
      ? [
          {
            start: 0,
            end: blocks.length,
            title: label(lang, "全文", "Full essay"),
            whole: true,
          },
        ]
      : [];
  const sections = headings.map(({ b, i }, index) => ({
    start: i,
    end: headings[index + 1]?.i ?? blocks.length,
    title: String(b.text),
  }));
  if (sections[0].start > 0)
    sections.unshift({
      start: 0,
      end: sections[0].start,
      title: label(lang, "开篇", "Opening"),
      intro: true,
    });
  return sections;
}
function chapterDirectory(sections, lang) {
  if (!sections.length) return "";
  const open =
    typeof window !== "undefined" &&
    window.matchMedia?.("(min-width:1160px)").matches
      ? " open"
      : "";
  return `<aside class="chr-chapter-aside"><details class="chr-chapters"${open}>
    <summary><span>${label(lang, "章节目录", "Contents")}</span><span class="chr-chapter-count" aria-live="polite">${label(lang, "已阅", "Viewed")} 0 / ${sections.length}</span></summary>
    <nav aria-label="${label(lang, "本文目录", "Article contents")}"><ol>${sections.map((section, i) => `<li><button type="button" data-chr-action="section" data-chr-section="${i}"><span class="chr-chapter-label">${esc(section.title)}</span><span class="chr-chapter-check" aria-hidden="true"></span></button></li>`).join("")}</ol></nav>
    </details></aside>`;
}
// Union of actually visible, settled slices of the text block. A jump to the
// last paragraph cannot fill intervals of the paragraphs it skips.
export function mergeVisibleRanges(previous, start, end) {
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
    return previous;
  const sorted = [...previous, [Math.max(0, start), Math.min(1, end)]].sort(
    (a, b) => a[0] - b[0],
  );
  const merged = [];
  for (const range of sorted) {
    if (range[1] <= range[0]) continue;
    const last = merged.at(-1);
    if (last && range[0] <= last[1] + 0.01)
      last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }
  return merged;
}
export function hasViewedBlock(ranges = []) {
  return ranges.length === 1 && ranges[0][0] <= 0.025 && ranges[0][1] >= 0.975;
}
function setupChapterReading(state, sections, blocks, bodyLang) {
  if (!current(state) || !sections.length || typeof window === "undefined")
    return;
  const root = state.root,
    details = root.querySelector(".chr-chapters");
  if (!details) return;
  const nodes = Array.from(
    root.querySelectorAll(".chr-prose [data-chr-block]"),
  );
  const buttons = Array.from(details.querySelectorAll("[data-chr-section]"));
  const key = state.article.slug + ":" + bodyLang;
  let session = readingSessions.get(key);
  if (!session) {
    session = { seen: new Map(), complete: new Set() };
    if (readingSessions.size >= 32)
      readingSessions.delete(readingSessions.keys().next().value);
    readingSessions.set(key, session);
  }
  const lang = state.language,
    count = details.querySelector(".chr-chapter-count");
  const mq = window.matchMedia("(min-width:1160px)");
  let timer = 0,
    frame = 0,
    active = -1;
  const shell = root.querySelector(".chr-reader");
  const aside = root.querySelector(".chr-chapter-aside");
  const mastheadHeight = () =>
    Math.max(
      0,
      document.querySelector(".masthead")?.getBoundingClientRect().height || 0,
    );
  function syncOffset() {
    const mast = mastheadHeight();
    shell?.style.setProperty("--chr-toc-top", Math.ceil(mast) + "px");
    const toc = !mq.matches
      ? (!details.open
          ? aside?.getBoundingClientRect().height
          : details.querySelector("summary")?.getBoundingClientRect().height) ||
        42
      : 0;
    shell?.style.setProperty(
      "--chr-prose-offset",
      Math.ceil(mast + toc + 14) + "px",
    );
  }
  const viewport = () => {
    const mast = Math.max(
      0,
      document.querySelector(".masthead")?.getBoundingClientRect().bottom || 0,
    );
    const box = aside?.getBoundingClientRect();
    const stuck =
      !mq.matches && box && box.top <= mast + 3 && box.bottom > mast;
    const top = Math.max(mast, stuck ? box.bottom : 0) + 8;
    return [top, window.innerHeight - 12];
  };
  function updateMarks() {
    const msg =
      label(lang, "已阅", "Viewed") +
      " " +
      session.complete.size +
      " / " +
      sections.length;
    if (count.textContent !== msg) count.textContent = msg;
    buttons.forEach((button, i) => {
      const complete = session.complete.has(i);
      button.classList.toggle("is-complete", complete);
      const check = button.querySelector(".chr-chapter-check");
      if (check) check.textContent = complete ? "✓" : "";
      button.setAttribute(
        "aria-label",
        sections[i].title +
          (complete ? label(lang, "，已阅", " — viewed") : ""),
      );
    });
  }
  function visiblePosition() {
    frame = 0;
    if (!current(state) || root.hidden) return;
    const [top, bottom] = viewport();
    let next = 0;
    for (let i = 0; i < sections.length; i++) {
      const el = nodes[sections[i].start];
      if (
        el &&
        el.getBoundingClientRect().top <=
          top + Math.min(110, (bottom - top) * 0.22)
      )
        next = i;
    }
    if (next !== active) {
      active = next;
      buttons.forEach((button, i) => {
        if (i === active) button.setAttribute("aria-current", "location");
        else button.removeAttribute("aria-current");
      });
    }
  }
  function sampleSettled() {
    timer = 0;
    if (
      !current(state) ||
      root.hidden ||
      document.visibilityState === "hidden" ||
      (!mq.matches && details.open)
    )
      return;
    const [top, bottom] = viewport();
    if (bottom <= top) return;
    nodes.forEach((node, i) => {
      if (blocks[i].type === "rule") return;
      const r = node.getBoundingClientRect();
      if (r.height < 1 || r.bottom <= top || r.top >= bottom) return;
      const prev = session.seen.get(i) || [];
      const next = mergeVisibleRanges(
        prev,
        (Math.max(r.top, top) - r.top) / r.height,
        (Math.min(r.bottom, bottom) - r.top) / r.height,
      );
      session.seen.set(i, next);
    });
    let changed = false;
    sections.forEach((section, i) => {
      if (session.complete.has(i)) return;
      const all = blocks
        .slice(section.start, section.end)
        .every(
          (block, j) =>
            block.type === "rule" ||
            hasViewedBlock(session.seen.get(section.start + j)),
        );
      if (all) {
        session.complete.add(i);
        changed = true;
      }
    });
    if (changed) updateMarks();
  }
  function schedule() {
    if (!current(state)) return;
    if (!frame) frame = window.requestAnimationFrame(visiblePosition);
    window.clearTimeout(timer);
    // Deliberately sample after the page settles, not on every pixel of a
    // fast scroll or instant chapter jump.
    timer = window.setTimeout(sampleSettled, 240);
  }
  const responsive = () => {
    if (current(state)) {
      details.open = mq.matches;
      syncOffset();
      schedule();
    }
  };
  mq.addEventListener?.("change", responsive);
  window.addEventListener("scroll", schedule, { passive: true });
  const onResize = () => {
    syncOffset();
    schedule();
  };
  window.addEventListener("resize", onResize, { passive: true });
  details.addEventListener("toggle", schedule);
  document.addEventListener("visibilitychange", schedule);
  state.jumpSection = (i) => {
    if (!current(state) || !Number.isInteger(i) || !sections[i]) return;
    const target = nodes[sections[i].start];
    if (!target) return;
    if (!mq.matches) details.open = false;
    syncOffset();
    target.scrollIntoView({ block: "start", behavior: "instant" });
    target.focus({ preventScroll: true });
    schedule();
  };
  const fontLink = document.getElementById("chr-local-serif");
  fontLink?.addEventListener("load", onResize);
  state.readCleanup = () => {
    fontLink?.removeEventListener("load", onResize);
    details.removeEventListener("toggle", schedule);
    window.cancelAnimationFrame(frame);
    window.clearTimeout(timer);
    mq.removeEventListener?.("change", responsive);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", schedule);
  };
  updateMarks();
  syncOffset();
  schedule();
  document.fonts?.ready.then(() => {
    if (current(state)) onResize();
  });
}
function quoteText(q, lang) {
  return typeof q === "object"
    ? q[lang] || q["text_" + lang] || q.zh || q.text_zh || q.text || ""
    : q;
}
function ensureReaderFont() {
  if (typeof document === "undefined") return;
  if (document.getElementById("chr-local-serif")) return;
  const link = document.createElement("link");
  link.id = "chr-local-serif";
  link.rel = "stylesheet";
  link.href = "./assets/fonts/noto-serif-sc-5.3.2/index.css";
  document.head.append(link);
}
function renderReader(state) {
  ensureReaderFont();
  const { language: lang, article: a, options } = state;
  const translated =
    lang === "en" &&
    a.translation_status !== "unavailable" &&
    Array.isArray(a.blocks_en) &&
    a.blocks_en.length > 0;
  const blocks = (translated ? a.blocks_en : a.blocks_zh) || [];
  const bodyLang = translated ? "en" : "zh-CN";
  const sections = manuscriptSections(blocks, lang);
  const contrasts = (a.contrast_slugs || [])
    .map((slug) => state.articles.find((x) => x.slug === slug))
    .filter(Boolean)
    .slice(0, 2);
  const notes = Array.isArray(a.annotations) ? a.annotations : [];
  const quoteLanguage = translated ? "en" : "zh";
  const quotes = (a.highlight_quotes || [])
    .map((q) => quoteText(q, quoteLanguage))
    .filter((q) => typeof q === "string" && q.trim())
    .slice(0, 4);
  setHTML(
    state,
    `<section class="chr-shell chr-reader"><nav class="chr-reader-nav" aria-label="${label(lang, "返回与导航", "Return and navigation")}">
  ${options.onReturn ? `<button class="chr-button chr-return" data-chr-action="return">${esc(options.returnLabel || label(lang, "← 返回来源", "← Return to previous view"))}</button>` : ""}
  <a class="chr-link" href="${href()}" data-chr-nav="">← ${label(lang, "梦溪别录", "Chronicles index")}</a></nav>
  <header class="chr-reader-head"><h1>${title(a, lang)}</h1><div class="chr-byline"><span>${label(lang, "站主原创散文", "Original site essay")}</span><span>${label(lang, "人物：", "Portrait: ")}${esc(figure(a, lang))}</span><span>${esc(a.published_at || "")}</span><span>${readTime(a, lang)}</span>${translated ? "<span>English translation</span>" : ""}</div></header>
  ${art(a, lang, "chr-reader-art")}
  <div class="chr-reader-layout${sections.length ? " has-chapters" : ""}">${chapterDirectory(sections, lang)}<div class="chr-reader-column">${lang === "en" && !translated ? '<p class="chr-language-note" lang="en">This essay has not yet been translated. The complete original Chinese text follows.</p>' : ""}
  <article class="chr-prose" lang="${bodyLang}">${blocks.map(blockMarkup).join("")}</article></div></div>
  ${quotes.length ? `<section class="chr-quote-panel" aria-labelledby="chr-quote-heading"><h2 id="chr-quote-heading">${label(lang, "书摘 · 金句", "Selected passages")}</h2><ol class="chr-excerpt-list">${quotes.map((quote, i) => `<li class="chr-quote-item"><blockquote id="chr-excerpt-text-${i}" lang="${bodyLang}">${esc(quote)}</blockquote><div class="chr-quote-actions"><button type="button" class="chr-quote-link" data-chr-action="quote" data-chr-quote-index="${i}" aria-label="${esc(label(lang, "保存第 " + (i + 1) + " 则书摘 PNG", "Save excerpt " + (i + 1) + " as PNG"))}" aria-describedby="chr-excerpt-text-${i}">${label(lang, "保存书摘", "Save excerpt")}</button></div></li>`).join("")}</ol><output role="status" class="chr-export-status"></output></section>` : ""}
  ${notes.length || contrasts.length ? `<section class="chr-reader-references" aria-label="${label(lang, "延伸阅读与史料线索", "Further reading and sources")}"><details class="chr-all-notes"><summary><span>${label(lang, "延伸阅读与史料线索", "Further reading and sources")}</span></summary>${contrasts.length ? `<div class="chr-pair"><h2>${label(lang, "人物对照连读", "Read in counterpoint")}</h2><ul>${contrasts.map((x) => `<li><a href="${href(x.slug)}" data-chr-nav="${esc(x.slug)}">${title(x, lang)}</a></li>`).join("")}</ul></div>` : ""}${notes.length ? `<ol>${notes.map((n, i) => annotation(n, lang, i)).join("")}</ol>` : ""}</details></section>` : ""}
  <footer class="chr-reader-footer"><a class="chr-link" href="${href()}" data-chr-nav="">← ${label(lang, "返回梦溪别录目录", "Back to Chronicles index")}</a></footer></section>`,
  );
  setupChapterReading(state, sections, blocks, bodyLang);
  state.quoteLanguage = quoteLanguage;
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
    const all = curateArticles(await index());
    const pinned = all.find((a) => a.featured === true);
    const articles = all.slice(0, 3);
    if (!current(state) || !articles.length) return;
    const lang = state.language;
    setHTML(
      state,
      `<section class="chr-latest"><header><div><div class="chr-overline">${label(lang, "梦溪别录 · 连载", "CHRONICLES · SERIAL")}</div><h2>${label(lang, "最新刊载", "Latest stories")}</h2></div><a href="${href()}" class="chr-link" data-chr-nav="">${label(lang, "浏览全部", "View all")} →</a></header>${pinned ? `<a class="chr-pinned-home" href="${href(pinned.slug)}" data-chr-nav="${esc(pinned.slug)}"><span class="chr-pinned-label">${label(lang, "卷首头条 · 置顶", "PINNED COVER STORY")}</span><strong>${title(pinned, lang)}</strong><span class="chr-pinned-arrow" aria-hidden="true">→</span></a>` : ""}<div class="chr-latest-grid">${articles.map((a) => card(a, lang, "chr-latest-card")).join("")}</div></section>`,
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
  const idx = Number(node.dataset.chrQuoteIndex),
    quote = state.quotes?.[idx];
  if (!Number.isInteger(idx) || idx < 0 || !quote) return;
  node.disabled = true;
  try {
    const canvas = await createChroniclesCard({
      article: state.article,
      quote,
      language: state.quoteLanguage || lang,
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
  if (lang === "zh" && document.fonts?.load) {
    await document.fonts
      .load(
        '700 40px "Noto Serif SC Variable"',
        String(quote) +
          local(a, "title", lang) +
          local(a.cover, "credit", lang) +
          "梦溪万象梦溪别录原作书摘",
      )
      .catch(() => {});
  }
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas unavailable");
  const SERIF =
      lang === "zh"
        ? '"Noto Serif SC Variable","Songti SC","Noto Serif CJK SC","STSong",Georgia,serif'
        : 'Georgia,"Noto Serif SC Variable",serif',
    SANS =
      lang === "zh"
        ? '"Microsoft YaHei","PingFang SC","Noto Sans CJK SC","Noto Serif SC Variable",system-ui,sans-serif'
        : 'system-ui,"Noto Serif SC Variable",sans-serif';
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
  const quoteInk =
    getComputedStyle(document.documentElement)
      .getPropertyValue("--accent-quote")
      .trim() || P.gold;
  ctx.fillStyle = quoteInk;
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
  ctx.fillStyle = quoteInk;
  ctx.font = "700 " + size + "px " + SERIF;
  lines.forEach((line, i) => ctx.fillText(line, 95, start + i * step));
  rect(95, 1085, 85, 4, quoteInk);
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
