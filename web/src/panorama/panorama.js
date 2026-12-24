/* Independent, browse-only Song civilization exhibitions. */
import {
  quickQuizShell,
  mountQuickQuiz,
  unmountQuickQuiz,
} from "./song-quick-quiz.mjs";
import { computeLab, renderViz } from "../labs/lab-engine.js";
import { defaults } from "../journey/campaign-labs.mjs";
import {loadChroniclesIndex} from "../chronicles/chronicles-data.mjs";

// The force engine is needed only in Song China, not the essays archive.
let GROUP_COLORS, relationshipDepths, createForceNetwork, labelWidth,
  camera, zoomAt, focusCamera, wireNetwork, graphModule;
async function ensureGraph() {
  if(!graphModule) {
    graphModule=import("./knowledge-graph.mjs").then(module=>{
      ({GROUP_COLORS,relationshipDepths,createForceNetwork,labelWidth,camera,zoomAt,focusCamera,wireNetwork}=module);
      return true;
    }).catch(error=>{graphModule=null;throw error});
  }
  return graphModule;
}

const mounts = new WeakMap();
// Cross-route workshop intent survives the deliberate panorama reset and is
// consumed at the next mount, separately from persistent or in-memory progress.
const workshopIntents = new WeakMap();
const cache = {};
const names = [
  ["ex-museum", "国宝长廊", "Museum treasures", "vase"],
  ["ex-hours", "十二时辰", "The twelve hours", "hours"],
  ["ex-map", "山河舆图", "Atlas of Song China", "map"],
  ["ex-constellation", "群星编年", "People & timeline", "armillary"],
  ["ex-books", "典籍馆", "Great works", "canon"],
  ["ex-labs", "格物工坊", "Hands-on workshops", "workshop"],
  ["ex-themes", "全本万象", "All 619 essays", "scroll"],
];
const bookArt = Object.freeze({
  mengxi: "book",
  instrument: "armillary",
  building: "workshop",
  military: "canon",
  river: "landscape",
  tokyo: "lantern",
  math: "lab-segment",
  forensics: "balance",
});
const txt = (s, zh, en) => (s.language === "en" ? en : zh);
const loc = (s, x) =>
  typeof x === "string" ? x : (x?.[s.language] ?? x?.zh ?? "");
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const e = (s, x) => esc(loc(s, x));
const icon = (id) =>
  '<img class="ex-icon" alt="" src="./assets/illustrations/' +
  id +
  '.webp" width="224" height="224" loading="lazy" decoding="async">';
const $ = (s, q) => s.root.querySelector(q);
const name = (s, id) => s.readings[s.language]?.[id]?.title || id;
const dataFiles = [
  "museum",
  "hours",
  "map",
  "people",
  "timeline",
  "books",
  "ceramics",
  "lifestyle",
  "governance",
];
function getData(key) {
  return (cache[key] ??= fetch("./data/song-" + key + ".json")
    .then((r) => {
      if (!r.ok) throw Error(key);
      return r.json();
    })
    .catch((err) => {
      delete cache[key];
      throw err;
    }));
}

// Optional publisher-generated metadata: an unavailable index must never hide a gallery.
function getChronicleData(filename) {
  return (cache[filename] ??= fetch("./data/" + filename + ".json")
    .then((response) => {
      if (!response.ok) throw Error(filename);
      return response.json();
    })
    .catch(() => {
      delete cache[filename];
      return null;
    }));
}
function figureChronicles(s, id) {
  const value = s.chroniclesByFigure?.[id];
  const slugs = Array.isArray(value) ? value : value ? [value] : [];
  return slugs.map((slug) => s.chronicleIndex?.find((a) => a.slug === slug)).filter(Boolean);
}
function chronicleCards(s, articles, person = false) {
  if (!articles.length) return "";
  return '<div class="pa-chronicles-list">' + articles.map((a) =>
    `<button type="button" class="pa-chronicle-card" data-ex-action="show-chronicle" data-id="${esc(a.slug)}"><span class="pa-chronicle-kicker"><i aria-hidden="true">卷</i>${person ? txt(s,"人物别传 · 精读","Portrait · Close reading") : txt(s,"梦溪别录 · 相关延伸阅读","Chronicles · Related reading")}</span><strong>${esc(s.language === "en" ? a.title_en : a.title_zh)}</strong><span class="pa-chronicle-arrow" aria-hidden="true">→</span></button>`
  ).join("") + "</div>";
}
const galleries = [
  ["ex-ceramics", "宋瓷鉴赏台", "Song ceramics"],
  ["ex-lifestyle", "风雅生活志", "Arts of daily life"],
  ["ex-governance", "科举与官制", "Examinations & offices"],
];
const songSections = [
  ["ex-quick-quiz", "大宋通才快测", "Song quick quiz"],
  names[0].slice(0, 3),
  galleries[0],
  names[1].slice(0, 3),
  galleries[1],
  names[2].slice(0, 3),
  names[3].slice(0, 3),
  ["pa-timeline", "时代坐标", "Chronology"],
  galleries[2],
  ["ex-books", "典籍馆", "Great works"],
];
const essaySections = [
  ["ex-highlights", "序章", "Prologue"],
  ["ex-labs", "格物工坊", "Workshops"],
  ["ex-themes", "八大展厅", "Galleries"],
  ["ex-topics", "专题漫游", "Themes"],
  ["ex-archive", "全本纵览", "All essays"],
];
export function songSectionName(id, language) {
  const item = songSections.find((x) => x[0] === id);
  return item?.[language === "en" ? 2 : 1] || "";
}
const navSections = (mode) =>
  mode === "essays" ? essaySections : songSections;
