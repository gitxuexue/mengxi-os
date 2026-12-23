/** An independent, non-scored exhibition of the complete Dream Pool collection. */
import {
  panoramaNavigation,
  panoramaShell,
  mountPanorama,
  unmountPanorama,
} from "./panorama.js";

import { readingNote } from "../journey/reading-note.js";

const sessions = new WeakMap();
const PAGE_SIZE = 18;
const regions = [
  {
    id: "strategy",
    icon: "court",
    feature: "MX001",
    zh: ["庙堂与市井", "从宫门钟鼓到坊间茶税，制度如何塑造大宋人的日常？"],
    en: [
      "Court and City",
      "From palace rituals to tea duties, discover how Song institutions shaped everyday life.",
    ],
  },
  {
    id: "theater",
    icon: "scholar",
    feature: "MX152",
    zh: [
      "风骨与人情",
      "寇准的从容、考场的偏见、文人的轶事，在一则则故事里相遇。",
    ],
    en: [
      "Lives and Character",
      "Meet officials, scholars and exam candidates through the choices and episodes Shen Kuo recorded.",
    ],
  },
  {
    id: "artifact",
    icon: "vase",
    feature: "MX279",
    zh: [
      "丹青与百工",
      "牡丹画中的时辰、镜背的花纹、笔墨与器用，皆是细看大宋的窗口。",
    ],
    en: [
      "Ink, Art and Objects",
      "Find the time of day in a peony painting, the pattern on a mirror and the ingenuity of Song craftsmanship.",
    ],
  },
  {
    id: "audio",
    icon: "guqin",
    feature: "MX547",
    zh: [
      "钟磬与乐律",
      "从乐器形制到音高、节拍和共振，聆听沈括笔下的声音世界。",
    ],
    en: [
      "Music and Resonance",
      "Explore instruments, pitch, rhythm and resonance in the acoustic world of the essays.",
    ],
  },
  {
    id: "scilab",
    icon: "armillary",
    feature: "MX309",
    zh: [
      "星辰与格物",
      "毕昇的活字、北极星的位置、磁针的偏角，都来自对细节的追问。",
    ],
    en: [
      "Stars and Inquiry",
      "Movable type, the position of the pole star and a compass needle’s declination invite careful investigation.",
    ],
  },
  {
    id: "atlas",
    icon: "landscape",
    feature: "MX425",
    zh: ["山河与物产", "盐池、边地行旅和奇异的动植物，拼成沈括所见的山河。"],
    en: [
      "Landscapes and Nature",
      "Salt lakes, distant journeys, plants and animals form a portrait of the terrain Shen Kuo described.",
    ],
  },
  {
    id: "court",
    icon: "canon",
    feature: "MX045",
    zh: [
      "典籍与辨证",
      "比较古今尺度、解读典章、核验文字，在熟悉之物中发现疑问。",
    ],
    en: [
      "Books and Evidence",
      "Compare ancient measures, interpret old texts and discover questions hidden in familiar things.",
    ],
  },
  {
    id: "xfiles",
    icon: "lantern",
    feature: "MX360",
    zh: [
      "异象与奇闻",
      "坠落的星石、雷电、虹影与民间传闻，也有观察和思辨的价值。",
    ],
    en: [
      "Marvels and Mysteries",
      "Falling stones, lightning, rainbows and striking tales reveal the value of observation and inquiry.",
    ],
  },
];
const highlights = [
  [
    "01",
    "MX309",
    "workshop",
    "workshop",
    [
      "印刷之前",
      "文字可以变成一枚枚重复使用的零件。从毕昇的泥活字开始，书本的制作有了新办法。",
    ],
    [
      "Before the printed page",
      "Each character could become a reusable piece. Bi Sheng’s fired clay type offered a new way to make books.",
    ],
  ],
  [
    "02",
    "MX131",
    "lantern",
    "observatory",
    [
      "仰望夜空",
      "月亮随夜晚改变模样。沈括用光照解释盈亏，把每日所见化作可以理解的天象。",
    ],
    [
      "Looking at the night sky",
      "The Moon changes its appearance from night to night. Shen Kuo explained its phases through illumination.",
    ],
  ],
  [
    "03",
    "MX425",
    "map",
    "rivers",
    [
      "行至盐泽",
      "盐南风只影响解州盐泽附近数十里，还与盐的结晶相关。沈括由此追问：这些强风究竟从何而来？",
    ],
    [
      "Journey to a salt lake",
      "Strong winds affect only a few dozen li around Jiezhou’s salt lake and are linked to salt crystallization. Shen Kuo asks where such winds really come from.",
    ],
  ],
];

