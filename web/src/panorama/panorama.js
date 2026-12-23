/* Seven independent, browse-only Song civilization exhibitions. */
import { computeLab, renderViz } from "../labs/lab-engine.js";
import { defaults } from "../journey/campaign-labs.mjs";
import { exportSongCard } from "../share/share-card.mjs";
import { enhanceLab } from "../labs/labs-v4.js";
import {
  GROUP_COLORS,
  relationshipDepths,
  networkCoordinates,
  camera,
  zoomAt,
  focusNetwork,
  wrapNetworkName,
  wireNetwork,
} from "./knowledge-graph.mjs";

const mounts = new WeakMap();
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
const dataFiles = ["museum", "hours", "map", "people", "timeline", "books"];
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

export function panoramaNavigation(language) {
  const s = { language };
  return (
    '<nav class="pa-nav ex-section" aria-label="' +
    txt(s, "七重境导航", "Seven realms") +
    '">' +
    names
      .map(
        ([id, zh, en, img], i) =>
          '<button class="pa-nav-card" data-ex-action="scroll" data-id="' +
          id +
          '">' +
          icon(img) +
          "<span><small>" +
          String(i + 1).padStart(2, "0") +
          "</small><strong>" +
          txt(s, zh, en) +
          "</strong></span></button>",
      )
      .join("") +
    "</nav>"
  );
}
function heading(s, index, subZh, subEn) {
  return (
    '<div class="ex-section-heading"><span class="ex-overline">' +
    txt(
      s,
      "第" + ["一", "二", "三", "四", "五", "六"][index - 1] + "重境",
      "REALM " + String(index).padStart(2, "0"),
    ) +
    "</span><h2>" +
    txt(s, names[index - 1][1], names[index - 1][2]) +
    "</h2><p>" +
    txt(s, subZh, subEn) +
    "</p></div>"
  );
}
export function panoramaShell(language) {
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
      "以现代经纬度定位历史地点，沿足迹和社会经济主题探索。",
      "Explore historical places through modern coordinates and thematic layers.",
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
  return names
    .slice(0, 6)
    .map(
      ([id], i) =>
        '<section class="ex-section pa-realm" id="' +
        id +
        '">' +
        heading(s, i + 1, ...desc[i]) +
        '<div class="pa-content" data-pa-realm="' +
        id +
        '"><p role="status">' +
        txt(s, "正在展卷…", "Unrolling…") +
        "</p></div></section>",
    )
    .join("");
}