export function panoramaNavigation(language, mode) {
  const s = { language };
  const sections = navSections(mode);
  return `<nav class="pa-scroll-nav" aria-label="${txt(s, "栏目目录", "Section contents")}">
    <div class="pa-scroll-inner"><span class="pa-scroll-heading">${txt(s, "栏目目录", "Contents")}</span>
      <label class="pa-scroll-select"><span class="pa-scroll-select-label">${txt(s, "目录", "Contents")}</span>
        <select id="pa-scroll-select" aria-label="${txt(s, "跳转栏目", "Jump to section")}"><option value="ex-top">${txt(s, "卷首", "Opening")}</option>${sections.map(([id, zh, en]) => `<option value="${id}">${txt(s, zh, en)}</option>`).join("")}</select></label>
      <div class="pa-scroll-links">${sections.map(([id, zh, en]) => `<button type="button" data-ex-action="scroll" data-id="${id}">${txt(s, zh, en)}</button>`).join("")}</div>
      <button type="button" class="pa-scroll-top" data-ex-action="scroll" data-id="ex-top" aria-label="${txt(s, "回到顶部", "Back to top")}">↑ <span>${txt(s, "回顶部", "Top")}</span></button>
    </div></nav>`;
}
export function bindPanoramaNavigation(root, jump, mode) {
  const sections = navSections(mode);
  const nav = root.querySelector(".pa-scroll-nav");
  const masthead = document.querySelector("#masthead");
  const select = nav.querySelector("#pa-scroll-select");
  const links = [...nav.querySelectorAll(".pa-scroll-links button")];
  let frame = 0;
  let disposed = false;
  const measure = () => {
    const headerHeight = masthead?.getBoundingClientRect().height || 0;
    root.style.setProperty("--ex-masthead", headerHeight + "px");
    root.style.setProperty("--ex-scroll-offset", headerHeight + 12 + "px");
  };
  const update = () => {
    frame = 0;
    if (disposed || root.hidden) return;
    const cutoff = (masthead?.getBoundingClientRect().height || 0) + 34;
    let current = "ex-top";
    for (const [id] of sections) {
      const section = root.querySelector("#" + id);
      if (section?.getBoundingClientRect().top <= cutoff) current = id;
    }
    if (
      document.documentElement.scrollHeight - (window.scrollY + innerHeight) <
      4
    )
      current = sections.at(-1)[0];
    select.value = current;
    links.forEach((b) =>
      b.dataset.id === current
        ? b.setAttribute("aria-current", "location")
        : b.removeAttribute("aria-current"),
    );
    nav.classList.toggle("is-scrolled", window.scrollY > 100);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  const resize = new ResizeObserver(() => {
    measure();
    schedule();
  });
  if (masthead) resize.observe(masthead);
  resize.observe(root);
  select.addEventListener("change", () => jump(select.value));
  window.addEventListener("scroll", schedule, { passive: true });
  measure();
  update();
  return () => {
    disposed = true;
    resize.disconnect();
    window.removeEventListener("scroll", schedule);
    cancelAnimationFrame(frame);
  };
}
function heading(s, index, subZh, subEn, mode) {
  return (
    '<div class="ex-section-heading"><span class="ex-overline">' +
    (mode === "essays"
      ? txt(s, "亲手格物", "HANDS-ON EXPLORATION")
      : txt(
          s,
          "第" + ["一", "二", "三", "四", "五"][index - 1] + "重境",
          "REALM " + String(index).padStart(2, "0"),
        )) +
    "</span><h2>" +
    txt(s, names[index - 1][1], names[index - 1][2]) +
    "</h2><p>" +
    txt(s, subZh, subEn) +
    "</p></div>"
  );
}
export function panoramaShell(language, mode) {
  const s = { language };
  const desc = [
    [
      "越过画卷，细看真正的宋瓷、宋画、文房与百工器物。",
      "Look closely at Song paintings, ceramics, calligraphy and objects.",
    ],
    [
      "转动时辰盘，看一日之中宋人生活怎样展开。",
      "Turn the dial to experience a day in Song China.",
    ],
    [
      "展一轴水墨山河，循沈括足迹，寻大宋的州郡与人间旧事。",
      "Unroll the painted landscape, follow Shen Kuo’s footsteps and discover the cities and stories of Song China.",
    ],
    [
      "在相互联系的人物与双轨时间轴中看见整个时代。",
      "Find the connections between people, and compare the chronology of Song and world history.",
    ],
    [
      "沿八部传世典籍，纵览宋人的文化和科学成就。",
      "Explore Song culture and science through eight landmark works.",
    ],
    [
      "自由选择实验，调整变量、观察结果，无须通关。",
      "Select and explore practical experiments without unlocking or scoring anything.",
    ],
  ];
  const realm = (i) => {
    const [id] = names[i];
    return (
      '<section class="ex-section pa-realm" id="' +
      id +
      '">' +
      heading(s, i + 1, ...desc[i], mode) +
      loadingPanel(s, id) +
      "</section>"
    );
  };
  const gallery = (i) => {
    const [id, zh, en] = galleries[i];
    const subtitles = [
      [
        "把六种窑口放在眼前，辨釉色、看器形，再寻真迹。",
        "Compare six kiln traditions, their glazing and surviving works.",
      ],
      [
        "点茶、焚香、书画、瓶花，再翻一翻宋人的食单。",
        "Enjoy tea, incense, paintings, flowers and a Song menu.",
      ],
      [
        "从选士到理政，沿沈括的仕途认识北宋官署。",
        "From examinations to administration, follow Shen Kuo through the Song institutions.",
      ],
    ];
    return (
      '<section class="ex-section pa-realm" id="' +
      id +
      '">' +
      '<div class="ex-section-heading"><span class="ex-overline">' +
      txt(s, "风华特展", "SPECIAL EXHIBITION") +
      "</span><h2>" +
      txt(s, zh, en) +
      "</h2><p>" +
      txt(s, ...subtitles[i]) +
      "</p></div>" +
      loadingPanel(s, id) +
      "</section>"
    );
  };
  if (mode === "essays") return realm(5);
  return [
    quickQuizShell(language),
    realm(0),
    gallery(0),
    realm(1),
    gallery(1),
    realm(2),
    realm(3),
    gallery(2),
    realm(4),
  ].join("");
}

function loadingPanel(s, id) {
  return (
    '<div class="pa-content" data-pa-realm="' +
    id +
    '"><p role="status">' +
    txt(s, "正在展卷…", "Unrolling…") +
    "</p></div>"
  );
}

function entryLinks(s, ids, { showAll = false } = {}) {
  const safe = (ids || []).filter((id) => s.readings[s.language]?.[id]);
  if (!safe.length) return "";
  const links = (ids) =>
    ids
      .map(
        (id) =>
          '<button class="ex-text-link" data-ex-action="show-entry" data-id="' +
          esc(id) +
          '">' +
          esc(id) +
          " · " +
          esc(name(s, id)) +
          " →</button>",
      )
      .join("");
  return (
    '<div class="pa-links"><span>' +
    txt(s, "梦溪互文", "Dream Pool essays") +
    " · " +
    safe.length +
    "</span>" +
    links(showAll || safe.length <= 7 ? safe : safe.slice(0, 6)) +
    (!showAll && safe.length > 7
      ? '<details class="pa-more-links"><summary>' +
        txt(
          s,
          "展开其余 " + (safe.length - 6) + " 则",
          "Show " + (safe.length - 6) + " more",
        ) +
        "</summary>" +
        links(safe.slice(6)) +
        "</details>"
      : "") +
    "</div>"
  );
}
function sourceLink(s, d, source) {
  const obj = d?.sources?.find((x) => x.id === source);
  return obj
    ? '<a class="pa-source" href="' +
        esc(obj.url) +
        '" target="_blank" rel="noopener noreferrer">' +
        e(s, obj.title) +
        " ↗</a>"
    : "";
}
function panel(s, section, html) {
  const el = $(s, '[data-pa-realm="' + section + '"]');
  if (el) el.innerHTML = html;
}
const button = (action, id, label, cls = "secondary") =>
  '<button class="button ' +
  cls +
  '" data-pa-action="' +
  action +
  '" data-id="' +
  esc(id) +
  '">' +
  esc(label) +
  "</button>";

function museum(s) {
  const d = s.data.museum,
    cat = s.museumFilter || "all",
    items = d.treasures;
  const cats = [
    ["all", "全部", "All"],
    ["painting", "宋画", "Paintings"],
    ["ceramics", "宋瓷", "Ceramics"],
    ["artifact", "文房与百工", "Objects & calligraphy"],
  ];
  panel(
    s,
    "ex-museum",
    '<div class="pa-filter" aria-label="' +
      txt(s, "馆藏分类", "Collection categories") +
      '">' +
      cats
        .map(
          ([id, zh, en]) =>
            '<button data-pa-action="museum-filter" data-id="' +
            id +
            '" aria-pressed="' +
            (cat === id) +
            '">' +
            txt(s, zh, en) +
            " <small>" +
            items.filter((x) => id === "all" || x.category === id).length +
            "</small></button>",
        )
        .join("") +
      '</div><div class="ex-museum-grid pa-museum-grid">' +
      items
        .map(
          (m) =>
            '<article class="ex-museum-card pa-museum-card" ' +
            (cat !== "all" && cat !== m.category ? "hidden" : "") +
            '><button class="ex-art-button" data-pa-action="museum-open" data-id="' +
            esc(m.id) +
            '" aria-label="' +
            txt(s, "赏析：", "Explore: ") +
            e(s, m.title) +
            '"><img src="./' +
            esc(m.image) +
            '" alt="' +
            e(s, m.title) +
            '" loading="lazy" decoding="async" width="' +
            m.width +
            '" height="' +
            m.height +
            '"><span class="ex-art-expand" aria-hidden="true">⤢</span></button><div class="ex-museum-copy"><small>' +
            e(s, m.date) +
            " · " +
            esc(m.accession) +
            "</small><h3>" +
            e(s, m.title) +
            "</h3><p>" +
            e(s, m.description) +
            '</p><a href="' +
            esc(m.url) +
            '" target="_blank" rel="noopener noreferrer">' +
            esc(s.language === "en" ? m.museum : m.museum_zh) +
            " ↗</a></div></article>",
        )
        .join("") +
      '</div><dialog class="pa-museum-modal" id="pa-museum-modal" aria-labelledby="pa-museum-title"><div id="pa-museum-inner"></div></dialog>',
  );
  $(s, "#pa-museum-modal").addEventListener("close", () => {
    s.museumTrigger?.focus({ preventScroll: true });
    s.museumTrigger = null;
  });
}
function updateMuseumFilter(s, id) {
  s.museumFilter = id;
  for (const b of s.root.querySelectorAll('[data-pa-action="museum-filter"]'))
    b.setAttribute("aria-pressed", String(b.dataset.id === id));
  const items = s.data.museum.treasures;
  s.root
    .querySelectorAll(".pa-museum-card")
    .forEach((el, i) => (el.hidden = id !== "all" && items[i].category !== id));
}
function openMuseum(s, id, trigger) {
  const items = s.data.museum.treasures,
    m = items.find((x) => x.id === id);
  if (!m) return;
  s.museumCurrent = id;
  s.museumHotspot = 0;
  s.museumLayer = true;
  s.museumZoom = 1;
  const dialog = $(s, "#pa-museum-modal");
  if (!dialog.open) {
    s.museumTrigger = trigger;
    dialog.showModal();
  }
  paintMuseum(s);
  $(s, "#pa-museum-close")?.focus();
}
function museumConnections(s, m) {
  const places = (m.places || [])
    .map((id) => s.data.map?.places?.find((x) => x.id === id))
    .filter(Boolean);
  const labs = (s.catalog.labs || []).filter((l) =>
    (l.entries || []).some((id) => (m.entries || []).includes(id)),
  );
  if (!places.length && !labs.length) return "";
  return (
    '<div class="pa-links">' +
    places
      .map(
        (p) =>
          '<button class="ex-text-link" data-pa-action="museum-place" data-id="' +
          esc(p.id) +
          '">' +
          txt(s, "相关地域：", "Related region: ") +
          e(s, p.name) +
          " →</button>",
      )
      .join("") +
    labs
      .map(
        (l) =>
          '<button class="ex-text-link" data-pa-action="museum-lab" data-id="' +
          esc(l.id) +
          '">' +
          txt(s, "格物工坊：", "Workshop: ") +
          esc(
            s.language === "en"
              ? s.locale.labs?.[l.id]?.title || l.id
              : l.title,
          ) +
          " →</button>",
      )
      .join("") +
    "</div>"
  );
}
function paintMuseum(s) {
  const m = s.data.museum.treasures.find((x) => x.id === s.museumCurrent);
  if (!m) return;
  const i = s.data.museum.treasures.indexOf(m),
    hs = m.hotspots || [];
  $(s, "#pa-museum-inner").innerHTML =
    '<div class="pa-modal-heading"><div><p class="ex-overline">' +
    esc(s.language === "en" ? m.museum : m.museum_zh) +
    " · " +
    esc(m.accession) +
    '</p><h2 id="pa-museum-title">' +
    e(s, m.title) +
    "</h2><small>" +
    e(s, m.date) +
    " · " +
    e(s, m.artist) +
    " · " +
    e(s, m.medium) +
    '</small></div><button id="pa-museum-close" class="pa-close" data-pa-action="museum-close" aria-label="' +
    txt(s, "关闭", "Close") +
    '">×</button></div><div class="pa-museum-tools"><label>' +
    txt(s, "缩放", "Zoom") +
    ' <input type="range" id="pa-museum-zoom" min="1" max="3" step=".25" value="' +
    s.museumZoom +
    '" aria-label="' +
    txt(s, "画面缩放", "Image zoom") +
    '"><output id="pa-zoom-value">' +
    s.museumZoom +
    '×</output></label><label><input id="pa-museum-layer" type="checkbox" ' +
    (s.museumLayer ? "checked" : "") +
    "> " +
    txt(
      s,
      m.category === "painting" ? "构图线与观察点" : "观察线与工艺点",
      m.category === "painting"
        ? "Composition & observation points"
        : "Craft & observation points",
    ) +
    '</label></div><div class="pa-museum-workbench"><div class="pa-museum-viewport"><div class="pa-museum-stage" style="--image-ratio:' +
    m.width / m.height +
    ";--zoom:" +
    s.museumZoom +
    '"><img src="./' +
    esc(m.image) +
    '" alt="' +
    e(s, m.title) +
    '" width="' +
    m.width +
    '" height="' +
    m.height +
    '"><div class="pa-museum-overlay" ' +
    (!s.museumLayer ? "hidden" : "") +
    '><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
    (m.overlays || [])
      .map(
        (x) =>
          '<polyline points="' +
          x.points.map((p) => p.join(",")).join(" ") +
          '"/>',
      )
      .join("") +
    "</svg>" +
    hs
      .map(
        (h, j) =>
          '<button data-pa-action="museum-hotspot" data-id="' +
          j +
          '" class="pa-hotspot" style="left:' +
          h.x +
          "%;top:" +
          h.y +
          '%" aria-label="' +
          e(s, h.title) +
          '" aria-pressed="' +
          (j === s.museumHotspot) +
          '">' +
          (j + 1) +
          "</button>",
      )
      .join("") +
    '</div></div></div><aside class="pa-museum-notes"><p>' +
    e(s, m.description) +
    '</p><div id="pa-hotspot-note"></div>' +
    entryLinks(s, m.entries) +
    museumConnections(s, m) +
    '<a href="' +
    esc(m.url) +
    '" target="_blank" rel="noopener noreferrer" class="pa-source">' +
    txt(s, "馆藏原始记录", "Collection record") +
    ' ↗</a><small class="pa-license">' +
    esc(m.license) +
    "</small>" +
    button("museum-share", m.id, txt(s, "分享国宝", "Share artwork")) +
    '</aside></div><div class="pa-modal-controls">' +
    button("museum-prev", i, txt(s, "← 上一件", "← Previous")) +
    "<span>" +
    (i + 1) +
    " / " +
    s.data.museum.treasures.length +
    "</span>" +
    button("museum-next", i, txt(s, "下一件 →", "Next →")) +
    "</div>";
  paintHotspot(s);
}
function paintHotspot(s) {
  const m = s.data.museum.treasures.find((x) => x.id === s.museumCurrent),
    h = m?.hotspots?.[s.museumHotspot];
  if (!h) return;
  $(s, "#pa-hotspot-note").innerHTML =
    "<h3>" +
    (s.museumHotspot + 1) +
    " · " +
    e(s, h.title) +
    "</h3><p>" +
    e(s, h.description) +
    '</p><div class="pa-hotspot-list">' +
    m.hotspots
      .map(
        (v, i) =>
          '<button data-pa-action="museum-hotspot" data-id="' +
          i +
          '" aria-pressed="' +
          (i === s.museumHotspot) +
          '">' +
          (i + 1) +
          ". " +
          e(s, v.title) +
          "</button>",
      )
      .join("") +
    "</div>";
  for (const b of s.root.querySelectorAll(".pa-hotspot"))
    b.setAttribute(
      "aria-pressed",
      String(Number(b.dataset.id) === s.museumHotspot),
    );
}

const point = (angle, r, cx = 160, cy = 160) => [
  cx + r * Math.cos((angle * Math.PI) / 180),
  cy + r * Math.sin((angle * Math.PI) / 180),
];
// Use the same semantic phase for the ring, face tint and current-hour state.
const hourMoment = (i) =>
  i < 3 ? "night" : i < 5 ? "dawn" : i < 9 ? "day" : i < 11 ? "dusk" : "night";

// A small gap between sectors lets the selected cinnabar outline stand out,
// while the phase fills keep all twelve inscriptions readable.
function hourSector(i) {
  const a = i * 30 - 90 - 14,
    b = a + 28,
    outer = 143,
    inner = 121;
  return (
    `M${point(a, outer).join(" ")} A${outer} ${outer} 0 0 1 ${point(b, outer).join(" ")} ` +
    `L${point(b, inner).join(" ")} A${inner} ${inner} 0 0 0 ${point(a, inner).join(" ")} Z`
  );
}
function hours(s) {
  const d = s.data.hours,
    items = d.hours;
  s.hourIndex = Math.max(0, Math.min(s.hourIndex ?? 3, 11));
  panel(
    s,
    "ex-hours",
    '<div class="pa-hour-layout"><div class="pa-dial-wrap"><div class="pa-dial" id="pa-hour-dial" tabindex="0" role="slider" aria-label="' +
      txt(s, "十二时辰圆盘", "Twelve-hour dial") +
      '" aria-valuemin="0" aria-valuemax="11"><svg viewBox="0 0 320 320" aria-hidden="true"><circle cx="160" cy="160" r="145" class="pa-dial-rim"/><circle cx="160" cy="160" r="119" class="pa-dial-face"/><circle cx="160" cy="160" r="86" class="pa-dial-inner"/>' +
      items
        .map((h, i) => {
          const [x, y] = point(i * 30 - 90, 132),
            [x1, y1] = point(i * 30 - 105, 90),
            [x2, y2] = point(i * 30 - 105, 119),
            label = loc(s, h.name);
          return (
            '<path class="pa-hour-segment" data-hour="' +
            i +
            '" data-moment="' +
            hourMoment(i) +
            '" d="' +
            hourSector(i) +
            '"/><line class="pa-hour-mark" x1="' +
            x1 +
            '" y1="' +
            y1 +
            '" x2="' +
            x2 +
            '" y2="' +
            y2 +
            '"/><text class="pa-hour-label" data-hour="' +
            i +
            '" x="' +
            x +
            '" y="' +
            (y + 4) +
            '" text-anchor="middle">' +
            esc(
              s.language === "zh"
                ? String(label).slice(0, 1)
                : String(i + 1).padStart(2, "0"),
            ) +
            "</text>"
          );
        })
        .join("") +
      '<g id="pa-hour-hand"><path d="M160 160 154 83 160 66 166 83Z"/><circle cx="160" cy="160" r="8"/></g></svg></div><output class="pa-hour-readout" id="pa-hour-center" for="pa-hour-range" aria-live="off"></output><label class="pa-hour-slider"><span>' +
      txt(s, "拖动选择时辰", "Drag to select an hour") +
      '</span><input id="pa-hour-range" type="range" min="0" max="11" step="1" value="' +
      s.hourIndex +
      '"></label><div class="pa-hour-buttons">' +
      items
        .map(
          (h, i) =>
            '<button data-pa-action="hour-select" data-id="' +
            i +
            '" aria-pressed="false">' +
            e(s, h.name) +
            "</button>",
        )
        .join("") +
      '</div></div><article class="pa-detail pa-hour-detail" id="pa-hour-detail"></article></div>',
  );
  paintHour(s, s.hourIndex);
  const dial = $(s, "#pa-hour-dial");
  let dragging = false;
  const move = (ev) => {
    const r = dial.getBoundingClientRect(),
      x = ev.clientX - r.left - r.width / 2,
      y = ev.clientY - r.top - r.height / 2,
      ang = ((Math.atan2(y, x) * 180) / Math.PI + 450) % 360;
    paintHour(s, Math.round(ang / 30) % 12);
  };
  dial.addEventListener("pointerdown", (ev) => {
    dragging = true;
    dial.setPointerCapture?.(ev.pointerId);
    move(ev);
  });
  dial.addEventListener("pointermove", (ev) => {
    if (dragging) move(ev);
  });
  dial.addEventListener("pointerup", () => (dragging = false));
  dial.addEventListener("pointercancel", () => (dragging = false));
  dial.addEventListener("keydown", (ev) => {
    if (
      [
        "ArrowLeft",
        "ArrowDown",
        "ArrowRight",
        "ArrowUp",
        "Home",
        "End",
      ].includes(ev.key)
    ) {
      ev.preventDefault();
      paintHour(
        s,
        ev.key === "Home"
          ? 0
          : ev.key === "End"
            ? 11
            : (s.hourIndex +
                (["ArrowRight", "ArrowUp"].includes(ev.key) ? 1 : 11)) %
              12,
      );
    }
  });
}
function paintHour(s, index) {
  s.hourIndex = index;
  const d = s.data.hours,
    h = d.hours[index];
  if (!h) return;
  const dial = $(s, "#pa-hour-dial");
  dial.setAttribute("aria-valuenow", index);
  dial.setAttribute("aria-valuetext", loc(s, h.name) + " · " + h.range);
  dial.dataset.daylight = hourMoment(index);
  $(s, "#pa-hour-hand").setAttribute(
    "transform",
    "rotate(" + 30 * index + " 160 160)",
  );
  $(s, "#pa-hour-center").textContent = h.range;
  $(s, "#pa-hour-range").value = index;
  s.root
    .querySelectorAll("[data-hour]")
    .forEach((x) =>
      x.classList.toggle("active", Number(x.dataset.hour) === index),
    );
  s.root
    .querySelectorAll('[data-pa-action="hour-select"]')
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(Number(b.dataset.id) === index)),
    );
  $(s, "#pa-hour-detail").innerHTML =
    '<p class="ex-overline">' +
    esc(h.range) +
    "</p><h3>" +
    e(s, h.name) +
    " · " +
    e(s, h.title) +
    '</h3><p class="pa-main-text">' +
    e(s, h.description) +
    '</p><div class="pa-callout"><h4>' +
    txt(s, "今日风物", "Life at this hour") +
    "</h4><p>" +
    e(s, h.activity) +
    "</p></div>" +
    entryLinks(s, h.entries) +
    sourceLink(s, d, h.source) +
    button("hour-share", h.id, txt(s, "分享这一时辰", "Share this hour"));
}