const artworks = highlights.map((x) => ({
  id: x[3],
  path: "./assets/experience-" + x[3] + ".webp",
  zh: x[4][0],
  en: x[5][0],
}));
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const text = (s, a, b) => (s.language === "en" ? b : a);
const art = (icon, cls = "ex-icon") =>
  '<img class="' + cls + '" src="./assets/illustrations/' + icon +
  '.webp" alt="" width="224" height="224" loading="lazy" decoding="async">';
const topicArt = Object.freeze({
  capital: "court", exam: "scholar", government: "seal", law: "quill",
  trade: "balance", print: "lab-printing", light: "lab-pinhole", sky: "armillary",
  calendar: "hours", math: "lab-segment", river: "lab-waterlock", mountains: "landscape",
  compass: "lab-compass", craft: "workshop", sound: "guqin", paint: "scroll",
  poetry: "book", scholar: "scholar", humor: "lantern", mystery: "lab-moon",
  nature: "lab-erosion", medicine: "balance", table: "vase", continuation: "canon",
});
const entryTitle = (s, id) => s.readings[s.language]?.[id]?.title ?? id;
const sectionName = (s, e) =>
  text(
    s,
    e.section,
    s.locale.sections?.[e.section] || e.section_en || "Collection",
  );
const categoryName = (s, e) =>
  text(s, e.category, s.locale.categories?.[e.category] || "Essay");
const regionName = (s, id) => {
  const r = regions.find((x) => x.id === id);
  return r?.[s.language]?.[0] ?? id;
};
const trailName = (s, trail) =>
  text(s, trail.name, s.locale.trails?.[trail.id]?.name || trail.id);
const trailDescription = (s, trail) =>
  text(s, trail.description, s.locale.trails?.[trail.id]?.description || "");
const normalize = (x) =>
  String(x ?? "")
    .toLocaleLowerCase()
    .normalize("NFKC");
function excerpt(text, max = 130) {
  const chars = Array.from(text ?? "");
  return chars.length > max
    ? chars
        .slice(0, max)
        .join("")
        .replace(/[\s、，。;；,.]+$/, "") + "…"
    : chars.join("");
}