function entryLinks(s, ids) {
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
    links(safe.slice(0, 6)) +
    (safe.length > 6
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
            '" loading="lazy" width="' +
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
            '<line x1="' +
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
      '<g id="pa-hour-hand"><path d="M160 160 153 85 160 66 167 85Z"/><circle cx="160" cy="160" r="10"/></g><text x="160" y="194" text-anchor="middle" id="pa-hour-center"></text></svg></div><label class="pa-hour-slider"><span>' +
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
  dial.dataset.daylight =
    index < 3
      ? "night"
      : index < 5
        ? "dawn"
        : index < 9
          ? "day"
          : index < 11
            ? "dusk"
            : "night";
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

// The Natural Earth water-ink background and points share the same projection.
const MAP_W = 704,
  MAP_H = 584;
const projection = (lon, lat) => [
  ((lon - 99.8) / 26.4) * MAP_W,
  ((40.4 - lat) / 18.8) * MAP_H,
];
function atlas(s) {
  const d = s.data.map;
  s.mapLayers ??= new Set(d.layers.map((x) => x.id));
  s.mapPlace ??= d.places[0]?.id;
  s.mapZoom ??= 1;
  panel(
    s,
    "ex-map",
    '<div class="pa-map-tools"><div class="pa-filter">' +
      d.layers
        .map(
          (l) =>
            `<button data-pa-action="map-layer" data-id="${esc(l.id)}" aria-pressed="${s.mapLayers.has(l.id)}">${e(s, l.name)}</button>`,
        )
        .join("") +
      `</div><div class="pa-map-zoom-tools"><label>${txt(s, "舆图缩放", "Map zoom")} <input id="pa-map-zoom" type="range" min="1" max="3" step=".25" value="${s.mapZoom}"></label><button class="secondary" data-pa-action="map-reset">${txt(s, "全图复位", "Reset view")}</button></div></div>
      <div class="pa-map-layout"><div class="pa-map-frame">
      <svg viewBox="0 0 704 584" role="group" aria-label="${txt(s, "山河舆图：点击地点查看历史", "Song atlas: select a place to explore")}" id="pa-map-svg"></svg>
      <div class="pa-map-legend"><span><i class="pa-map-key current"></i>${txt(s, "当前地点", "Selected place")}</span><span><i class="pa-map-key"></i>${txt(s, "其他地点", "Other places")}</span><span><i class="pa-map-key line"></i>${txt(s, "关联地点", "Linked places")}</span></div>
      <p class="pa-caption">${txt(s, "点位按现代经纬度投影；海岸、山地与河湖为现代地理资料，非历史或当代疆界。朱线串联相关地点，并非精确历史行程。", "Places use modern coordinates; coastlines, relief and rivers are modern geography, not historical or current borders. Red lines link places, not exact itineraries.")}</p>
      <p class="pa-map-source"><a href="./assets/song-atlas-sources.md" target="_blank" rel="noopener noreferrer">${txt(s, "底图：Natural Earth · 公共领域", "Basemap: Natural Earth · Public domain")}</a></p></div>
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
  $(s, "#pa-map-zoom").value = s.mapZoom;
  const [cx, cy] = projection(p.lon, p.lat),
    w = MAP_W / s.mapZoom,
    h = MAP_H / s.mapZoom,
    vx = Math.max(0, Math.min(MAP_W - w, cx - w / 2)),
    vy = Math.max(0, Math.min(MAP_H - h, cy - h / 2));
  sv.setAttribute("viewBox", [vx, vy, w, h].join(" "));
  let grid = "";
  for (let lon = 100; lon <= 125; lon += 5) {
    const [x] = projection(lon, 40.4);
    grid += `<line x1="${x}" y1="0" x2="${x}" y2="${MAP_H}"/><text x="${x + 4}" y="${MAP_H - 7}">${lon}° E</text>`;
  }
  for (let lat = 25; lat <= 40; lat += 5) {
    const [, y] = projection(99.8, lat);
    grid += `<line x1="0" y1="${y}" x2="${MAP_W}" y2="${y}"/><text x="5" y="${y - 4}">${lat}° N</text>`;
  }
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
  for (const route of d.routes || [{ layer: "shen", places: d.route || [] }]) {
    if (route.layer && !s.mapLayers.has(route.layer)) continue;
    const pts = (route.places || route.ids || route.route || [])
      .map((id) => places.find((x) => x.id === id))
      .filter(Boolean)
      .map((x) => projection(x.lon, x.lat).join(","))
      .join(" ");
    if (pts) routes += `<polyline class="pa-map-route" points="${pts}"/>`;
  }
  const heat = (s.mapLayers.has("essays") ? shown : [])
    .filter((x) => (x.entries || []).length > 2)
    .map((x) => {
      const [a, b] = projection(x.lon, x.lat);
      return `<circle class="pa-map-heat" cx="${a}" cy="${b}" r="${7 + Math.min(15, x.entries.length)}"/>`;
    })
    .join("");
  const nodes = [...shown.filter((x) => x.id !== p.id), p]
    .map((x) => {
      const [a, b] = projection(x.lon, x.lat),
        selected = x.id === p.id,
        right = a < vx + w * 0.59,
        labelX = right ? 11 : -11,
        labelY = b < vy + 25 ? 20 : -11;
      return `<g class="pa-map-node ${selected ? "selected" : ""}" tabindex="0" role="button"
      aria-label="${e(s, x.name)}" aria-pressed="${selected}" data-pa-action="map-select" data-id="${esc(x.id)}"
      transform="translate(${a} ${b})"><circle class="pa-map-hit" r="${9 / s.mapZoom + 4}"/>
      <circle class="pa-map-dot" r="${(selected ? 7 : 4.6) / Math.sqrt(s.mapZoom)}"/><title>${e(s, x.name)}</title>${selected ? `<text x="${labelX}" y="${labelY}" text-anchor="${right ? "start" : "end"}">${e(s, x.name)}</text>` : ""}</g>`;
    })
    .join("");
  sv.innerHTML =
    `<image href="./assets/song-atlas-ink.webp" width="${MAP_W}" height="${MAP_H}" preserveAspectRatio="none" aria-hidden="true"/>
    <g class="pa-map-grid" aria-hidden="true">${grid}</g><g aria-hidden="true">${geographicLabels}</g>
    <g class="pa-map-compass" aria-hidden="true" transform="translate(32 36)"><path d="M0 -20 L7 6 L0 1 L-7 6 Z"/><text x="0" y="-23" text-anchor="middle">${txt(s, "北", "N")}</text></g>` +
    routes +
    heat +
    nodes;
  $(s, "#pa-map-detail").innerHTML =
    `<p class="ex-overline">${e(s, p.period)}</p><h3>${e(s, p.name)}</h3><p class="pa-main-text">${e(s, p.description)}</p><p class="pa-coordinate">${p.lat.toFixed(2)}° N · ${p.lon.toFixed(2)}° E</p>` +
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
  s.person ??= items.find((p) => p.id === "shen")?.id ?? items[0]?.id;
  s.graphDepth ??= "1";
  s.graphPage ??= 0;
  s.network ??= { coords: new Map(), view: camera(), generation: 0 };
  const depths = [
    ["1", "直接关系", "Direct connections"],
    ["2", "二阶关系", "Second level"],
    ["3", "三阶关系", "Third level"],
    ["all", "全景 · 133 人", "Overview · 133"],
  ];
  panel(
    s,
    "ex-constellation",
    `<div class="pa-person-controls"><label>${txt(s, "查找人物", "Find a person")}<input id="pa-person-search" type="search" placeholder="${txt(s, "姓名、身份或编号…", "Name, role or ID…")}" value="${esc(s.personQuery || "")}"></label><label>${txt(s, "选择人物", "Choose any person")}<select id="pa-person-select"></select></label></div>
      <div id="pa-person-results" class="pa-person-results" aria-label="${txt(s, "人物检索结果", "Person search results")}" hidden></div>
      <div class="pa-filter pa-person-groups" aria-label="${txt(s, "人物分类筛选", "Filter person directory")}"><button data-pa-action="person-group" data-id="all">${txt(s, "全部人物", "All people")}</button>${(d.groups || []).map((g, i) => `<button data-pa-action="person-group" data-id="${esc(g.id)}"><i class="pa-group-dot" style="--node-color:${GROUP_COLORS[i % GROUP_COLORS.length]}"></i>${e(s, g.name)}</button>`).join("")}</div>
      <div class="pa-people-layout"><div class="pa-graph-frame">
          <div class="pa-graph-title"><div><span class="ex-overline">${txt(s, "群星关系图", "NETWORK OF PEOPLE")}</span><strong>${items.length} ${txt(s, "位人物", "people")} · ${(d.relations || []).length} ${txt(s, "条关系", "connections")}</strong></div><output id="pa-graph-zoom-value" aria-live="off">1×</output></div>
          <div class="pa-graph-controls" role="group" aria-label="${txt(s, "关系深度", "Connection depth")}">${depths.map(([id, zh, en]) => `<button type="button" data-pa-action="graph-depth" data-id="${id}">${txt(s, zh, en)}</button>`).join("")}</div>
          <div id="pa-graph-pages" class="pa-graph-pages" hidden>
            <button type="button" data-pa-action="graph-page" data-id="prev" aria-label="${txt(s, "上一组关系", "Previous page")}">‹ ${txt(s, "上一组", "Previous")}</button>
            <output id="pa-graph-page-value" role="status"></output>
            <button type="button" data-pa-action="graph-page" data-id="next" aria-label="${txt(s, "下一组关系", "Next page")}">${txt(s, "下一组", "Next")} ›</button>
          </div>
          <div class="pa-graph-camera" aria-label="${txt(s, "图谱视角", "Graph camera")}" role="group">
            <button type="button" data-pa-action="graph-zoom" data-id="out" aria-label="${txt(s, "缩小", "Zoom out")}">−</button>
            <input type="range" id="pa-graph-zoom" min="1" max="4" step="0.05" value="1" aria-label="${txt(s, "图谱缩放", "Graph zoom")}">
            <button type="button" data-pa-action="graph-zoom" data-id="in" aria-label="${txt(s, "放大", "Zoom in")}">+</button>
            <button type="button" data-pa-action="graph-focus">${txt(s, "聚焦当前人物", "Focus current person")}</button>
            <button type="button" data-pa-action="graph-reset" title="${txt(s, "恢复当前阶层的原始布局和缩放", "Restore the current level and camera")}">${txt(s, "复位图谱", "Reset layout")}</button>
            <button type="button" data-pa-action="graph-home">${txt(s, "回到沈括", "Back to Shen Kuo")}</button>
          </div>
          <svg viewBox="0 0 720 480" tabindex="0" role="group" aria-label="${txt(s, "宋代人物关系图；可用方向键平移、加减键缩放、Home恢复布局", "Song people network; arrow keys pan, plus or minus zoom, Home restores layout")}" id="pa-people-graph"></svg>
          <div class="pa-graph-summary" id="pa-graph-summary" role="status"></div>
          <p class="pa-caption" id="pa-graph-instructions"></p>
        </div><article class="pa-detail" id="pa-person-detail"></article></div><div class="pa-timeline" id="pa-timeline"></div>`,
  );
  paintPeople(s);
  timeline(s);
  s.graphCleanup?.();
  const dispose = wireNetwork(
    $(s, "#pa-people-graph"),
    s.network,
    () => paintGraphCamera(s),
    (id) => updateGraphGeometry(s, id),
    () => resetGraph(s),
  );
  const compact = matchMedia("(max-width:620px)");
  const onResize = () => {
    s.network.key = null;
    paintPeople(s);
  };
  compact.addEventListener("change", onResize);
  s.graphCleanup = () => {
    dispose();
    compact.removeEventListener("change", onResize);
  };
}
function paintGraphCamera(s) {
  const { scale, x, y } = s.network.view,
    content = $(s, "#pa-graph-content");
  if (!content) return;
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
function updateGraphGeometry(s, id) {
  const position = s.network.coords.get(id);
  if (!position) return;
  const [x, y] = position;
  $(s, '.pa-person-node[data-id="' + CSS.escape(id) + '"]')?.setAttribute(
    "transform",
    `translate(${x} ${y})`,
  );
  for (const line of s.root.querySelectorAll(".pa-graph-edges line")) {
    const a = s.network.coords.get(line.dataset.from),
      b = s.network.coords.get(line.dataset.to);
    if (!a || !b) continue;
    line.setAttribute("x1", a[0]);
    line.setAttribute("y1", a[1]);
    line.setAttribute("x2", b[0]);
    line.setAttribute("y2", b[1]);
  }
}
function resetGraph(s) {
  s.network.key = null;
  paintPeople(s);
}
function graphFocus(s) {
  s.graphDepth = "1";
  s.graphPage = 0;
  resetGraph(s);
}
function selectGraphPerson(s, id) {
  if (!s.data.people.people.some((person) => person.id === id)) return;
  s.person = id;
  s.graphDepth = "1";
  s.graphPage = 0;
  resetGraph(s);
}
function buildGraphLayout(s, d) {
  const mobile = matchMedia("(max-width:620px)").matches;
  const overview = s.graphDepth === "all";
  const key = `${s.person}|${s.graphDepth}|${s.graphPage}|${mobile}`;
  if (s.network.key === key) return s.network.layout;
  const layout = overview
    ? {
        coords: networkCoordinates(d.people, d.relations || [], d.groups || []),
        width: 720,
        height: 480,
        card: null,
        visible: new Set(d.people.map((x) => x.id)),
        depths: relationshipDepths(d.people, d.relations || [], s.person),
        rows: [],
      }
    : focusNetwork(
        d.people,
        d.relations || [],
        s.person,
        s.graphDepth,
        s.graphPage,
        mobile,
      );
  if (!overview) s.graphPage = layout.page;
  Object.assign(s.network, {
    key: `${s.person}|${s.graphDepth}|${s.graphPage}|${mobile}`,
    layout,
    coords: new Map([...layout.coords].map(([id, p]) => [id, [...p]])),
    width: layout.width,
    height: layout.height,
    card: layout.card,
    view: camera(1, 0, 0, layout.width, layout.height),
    generation: (s.network.generation || 0) + 1,
  });
  return layout;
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
  $(s, "#pa-person-search").value = s.personQuery || "";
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
  $(s, '[data-pa-action="graph-focus"]').setAttribute(
    "aria-pressed",
    String(s.graphDepth !== "all"),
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
            `<button type="button" data-pa-action="person-select" data-id="${esc(x.id)}">${e(s, x.name)}<small>${e(s, x.role)}</small></button>`,
        )
        .join(
          "",
        )}${matches.length > 8 ? `<span>${txt(s, "完整结果见人物下拉目录。", "All matches are in the person selector.")}</span>` : ""}`
    : "";
  const overview = s.graphDepth === "all",
    layout = buildGraphLayout(s, d),
    depths = layout.depths,
    coords = s.network.coords,
    width = layout.width,
    height = layout.height;
  const pager = $(s, "#pa-graph-pages"),
    prev = $(s, '[data-pa-action="graph-page"][data-id="prev"]'),
    next = $(s, '[data-pa-action="graph-page"][data-id="next"]');
  pager.hidden = overview || !layout.total;
  if (!overview) {
    prev.disabled = layout.page === 0;
    next.disabled = layout.page + 1 >= layout.pages;
    $(s, "#pa-graph-page-value").textContent = txt(
      s,
      `第 ${layout.page + 1}/${layout.pages} 组 · 本阶 ${layout.selected.length}/${layout.total} 位`,
      `Page ${layout.page + 1}/${layout.pages} · ${layout.selected.length}/${layout.total} in level`,
    );
  }
  const svg = $(s, "#pa-people-graph"),
    activeBefore =
      document.activeElement?.closest?.(".pa-person-node")?.dataset.id;
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.style.aspectRatio = `${width} / ${height}`;
  svg.dataset.mode = overview ? "overview" : "focus";
  svg.dataset.page = String(layout.page ?? 0);
  svg.dataset.levelTotal = String(layout.total ?? items.length);
  svg.dataset.visible = String(coords.size);
  const groupIndex = new Map((d.groups || []).map((g, i) => [g.id, i]));
  const color = (x) =>
    GROUP_COLORS[(groupIndex.get(x.group) ?? 0) % GROUP_COLORS.length];
  const lines = relations
    .filter((r) => coords.has(r.from) && coords.has(r.to))
    .map((r) => {
      const [a, b] = coords.get(r.from),
        [c, f] = coords.get(r.to),
        direct = r.from === p.id || r.to === p.id,
        actualPath =
          !overview &&
          (layout.parents.get(r.from) === r.to ||
            layout.parents.get(r.to) === r.from);
      return `<line class="${direct ? "selected" : actualPath ? "lit" : "muted"}" data-from="${esc(r.from)}" data-to="${esc(r.to)}" x1="${a}" y1="${b}" x2="${c}" y2="${f}"><title>${e(s, r.kind)}</title></line>`;
    })
    .join("");
  const guides = overview
    ? ""
    : layout.rows
        .filter((row) => row.depth > 0)
        .map(
          (row) =>
            `<g class="pa-focus-guide"><line x1="10" y1="${row.y - 4}" x2="${width - 10}" y2="${row.y - 4}"/><text x="${width / 2}" y="${row.y - 5}" text-anchor="middle">${txt(s, `第 ${row.depth} 阶关系`, `Level ${row.depth}`)}</text></g>`,
        )
        .join("");
  const visible = overview
    ? items
    : [...coords.keys()].map((id) => items.find((x) => x.id === id));
  svg.innerHTML = `<defs><pattern id="pa-graph-grid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" fill="none" stroke="#dedfce" stroke-width=".65"/></pattern><radialGradient id="pa-graph-paper"><stop stop-color="#fffdf6"/><stop offset="1" stop-color="#eef0e4"/></radialGradient></defs><rect width="${width}" height="${height}" fill="url(#pa-graph-paper)"/><rect width="${width}" height="${height}" fill="url(#pa-graph-grid)"/><g id="pa-graph-content" class="pa-graph-content">${guides}<g class="pa-graph-edges">${lines}</g>${visible
    .map((x) => {
      const [a, b] = coords.get(x.id),
        depth = depths.get(x.id),
        active = x.id === p.id,
        linked = depth === 1 && !overview,
        dim =
          overview &&
          ((group !== "all" && group !== x.group) ||
            (query && !matchIds.has(x.id))) &&
          !active;
      const common = `data-depth="${depth ?? "none"}" data-id="${esc(x.id)}" data-pa-action="person-select" transform="translate(${a} ${b})" tabindex="${overview && !active ? -1 : 0}" role="button" aria-pressed="${active}" aria-label="${e(s, x.name)} · ${e(s, x.role)}" style="--node-color:${color(x)}"`;
      if (overview)
        return `<g class="pa-person-node pa-overview-node ${active ? "selected" : ""} ${dim ? "faded" : ""}" ${common}>${active ? '<circle class="pa-overview-ring" r="10"/>' : ""}<circle class="pa-node-core" r="${active ? 8 : 6.5}"/><title>${e(s, x.name)} · ${e(s, x.role)}</title></g>`;
      const card = layout.card,
        names = wrapNetworkName(loc(s, x.name), 16),
        firstY = names.length === 1 ? -2 : -9;
      return `<g class="pa-person-node pa-focus-node ${active ? "selected" : linked ? "linked" : "lit"}" ${common}><rect class="pa-node-core pa-focus-card" x="${-card.width / 2}" y="${-card.height / 2}" width="${card.width}" height="${card.height}" rx="7"/><rect class="pa-focus-accent" x="${-card.width / 2 + 2}" y="${-card.height / 2 + 7}" width="3" height="${card.height - 14}" rx="1.5"/><text class="pa-focus-name" x="0" text-anchor="middle">${names.map((line, i) => `<tspan x="0" y="${firstY + i * 16}">${esc(line)}</tspan>`).join("")}</text><text class="pa-focus-stage" x="0" y="${card.height / 2 - 10}" text-anchor="middle">${active ? txt(s, "当前人物", "Selected") : txt(s, `第 ${depth} 阶`, `Level ${depth}`)}</text><title>${e(s, x.name)} · ${e(s, x.role)}</title></g>`;
    })
    .join("")}</g>`;
  paintGraphCamera(s);
  const direct = [...depths.values()].filter((x) => x === 1).length;
  $(s, "#pa-graph-summary").innerHTML =
    `<strong>${e(s, p.name)}</strong><span>${overview ? txt(s, `全景 ${items.length} 位 · ${relations.length} 条关系`, `${items.length} people · ${relations.length} recorded edges`) : txt(s, `当前图谱 ${coords.size} 位 · 直接关系 ${direct} 位`, `${coords.size} shown · ${direct} direct connections`)}</span><span>${txt(s, `目录 ${matches.length}/${items.length}`, `${matches.length}/${items.length} directory matches`)}</span>`;
  $(s, "#pa-graph-instructions").textContent = overview
    ? txt(
        s,
        "全景保留所有人物与史料关系。点击圆点进入该人物的清晰关系图；可用上方目录查找任意人物。",
        "Overview preserves every person and recorded relation. Select a dot to open that person's focused graph, or use the complete directory.",
      )
    : txt(
        s,
        "点击整张姓名卡即可展开该人物。深层关系按组呈现，并保留真实路径；拖动卡片重排，缩放后拖动空白处平移。复位恢复当前图谱。",
        "Select any name card to explore that person. Deeper levels are paged with their recorded paths. Drag cards to rearrange or pan after zooming. Reset restores this graph.",
      );
  const links = relations
    .filter((r) => r.from === p.id || r.to === p.id)
    .map((r) => ({
      r,
      other: items.find((x) => x.id === (r.from === p.id ? r.to : r.from)),
    }))
    .filter((x) => x.other);
  const graphLevels = [...new Set(depths.values())]
    .sort((a, b) => a - b)
    .filter((level) => level > 1)
    .map((level) => ({
      level,
      people: items.filter((x) => depths.get(x.id) === level),
    }))
    .filter((x) => x.people.length);
  $(s, "#pa-person-detail").innerHTML =
    `<p class="ex-overline">${e(s, p.role)}</p><h3>${e(s, p.name)}</h3><p class="pa-coordinate">${[p.born, p.died].filter((x) => x != null).join(" – ")}</p><p class="pa-main-text">${e(s, p.description)}</p>${entryLinks(s, p.entries)}${links.length ? `<div class="pa-relationship-directory"><h4>${txt(s, `直接关系 · ${links.length} 位`, `Direct connections · ${links.length}`)}</h4>${links.map(({ r, other }) => `<button type="button" class="pa-relationship-item" data-pa-action="person-select" data-id="${esc(other.id)}"><strong>${e(s, other.name)}</strong><span>${e(s, r.kind)}</span><span aria-hidden="true">→</span></button>`).join("")}</div>` : ""}${graphLevels.length ? `<div class="pa-relationship-directory"><h4>${txt(s, "更远关联的人物目录", "More connected people")}</h4>${graphLevels.map((g) => `<details class="pa-graph-level" ${!overview && Number(s.graphDepth) === g.level ? "open" : ""}><summary>${txt(s, `第 ${g.level} 阶 · ${g.people.length} 位`, `Level ${g.level} · ${g.people.length} people`)}</summary><div class="pa-level-list">${g.people.map((other) => `<button type="button" class="ex-text-link" data-pa-action="person-select" data-id="${esc(other.id)}">${e(s, other.name)}</button>`).join("")}</div></details>`).join("")}</div>` : ""}${!links.length ? `<p class="pa-caption">${txt(s, "现有史料中暂无直接关系。可从完整人物目录继续探索。", "No direct connection is recorded here. Explore other people via the complete directory.")}</p>` : ""}${sourceLink(s, d, p.source)}`;
  if (activeBefore)
    (
      svg.querySelector(
        '.pa-person-node[data-id="' + CSS.escape(activeBefore) + '"]',
      ) || svg.querySelector(".pa-person-node.selected")
    )?.focus({ preventScroll: true });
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
function focusTimelineRow(s) {
  const list = $(s, "#pa-timeline-rows");
  const row = $(s, ".pa-timeline-row.selected");
  if (!list || !row || row.hidden) return;
  const frame = list.getBoundingClientRect();
  const box = row.getBoundingClientRect();
  if (box.top < frame.top) list.scrollTop += box.top - frame.top;
  else if (box.bottom > frame.bottom)
    list.scrollTop += box.bottom - frame.bottom;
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
  detail.innerHTML = `<p class="ex-overline"><span class="pa-timeline-detail-year">${x.year}</span> · ${e(s, d.tracks.find((t) => t.id === x.track)?.name)}</p><h3 id="pa-timeline-detail-title" tabindex="-1">${e(s, x.title)}</h3><p class="pa-main-text">${e(s, x.description)}</p>${entryLinks(s, x.entries)}${sourceLink(s, d, x.source)}${navigation ? `<div class="pa-timeline-neighbors" aria-label="${txt(s, "前后史事", "Adjacent events")}">${navigation}</div>` : ""}`;
  detail.scrollTop = 0;
  focusTimelineRow(s);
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
    if (version === s.labVersion && enhance.isConnected && !s.root.hidden)
      s.labCleanup = enhanceLab(viz, l, p, output, s.language);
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
  exportSongCard({
    language: s.language,
    title,
    subtitle,
    quote,
    kind,
    stats: [
      { label: txt(s, "观赏", "Panorama"), value: "梦溪万象 / DreamPool OS" },
    ],
  }).catch(() => {});
}
function events(s) {
  const onClick = (ev) => {
    const b = ev.target.closest("[data-pa-action]");
    if (!b) return;
    const a = b.dataset.paAction,
      id = b.dataset.id;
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
      $(s, "#pa-museum-modal").close();
      s.labId = id;
      $(s, "#pa-lab-select").value = id;
      paintLab(s);
      $(s, "#ex-labs").scrollIntoView({ block: "start" });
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
    if (a === "map-reset") {
      s.mapZoom = 1;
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
    if (a === "graph-depth") {
      s.graphDepth = id;
      s.graphPage = 0;
      return resetGraph(s);
    }
    if (a === "graph-page") {
      s.graphPage = Math.max(0, s.graphPage + (id === "next" ? 1 : -1));
      return resetGraph(s);
    }
    if (a === "graph-zoom")
      return zoomGraph(s, s.network.view.scale * (id === "in" ? 1.3 : 1 / 1.3));
    if (a === "graph-focus") return graphFocus(s);
    if (a === "graph-reset") return resetGraph(s);
    if (a === "graph-home") {
      s.personQuery = "";
      s.personGroup = "all";
      return selectGraphPerson(s, "shen");
    }
    if (a === "timeline-jump") {
      focusTimelineRow(s);
      $(s, '.pa-timeline-event[aria-pressed="true"]')?.focus({
        preventScroll: true,
      });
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
      const next =
        $(s, '.pa-timeline-neighbor[data-direction="' + direction + '"]') ||
        $(s, "#pa-timeline-detail-title");
      next?.focus({ preventScroll: true });
      return;
    }
    if (a === "timeline-select") return paintTimeline(s, id);
    if (a === "lab-reset") {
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
    else if (el.id === "pa-map-zoom") {
      s.mapZoom = Number(val);
      paintMap(s);
    } else if (el.id === "pa-map-place") {
      s.mapPlace = val;
      paintMap(s);
    } else if (el.id === "pa-person-search") {
      s.personQuery = val;
      paintPeople(s);
    } else if (el.id === "pa-person-select") {
      selectGraphPerson(s, val);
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
      s.labId = val;
      paintLab(s);
    } else if (el.dataset.paLabParam) {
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
      if (one) selectGraphPerson(s, one.id);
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
export async function mountPanorama({
  root,
  language,
  catalog,
  readings,
  locale,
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
  const epoch = ++s.epoch;
  const pairs = await Promise.allSettled(
    dataFiles.map(async (key) => [key, await getData(key)]),
  );
  if (s.epoch !== epoch || root.hidden) return;
  s.data = Object.fromEntries(
    pairs.filter((x) => x.status === "fulfilled").map((x) => x.value),
  );
  for (const [key, fn, section] of [
    ["museum", museum, "ex-museum"],
    ["hours", hours, "ex-hours"],
    ["map", atlas, "ex-map"],
    ["people", people, "ex-constellation"],
    ["books", books, "ex-books"],
  ]) {
    if (s.data[key] && (key !== "people" || s.data.timeline)) fn(s);
    else
      panel(
        s,
        section,
        "<p>" +
          txt(s, "暂时无法加载此展厅。", "This gallery could not be loaded.") +
          "</p>",
      );
  }
  labs(s);
}
export function unmountPanorama(root, { reset = false } = {}) {
  const s = mounts.get(root);
  if (!s) return;
  s.epoch++;
  s.labVersion++;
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