const MAP_W = 704,
  MAP_H = 584;
const projection = (lon, lat) => [
  ((lon - 99.8) / 26.4) * MAP_W,
  ((40.4 - lat) / 18.8) * MAP_H,
];
const MAP_GROUPS = ["shen", "industry", "trade", "essays"];
function mapShortName(s, place) {
  // A map inscription uses the historical name. The full modern/historical
  // reference is still available in the accessible title and detail pane.
  const value = loc(s, place.name);
  return s.language === "en" ? value.split(" / ")[0] : value.split(/[·（(]/)[0];
}
function mapLabelLayout(s, places, view, fontScale = 1) {
  const { x, y, w, h } = view;
  const font = 12 * fontScale;
  const pad = 3.6 * fontScale,
    height = font + 6 * fontScale;
  const ctx = document.createElement("canvas").getContext("2d");
  if (ctx) ctx.font = `700 ${font}px sans-serif`;
  const points = places
    .map((place) => {
      const [a, b] = projection(place.lon, place.lat);
      const title = mapShortName(s, place);
      const textWidth = Math.max(
        font,
        ctx?.measureText(title).width || title.length * font,
      );
      return {
        place,
        a,
        b,
        title,
        textWidth,
        width: textWidth + pad * 2,
        height,
        font,
        pad,
      };
    })
    .filter(({ a, b }) => a >= x && a <= x + w && b >= y && b <= y + h);
  const distance = (a, b) => Math.hypot(a.a - b.a, a.b - b.b);
  for (const p of points) {
    const nearest = Math.min(
      ...points.filter((q) => q !== p).map((q) => distance(p, q)),
      12,
    );
    p.hit = Math.max(0.8, Math.min(5, nearest / 2 - 0.45));
    p.density = points.filter((q) => q !== p && distance(p, q) < 55).length;
  }
  const placed = [];
  const overlaps = (a, b, margin = 1.2) =>
    a.left < b.left + b.width + margin &&
    a.left + a.width + margin > b.left &&
    a.top < b.top + b.height + margin &&
    a.top + a.height + margin > b.top;
  const safe = (p, r) =>
    r.left >= x + 1 &&
    r.top >= y + 1 &&
    r.left + r.width <= x + w - 1 &&
    r.top + r.height <= y + h - 1 &&
    !placed.some((q) => overlaps(r, q)) &&
    !points.some((q) => {
      const rx = Math.max(r.left, Math.min(q.a, r.left + r.width));
      const ry = Math.max(r.top, Math.min(q.b, r.top + r.height));
      return Math.hypot(rx - q.a, ry - q.b) < q.hit + 0.8;
    });
  // Dense places are booked first, reserving every projected dot. Each
  // inscription owns one disjoint rectangle, never an overlapping circle.
  for (const p of [...points].sort(
    (a, b) =>
      b.density - a.density || b.width - a.width || a.a - b.a || a.b - b.b,
  )) {
    const candidates = [];
    const push = (left, top) => {
      const r = { left, top, width: p.width, height: p.height };
      if (safe(p, r)) candidates.push(r);
    };
    for (let rad = 7; rad <= Math.max(w, h); rad += 4) {
      for (let step = 0; step < 16; step++) {
        const theta = (step * Math.PI) / 8;
        const dx = Math.cos(theta),
          dy = Math.sin(theta);
        const cx = p.a + dx * (rad + (p.width / 2) * Math.abs(dx));
        const cy = p.b + dy * (rad + (p.height / 2) * Math.abs(dy));
        push(cx - p.width / 2, cy - p.height / 2);
      }
      if (candidates.length) break;
    }
    // Complete scan is deterministic, including narrow viewport edges.
    if (!candidates.length) {
      for (let yy = y + 1; yy + p.height <= y + h - 1; yy += 2) {
        for (let xx = x + 1; xx + p.width <= x + w - 1; xx += 2) push(xx, yy);
      }
    }
    candidates.sort((r, t) => {
      const cost = (v) =>
        Math.hypot(v.left + v.width / 2 - p.a, v.top + v.height / 2 - p.b);
      return cost(r) - cost(t);
    });
    // The historical atlas has ample free area at the fixed overview.
    // Never cover a neighbouring control if a future data set is denser.
    const label = candidates[0];
    if (label) {
      Object.assign(p, label);
      placed.push(p);
    }
  }
  // English labels vary substantially in width. In an exceptionally dense
  // overview, retry the whole layout with a slightly smaller inscription,
  // rather than making any place disappear or overlap its neighbours.
  if (points.some((p) => p.left === undefined) && fontScale > 0.68)
    return mapLabelLayout(s, places, view, fontScale * 0.88);
  return points;
}
function atlas(s) {
  const d = s.data.map;
  s.mapLayers ??= new Set(d.layers.map((x) => x.id));
  s.mapPlace ??= d.places[0]?.id;
  panel(
    s,
    "ex-map",
    '<div class="pa-map-tools"><div class="pa-filter">' +
      d.layers
        .map(
          (l) =>
            `<button data-pa-action="map-layer" data-id="${esc(l.id)}" aria-pressed="${s.mapLayers.has(l.id)}"><i class="pa-map-key" data-kind="${esc(l.id)}" aria-hidden="true"></i>${e(s, l.name)}</button>`,
        )
        .join("") +
      `</div></div>
      <div class="pa-map-layout"><div class="pa-map-frame">
      <div class="pa-map-ribbon"><span>${txt(s, "写意舆图", "Ink-wash atlas")}</span><span>${txt(s, "点地名，访旧迹", "Select a name to explore")}</span></div>
      <svg viewBox="0 0 704 584" role="group" aria-label="${txt(s, "山河舆图：点击地名查看历史", "Song atlas: select a place to explore")}" id="pa-map-svg"></svg>
      <div class="pa-map-legend"><span><i class="pa-map-key current"></i>${txt(s, "当前地点", "Selected")}</span>${d.layers.map((l) => `<span><i class="pa-map-key" data-kind="${esc(l.id)}"></i>${e(s, l.name)}</span>`).join("")}<span><i class="pa-map-key line"></i>${txt(s, "关联地点", "Linked places")}</span></div>
      <p class="pa-map-caption">${txt(s, "点击地名签或圆点，也可从名录直接寻访。", "Select an inscription or dot, or find a place in the directory.")}</p>
      <details class="pa-map-source"><summary>${txt(s, "舆图说明与来源", "About this atlas & sources")}</summary><p>${txt(s, "写意底图参考现代地理，地名锚点按现代经纬度定位，非历史疆界；朱线仅串联相关地点。", "The artistic background uses modern geography as a reference, with modern coordinates for place anchors, not historical borders. Red lines link related places.")} <a href="./assets/song-atlas-sources.md" target="_blank" rel="noopener noreferrer">${txt(s, "底图资料及绘制方法", "Background sources and method")}</a></p></details></div>
      <div class="pa-map-info"><label class="pa-map-selector">${txt(s, "选择地点 · 共", "Choose a place · ")} ${d.places.length} ${txt(s, "处", "places")}<select id="pa-map-place">` +
      d.places
        .map((p) => `<option value="${esc(p.id)}">${e(s, p.name)}</option>`)
        .join("") +
      '</select></label><article class="pa-detail" id="pa-map-detail" aria-live="polite"></article></div></div>',
  );
  paintMap(s);
}
function paintMap(s) {
  const d = s.data.map,
    places = d.places,
    p = places.find((x) => x.id === s.mapPlace) ?? places[0],
    shown = places.filter(
      (x) => (x.layers || []).some((l) => s.mapLayers.has(l)) || x.id === p.id,
    ),
    sv = $(s, "#pa-map-svg");
  s.mapPlace = p.id;
  $(s, "#pa-map-place").value = p.id;
  // One fixed atlas. Layout all inscriptions once; layer changes and
  // selections toggle existing targets instead of reprojecting the artwork.
  if (!sv.querySelector(".pa-map-node")) {
    const vx = 0,
      vy = 0,
      w = MAP_W,
      h = MAP_H;
    sv.setAttribute("viewBox", [vx, vy, w, h].join(" "));
    const geographicLabels = [
      ["黄海", "Yellow Sea", 124.1, 35.7],
      ["东海", "East China Sea", 124, 27.7],
      ["南海", "South China Sea", 116.6, 22.5],
    ]
      .map(([zh, en, lon, lat]) => {
        const [x, y] = projection(lon, lat);
        return `<text class="pa-map-water-label" x="${x}" y="${y}" text-anchor="middle">${txt(s, zh, en)}</text>`;
      })
      .join("");
    let routes = "";
    for (const route of d.routes || [
      { layer: "shen", places: d.route || [] },
    ]) {
      const pts = (route.places || route.ids || route.route || [])
        .map((id) => places.find((x) => x.id === id))
        .filter(Boolean)
        .map((x) => projection(x.lon, x.lat).join(","))
        .join(" ");
      if (pts)
        routes += `<polyline class="pa-map-route" data-layer="${esc(route.layer || "shen")}" points="${pts}"/>`;
    }
    const points = mapLabelLayout(s, places, { x: vx, y: vy, w, h });
    const nodes = points
      .map((q) => {
        const x = q.place,
          selected = x.id === p.id,
          group =
            MAP_GROUPS.find(
              (k) => x.layers.includes(k) && s.mapLayers.has(k),
            ) || "essays",
          radius = Math.max(1.3, Math.min(3.2, q.hit));
        let label = "";
        if (q.left !== undefined) {
          const lx = q.left - q.a,
            ly = q.top - q.b;
          const endX = Math.max(lx, Math.min(0, lx + q.width));
          const endY = Math.max(ly, Math.min(0, ly + q.height));
          label = `<line class="pa-map-leader" x1="0" y1="0" x2="${endX}" y2="${endY}"/><rect class="pa-map-label" x="${lx}" y="${ly}" width="${q.width}" height="${q.height}" rx="2"/><text class="pa-map-label-text" x="${lx + q.pad}" y="${ly + q.height / 2}" dominant-baseline="central" style="font-size:${q.font}px" textLength="${q.textWidth}" lengthAdjust="spacingAndGlyphs">${esc(q.title)}</text>`;
        }
        return `<g class="pa-map-node ${selected ? "selected" : ""}" data-kind="${group}" tabindex="0" role="button" aria-label="${e(s, x.name)}" aria-pressed="${selected}" data-pa-action="map-select" data-id="${esc(x.id)}" transform="translate(${q.a} ${q.b})"><title>${e(s, x.name)}</title><circle class="pa-map-hit" r="${q.hit}"/><circle class="pa-map-dot" r="${radius}"/>${label}</g>`;
      })
      .join("");
    sv.innerHTML =
      `<image href="./assets/song-atlas-ink.webp" width="${MAP_W}" height="${MAP_H}" preserveAspectRatio="none" aria-hidden="true"/>
    <g aria-hidden="true">${geographicLabels}</g>
    <g class="pa-map-compass" aria-hidden="true" transform="translate(32 36)"><path d="M0 -20 L7 6 L0 1 L-7 6 Z"/><text x="0" y="-23" text-anchor="middle">${txt(s, "北", "N")}</text></g>` +
      routes +
      nodes;
  }
  const shownIds = new Set(shown.map((x) => x.id));
  sv.querySelectorAll(".pa-map-node").forEach((node) => {
    const place = places.find((x) => x.id === node.dataset.id);
    const selected = place.id === p.id;
    node.classList.toggle("selected", selected);
    node.setAttribute("aria-pressed", String(selected));
    node.dataset.kind =
      MAP_GROUPS.find((k) => place.layers.includes(k) && s.mapLayers.has(k)) ||
      "essays";
    node.style.display = shownIds.has(place.id) ? "" : "none";
    node.setAttribute("tabindex", shownIds.has(place.id) ? "0" : "-1");
  });
  sv.querySelectorAll(".pa-map-route").forEach((route) => {
    route.style.display = s.mapLayers.has(route.dataset.layer) ? "" : "none";
  });
  $(s, "#pa-map-detail").dataset.id = p.id;
  $(s, "#pa-map-detail").innerHTML =
    `<p class="ex-overline">${e(s, p.period)}</p><h3>${e(s, p.name)}</h3><p class="pa-main-text">${e(s, p.description)}</p>` +
    entryLinks(s, p.entries) +
    sourceLink(s, d, p.source);
  s.root
    .querySelectorAll('[data-pa-action="map-layer"]')
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(s.mapLayers.has(b.dataset.id))),
    );
}