function mountLayout(s) {
  const t = (a, b) => text(s, a, b);
  const exhibitHighlights = highlights
    .map(([no, id, icon, image, zh, en]) => {
      const copy = s.language === "en" ? en : zh;
      return (
        '<article class="ex-highlight"><figure class="ex-highlight-figure"><button type="button" class="ex-art-button" data-ex-action="art" data-id="' +
        image +
        '" aria-label="' +
        esc(t("赏画：", "Enlarge illustration: ") + copy[0]) +
        '"><img src="./assets/experience-' +
        image +
        '.webp" alt="" loading="lazy"><span class="ex-art-expand" aria-hidden="true">⤢</span></button><figcaption>' +
        t("宋韵插画", "Song-inspired illustration") +
        '</figcaption></figure><div class="ex-highlight-copy"><span class="ex-overline">' +
        no +
        " · " +
        esc(copy[0]) +
        "</span><h3>" +
        esc(entryTitle(s, id)) +
        "</h3><p>" +
        esc(copy[1]) +
        '</p><button class="ex-text-link" data-ex-action="show-entry" data-id="' +
        id +
        '">' +
        t("观赏此件", "View this exhibit") +
        ' <span aria-hidden="true">↗</span></button></div></article>'
      );
    })
    .join("");
  const themeCards = regions
    .map((r, i) => {
      const entries = s.catalog.entries.filter((e) => e.engine === r.id),
        copy = r[s.language];
      return (
        '<article class="ex-theme" data-region="' +
        r.id +
        '"><div class="ex-theme-top"><span>' +
        String(i + 1).padStart(2, "0") +
        "</span>" +
        art(r.icon) +
        "</div><h3>" +
        esc(copy[0]) +
        "</h3><p>" +
        esc(copy[1]) +
        '</p><div class="ex-theme-feature"><small>' +
        t("一件展品", "Featured exhibit") +
        "</small><strong>" +
        esc(entryTitle(s, r.feature)) +
        '</strong></div><button type="button" class="ex-text-link" data-ex-action="region" data-id="' +
        r.id +
        '">' +
        entries.length +
        " " +
        t("件展品", "exhibits") +
        ' <span aria-hidden="true">→</span></button></article>'
      );
    })
    .join("");
  const trails = s.catalog.trails
    .map(
      (tr, i) =>
        '<button class="ex-topic-card" data-ex-action="topic" data-id="' +
        esc(tr.id) +
        '"><span class="ex-topic-index">' +
        art(topicArt[tr.id] || "book", "ex-topic-icon") +
        "<small>" + String(i + 1).padStart(2, "0") +
        '</small></span><span class="ex-topic-body"><strong>' +
        esc(trailName(s, tr)) +
        "</strong><small>" +
        esc(trailDescription(s, tr)) +
        '</small></span><span class="ex-topic-count">' +
        tr.entries.length +
        ' <span aria-hidden="true">→</span></span></button>',
    )
    .join("");
  const options = (values, label) =>
    values
      .map(
        (v) =>
          '<option value="' + esc(v.id) + '">' + esc(label(v)) + "</option>",
      )
      .join("");
  s.root.classList.add("experience");
  s.root.innerHTML =
    '<section class="ex-hero"><div class="ex-hero-content"><button class="ex-home" data-ex-action="home">← ' +
    t("返回梦溪万象", "Return to DreamPool") +
    '</button><p class="ex-overline">' +
    t("展卷 · 北宋 · 1088", "THE SONG SCROLL · 1088") +
    "</p><h1>" +
    t("大宋万象长卷", "A Panorama of Song China") +
    '</h1><p class="ex-lead">' +
    t(
      "一千年前，沈括把庙堂礼仪、百工造物、星辰山河与人间百态写进《梦溪笔谈》。今日舒卷，漫游七重万象，赏国宝、转时辰、游山河、读典籍，自在看遍全书619则故事。",
      "A thousand years ago, Shen Kuo recorded court rituals, ingenious crafts, the skies and landscapes, and the many faces of human life. Unroll the seven realms: encounter treasures, turn the time dial, map the landscape, read great works, and explore all 619 essays.",
    ) +
    '</p><div class="ex-hero-actions"><button class="button primary" data-ex-action="scroll" data-id="ex-highlights">' +
    t("徐徐展卷 ↓", "Unroll the scroll ↓") +
    '</button><button class="button secondary" data-ex-action="scroll" data-id="ex-archive">' +
    t("浏览全部展品", "Browse all exhibits") +
    '</button></div><p class="ex-hero-count"><b>619</b> ' +
    t("则笔谈", "essays") +
    " · <b>8</b> " +
    t("主题展厅", "galleries") +
    " · <b>24</b> " +
    t("专题", "themes") +
    '</p></div><span class="ex-hero-caption">' +
    t("宋韵插画", "Song-inspired illustration") +
    "</span></section>" +
    panoramaNavigation(s.language) +
    '<section class="ex-section ex-intro" id="ex-highlights"><div class="ex-section-heading"><span class="ex-overline">' +
    t("序章 · 吉光片羽", "PROLOGUE · GLIMPSES") +
    "</span><h2>" +
    t("从三件展品，走进一个时代", "Three exhibits, one remarkable era") +
    '</h2></div><div class="ex-highlights">' +
    exhibitHighlights +
    "</div></section>" +
    panoramaShell(s.language) +
    '<section class="ex-section" id="ex-themes"><div class="ex-section-heading"><span class="ex-overline">' +
    t("八大展厅", "EIGHT GALLERIES") +
    "</span><h2>" +
    t("一卷藏万象", "A world within the scroll") +
    "</h2><p>" +
    t(
      "从朝堂、街巷到器物和山川，选择感兴趣的展厅，便可直接欣赏相关笔谈。",
      "Choose a gallery to discover related essays, from court and city to everyday objects and distant landscapes.",
    ) +
    '</p></div><div class="ex-themes">' +
    themeCards +
    "</div></section>" +
    '<section class="ex-section" id="ex-topics"><div class="ex-section-heading"><span class="ex-overline">' +
    t("二十四题 · 另眼看宋", "TWENTY-FOUR THEMATIC TRAILS") +
    "</span><h2>" +
    t("沿着兴趣，自由漫游", "Follow your curiosity") +
    '</h2></div><div class="ex-topics">' +
    trails +
    "</div></section>" +
    '<section class="ex-section ex-archive" id="ex-archive"><div class="ex-section-heading"><span class="ex-overline">' +
    t("全本展馆", "THE COMPLETE COLLECTION") +
    "</span><h2>" +
    t("纵览619则笔谈", "Browse all 619 essays") +
    "</h2></div>" +
    '<div class="ex-filters"><label class="ex-search"><span>' +
    t("搜索展品", "Search exhibits") +
    '</span><input type="search" id="ex-search" autocomplete="off" placeholder="' +
    t("人物、器物、事件或编号…", "People, objects, events or essay ID…") +
    '" value="' +
    esc(s.query) +
    '"></label><label><span>' +
    t("主题展厅", "Gallery") +
    '</span><select id="ex-region"><option value="">' +
    t("全部主题", "All galleries") +
    "</option>" +
    options(regions, (r) => r[s.language][0]) +
    "</select></label><label><span>" +
    t("专题", "Theme") +
    '</span><select id="ex-topic"><option value="">' +
    t("全部专题", "All themes") +
    "</option>" +
    options(s.catalog.trails, (tr) => trailName(s, tr)) +
    "</select></label></div>" +
    '<div class="ex-result-row"><p id="ex-count" role="status" aria-live="polite"></p><button class="ex-text-link" data-ex-action="clear">' +
    t("清除筛选", "Clear filters") +
    '</button></div><div class="ex-collection" id="ex-results"></div><div class="ex-pagination" id="ex-pagination"></div></section><dialog class="ex-lightbox" id="ex-art-dialog" aria-labelledby="ex-art-title"><div class="ex-lightbox-heading"><div><span class="ex-overline" id="ex-art-kind"></span><h2 id="ex-art-title"></h2></div><button type="button" data-ex-action="art-close" class="ex-lightbox-close" autofocus aria-label="' +
    t("关闭赏画", "Close illustration") +
    '">×</button></div><img id="ex-art-image" alt=""><div class="ex-lightbox-controls"><button class="button secondary" data-ex-action="art-prev">' +
    t("← 上一幅", "← Previous") +
    '</button><span id="ex-art-count" role="status" aria-live="polite"></span><button class="button secondary" data-ex-action="art-next">' +
    t("下一幅 →", "Next →") +
    "</button></div></dialog>";
  s.root.querySelector("#ex-region").value = s.region;
  s.root.querySelector("#ex-topic").value = s.topic;
  renderResults(s);
  s.root.querySelector("#ex-art-dialog")?.addEventListener("close", () => {
    s.artTrigger?.focus({ preventScroll: true });
    s.artTrigger = null;
  });
}
function paintArt(s, index, trigger) {
  s.artIndex = (index + artworks.length) % artworks.length;
  const item = artworks[s.artIndex],
    name = item[s.language],
    dialog = s.root.querySelector("#ex-art-dialog");
  s.root.querySelector("#ex-art-title").textContent = name;
  s.root.querySelector("#ex-art-kind").textContent = item.source
    ? text(s, "大都会艺术博物馆藏", "The Metropolitan Museum of Art")
    : text(s, "宋韵插画", "Song-inspired illustration");
  const image = s.root.querySelector("#ex-art-image");
  image.src = item.path;
  image.alt = name;
  s.root.querySelector("#ex-art-count").textContent =
    s.artIndex + 1 + " / " + artworks.length;
  if (!dialog.open) {
    s.artTrigger = trigger;
    dialog.showModal();
  }
}
function list(s) {
  const tr = s.trailMap.get(s.topic),
    terms = normalize(s.query.trim()).split(/\s+/u).filter(Boolean),
    idMatch = /^mx\d{3}$/i.test(s.query.trim())
      ? s.query.trim().toUpperCase()
      : null;
  return s.catalog.entries.filter((e) => {
    if (idMatch && e.id !== idMatch) return false;
    if (s.region && s.region !== e.engine) return false;
    if (tr && !tr.has(e.id)) return false;
    return (
      !terms.length || terms.every((term) => s.search.get(e.id).includes(term))
    );
  });
}
function renderResults(s) {
  const t = (a, b) => text(s, a, b),
    matching = list(s),
    pages = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  s.page = Math.max(1, Math.min(s.page, pages));
  const entries = matching.slice((s.page - 1) * PAGE_SIZE, s.page * PAGE_SIZE);
  s.root.querySelector("#ex-count").textContent = t(
    `${matching.length} / 619 件展品 · 第 ${s.page} / ${pages} 页`,
    `${matching.length} of 619 exhibits · Page ${s.page} of ${pages}`,
  );
  s.root.querySelector("#ex-results").innerHTML = entries.length
    ? entries
        .map((e) => {
          const reading = s.readings[s.language][e.id],
            region = regions.find((r) => r.id === e.engine),
            isOpen = s.open.has(e.id);
          return (
            '<details class="ex-object" data-entry="' +
            esc(e.id) +
            '" ' +
            (isOpen ? "open" : "") +
            '><summary><div class="ex-object-meta">' +
            art(region?.icon || "book") +
            "<span>" +
            esc(e.id) +
            " · " +
            esc(categoryName(s, e)) +
            '</span><span class="ex-object-indicator" aria-hidden="true">＋</span></div><h3>' +
            esc(reading.title) +
            '</h3><p class="ex-object-preview">' +
            esc(excerpt(reading.text, s.language === "en" ? 178 : 78)) +
            '</p><span class="ex-object-action">' +
            t("展开观赏", "Open exhibit") +
            ' <span aria-hidden="true">↓</span></span></summary><div class="ex-object-body"><p class="ex-story">' +
            esc(reading.text) +
            '</p><p class="ex-provenance">' +
            esc(sectionName(s, e)) +
            " · " +
            esc(e.id) +
            '</p><details class="ex-original"><summary>' +
            t("古文原典", "Original Chinese") +
            "</summary><p>" +
            esc(e.text) +
            '</p><a href="' +
            esc(e.source_url) +
            '" target="_blank" rel="noopener noreferrer">' +
            t("原典出处", "Source edition") +
            " ↗</a></details>" +
            readingNote(reading, s.language) +
            "</div></details>"
          );
        })
        .join("")
    : '<p class="ex-empty">' +
      t(
        "未找到符合条件的展品。试试其他关键词，或者清除筛选。",
        "No exhibits match. Try another keyword or clear the filters.",
      ) +
      "</p>";
  s.root.querySelector("#ex-pagination").innerHTML =
    '<button class="button secondary" data-ex-action="prev" ' +
    (s.page <= 1 ? "disabled" : "") +
    ">" +
    t("← 上一页", "← Previous") +
    '</button><label class="ex-page-jump"><span>' +
    t("页码", "Page") +
    '</span><input id="ex-page" type="number" min="1" max="' +
    pages +
    '" value="' +
    s.page +
    '" inputmode="numeric" aria-label="' +
    t("跳转页码", "Jump to page") +
    '"><span>/ ' +
    pages +
    '</span><button class="ex-text-link" data-ex-action="jump">' +
    t("前往", "Go") +
    '</button></label><button class="button secondary" data-ex-action="next" ' +
    (s.page >= pages ? "disabled" : "") +
    ">" +
    t("下一页 →", "Next →") +
    "</button>";
}
function jump(s, id) {
  s.root
    .querySelector("#" + id)
    ?.scrollIntoView({
      block: "start",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
}
function clearFilter(s) {
  s.query = s.region = s.topic = "";
  s.page = 1;
}
function syncFilters(s) {
  s.root.querySelector("#ex-search").value = s.query;
  s.root.querySelector("#ex-region").value = s.region;
  s.root.querySelector("#ex-topic").value = s.topic;
  renderResults(s);
}
function filter(s, type, id) {
  clearFilter(s);
  s[type] = id;
  syncFilters(s);
  jump(s, "ex-archive");
}
function showEntry(s, id) {
  clearFilter(s);
  s.query = id;
  s.open.add(id);
  syncFilters(s);
  jump(s, "ex-archive");
}
function events(s) {
  const click = (e) => {
    const b = e.target.closest("[data-ex-action]");
    if (!b || !s.root.contains(b)) return;
    const action = b.dataset.exAction,
      id = b.dataset.id;
    if (action === "home") return s.onHome?.();
    if (action === "scroll") return jump(s, id);
    if (action === "art")
      return paintArt(
        s,
        artworks.findIndex((x) => x.id === id),
        b,
      );
    if (action === "art-close")
      return s.root.querySelector("#ex-art-dialog").close();
    if (action === "art-prev") return paintArt(s, s.artIndex - 1);
    if (action === "art-next") return paintArt(s, s.artIndex + 1);
    if (action === "region" || action === "topic") return filter(s, action, id);
    if (action === "show-entry") {
      const modal = s.root.querySelector("#pa-museum-modal");
      if (modal?.open) modal.close();
      return showEntry(s, id);
    }
    if (action === "clear") {
      clearFilter(s);
      syncFilters(s);
      return;
    }
    if (action === "prev") s.page--;
    else if (action === "next") s.page++;
    else if (action === "jump") {
      const page = Number(s.root.querySelector("#ex-page").value);
      if (Number.isInteger(page) && page > 0) s.page = page;
    } else return;
    renderResults(s);
    jump(s, "ex-archive");
  };
  const input = (e) => {
    if (e.target.id === "ex-search") {
      s.query = e.target.value;
      s.page = 1;
      renderResults(s);
    } else if (e.target.id === "ex-region") {
      s.region = e.target.value;
      s.page = 1;
      renderResults(s);
    } else if (e.target.id === "ex-topic") {
      s.topic = e.target.value;
      s.page = 1;
      renderResults(s);
    }
  };
  const toggled = (e) => {
    if (e.target.matches(".ex-object")) {
      if (e.target.open) s.open.add(e.target.dataset.entry);
      else s.open.delete(e.target.dataset.entry);
    }
  };
  const key = (e) => {
    if (
      s.root.querySelector("#ex-art-dialog")?.open &&
      (e.key === "ArrowLeft" || e.key === "ArrowRight")
    ) {
      e.preventDefault();
      paintArt(s, s.artIndex + (e.key === "ArrowRight" ? 1 : -1));
      return;
    }
    if (e.key === "Enter" && e.target.id === "ex-page") {
      e.preventDefault();
      s.root.querySelector('[data-ex-action="jump"]').click();
    }
  };
  s.root.addEventListener("click", click);
  s.root.addEventListener("input", input);
  s.root.addEventListener("toggle", toggled, true);
  s.root.addEventListener("keydown", key);
  s.remove = () => {
    s.root.removeEventListener("click", click);
    s.root.removeEventListener("input", input);
    s.root.removeEventListener("toggle", toggled, true);
    s.root.removeEventListener("keydown", key);
  };
}
/**
 * Mount in an existing container. Re-render for a language change, without
 * affecting the learning journey or its save. A separate container lets the
 * caller hide/unmount this view when returning home.
 */
export function renderExperience({
  root,
  language = "zh",
  catalog,
  readings,
  locale,
  onHome,
  initialEntry,
}) {
  if (typeof root === "string") root = document.querySelector(root);
  if (!root) throw Error("Missing exhibition container");
  language = language === "en" ? "en" : "zh";
  let s = sessions.get(root);
  if (!s || s.catalog !== catalog) {
    s?.remove();
    const search = new Map(
      catalog.entries.map((e) => [
        e.id,
        normalize(
          [
            e.id,
            e.text,
            e.title,
            e.category,
            e.section,
            e.engine,
            readings.zh[e.id]?.title,
            readings.zh[e.id]?.text,
            readings.en[e.id]?.title,
            readings.en[e.id]?.text,
            locale.categories?.[e.category],
            locale.sections?.[e.section],
            locale.engines?.[e.engine]?.name,
            ...(e.entities || []).flatMap((x) => [
              ...(x.terms || []),
              locale.entities?.[x.id],
            ]),
          ]
            .filter(Boolean)
            .join(" "),
        ),
      ]),
    );
    s = {
      root,
      catalog,
      readings,
      locale,
      language,
      onHome,
      search,
      trailMap: new Map(
        catalog.trails.map((tr) => [tr.id, new Set(tr.entries)]),
      ),
      query: "",
      region: "",
      topic: "",
      page: 1,
      open: new Set(),
    };
    sessions.set(root, s);
    events(s);
  } else {
    Object.assign(s, { language, readings, locale, onHome });
  }
  if (initialEntry && s.search.has(initialEntry)) {
    clearFilter(s);
    s.query = initialEntry;
    s.open.add(initialEntry);
  }
  unmountPanorama(root);
  mountLayout(s);
  const ready = mountPanorama({
    root,
    language,
    catalog,
    readings,
    locale,
  }).catch(console.error);
  if (initialEntry && s.search.has(initialEntry))
    ready.then(() => {
      if (!root.hidden && s.query === initialEntry)
        requestAnimationFrame(() => jump(s, "ex-archive"));
    });
}
export function unmountExperience(root, { reset = false } = {}) {
  if (typeof root === "string") root = document.querySelector(root);
  if (!root) return;
  unmountPanorama(root, { reset });
  if (reset) {
    sessions.get(root)?.remove();
    sessions.delete(root);
    root.replaceChildren();
    root.classList.remove("experience");
  }
}