function people(s) {
  const d = s.data.people,
    items = d.people;
  if (items.some((p) => p.id === s.initialPerson)) s.person = s.initialPerson;
  s.person ??= items.find((p) => p.id === "shen")?.id ?? items[0]?.id;
  s.graphDepth ??= "1";
  if (!s.network?.model) {
    const model = createForceNetwork(items, d.relations || [], () =>
      updateGraphGeometry(s),
    );
    s.network = {
      model,
      coords: model.coords,
      width: model.width,
      height: model.height,
      view: camera(1, 0, 0, model.width, model.height),
      generation: 0,
    };
  }
  if (s.returnGraph) {
    const saved = s.returnGraph;
    if (Array.isArray(saved.coords))
      s.network.model.restore?.(new Map(saved.coords));
    const { scale, x, y } = saved.view || {};
    if ([scale, x, y].every(Number.isFinite))
      s.network.view = camera(scale, x, y, s.network.width, s.network.height);
    delete s.returnGraph;
  }
  const depths = [
    ["1", "直接关系", "Direct connections"],
    ["2", "二阶关联", "Two levels"],
    ["3", "三阶关联", "Three levels"],
    ["all", "全部关联", "All connected"],
  ];
  panel(
    s,
    "ex-constellation",
    `<div class="pa-person-controls"><label>${txt(s, "查找人物", "Find a person")}<input id="pa-person-search" type="search" placeholder="${txt(s, "姓名、身份或编号…", "Name, role or ID…")}" value="${esc(s.personQuery || "")}"></label><label>${txt(s, "选择人物并定位", "Choose and locate a person")}<select id="pa-person-select"></select></label></div>
      <div id="pa-person-results" class="pa-person-results" aria-label="${txt(s, "人物检索结果", "Person search results")}" hidden></div>
      <div class="pa-filter pa-person-groups" aria-label="${txt(s, "人物分类筛选", "Filter person directory")}"><button data-pa-action="person-group" data-id="all">${txt(s, "全部人物", "All people")}</button>${(d.groups || []).map((g, i) => `<button data-pa-action="person-group" data-id="${esc(g.id)}"><i class="pa-group-dot" style="--node-color:${GROUP_COLORS[i % GROUP_COLORS.length]}"></i>${e(s, g.name)}</button>`).join("")}</div>
      <div class="pa-people-layout pa-force-layout"><div class="pa-graph-frame pa-force-frame">
          <div class="pa-graph-title"><div><span class="ex-overline">${txt(s, "群星 · 人物关系图", "CONSTELLATION · PEOPLE NETWORK")}</span><strong>${items.length} ${txt(s, "位人物", "people")} · ${(d.relations || []).length} ${txt(s, "条史料关系", "recorded connections")}</strong></div><output id="pa-graph-zoom-value" aria-live="off">1×</output></div>
          <div class="pa-graph-controls" role="group" aria-label="${txt(s, "关联高亮层级", "Highlight connection depth")}">${depths.map(([id, zh, en]) => `<button type="button" data-pa-action="graph-depth" data-id="${id}">${txt(s, zh, en)}</button>`).join("")}</div>
          <div class="pa-graph-camera" aria-label="${txt(s, "图谱视角", "Graph camera")}" role="group">
            <button type="button" data-pa-action="graph-zoom" data-id="out" aria-label="${txt(s, "缩小", "Zoom out")}">−</button>
            <input type="range" id="pa-graph-zoom" min="1" max="6" step="0.05" value="1" aria-label="${txt(s, "图谱缩放", "Graph zoom")}">
            <button type="button" data-pa-action="graph-zoom" data-id="in" aria-label="${txt(s, "放大", "Zoom in")}">+</button>
            <button type="button" data-pa-action="graph-focus">${txt(s, "定位选中人物", "Locate selected person")}</button>
            <button type="button" data-pa-action="graph-fit">${txt(s, "全图视角", "Fit entire graph")}</button>
            <button type="button" data-pa-action="graph-reset" title="${txt(s, "恢复所有初始坐标及1倍视角", "Restore all original coordinates and 1× view")}">${txt(s, "复位布局", "Reset layout")}</button>
          </div>
          <p class="pa-force-mobile-tip">${txt(s, "全图预览 · 点击「定位选中人物」近看姓名，双指缩放或搜索任意人物。", "Full graph preview · Locate the selected person to read names, pinch to zoom or search any person.")}</p>
          <div class="pa-graph-canvas"><svg tabindex="0" role="group" aria-label="${txt(s, "完整宋代人物关系力导向图；方向键平移，加减键缩放，Home恢复布局", "Complete force-directed Song people network; arrow keys pan, plus or minus zoom, Home restores layout")}" id="pa-people-graph"></svg><div id="pa-edge-tooltip" class="pa-edge-tooltip" role="tooltip" hidden></div></div>
          <div class="pa-graph-summary" id="pa-graph-summary" role="status"></div>${s.chronicleIndex?.length ? `<p class="pa-chronicle-legend"><i aria-hidden="true"></i>${txt(s,"朱砂细环 · 已刊人物别传","Cinnabar ring · Published portrait")}</p>` : ""}
          <p class="pa-caption">${txt(s, "点选人物，再悬停高亮连线查看关系（触屏点按）。可拖动人物和图谱，用上方按钮定位、缩放或复位。", "Select a person, then hover over a highlighted connection (tap on touchscreens) to read its relationship. Drag people or the graph, and use the controls above to locate, zoom or reset.")}</p>
        </div><aside class="pa-detail pa-force-detail" id="pa-person-detail"></aside></div><div class="pa-timeline" id="pa-timeline"></div>`,
  );
  renderForceGraph(s);
  paintPeople(s);
  if (s.initialPerson === s.person) graphFocus(s);
  timeline(s);
  s.graphCleanup?.();
  const stopNetwork = wireNetwork(
    $(s, "#pa-people-graph"),
    s.network,
    () => paintGraphCamera(s),
    () => {},
    () => resetGraph(s),
  );
  const stopEdges = wireGraphEdges(s);
  s.graphCleanup = () => {
    stopEdges();
    stopNetwork();
  };
}
function paintGraphCamera(s) {
  const { scale, x, y } = s.network.view,
    content = $(s, "#pa-graph-content");
  if (!content) return;
  s.hideGraphEdge?.();
  content.setAttribute("transform", `translate(${x} ${y}) scale(${scale})`);
  $(s, "#pa-graph-zoom").value = scale;
  $(s, "#pa-graph-zoom-value").textContent =
    scale.toFixed(2).replace(/\.?0+$/, "") + "×";
}
function zoomGraph(s, scale) {
  const { width, height, view } = s.network;
  s.network.view = zoomAt(view, scale, width / 2, height / 2, width, height);
  paintGraphCamera(s);
}
function fitGraph(s) {
  const { width, height } = s.network;
  s.network.view = camera(1, 0, 0, width, height);
  paintGraphCamera(s);
}
function updateGraphGeometry(s) {
  const svg = $(s, "#pa-people-graph");
  if (!svg) return;
  for (const node of svg.querySelectorAll(".pa-person-node")) {
    const pos = s.network.coords.get(node.dataset.id);
    if (pos) node.setAttribute("transform", `translate(${pos[0]} ${pos[1]})`);
  }
  for (const line of svg.querySelectorAll(".pa-graph-edges line")) {
    const a = s.network.coords.get(line.dataset.from),
      b = s.network.coords.get(line.dataset.to);
    if (!a || !b) continue;
    line.setAttribute("x1", a[0]);
    line.setAttribute("y1", a[1]);
    line.setAttribute("x2", b[0]);
    line.setAttribute("y2", b[1]);
    line.nextElementSibling?.setAttribute(
      "d",
      `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`,
    );
  }
  s.hideGraphEdge?.();
}
function resetGraph(s) {
  s.network.model.reset();
  s.network.generation++;
  fitGraph(s);
}
function graphFocus(s) {
  const { width, height, coords } = s.network,
    compact = matchMedia("(max-width:620px)").matches;
  s.network.view = focusCamera(
    coords,
    s.person,
    compact ? 5 : 2.1,
    width,
    height,
  );
  paintGraphCamera(s);
}
function selectGraphPerson(s, id, locate = false) {
  if (!s.data.people.people.some((person) => person.id === id)) return;
  // Selection never reconstructs the layout, restarts the simulation or moves the camera.
  s.network.model.stopMotion();
  s.hideGraphEdge?.();
  s.person = id;
  paintPeople(s);
  if (locate) graphFocus(s);
}
function renderForceGraph(s) {
  const d = s.data.people,
    { width, height, coords, model } = s.network,
    svg = $(s, "#pa-people-graph");
  const groupIndex = new Map((d.groups || []).map((g, i) => [g.id, i]));
  const color = (x) =>
    GROUP_COLORS[(groupIndex.get(x.group) ?? 0) % GROUP_COLORS.length];
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.style.aspectRatio = `${width} / ${height}`;
  svg.dataset.mode = "force";
  svg.dataset.visible = String(d.people.length);
  const peopleById = new Map(d.people.map((person) => [person.id, person]));
  const lines = (d.relations || [])
    .map((r, i) => {
      const a = coords.get(r.from),
        b = coords.get(r.to);
      if (!a || !b) return "";
      const from = peopleById.get(r.from),
        to = peopleById.get(r.to),
        source = d.sources?.find((item) => item.id === r.source);
      return `<g class="pa-edge"><line aria-hidden="true" class="muted" data-from="${esc(r.from)}" data-to="${esc(r.to)}" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/><path class="pa-edge-hit" data-edge="${i}" d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" role="button" tabindex="-1" aria-hidden="true" aria-label="${e(s, from.name)} · ${e(s, to.name)} · ${e(s, r.kind)} · ${e(s, source?.title)}" aria-expanded="false"/></g>`;
    })
    .join("");
  svg.innerHTML = `<defs><pattern id="pa-graph-grid" width="70" height="70" patternUnits="userSpaceOnUse"><path d="M70 0H0V70" fill="none" stroke="var(--border-hairline)" stroke-width=".7"/></pattern><radialGradient id="pa-graph-paper"><stop stop-color="var(--bg-canvas)"/><stop offset="1" stop-color="var(--bg-subtle)"/></radialGradient></defs><rect width="${width}" height="${height}" fill="url(#pa-graph-paper)"/><rect width="${width}" height="${height}" fill="url(#pa-graph-grid)"/><g id="pa-graph-content" class="pa-graph-content"><g class="pa-graph-edges">${lines}</g><g class="pa-force-nodes">${d.people
    .map((x) => {
      const [a, b] = coords.get(x.id),
        metric = model.metrics.get(x.id),
        r = metric.radius,
        displayWidth = labelWidth(loc(s, x.name)),
        featured = figureChronicles(s, x.id).length > 0;
      return `<g class="pa-person-node pa-force-node${featured ? " pa-chronicle-featured" : ""}" data-id="${esc(x.id)}" data-pa-action="person-select" transform="translate(${a} ${b})" tabindex="-1" role="button" aria-pressed="false" aria-label="${e(s, x.name)} · ${e(s, x.role)}${featured ? txt(s, " · 已刊人物别传", " · Published portrait") : ""}" style="--node-color:${color(x)}"><circle class="pa-node-halo" r="${r + 4}"/><circle class="pa-node-core" r="${r}"/>${featured ? `<circle class="pa-chronicle-ring" aria-hidden="true" r="${r + 3}"/>` : ""}<rect class="pa-label-hit" x="${-displayWidth / 2 - 3}" y="6" width="${displayWidth + 6}" height="34" rx="3"/><text class="pa-node-name" x="0" y="${metric.labelY}" text-anchor="middle" textLength="${displayWidth}" lengthAdjust="spacingAndGlyphs">${e(s, x.name)}</text><title>${e(s, x.name)} · ${e(s, x.role)}</title></g>`;
    })
    .join("")}</g></g>`;
  // Label hit boxes follow the actual rendered glyph bounds, not invisible
  // oversized circles. The dot and name are children of the same ID.
  const measure = () => {
    for (const node of svg.querySelectorAll(".pa-force-node")) {
      const text = node.querySelector(".pa-node-name"),
        hit = node.querySelector(".pa-label-hit");
      if (!text || !hit) continue;
      const b = text.getBBox(),
        target = Number(text.getAttribute("textLength"));
      const left = Math.min(-target / 2 - 3, b.x - 2),
        right = Math.max(target / 2 + 3, b.x + b.width + 2);
      const top = Math.min(6, b.y - 2),
        bottom = Math.max(40, b.y + b.height + 2);
      hit.setAttribute("x", left);
      hit.setAttribute("y", top);
      hit.setAttribute("width", right - left);
      hit.setAttribute("height", bottom - top);
    }
  };
  measure();
  document.fonts?.ready?.then(() => {
    if (svg.isConnected) measure();
  });
  paintGraphCamera(s);
}
// The visible line and its wider transparent hit path share the same edge.
// Keep the tooltip transient on mouseout and support a persistent tap on touch.
function wireGraphEdges(s) {
  const svg = $(s, "#pa-people-graph"),
    tip = $(s, "#pa-edge-tooltip"),
    canvas = tip.parentElement,
    d = s.data.people,
    people = new Map(d.people.map((person) => [person.id, person])),
    targets = () => [
      ...svg.querySelectorAll(".pa-edge.is-interactive .pa-edge-hit"),
    ];
  let active = null,
    mode = "",
    tap = null,
    touchClick = null;
  const contacts = new Set();
  const hide = () => {
    active?.parentElement.classList.remove("pa-edge-active");
    active?.setAttribute("aria-expanded", "false");
    active?.removeAttribute("aria-describedby");
    active = null;
    mode = "";
    tip.hidden = true;
  };
  s.hideGraphEdge = hide;
  const show = (target, kind, x, y) => {
    const relation = d.relations[Number(target.dataset.edge)];
    if (!relation || !target.parentElement.classList.contains("is-interactive"))
      return;
    const changed = active !== target || mode !== kind;
    if (active !== target) hide();
    active = target;
    mode = kind;
    const from = people.get(relation.from),
      to = people.get(relation.to),
      source = d.sources?.find((item) => item.id === relation.source);
    target.parentElement.classList.add("pa-edge-active");
    target.setAttribute("aria-expanded", "true");
    target.setAttribute("aria-describedby", tip.id);
    // Use a source-matched account that actually mentions the other
    // participant when one is already recorded; do not invent a narrative.
    const context =
      loc(s, relation.description) ||
      [
        [to, from],
        [from, to],
      ]
        .filter(
          ([person, other]) =>
            person.source === relation.source &&
            loc(s, person.description).includes(loc(s, other.name)),
        )
        .map(([person]) => loc(s, person.description))[0] ||
      "";
    if (changed)
      tip.innerHTML = `<p class="pa-edge-kicker">${txt(s, "史料关系", "Recorded relationship")}</p><strong>${e(s, from.name)} <span aria-hidden="true">·</span> ${e(s, to.name)}</strong><p class="pa-edge-kind">${e(s, relation.kind)}</p>${context ? `<p class="pa-edge-context">${esc(context)}</p>` : ""}<p class="pa-edge-source">${txt(s, "来源：", "Source: ")}${e(s, source?.title)}</p>`;
    const box = canvas.getBoundingClientRect();
    if (x == null || y == null) {
      const hit = target.getBoundingClientRect();
      x = hit.left + hit.width / 2;
      y = hit.top + hit.height / 2;
    }
    tip.hidden = false;
    const left = Math.max(
      4,
      Math.min(box.width - tip.offsetWidth - 4, x - box.left + 14),
    );
    // Place above when there is room; otherwise below or at the top edge.
    const top = Math.max(
      4,
      Math.min(
        box.height - tip.offsetHeight - 4,
        y - box.top >= tip.offsetHeight + 12
          ? y - box.top - tip.offsetHeight - 12
          : y - box.top + 14,
      ),
    );
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  };
  const edgeSelector = ".pa-edge.is-interactive .pa-edge-hit";
  const edge = (ev) => ev.target.closest(edgeSelector);
  const touchLike = (ev) =>
    ev.pointerType === "touch" || ev.pointerType === "pen";
  // Browsers may snap a touch's event target and subsequent compatibility
  // click to a nearby node (even when its original coordinates hit an edge).
  // Use the original coordinates so a highlighted line can be tapped exactly.
  const atPoint = (ev) => document.elementFromPoint(ev.clientX, ev.clientY);
  const hover = (ev) => {
    if (touchLike(ev) || ev.buttons || svg.classList.contains("is-dragging"))
      return;
    const target = edge(ev);
    if (target) show(target, "hover", ev.clientX, ev.clientY);
    else if (mode === "hover") hide();
  };
  const leave = (ev) => {
    if (mode === "hover" && edge(ev) === active) hide();
  };
  const down = (ev) => {
    if (!touchLike(ev)) {
      touchClick = null;
      hide();
      return;
    }
    contacts.add(ev.pointerId);
    const hit = atPoint(ev);
    const target = hit?.closest(edgeSelector);
    const person = hit?.closest(".pa-person-node");
    // Handle real edge and node taps on pointerup. Blank touches close the
    // tooltip without letting a later snapped compatibility click select a node.
    touchClick = { consumed: !!(target || person) };
    tap =
      ev.isPrimary && contacts.size === 1 && (target || person)
        ? { target, person, id: ev.pointerId, x: ev.clientX, y: ev.clientY }
        : null;
    if (contacts.size > 1 || mode !== "tap" || !target) hide();
  };
  const tapMove = (ev) => {
    if (
      tap?.id === ev.pointerId &&
      Math.hypot(ev.clientX - tap.x, ev.clientY - tap.y) >= 5
    ) {
      tap = null;
      hide();
    }
  };
  const up = (ev) => {
    if (!touchLike(ev)) return;
    contacts.delete(ev.pointerId);
    if (tap?.id !== ev.pointerId) return;
    const { target, person, x, y } = tap;
    tap = null;
    if (contacts.size || Math.hypot(ev.clientX - x, ev.clientY - y) >= 5)
      return;
    const hit = atPoint(ev);
    // Node selection also uses the actual geometry rather than the browser's
    // adjusted click, without introducing a second selection path or relayout.
    if (person) {
      if (hit?.closest(".pa-person-node") === person)
        selectGraphPerson(s, person.dataset.id);
      return;
    }
    if (hit?.closest(edgeSelector) !== target) return;
    // Commit the tap on the real pointerup, not the sometimes-retargeted
    // compatibility click. The same line toggles, a different one replaces it.
    if (active === target && mode === "tap") hide();
    else show(target, "tap", ev.clientX, ev.clientY);
  };
  const cancelTap = (ev) => {
    contacts.delete(ev.pointerId);
    if (tap?.id === ev.pointerId) tap = null;
    hide();
  };
  const clearTouchClick = () => {
    touchClick = null;
  };
  const consumeTouchClick = (ev) => {
    if (!touchClick) return;
    const { consumed } = touchClick;
    touchClick = null;
    if (consumed || edge(ev) || ev.target.closest(".pa-person-node")) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  };
  const click = (ev) => {
    if (ev.defaultPrevented) return hide();
    const target = edge(ev);
    if (!target) hide();
    else show(target, "hover", ev.clientX, ev.clientY);
  };
  const focus = (ev) => {
    const target = edge(ev);
    if (!target) return;
    targets().forEach((item) =>
      item.setAttribute("tabindex", item === target ? "0" : "-1"),
    );
    if (!touchClick && target.matches(":focus-visible"))
      show(target, "keyboard");
  };
  const blur = () => {
    if (mode === "keyboard") hide();
  };
  const key = (ev) => {
    if (ev.key === "Escape") {
      hide();
      return;
    }
    const target = edge(ev);
    if (!target) return;
    if (["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"].includes(ev.key)) {
      ev.preventDefault();
      ev.stopPropagation();
      const direction = ["ArrowLeft", "ArrowUp"].includes(ev.key) ? -1 : 1;
      const eligible = targets();
      eligible[
        (eligible.indexOf(target) + direction + eligible.length) %
          eligible.length
      ]?.focus({ preventScroll: true });
    } else if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      ev.stopPropagation();
      if (active === target) hide();
      else show(target, "keyboard");
    }
  };
  const outside = (ev) => {
    if (!svg.contains(ev.target)) hide();
  };
  const dragHide = () => {
    if (svg.classList.contains("is-dragging")) hide();
  };
  const listeners = [
    ["pointermove", hover],
    ["pointermove", tapMove],
    ["pointermove", dragHide],
    ["pointerout", leave],
    [
      "pointerleave",
      () => {
        if (mode === "hover") hide();
      },
    ],
    ["pointerdown", down],
    ["pointerup", up],
    ["pointercancel", cancelTap],
    ["click", click],
    ["focusin", focus],
    ["focusout", blur],
  ];
  listeners.forEach(([type, fn]) => svg.addEventListener(type, fn));
  svg.addEventListener("click", consumeTouchClick, true);
  svg.addEventListener("keydown", key, true);
  document.addEventListener("pointerdown", outside, true);
  document.addEventListener("keydown", clearTouchClick, true);
  return () => {
    hide();
    listeners.forEach(([type, fn]) => svg.removeEventListener(type, fn));
    svg.removeEventListener("click", consumeTouchClick, true);
    svg.removeEventListener("keydown", key, true);
    document.removeEventListener("pointerdown", outside, true);
    document.removeEventListener("keydown", clearTouchClick, true);
    if (s.hideGraphEdge === hide) s.hideGraphEdge = null;
  };
}
function paintPeople(s) {
  const d = s.data.people,
    items = d.people,
    relations = d.relations || [];
  const p = items.find((x) => x.id === s.person) ?? items[0],
    query = (s.personQuery || "").trim().toLowerCase(),
    group = s.personGroup || "all";
  const matches = items.filter(
    (x) =>
      (group === "all" || x.group === group) &&
      [x.id, x.name?.zh, x.name?.en, x.role?.zh, x.role?.en].some((v) =>
        String(v || "")
          .toLowerCase()
          .includes(query),
      ),
  );
  const matchIds = new Set(matches.map((x) => x.id));
  s.person = p.id;
  s.personMatches = matches;
  const filter = $(s, "#pa-person-search");
  if (filter.value !== (s.personQuery || ""))
    filter.value = s.personQuery || "";
  s.root
    .querySelectorAll('[data-pa-action="person-group"]')
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.id === group)),
    );
  s.root
    .querySelectorAll('[data-pa-action="graph-depth"]')
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.id === s.graphDepth)),
    );
  const select = $(s, "#pa-person-select");
  select.innerHTML =
    (matchIds.has(p.id)
      ? ""
      : `<optgroup label="${txt(s, "当前人物", "Current person")}"><option value="${esc(p.id)}">${e(s, p.name)}</option></optgroup>`) +
    `<optgroup label="${txt(s, "检索目录", "Directory")}">${matches.map((x) => `<option value="${esc(x.id)}">${e(s, x.name)}</option>`).join("")}</optgroup>`;
  select.value = p.id;
  const results = $(s, "#pa-person-results");
  results.hidden = !query;
  results.innerHTML = query
    ? `<strong>${txt(s, `找到 ${matches.length} 位人物`, `${matches.length} people found`)}</strong>${matches
        .slice(0, 8)
        .map(
          (x) =>
            `<button type="button" data-pa-action="person-locate" data-id="${esc(x.id)}">${e(s, x.name)}<small>${e(s, x.role)}</small></button>`,
        )
        .join(
          "",
        )}${matches.length > 8 ? `<span>${txt(s, "完整结果见人物下拉目录。", "All matches are in the person selector.")}</span>` : ""}`
    : "";
  const depths = relationshipDepths(items, relations, p.id),
    limit = s.graphDepth === "all" ? Infinity : Number(s.graphDepth);
  const lit = (id) => depths.has(id) && depths.get(id) <= limit;
  const svg = $(s, "#pa-people-graph");
  for (const node of svg.querySelectorAll(".pa-person-node")) {
    const id = node.dataset.id,
      active = id === p.id,
      depth = depths.get(id),
      linked = depth === 1,
      matched = (!!query || group !== "all") && matchIds.has(id);
    node.dataset.depth = String(depth ?? "none");
    node.setAttribute("aria-pressed", String(active));
    node.setAttribute("tabindex", active ? "0" : "-1");
    node.classList.toggle("selected", active);
    node.classList.toggle("linked", linked && !active);
    node.classList.toggle("lit", !active && !linked && lit(id));
    node.classList.toggle("dim", !lit(id));
    node.classList.toggle("matched", matched && !active);
  }
  s.hideGraphEdge?.();
  const interactiveEdges = [];
  let tabTarget = null;
  for (const line of svg.querySelectorAll(".pa-graph-edges line")) {
    const from = line.dataset.from,
      to = line.dataset.to,
      direct = from === p.id || to === p.id,
      on = lit(from) && lit(to);
    line.classList.toggle("selected", direct);
    line.classList.toggle("lit", on && !direct);
    line.classList.toggle("muted", !on);
    const hit = line.nextElementSibling;
    line.parentElement.classList.toggle("is-interactive", on);
    if (on) {
      interactiveEdges.push(hit);
      if (hit.getAttribute("tabindex") === "0") tabTarget = hit;
      hit.removeAttribute("aria-hidden");
    } else {
      hit.setAttribute("aria-hidden", "true");
    }
    hit.setAttribute("tabindex", "-1");
  }
  // Keyboard navigation follows exactly the same highlighted relationships
  // as pointer hit-testing, and preserves the current roving tab stop if valid.
  (tabTarget ?? interactiveEdges[0])?.setAttribute("tabindex", "0");
  if (
    svg.contains(document.activeElement) &&
    document.activeElement?.matches('.pa-edge-hit[aria-hidden="true"]')
  ) {
    svg.focus({ preventScroll: true });
  }
  const direct = [...depths.values()].filter((x) => x === 1).length,
    count = [...depths.values()].filter((x) => x > 0 && x <= limit).length;
  $(s, "#pa-graph-summary").innerHTML =
    `<strong>${e(s, p.name)}</strong><span>${txt(s, `高亮 ${count} 位 · 直接关联 ${direct} 位 · 全图 ${items.length} 位`, `${count} highlighted · ${direct} direct · ${items.length} in graph`)}</span><span>${txt(s, `目录 ${matches.length}/${items.length}`, `${matches.length}/${items.length} directory matches`)}</span>`;
  $(s, "#pa-person-detail").innerHTML =
    `<p class="ex-overline">${e(s, p.role)}</p><h3>${e(s, p.name)}</h3><p class="pa-coordinate">${[p.born, p.died].filter((x) => x != null).join(" – ")}</p>${chronicleCards(s, figureChronicles(s, p.id), true)}<p class="pa-main-text">${e(s, p.description)}</p><button type="button" class="pa-person-locate-button" data-pa-action="graph-focus">${txt(s, "在全图中定位", "Locate in graph")}</button>${entryLinks(s, p.entries, { showAll: true })}${sourceLink(s, d, p.source)}`;
}
function timeline(s) {
  const d = s.data.timeline,
    events = d.events || [],
    tracks = d.tracks || [],
    start = d.start || 960,
    end = d.end || 1279;
  s.event ??= events[0]?.id;
  s.timelinePeriod ??= "all";
  const periods = [
    ["all", start, end],
    ["early", start, 1022],
    ["middle", 1023, 1085],
    ["late", 1086, 1127],
    ["southern", 1128, end],
  ];
  const years = [...new Set(events.map((x) => x.year))].sort((a, b) => a - b);
  const row = (year) => {
    const cards = (track, position) => {
      const values = events.filter(
        (x) => x.year === year && x.track === track.id,
      );
      return `<div class="pa-timeline-track-cell pa-track-${position}" ${values.length ? "" : 'data-empty="true"'}>${values.map((x) => `<button type="button" class="pa-timeline-event" data-pa-action="timeline-select" data-id="${esc(x.id)}" data-year="${year}" data-track="${esc(track.id)}" aria-controls="pa-timeline-detail" aria-pressed="false"><span class="pa-event-track">${e(s, track.name)}</span><b>${e(s, x.title)}</b><span class="pa-event-arrow" aria-hidden="true">›</span></button>`).join("")}</div>`;
    };
    return `<div class="pa-timeline-row" data-year="${year}"><div class="pa-timeline-year-mark"><span>${year}</span></div>${cards(tracks[0], "song")}${cards(tracks[1], "world")}</div>`;
  };
  $(s, "#pa-timeline").innerHTML =
    `<div class="ex-section-heading"><span class="ex-overline">${txt(s, "960—1279 · 双轨编年", "960–1279 · TWO HISTORICAL TRACKS")}</span><h3>${txt(s, "时代坐标", "Song and world chronology")}</h3><p>${txt(s, "沿着同一条时间线，看大宋与世界的历史。选择任一史事，即可查阅详情与出处。", "Follow Song China and the world along the same timeline. Select an event to read its story and source.")}</p></div>
    <div class="pa-timeline-controls">
      <label>${txt(s, "选择分期", "Period")}<select id="pa-timeline-period">${periods.map(([key, a, b]) => `<option value="${key}" data-start="${a}" data-end="${b}">${key === "all" ? txt(s, "全部年代", "All years") : a + "–" + b}</option>`).join("")}</select></label>
      <div class="pa-timeline-range"><label for="pa-timeline-year">${txt(s, "定位年代", "Locate a year")}</label><output for="pa-timeline-year" id="pa-timeline-year-value"></output><input id="pa-timeline-year" type="range" min="${start}" max="${end}" step="1" value="${events.find((x) => x.id === s.event)?.year || start}"><div class="pa-timeline-ticks" aria-hidden="true"><span>${start}</span><span>1088</span><span>${end}</span></div></div>
      <button type="button" data-pa-action="timeline-jump">${txt(s, "定位选中史事", "Find selected event")}</button>
    </div>
    <div class="pa-timeline-meta"><p class="pa-timeline-count" id="pa-timeline-count" role="status"></p><span id="pa-timeline-match"></span></div>
    <div class="pa-timeline-workspace"><div class="pa-timeline-sheet">
      <div class="pa-timeline-head"><span class="pa-timeline-head-year">${txt(s, "年份", "Year")}</span><span class="pa-track-song">${e(s, tracks[0].name)}</span><span class="pa-track-world">${e(s, tracks[1].name)}</span></div>
      <div id="pa-timeline-rows" tabindex="0" role="region" aria-label="${txt(s, "历史事件目录，可上下滚动", "Historical event list, scroll vertically")}">${years.map(row).join("")}</div>
    </div><article class="pa-detail pa-timeline-detail" id="pa-timeline-detail" aria-labelledby="pa-timeline-detail-title"></article></div>`;
  $(s, "#pa-timeline-period").value = s.timelinePeriod;
  applyTimelinePeriod(s, s.timelinePeriod, false);
  const intent = s.initialTimeline;
  if (intent) {
    const year = Number(typeof intent === "object" ? intent.year : intent);
    const eventId = typeof intent === "object" ? (intent.eventId ?? intent.event_id ?? intent.id) : String(intent);
    const exact = events.find((x) => x.id === eventId && (!Number.isFinite(year) || x.year === year))
      || events.find((x) => x.year === year && x.track === "song")
      || events.find((x) => x.year === year);
    const nearest = Number.isFinite(year) && events.filter((x) => x.track === "song").reduce((a, b) => Math.abs(a.year-year)<=Math.abs(b.year-year)?a:b);
    if (exact || nearest) {
      paintTimeline(s, (exact || nearest).id, Number.isFinite(year) ? Math.max(start, Math.min(end,year)) : null);
      return;
    }
  }
  paintTimeline(s, s.event);
}
function applyTimelinePeriod(s, period, updateSelection = true) {
  const select = $(s, "#pa-timeline-period");
  select.value = period;
  const option = select.selectedOptions[0];
  const start = Number(option.dataset.start),
    end = Number(option.dataset.end);
  s.timelinePeriod = select.value;
  const rows = s.root.querySelectorAll(".pa-timeline-row");
  for (const row of rows)
    row.hidden =
      Number(row.dataset.year) < start || Number(row.dataset.year) > end;
  const shown = s.data.timeline.events.filter(
    (x) => x.year >= start && x.year <= end,
  );
  $(s, "#pa-timeline-count").textContent = txt(
    s,
    `展示 ${shown.length} / ${s.data.timeline.events.length} 件史事`,
    `Showing ${shown.length} of ${s.data.timeline.events.length} events`,
  );
  if (updateSelection && shown.length) {
    const selected = shown.find((x) => x.id === s.event);
    paintTimeline(
      s,
      (selected || [...shown].sort((a, b) => a.year - b.year)[0]).id,
    );
  }
}
function focusTimelineRow(s, center = false) {
  const list = $(s, "#pa-timeline-rows");
  const event = $(s, '.pa-timeline-event[aria-pressed="true"]');
  if (
    !list ||
    !event ||
    event.closest(".pa-timeline-row").hidden ||
    !list.clientHeight
  )
    return;
  const frame = list.getBoundingClientRect();
  const box = event.getBoundingClientRect();
  // Scroll only the chronology, never the entire page or the right-hand article.
  if (center)
    list.scrollTop += (box.top + box.bottom - frame.top - frame.bottom) / 2;
  else if (box.top < frame.top) list.scrollTop += box.top - frame.top - 4;
  else if (box.bottom > frame.bottom)
    list.scrollTop += box.bottom - frame.bottom + 4;
}
function revealTimelineDetail(s) {
  const sheet = $(s, ".pa-timeline-sheet"),
    detail = $(s, "#pa-timeline-detail");
  if (!sheet || !detail) return;
  // When the actual content area is too narrow for two panes, follow the
  // reader to the article. Wide layouts leave the page and selection steady.
  if (
    detail.getBoundingClientRect().top >
    sheet.getBoundingClientRect().top + 10
  ) {
    detail.scrollIntoView({ block: "start", behavior: "instant" });
    $(s, "#pa-timeline-detail-title")?.focus({ preventScroll: true });
  }
}
function paintTimeline(s, id, locateYear = null) {
  const d = s.data.timeline,
    x = d.events.find((v) => v.id === id);
  if (!x) return;
  const selected = s.root.querySelector(
    '.pa-timeline-event[data-id="' + CSS.escape(x.id) + '"]',
  );
  if (!selected) return;
  const row = selected.closest(".pa-timeline-row");
  if (row.hidden) applyTimelinePeriod(s, "all", false);
  s.event = x.id;
  const year = locateYear ?? x.year;
  const yearInput = $(s, "#pa-timeline-year");
  yearInput.value = year;
  yearInput.setAttribute("aria-valuetext", String(year));
  $(s, "#pa-timeline-year-value").textContent = year;
  $(s, "#pa-timeline-match").textContent =
    year === x.year
      ? txt(s, "选中 " + x.year + " 年", "Selected " + x.year)
      : txt(s, "最近史事 · " + x.year + " 年", "Nearest event · " + x.year);
  s.root
    .querySelectorAll(".pa-timeline-event")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.id === id)),
    );
  s.root
    .querySelectorAll(".pa-timeline-row")
    .forEach((r) => r.classList.toggle("selected", r === row));
  const detail = $(s, "#pa-timeline-detail");
  detail.dataset.id = x.id;
  detail.dataset.track = x.track;
  const period = $(s, "#pa-timeline-period").selectedOptions[0];
  const nearby = d.events
    .filter(
      (v) =>
        v.year >= Number(period.dataset.start) &&
        v.year <= Number(period.dataset.end),
    )
    .sort((a, b) => a.year - b.year);
  const index = nearby.findIndex((v) => v.id === x.id);
  const step = (v, direction) =>
    v
      ? `<button type="button" class="pa-timeline-neighbor" data-pa-action="timeline-step" data-id="${esc(v.id)}" data-direction="${direction}"><span>${direction === "prev" ? txt(s, "‹ 上一事", "‹ Previous") : txt(s, "下一事 ›", "Next ›")} · ${v.year}</span><b>${e(s, v.title)}</b></button>`
      : "";
  const navigation =
    step(nearby[index - 1], "prev") + step(nearby[index + 1], "next");
  detail.innerHTML = `<button type="button" class="pa-timeline-return" data-pa-action="timeline-return">${txt(s, "↑ 返回时间轴", "↑ Back to chronology")}</button><p class="ex-overline"><span class="pa-timeline-detail-year">${x.year}</span> · ${e(s, d.tracks.find((t) => t.id === x.track)?.name)}</p><h3 id="pa-timeline-detail-title" tabindex="-1">${e(s, x.title)}</h3><p class="pa-main-text">${e(s, x.description)}</p>${entryLinks(s, x.entries)}${sourceLink(s, d, x.source)}${chronicleCards(s, x.track === "song" ? (s.chronicleIndex || []).filter((a) => Number(a.year_anchor) === x.year || a.timeline_event_ids?.includes(x.id)) : [])}${navigation ? `<div class="pa-timeline-neighbors" aria-label="${txt(s, "前后史事", "Adjacent events")}">${navigation}</div>` : ""}`;
  focusTimelineRow(s, locateYear !== null);
}
function books(s) {
  const d = s.data.books;
  panel(
    s,
    "ex-books",
    '<div class="pa-books-grid">' +
      d.books
        .map(
          (b, i) =>
            '<article class="pa-book"><div class="pa-book-front">' +
            icon(bookArt[b.id] || "book") +
            "<span>" +
            String(i + 1).padStart(2, "0") +
            "</span><h3>" +
            e(s, b.title) +
            "</h3><small>" +
            e(s, b.author) +
            " · " +
            e(s, b.date) +
            '</small></div><div class="pa-book-copy"><p>' +
            e(s, b.description) +
            "</p>" +
            (b.achievement
              ? '<p class="pa-book-achievement">' + e(s, b.achievement) + "</p>"
              : "") +
            (b.inquiry
              ? '<p class="pa-book-inquiry">' + e(s, b.inquiry) + "</p>"
              : "") +
            entryLinks(s, b.entries) +
            (b.url
              ? '<a href="' +
                esc(b.url) +
                '" target="_blank" class="pa-source" rel="noopener noreferrer">' +
                txt(s, "典籍出处", "Source text") +
                " ↗</a>"
              : sourceLink(s, d, b.source)) +
            "</div></article>",
        )
        .join("") +
      "</div>",
  );
}

function gallerySource(s, d, row) {
  return (
    '<p class="pa-gallery-source">' +
    txt(s, "出处：", "Source: ") +
    sourceLink(s, d, row.source) +
    " · " +
    e(s, row.locator) +
    (row.additionalSources?.length
      ? " · " +
        txt(s, "工艺资料：", "Technique references: ") +
        row.additionalSources.map((id) => sourceLink(s, d, id)).join(" · ")
      : "") +
    "</p>"
  );
}
function galleryConnections(s, row) {
  const museum = (row.museumIds || [])
    .map((id) => s.data.museum?.treasures?.find((x) => x.id === id))
    .filter(Boolean);
  const place = s.data.map?.places?.find((p) => p.id === row.placeId);
  return (
    (museum.length || place
      ? '<div class="pa-gallery-connections">' +
        museum
          .map(
            (m) =>
              '<button type="button" class="button secondary" data-pa-action="gallery-museum" data-id="' +
              esc(m.id) +
              '">' +
              txt(s, "赏真迹：", "View object: ") +
              e(s, m.title) +
              " →</button>",
          )
          .join("") +
        (place
          ? '<button type="button" class="button secondary" data-pa-action="gallery-map" data-id="' +
            esc(place.id) +
            '">' +
            txt(s, "访舆图：", "Find on atlas: ") +
            e(s, place.name) +
            " →</button>"
          : "") +
        "</div>"
      : "") + entryLinks(s, row.essayIds, { showAll: true })
  );
}
function galleryImage(s, row, compact = false) {
  const m = s.data.museum?.treasures?.find((x) =>
    row.museumIds?.includes(x.id),
  );
  const ref = row.referenceImage;
  if (!m && !ref) return "";
  const path = m?.image || ref.path;
  const alt = m
    ? loc(s, m.title)
    : txt(
        s,
        "哥窑开片笔洗（元代，对照器）",
        "Ge brush washer (Yuan dynasty, comparative object)",
      );
  const credit = m
    ? (s.language === "en" ? m.museum : m.museum_zh) +
      " · " +
      loc(s, m.date) +
      " · " +
      m.accession
    : loc(s, ref.credit);
  return (
    '<figure class="pa-gallery-object' +
    (compact ? " compact" : "") +
    '"><img src="./' +
    esc(path) +
    '" alt="' +
    esc(alt) +
    '" width="' +
    Number(m?.width || ref.width) +
    '" height="' +
    Number(m?.height || ref.height) +
    '" loading="lazy" decoding="async"><figcaption>' +
    esc(credit) +
    "</figcaption></figure>"
  );
}
function kilnSwatches(s, row) {
  // Glaze swatches are artwork sample colours, not interactive theme colours.
  return (
    '<span class="pa-kiln-swatches" aria-hidden="true">' +
    row.colors
      .filter((x) => /^#[\da-f]{6}$/i.test(x))
      .map((c) => '<i style="background-color:' + c + '"></i>')
      .join("") +
    "</span>"
  );
}
function ceramics(s) {
  const d = s.data.ceramics,
    rows = d.sections[0].items;
  s.galleryKiln = rows.some((r) => r.id === s.galleryKiln)
    ? s.galleryKiln
    : rows[0].id;
  panel(
    s,
    "ex-ceramics",
    '<p class="pa-gallery-intro">' +
      e(s, d.intro) +
      '</p><div class="pa-kiln-picker" aria-label="' +
      txt(s, "选择名窑", "Choose a kiln tradition") +
      '">' +
      rows
        .map(
          (row) =>
            '<button type="button" data-pa-action="gallery-kiln" data-id="' +
            esc(row.id) +
            '" aria-controls="pa-kiln-detail" aria-pressed="' +
            (row.id === s.galleryKiln) +
            '">' +
            kilnSwatches(s, row) +
            "<strong>" +
            e(s, row.title) +
            "</strong></button>",
        )
        .join("") +
      '</div><article class="pa-gallery-detail pa-kiln-detail" id="pa-kiln-detail" aria-live="polite"></article>',
  );
  paintKiln(s);
}
function paintKiln(s) {
  const d = s.data.ceramics;
  const row = d.sections[0].items.find((r) => r.id === s.galleryKiln);
  const detail = $(s, "#pa-kiln-detail");
  if (!row || !detail) return;
  detail.dataset.id = row.id;
  detail.innerHTML =
    galleryImage(s, row) +
    '<div class="pa-gallery-copy"><p class="ex-overline">' +
    txt(s, "窑口赏析", "KILN NOTES") +
    "</p><h3>" +
    e(s, row.title) +
    "</h3><p>" +
    e(s, row.description) +
    '</p><dl class="pa-kiln-features">' +
    [
      ["glaze", "观釉", "Glaze"],
      ["body", "看胎与器形", "Body & form"],
      ["technique", "工艺", "Technique"],
    ]
      .map(
        ([key, zh, en]) =>
          "<div><dt>" +
          txt(s, zh, en) +
          "</dt><dd>" +
          e(s, row[key]) +
          "</dd></div>",
      )
      .join("") +
    "</dl>" +
    galleryConnections(s, row) +
    gallerySource(s, d, row) +
    "</div>";
  s.root
    .querySelectorAll('[data-pa-action="gallery-kiln"]')
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.id === row.id)),
    );
}
function galleryChoice(s, section, row) {
  return (
    '<div class="pa-gallery-copy">' +
    (row.kind ? '<p class="ex-overline">' + e(s, row.kind) + "</p>" : "") +
    "<h4>" +
    e(s, row.title) +
    "</h4><p>" +
    e(s, row.description) +
    "</p></div>"
  );
}
function galleryGroup(s, d, group, kind) {
  s.galleryChoices ??= {};
  let row =
    group.items.find((x) => x.id === s.galleryChoices[group.id]) ||
    group.items[0];
  s.galleryChoices[group.id] = row.id;
  const id = esc(group.id),
    isSequence = kind === "sequence";
  return (
    '<section class="pa-gallery-group pa-gallery-' +
    kind +
    '" aria-labelledby="pa-group-heading-' +
    id +
    '">' +
    '<h3 id="pa-group-heading-' +
    id +
    '">' +
    e(s, group.title) +
    '</h3><div class="pa-gallery-picker" aria-label="' +
    e(s, group.title) +
    '">' +
    group.items
      .map(
        (item, i) =>
          (kind === "institutions" && item.id === "salt"
            ? '<span class="pa-govern-branch-label">' +
              txt(s, "↓ 三司所辖", "↓ Finance Commission divisions") +
              "</span>"
            : "") +
          '<button type="button" data-pa-action="gallery-choice" data-group="' +
          id +
          '" data-id="' +
          esc(item.id) +
          '" aria-controls="pa-group-' +
          id +
          '" aria-pressed="' +
          (item.id === row.id) +
          '">' +
          (isSequence
            ? '<span class="pa-gallery-number">' +
              String(i + 1).padStart(2, "0") +
              "</span>"
            : "") +
          "<strong>" +
          e(s, item.title) +
          "</strong>" +
          (item.kind ? "<small>" + e(s, item.kind) + "</small>" : "") +
          "</button>",
      )
      .join("") +
    '</div><article class="pa-gallery-choice" id="pa-group-' +
    id +
    '" aria-live="polite"></article></section>'
  );
}
function paintGalleryChoice(s, dataset, section) {
  const d = s.data[dataset],
    group = d.sections.find((x) => x.id === section);
  const row = group.items.find((x) => x.id === s.galleryChoices[section]);
  const detail = $(s, "#pa-group-" + section);
  if (!detail || !row) return;
  detail.dataset.id = row.id;
  detail.innerHTML =
    galleryImage(s, row, true) +
    "<div>" +
    galleryChoice(s, section, row) +
    galleryConnections(s, row) +
    gallerySource(s, d, row) +
    "</div>";
  // Retain focus on the button; the live region announces the newly selected source.
  s.root
    .querySelectorAll(
      '[data-pa-action="gallery-choice"][data-group="' + section + '"]',
    )
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.id === row.id)),
    );
}
function lifestyle(s) {
  const d = s.data.lifestyle;
  const kinds = ["arts", "sequence", "sequence", "foods"];
  panel(
    s,
    "ex-lifestyle",
    '<p class="pa-gallery-intro">' +
      e(s, d.intro) +
      "</p>" +
      d.sections
        .map((group, i) => galleryGroup(s, d, group, kinds[i]))
        .join(""),
  );
  d.sections.forEach((group) => paintGalleryChoice(s, "lifestyle", group.id));
}
function governance(s) {
  const d = s.data.governance;
  panel(
    s,
    "ex-governance",
    '<p class="pa-gallery-intro">' +
      e(s, d.intro) +
      "</p>" +
      d.sections
        .map((group, i) =>
          galleryGroup(
            s,
            d,
            group,
            ["sequence", "institutions", "sequence"][i],
          ),
        )
        .join(""),
  );
  d.sections.forEach((group) => paintGalleryChoice(s, "governance", group.id));
}

function labs(s) {
  const all = s.catalog.labs || [];
  s.labId ??= all[0]?.id;
  s.labParams ??= {};
  panel(
    s,
    "ex-labs",
    '<div class="pa-labs-layout"><label class="pa-lab-select">' +
      txt(s, "选择格物实验", "Choose an experiment") +
      '<select id="pa-lab-select">' +
      all
        .map(
          (l) =>
            '<option value="' +
            esc(l.id) +
            '">' +
            esc(
              s.language === "en"
                ? s.locale.labs?.[l.id]?.title || l.id
                : l.title,
            ) +
            "</option>",
        )
        .join("") +
      '</select></label><div id="pa-lab-body" class="pa-lab-body"></div></div>',
  );
  $(s, "#pa-lab-select").value = s.labId;
  paintLab(s);
  // A cold archive builds the lightweight controls but defers Canvas/audio
  // enhancement until the workshop is actually approached or operated.
  if (!s.labActive && "IntersectionObserver" in window) {
    s.labObserver?.disconnect();
    const epoch=s.epoch;
    s.labObserver=new IntersectionObserver(entries=>{
      if(s.epoch!==epoch||s.root.hidden||!entries.some(entry=>entry.isIntersecting))return;
      s.labObserver?.disconnect();s.labObserver=null;s.labActive=true;
      refreshLab(s);
    });
    s.labObserver.observe($(s,"#ex-labs"));
  }
}
function paintLab(s) {
  s.labCleanup?.();
  s.labCleanup = null;
  const l = s.catalog.labs.find((v) => v.id === s.labId);
  if (!l) return;
  const locale = s.locale.labs?.[l.id] || {},
    p = s.labParams[s.labId] ?? (s.labParams[s.labId] = defaults(l));
  $(s, "#pa-lab-body").innerHTML =
    "<h3>" +
    esc(s.language === "en" ? locale.title || l.id : l.title) +
    "</h3><p>" +
    esc(s.language === "en" ? locale.description || "" : l.description) +
    '</p><div class="pa-lab-grid"><div class="pa-lab-controls">' +
    l.params
      .map(
        (x) =>
          '<label class="pa-lab-param"><span>' +
          esc(s.language === "en" ? locale.params?.[x.key] || x.key : x.label) +
          '</span><div><input type="range" data-pa-lab-param="' +
          esc(x.key) +
          '" min="' +
          x.min +
          '" max="' +
          x.max +
          '" step="' +
          x.step +
          '" value="' +
          p[x.key] +
          '" aria-label="' +
          esc(s.language === "en" ? locale.params?.[x.key] || x.key : x.label) +
          '"><input type="number" data-pa-lab-param="' +
          esc(x.key) +
          '" min="' +
          x.min +
          '" max="' +
          x.max +
          '" step="' +
          x.step +
          '" value="' +
          p[x.key] +
          '" aria-label="' +
          esc(s.language === "en" ? locale.params?.[x.key] || x.key : x.label) +
          '"></div></label>',
      )
      .join("") +
    button("lab-reset", l.id, txt(s, "重置变量", "Reset values")) +
    '</div><div class="pa-lab-output"><div id="pa-lab-viz"></div><div class="pa-lab-metrics" id="pa-lab-metrics"></div><div id="pa-lab-enhance"></div></div></div>' +
    entryLinks(s, l.entries);
  refreshLab(s);
}
function refreshLab(s) {
  const l = s.catalog.labs.find((v) => v.id === s.labId);
  if (!l) return;
  const p = s.labParams[l.id],
    locale = s.locale.labs?.[l.id] || {},
    viz = $(s, "#pa-lab-viz"),
    metrics = $(s, "#pa-lab-metrics"),
    enhance = $(s, "#pa-lab-enhance");
  s.labCleanup?.();
  s.labCleanup = null;
  const version = ++s.labVersion;
  try {
    const output = computeLab(l, p);
    viz.innerHTML = renderViz(
      { ...l, title: s.language === "en" ? locale.title || l.id : l.title },
      p,
      output,
      s.language,
    );
    metrics.innerHTML = l.outputs
      .map(
        (o) =>
          "<div><span>" +
          esc(
            s.language === "en" ? locale.outputs?.[o.key] || o.key : o.label,
          ) +
          "</span><b>" +
          Number(output[o.key]).toLocaleString(s.language, {
            maximumFractionDigits: 6,
          }) +
          "</b></div>",
      )
      .join("");
    enhance.replaceChildren();
    if(s.labActive || !("IntersectionObserver" in window)) import("../labs/labs-v4.js").then(({enhanceLab})=>{
      if (version===s.labVersion && enhance.isConnected && !s.root.hidden)
        s.labCleanup=enhanceLab(viz,l,p,output,s.language);
    }).catch(()=>{});
  } catch {
    metrics.textContent = txt(
      s,
      "请输入有效范围内的数值。",
      "Enter values within the permitted range.",
    );
    enhance.replaceChildren();
  }
}
function share(s, title, subtitle, quote, kind) {
  import("../share/share-card.mjs").then(({exportSongCard})=>exportSongCard({
    language: s.language,
    title,
    subtitle,
    quote,
    kind,
    stats: [
      { label: txt(s, "观赏", "Panorama"), value: "梦溪万象 / DreamPool OS" },
    ],
  })).catch(() => {});
}
function events(s) {
  const onClick = (ev) => {
    const b = ev.target.closest("[data-pa-action]");
    if (!b) return;
    const a = b.dataset.paAction,
      id = b.dataset.id;
    if (a === "gallery-kiln") {
      s.galleryKiln = id;
      paintKiln(s);
      return;
    }
    if (a === "gallery-choice") {
      const section = b.dataset.group;
      const dataset = b.closest("#ex-lifestyle") ? "lifestyle" : "governance";
      const d = s.data[dataset];
      const group = d?.sections.find((x) => x.id === section);
      if (!group?.items.some((x) => x.id === id)) return;
      s.galleryChoices ??= {};
      s.galleryChoices[section] = id;
      paintGalleryChoice(s, dataset, section);
      return;
    }
    if (a === "gallery-museum") return openMuseum(s, id, b);
    if (a === "gallery-map" && s.data.map && $(s, "#pa-map-svg")) {
      s.mapPlace = id;
      paintMap(s);
      const select = $(s, "#pa-map-place");
      $(s, "#ex-map").scrollIntoView({ block: "start" });
      select?.focus({ preventScroll: true });
      return;
    }
    if (a === "museum-filter") return updateMuseumFilter(s, id);
    if (a === "museum-open") return openMuseum(s, id, b);
    if (a === "museum-close") return $(s, "#pa-museum-modal").close();
    if (a === "museum-hotspot") {
      s.museumHotspot = Number(id);
      return paintHotspot(s);
    }
    if (a === "museum-prev" || a === "museum-next") {
      const list = s.data.museum.treasures,
        i = list.findIndex((x) => x.id === s.museumCurrent);
      return openMuseum(
        s,
        list[(i + (a === "museum-next" ? 1 : list.length - 1)) % list.length]
          .id,
      );
    }
    if (a === "museum-place") {
      $(s, "#pa-museum-modal").close();
      s.mapPlace = id;
      paintMap(s);
      $(s, "#ex-map").scrollIntoView({ block: "start" });
      return;
    }
    if (a === "museum-lab") {
      if (!s.catalog.labs?.some((lab) => lab.id === id)) return;
      $(s, "#pa-museum-modal")?.close();
      // The workshop belongs to the Essays route. Consume this intent once
      // when that route mounts; never write it to learning progress.
      const route = $(s, '[data-ex-action="mode"][data-id="essays"]');
      if (route) {
        workshopIntents.set(s.root, id);
        route.click();
      }
      return;
    }
    if (a === "museum-share") {
      const m = s.data.museum.treasures.find((x) => x.id === id);
      return share(
        s,
        loc(s, m.title),
        s.language === "en" ? m.museum : m.museum_zh,
        loc(s, m.description),
        "museum",
      );
    }
    if (a === "hour-select") return paintHour(s, Number(id));
    if (a === "hour-share") {
      const h = s.data.hours.hours.find((x) => x.id === id);
      return share(s, loc(s, h.name), h.range, loc(s, h.description), "hour");
    }
    if (a === "map-layer") {
      if (s.mapLayers.has(id)) s.mapLayers.delete(id);
      else s.mapLayers.add(id);
      return paintMap(s);
    }
    if (a === "map-select") {
      const hadFocus = document.activeElement?.matches(
        '#pa-map-svg [data-pa-action="map-select"]',
      );
      s.mapPlace = id;
      paintMap(s);
      if (hadFocus)
        $(s, "#pa-map-svg .pa-map-node.selected")?.focus({
          preventScroll: true,
        });
      return;
    }
    if (a === "person-select") return selectGraphPerson(s, id);
    if (a === "person-locate") return selectGraphPerson(s, id, true);
    if (a === "graph-depth") {
      s.graphDepth = id;
      return paintPeople(s);
    }
    if (a === "graph-zoom")
      return zoomGraph(s, s.network.view.scale * (id === "in" ? 1.3 : 1 / 1.3));
    if (a === "graph-focus") return graphFocus(s);
    if (a === "graph-fit") return fitGraph(s);
    if (a === "graph-reset") return resetGraph(s);
    if (a === "timeline-jump" || a === "timeline-return") {
      focusTimelineRow(s);
      const selected = $(s, '.pa-timeline-event[aria-pressed="true"]');
      selected?.scrollIntoView({ block: "center", behavior: "instant" });
      selected?.focus({ preventScroll: true });
      return;
    }
    if (a === "person-group") {
      s.personGroup = id;
      return paintPeople(s);
    }
    if (a === "timeline-step") {
      const direction =
        ev.target.closest("[data-direction]")?.dataset.direction;
      paintTimeline(s, id);
      focusTimelineRow(s);
      const next =
        $(s, '.pa-timeline-neighbor[data-direction="' + direction + '"]') ||
        $(s, "#pa-timeline-detail-title");
      next?.focus({ preventScroll: true });
      return;
    }
    if (a === "timeline-select") {
      paintTimeline(s, id);
      revealTimelineDetail(s);
      return;
    }
    if (a === "lab-reset") {
      s.labActive=true;
      s.labParams[s.labId] = defaults(
        s.catalog.labs.find((x) => x.id === s.labId),
      );
      return paintLab(s);
    }
  };
  const onInput = (ev) => {
    const el = ev.target,
      val = el.value;
    if (el.id === "pa-museum-zoom") {
      s.museumZoom = Number(val);
      $(s, ".pa-museum-stage").style.setProperty("--zoom", val);
      $(s, "#pa-zoom-value").textContent = val + "×";
    } else if (el.id === "pa-museum-layer") {
      s.museumLayer = el.checked;
      $(s, ".pa-museum-overlay").hidden = !el.checked;
    } else if (el.id === "pa-hour-range") paintHour(s, Number(val));
    else if (el.id === "pa-map-place") {
      s.mapPlace = val;
      paintMap(s);
    } else if (el.id === "pa-person-search") {
      s.personQuery = val;
      paintPeople(s);
    } else if (el.id === "pa-person-select") {
      selectGraphPerson(s, val, true);
    } else if (el.id === "pa-graph-zoom") {
      zoomGraph(s, Number(val));
    } else if (el.id === "pa-timeline-period") {
      applyTimelinePeriod(s, val);
    } else if (el.id === "pa-timeline-year") {
      const v = Number(val),
        x = s.data.timeline.events.reduce((a, b) =>
          Math.abs(a.year - v) <= Math.abs(b.year - v) ? a : b,
        );
      paintTimeline(s, x.id, v);
    } else if (el.id === "pa-lab-select") {
      s.labObserver?.disconnect();s.labObserver=null;
      s.labActive=true;
      s.labId = val;
      paintLab(s);
    } else if (el.dataset.paLabParam) {
      s.labActive=true;
      const k = el.dataset.paLabParam;
      s.labParams[s.labId][k] = val === "" ? NaN : Number(val);
      s.root
        .querySelectorAll('[data-pa-lab-param="' + k + '"]')
        .forEach((x) => {
          if (x !== el) x.value = val;
        });
      refreshLab(s);
    }
  };
  const onKey = (ev) => {
    if (ev.target.id === "pa-person-search" && ev.key === "Enter") {
      ev.preventDefault();
      const query = (s.personQuery || "").trim().toLowerCase();
      const one =
        s.personMatches?.find((x) =>
          [x.id, x.name?.zh, x.name?.en].some(
            (v) => String(v || "").toLowerCase() === query,
          ),
        ) || (s.personMatches?.length === 1 ? s.personMatches[0] : null);
      if (one) selectGraphPerson(s, one.id, true);
      else $(s, "#pa-person-results button")?.focus();
      return;
    }
    const modal = $(s, "#pa-museum-modal");
    if (
      modal?.open &&
      ["ArrowLeft", "ArrowRight"].includes(ev.key) &&
      !ev.target.matches("input")
    ) {
      ev.preventDefault();
      $(
        s,
        '[data-pa-action="museum-' +
          (ev.key === "ArrowLeft" ? "prev" : "next") +
          '"]',
      ).click();
    }
    if (
      (ev.key === "Enter" || ev.key === " ") &&
      ev.target.matches("svg g[data-pa-action]")
    ) {
      ev.preventDefault();
      ev.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
  };
  s.root.addEventListener("click", onClick);
  s.root.addEventListener("input", onInput);
  s.root.addEventListener("keydown", onKey);
  s.remove = () => {
    s.root.removeEventListener("click", onClick);
    s.root.removeEventListener("input", onInput);
    s.root.removeEventListener("keydown", onKey);
  };
}
// Only durable view data travels in history; never DOM nodes, event handlers,
// running simulations, promises, or learning storage.
const returnFields = [
  "museumFilter", "hourIndex", "mapPlace", "person", "personQuery",
  "personGroup", "graphDepth", "event", "timelinePeriod", "galleryKiln",
];
export function capturePanorama(root) {
  const s = mounts.get(root);
  if (!s) return {};
  const values = {};
  for (const name of returnFields)
    if (typeof s[name] === "string" || Number.isFinite(s[name]))
      values[name] = s[name];
  const modal = $(s, "#pa-museum-modal");
  const viewport = $(s, ".pa-museum-viewport");
  const trigger = s.museumTrigger;
  return {
    values,
    mapLayers: s.mapLayers ? [...s.mapLayers] : null,
    galleryChoices: { ...s.galleryChoices },
    graph: s.network ? {
      coords: [...s.network.coords].map(([id, xy]) => [id, [...xy]]),
      view: { ...s.network.view },
    } : null,
    timelineScroll: $(s, "#pa-timeline-rows")?.scrollTop || 0,
    timelineYear: Number($(s, "#pa-timeline-year")?.value) || null,
    modal: modal?.open ? {
      id: s.museumCurrent, hotspot: s.museumHotspot,
      layer: s.museumLayer, zoom: s.museumZoom,
      scroll: modal.scrollTop, viewportX: viewport?.scrollLeft || 0,
      viewportY: viewport?.scrollTop || 0,
      trigger: trigger?.dataset.paAction ? {
        action: trigger.dataset.paAction, id: trigger.dataset.id,
      } : null,
    } : null,
  };
}
function applyPanoramaSnapshot(s, snapshot) {
  if (!snapshot) return;
  for (const name of returnFields) {
    const value = snapshot.values?.[name];
    if (typeof value === "string" || Number.isFinite(value)) s[name] = value;
  }
  if (Array.isArray(snapshot.mapLayers)) s.mapLayers = new Set(snapshot.mapLayers);
  s.galleryChoices = { ...snapshot.galleryChoices };
  s.returnGraph = snapshot.graph;
}
// Locate the actual workspace instead of leaving the selected star/event
// beneath the fold of the exhibition heading and multiple control rows.
export function finishPanoramaTarget(root, person, timelineIntent, artifact) {
  const s = mounts.get(root);
  if (!s) return;
  if (timelineIntent) {
    const workspace = $(s, ".pa-timeline-workspace");
    workspace?.scrollIntoView({block:"start",behavior:"instant"});
    focusTimelineRow(s, true);
    $(s, '.pa-timeline-event[aria-pressed="true"]')?.focus({preventScroll:true});
  } else if (person) {
    $(s, ".pa-force-layout")?.scrollIntoView({block:"start",behavior:"instant"});
    $(s, ".pa-force-node.selected")?.focus({preventScroll:true});
  } else if(artifact && s.data?.museum?.treasures.some(item=>item.id===artifact)) {
    const trigger=[...root.querySelectorAll('[data-pa-action="museum-open"]')].find(b=>b.dataset.id===artifact);
    $(s,"#ex-museum")?.scrollIntoView({block:"start",behavior:"instant"});
    openMuseum(s,artifact,trigger);
  }
}
export function finishPanoramaReturn(root, snapshot) {
  const s = mounts.get(root);
  if (!s || !snapshot) return;
  const rows = $(s, "#pa-timeline-rows");
  if (rows) {
    if (snapshot.timelineYear && s.event)
      paintTimeline(s, s.event, snapshot.timelineYear);
    rows.scrollTop = snapshot.timelineScroll || 0;
  }
  const m = snapshot.modal;
  if (!m || !s.data?.museum?.treasures.some((item) => item.id === m.id)) return;
  const trigger = m.trigger && [...root.querySelectorAll("[data-pa-action]")].find(
    (b) => b.dataset.paAction === m.trigger.action && b.dataset.id === m.trigger.id,
  );
  openMuseum(s, m.id, trigger);
  s.museumHotspot = Number.isInteger(m.hotspot) ? m.hotspot : 0;
  s.museumLayer = m.layer !== false;
  s.museumZoom = Math.min(3, Math.max(1, Number(m.zoom) || 1));
  paintMuseum(s);
  const modal = $(s, "#pa-museum-modal"), viewport = $(s, ".pa-museum-viewport");
  modal?.scrollTo({ top: m.scroll || 0, behavior: "instant" });
  viewport?.scrollTo({ left: m.viewportX || 0, top: m.viewportY || 0, behavior: "instant" });
}
export async function mountPanorama({
  root,
  language,
  catalog,
  readings,
  locale,
  mode = "song",
  returnSnapshot,
  initialPerson,
  initialTimeline,
  initialLab,
  initialArtifact,
}) {
  let s = mounts.get(root);
  if (!s) {
    s = { root, language, catalog, readings, locale, labVersion: 0, epoch: 0 };
    mounts.set(root, s);
    events(s);
  } else {
    unmountPanorama(root);
    Object.assign(s, { language, catalog, readings, locale });
  }
  if (mode === "song" && returnSnapshot) applyPanoramaSnapshot(s, returnSnapshot);
  s.initialPerson = mode === "song" && !returnSnapshot ? initialPerson : null;
  s.initialTimeline = mode === "song" && !returnSnapshot ? initialTimeline : null;
  const epoch = ++s.epoch;
  if (mode === "song" && !root.hidden) mountQuickQuiz(root, language);
  if (mode === "essays") {
    if (s.epoch === epoch && !root.hidden) {
      const pending = catalog.labs.some(lab=>lab.id===initialLab)?initialLab:workshopIntents.get(root);
      workshopIntents.delete(root);
      if (pending) {s.labId=pending;s.labActive=true;}
      labs(s);
      if (pending)
        requestAnimationFrame(() => {
          if (s.epoch !== epoch || root.hidden) return;
          $(s, "#ex-labs")?.scrollIntoView({
            block: "start",
            behavior: "instant",
          });
          $(s, "#pa-lab-select")?.focus({ preventScroll: true });
        });
    }
    return;
  }
  workshopIntents.delete(root);
  const [pairs, index, byFigure, graphReady] = await Promise.all([
    Promise.allSettled(dataFiles.map(async (key) => [key, await getData(key)])),
    loadChroniclesIndex().catch(()=>null),
    getChronicleData("chronicles-by-figure"),
    ensureGraph().catch(()=>false),
  ]);
  if (s.epoch !== epoch || root.hidden) return;
  s.chronicleIndex = index?.articles || [];
  s.chroniclesByFigure = byFigure || {};
  s.data = Object.fromEntries(
    pairs.filter((x) => x.status === "fulfilled").map((x) => x.value),
  );
  for (const [key, fn, section] of [
    ["museum", museum, "ex-museum"],
    ["hours", hours, "ex-hours"],
    ["map", atlas, "ex-map"],
    ["people", people, "ex-constellation"],
    ["books", books, "ex-books"],
    ["ceramics", ceramics, "ex-ceramics"],
    ["lifestyle", lifestyle, "ex-lifestyle"],
    ["governance", governance, "ex-governance"],
  ]) {
    if (s.data[key] && (key !== "people" || (s.data.timeline&&graphReady))) fn(s);
    else
      panel(
        s,
        section,
        "<p>" +
          txt(s, "暂时无法加载此展厅。", "This gallery could not be loaded.") +
          "</p>",
      );
  }
}
export function unmountPanorama(root, { reset = false } = {}) {
  unmountQuickQuiz(root);
  const s = mounts.get(root);
  if (!s) return;
  s.epoch++;
  s.labVersion++;
  s.labObserver?.disconnect(); s.labObserver=null;
  s.labActive=false;
  s.labCleanup?.();
  s.labCleanup = null;
  s.graphCleanup?.();
  s.graphCleanup = null;
  const modal = $(s, "#pa-museum-modal");
  if (modal?.open) modal.close();
  if (reset) {
    s.remove?.();
    mounts.delete(root);
  }
}
