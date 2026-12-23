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
  focusCamera,
  placeNetworkLabels,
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

const projection = (lon, lat) => [
  ((lon - 101) / 23) * 660 + 22,
  ((41 - lat) / 20) * 478 + 15,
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
            '<button data-pa-action="map-layer" data-id="' +
            esc(l.id) +
            '" aria-pressed="' +
            s.mapLayers.has(l.id) +
            '">' +
            e(s, l.name) +
            "</button>",
        )
        .join("") +
      "</div><label>" +
      txt(s, "舆图缩放", "Map zoom") +
      ' <input id="pa-map-zoom" type="range" min="1" max="3" step=".25" value="' +
      s.mapZoom +
      '"></label></div><div class="pa-map-layout"><div class="pa-map-frame"><svg viewBox="0 0 704 510" role="group" aria-label="' +
      txt(s, "历史地理示意图", "Historical geography schematic") +
      '" id="pa-map-svg"></svg><p class="pa-caption">' +
      txt(
        s,
        "点位按现代经纬度定位；地形示意，非历代疆界。",
        "Places use modern coordinates; terrain is schematic, not historical borders.",
      ) +
      '</p></div><article class="pa-detail" id="pa-map-detail"></article></div><label class="pa-map-selector">' +
      txt(s, "选择地点", "Choose a place") +
      '<select id="pa-map-place">' +
      d.places
        .map(
          (p) =>
            '<option value="' + esc(p.id) + '">' + e(s, p.name) + "</option>",
        )
        .join("") +
      "</select></label>",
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
  const [cx, cy] = projection(p.lon, p.lat),
    w = 704 / s.mapZoom,
    h = 510 / s.mapZoom;
  sv.setAttribute(
    "viewBox",
    [
      Math.max(0, Math.min(704 - w, cx - w / 2)),
      Math.max(0, Math.min(510 - h, cy - h / 2)),
      w,
      h,
    ].join(" "),
  );
  // Mountains/rivers are illustrative, not territorial borders.
  let grid = "";
  for (let lon = 105; lon <= 120; lon += 5) {
    const [x] = projection(lon, 41);
    grid += '<line x1="' + x + '" y1="15" x2="' + x + '" y2="494"/>';
  }
  for (let lat = 25; lat <= 40; lat += 5) {
    const [, y] = projection(101, lat);
    grid += '<line x1="22" y1="' + y + '" x2="682" y2="' + y + '"/>';
  }
  let routes = "";
  for (const route of d.routes || [{ layer: "shen", places: d.route || [] }]) {
    const ids = route.places || route.ids || route.route || [];
    if (route.layer && !s.mapLayers.has(route.layer)) continue;
    const pts = ids
      .map((id) => places.find((x) => x.id === id))
      .filter(Boolean)
      .map((x) => projection(x.lon, x.lat).join(","))
      .join(" ");
    if (pts) routes += '<polyline class="pa-map-route" points="' + pts + '" />';
  }
  const heat = (s.mapLayers.has("essays") ? shown : [])
    .filter((x) => (x.entries || []).length > 2)
    .map((x) => {
      const [a, b] = projection(x.lon, x.lat);
      return (
        '<circle class="pa-map-heat" cx="' +
        a +
        '" cy="' +
        b +
        '" r="' +
        (7 + Math.min(15, x.entries.length)) +
        '"/>'
      );
    })
    .join("");
  sv.innerHTML =
    '<rect width="704" height="510" fill="#efe9d4"/><g class="pa-map-grid">' +
    grid +
    '</g><path d="M30 315 Q100 290 153 326T270 300 415 330 570 300 690 290M30 242 Q100 186 180 210T350 240 490 228 660 208" class="pa-map-river"/><g class="pa-map-mountains">' +
    Array.from(
      { length: 14 },
      (_, i) =>
        '<path d="M' +
        (45 + i * 23) +
        " " +
        (100 + (i % 3) * 31) +
        ' l 12 -20 12 20 10 -14 12 14"/>',
    ).join("") +
    "</g>" +
    routes +
    heat +
    shown
      .map((x) => {
        const [a, b] = projection(x.lon, x.lat);
        return (
          '<g class="pa-map-node ' +
          (x.id === p.id ? "selected" : "") +
          '" tabindex="0" role="button" aria-label="' +
          e(s, x.name) +
          '" data-pa-action="map-select" data-id="' +
          esc(x.id) +
          '" transform="translate(' +
          a +
          " " +
          b +
          ')"><circle r="' +
          (x.id === p.id ? 7 : 4.6) +
          '"/><title>' +
          e(s, x.name) +
          "</title>" +
          (x.id === p.id
            ? '<text x="10" y="-10">' + e(s, x.name) + "</text>"
            : "") +
          "</g>"
        );
      })
      .join("");
  $(s, "#pa-map-detail").innerHTML =
    '<p class="ex-overline">' +
    e(s, p.period) +
    "</p><h3>" +
    e(s, p.name) +
    '</h3><p class="pa-main-text">' +
    e(s, p.description) +
    '</p><p class="pa-coordinate">' +
    p.lat.toFixed(2) +
    "° N · " +
    p.lon.toFixed(2) +
    "° E</p>" +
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
  s.network ??= {
    coords: networkCoordinates(items, d.relations || [], d.groups || []),
    view: camera(),
  };
  const depths = [
    ["1", "一阶关系", "Direct"],
    ["2", "二阶关系", "2 levels"],
    ["3", "三阶关系", "3 levels"],
    ["all", "全部关联", "All related"],
  ];
  panel(
    s,
    "ex-constellation",
    `<div class="pa-person-controls"><label>${txt(s, "查找人物", "Find a person")}<input id="pa-person-search" type="search" placeholder="${txt(s, "姓名或身份…", "Name or role…")}" value="${esc(s.personQuery || "")}"></label><label>${txt(s, "选择人物", "Select person")}<select id="pa-person-select"></select></label></div>
      <div class="pa-filter pa-person-groups"><button data-pa-action="person-group" data-id="all">${txt(s, "全部人物", "All people")}</button>${(d.groups || []).map((g, i) => `<button data-pa-action="person-group" data-id="${esc(g.id)}"><i class="pa-group-dot" style="--node-color:${GROUP_COLORS[i % GROUP_COLORS.length]}"></i>${e(s, g.name)}</button>`).join("")}</div>
      <div class="pa-people-layout">
        <div class="pa-graph-frame">
          <div class="pa-graph-title"><div><span class="ex-overline">${txt(s, "群星关系图", "NETWORK OF PEOPLE")}</span><strong>${items.length} ${txt(s, "位人物", "people")} · ${(d.relations || []).length} ${txt(s, "条关系", "connections")}</strong></div><output id="pa-graph-zoom-value" aria-live="off">1×</output></div>
          <div class="pa-graph-controls" aria-label="${txt(s, "关系深度", "Connection depth")}">${depths.map(([id, zh, en]) => `<button type="button" data-pa-action="graph-depth" data-id="${id}">${txt(s, zh, en)}</button>`).join("")}</div>
          <div class="pa-graph-camera" aria-label="${txt(s, "图谱视角", "Graph camera")}" role="group">
            <button type="button" data-pa-action="graph-zoom" data-id="out" aria-label="${txt(s, "缩小", "Zoom out")}">−</button>
            <input type="range" id="pa-graph-zoom" min="1" max="4" step="0.05" value="1" aria-label="${txt(s, "图谱缩放", "Graph zoom")}">
            <button type="button" data-pa-action="graph-zoom" data-id="in" aria-label="${txt(s, "放大", "Zoom in")}">+</button>
            <button type="button" data-pa-action="graph-focus">${txt(s, "聚焦选中人物", "Focus person")}</button>
            <button type="button" data-pa-action="graph-reset">${txt(s, "复位", "Reset")}</button>
          </div>
          <svg viewBox="0 0 720 480" tabindex="0" role="group" aria-label="${txt(s, "宋代人物关系星图；可用方向键平移、加减键缩放、Home复位", "Song personnel network; arrow keys pan, plus or minus zoom, Home resets")}" id="pa-people-graph"></svg>
          <div class="pa-graph-summary" id="pa-graph-summary" role="status"></div>
          <p class="pa-caption">${txt(s, "点击人物即点亮关联；拖动节点可重排，放大后拖动空白处可平移。双指缩放或 Ctrl 移动滚轮。", "Select a person to illuminate connections; drag a node to rearrange it, or pan the background after zooming. Pinch or Ctrl-scroll to zoom.")}</p>
        </div>
        <article class="pa-detail" id="pa-person-detail"></article>
      </div><div class="pa-timeline" id="pa-timeline"></div>`,
  );
  paintPeople(s);
  timeline(s);
  s.graphCleanup?.();
  s.graphCleanup = wireNetwork(
    $(s, "#pa-people-graph"),
    s.network,
    () => paintGraphCamera(s),
    (id) => updateGraphGeometry(s, id),
    () => resetGraph(s),
  );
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
function updateGraphGeometry(s, id) {
  const [x, y] = s.network.coords.get(id);
  const node = $(s, '.pa-person-node[data-id="' + CSS.escape(id) + '"]');
  node?.setAttribute("transform", `translate(${x} ${y})`);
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
function graphFocus(s) {
  const d = s.data.people,
    depths = relationshipDepths(d.people, d.relations || [], s.person);
  const near = [...depths]
    .filter(
      ([, d]) =>
        d <= Math.min(2, s.graphDepth === "all" ? 2 : Number(s.graphDepth)),
    )
    .map(([id]) => id);
  s.network.view = focusCamera(s.network.coords, s.person, near);
  paintGraphCamera(s);
}
function resetGraph(s) {
  const d = s.data.people;
  s.network.coords = networkCoordinates(
    d.people,
    d.relations || [],
    d.groups || [],
  );
  s.network.view = camera();
  s.graphFocusMode = false;
  s.graphDepth = "1";
  paintPeople(s);
}
function paintPeople(s) {
  const d = s.data.people,
    items = d.people,
    relations = d.relations || [];
  const p = items.find((x) => x.id === s.person) ?? items[0],
    query = (s.personQuery || "").toLowerCase(),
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
    String(!!s.graphFocusMode),
  );
  const select = $(s, "#pa-person-select");
  select.innerHTML =
    (matchIds.has(p.id)
      ? ""
      : `<option value="${esc(p.id)}">${e(s, p.name)}</option>`) +
    matches
      .map((x) => `<option value="${esc(x.id)}">${e(s, x.name)}</option>`)
      .join("");
  select.value = p.id;
  const depths = relationshipDepths(items, relations, p.id);
  const limit = s.graphDepth === "all" ? Infinity : Number(s.graphDepth);
  const isLit = (id) => depths.has(id) && depths.get(id) <= limit;
  const coords = s.network.coords,
    groupIndex = new Map((d.groups || []).map((g, i) => [g.id, i]));
  const lines = relations
    .filter((r) => coords.has(r.from) && coords.has(r.to))
    .map((r) => {
      const [a, b] = coords.get(r.from),
        [c, f] = coords.get(r.to),
        lit = isLit(r.from) && isLit(r.to),
        direct = r.from === p.id || r.to === p.id;
      return `<line class="${lit ? (direct ? "selected" : "lit") : "muted"}" data-from="${esc(r.from)}" data-to="${esc(r.to)}" x1="${a}" y1="${b}" x2="${c}" y2="${f}"><title>${e(s, r.kind)}</title></line>`;
    })
    .join("");
  // Draw dim network first, then active nodes and the selected node above it.
  const ordered = [...items].sort(
    (a, b) =>
      Number(isLit(a.id)) - Number(isLit(b.id)) ||
      Number(a.id === p.id) - Number(b.id === p.id),
  );
  const labels = items
    .filter(
      (x) =>
        x.id === p.id ||
        depths.get(x.id) === 1 ||
        ((s.graphFocusMode || s.network.view.scale >= 2) &&
          isLit(x.id) &&
          depths.get(x.id) === 2) ||
        (query && matchIds.has(x.id)),
    )
    .sort(
      (a, b) =>
        Number(b.id === p.id) - Number(a.id === p.id) ||
        Number(depths.get(b.id) === 1) - Number(depths.get(a.id) === 1),
    )
    .map((x) => ({
      id: x.id,
      name: loc(s, x.name),
      fontSize: x.id === p.id ? 16 : depths.get(x.id) === 1 ? 13 : 12,
    }));
  const placements = placeNetworkLabels(labels, coords);
  const svg = $(s, "#pa-people-graph");
  const activeBefore =
    document.activeElement?.closest?.(".pa-person-node")?.dataset.id;
  svg.innerHTML = `<defs><pattern id="pa-graph-grid" width="30" height="30" patternUnits="userSpaceOnUse"><path d="M30 0H0V30" fill="none" stroke="#d9d8c4" stroke-width=".65"/></pattern><radialGradient id="pa-graph-paper"><stop stop-color="#fdf9ee"/><stop offset="1" stop-color="#eceee1"/></radialGradient></defs><rect width="720" height="480" fill="url(#pa-graph-paper)"/><rect width="720" height="480" fill="url(#pa-graph-grid)"/><g id="pa-graph-content" class="pa-graph-content"><g class="pa-graph-edges">${lines}</g>${ordered
    .map((x) => {
      const [a, b] = coords.get(x.id),
        depth = depths.get(x.id),
        active = x.id === p.id,
        lit = isLit(x.id),
        linked = depth === 1 && lit,
        dim =
          !lit ||
          (group !== "all" && group !== x.group && !active) ||
          (query && !matchIds.has(x.id) && !active);
      const label = placements.get(x.id);
      const radius = active ? 9.5 : linked ? 6.5 : lit ? 5 : 4;
      return `<g class="pa-person-node ${active ? "selected" : linked ? "linked" : lit ? "lit" : "dim"} ${dim && !active ? "faded" : ""}" style="--node-color:${GROUP_COLORS[(groupIndex.get(x.group) ?? 0) % GROUP_COLORS.length]};--light-delay:${Math.min(depth ?? 0, 6) * 75}ms" data-depth="${depth ?? "none"}" data-id="${esc(x.id)}" data-pa-action="person-select" transform="translate(${a} ${b})" tabindex="${active ? 0 : -1}" role="button" aria-pressed="${active}" aria-label="${e(s, x.name)} · ${e(s, x.role)}"><circle class="pa-node-hit" r="13"/>${active ? '<circle class="pa-node-ring" r="15"/>' : ""}<circle class="pa-node-core" r="${radius}"/><title>${e(s, x.name)} · ${e(s, x.role)}</title>${label ? `<text x="${label.dx}" y="${label.dy}" text-anchor="${label.anchor}">${e(s, x.name)}</text>` : ""}</g>`;
    })
    .join("")}</g>`;
  paintGraphCamera(s);
  const count = [...depths.values()].filter(
    (depth) => depth > 0 && depth <= limit,
  ).length;
  const direct = [...depths.values()].filter((depth) => depth === 1).length;
  $(s, "#pa-graph-summary").innerHTML =
    `<strong>${e(s, p.name)}</strong><span>${txt(s, `点亮 ${count} 位 · 直接关联 ${direct} 位`, `${count} illuminated · ${direct} direct`)}</span><span>${txt(s, `筛选 ${matches.length}/${items.length}`, `${matches.length}/${items.length} match`)}</span>`;
  const links = relations
    .filter((r) => r.from === p.id || r.to === p.id)
    .map((r) => ({
      r,
      other: items.find((x) => x.id === (r.from === p.id ? r.to : r.from)),
    }))
    .filter((x) => x.other);
  const graphLevels = [...new Set(depths.values())]
    .sort((a, b) => a - b)
    .filter((level) => level > 0 && level <= limit)
    .map((level) => ({
      level,
      people: items.filter((x) => depths.get(x.id) === level),
    }))
    .filter((x) => x.people.length);
  $(s, "#pa-person-detail").innerHTML =
    `<p class="ex-overline">${e(s, p.role)}</p><h3>${e(s, p.name)}</h3><p class="pa-coordinate">${[p.born, p.died].filter((x) => x != null).join(" – ")}</p><p class="pa-main-text">${e(s, p.description)}</p>${entryLinks(s, p.entries)}${links.length ? `<div class="pa-links"><span>${txt(s, "直接关系", "Direct connections")}</span>${links.map(({ r, other }) => `<button class="ex-text-link" data-pa-action="person-select" data-id="${esc(other.id)}">${e(s, other.name)} · ${e(s, r.kind)}</button>`).join("")}</div>` : ""}${graphLevels
      .filter((g) => g.level > 1)
      .map(
        (g) =>
          `<details class="pa-graph-level"><summary>${txt(s, `${g.level} 阶关系 · ${g.people.length} 位`, `Level ${g.level} · ${g.people.length} people`)}</summary>${g.people.map((other) => `<button class="ex-text-link" data-pa-action="person-select" data-id="${esc(other.id)}">${e(s, other.name)}</button>`).join("")}</details>`,
      )
      .join(
        "",
      )}${!links.length ? `<p class="pa-caption">${txt(s, "现有史料关系图中暂无此人的直接记录。", "No direct connection for this person is recorded in the current graph.")}</p>` : ""}${sourceLink(s, d, p.source)}`;
  if (activeBefore)
    svg
      .querySelector(
        '.pa-person-node[data-id="' + CSS.escape(activeBefore) + '"]',
      )
      ?.focus({ preventScroll: true });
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
      return `<div class="pa-timeline-track-cell pa-track-${position}" ${values.length ? "" : 'data-empty="true"'}>${values.map((x) => `<button class="pa-timeline-event" data-pa-action="timeline-select" data-id="${esc(x.id)}" data-year="${year}" data-track="${esc(track.id)}"><span class="pa-event-track">${e(s, track.name)}</span><b>${e(s, x.title)}</b><span class="pa-event-arrow" aria-hidden="true">↗</span></button>`).join("")}</div>`;
    };
    return `<div class="pa-timeline-row" data-year="${year}"><div class="pa-timeline-year-mark"><span>${year}</span></div>${cards(tracks[0], "song")}${cards(tracks[1], "world")}</div>`;
  };
  $(s, "#pa-timeline").innerHTML =
    `<div class="ex-section-heading"><span class="ex-overline">${txt(s, "960—1279 · 双轨编年", "960–1279 · TWO HISTORICAL TRACKS")}</span><h3>${txt(s, "时代坐标", "Song and world chronology")}</h3><p>${txt(s, "同一年份并列观察宋朝与同期世界，点击事件展开史料。", "Compare Song China and world events by year; select an event to read the record.")}</p></div><div class="pa-timeline-controls"><label>${txt(s, "选择分期", "Period")}<select id="pa-timeline-period">${periods.map(([key, a, b]) => `<option value="${key}" data-start="${a}" data-end="${b}">${key === "all" ? txt(s, "全部年代", "All years") : a + "–" + b}</option>`).join("")}</select></label><label class="pa-timeline-range">${txt(s, "定位年代", "Locate a year")}<input id="pa-timeline-year" type="range" min="${start}" max="${end}" value="${events.find((x) => x.id === s.event)?.year || start}"><output id="pa-timeline-year-value"></output></label><button type="button" data-pa-action="timeline-jump">${txt(s, "前往选中事件", "Jump to selected event")}</button></div><p class="pa-timeline-count" id="pa-timeline-count" role="status"></p><div class="pa-timeline-sheet"><div class="pa-timeline-head"><span class="pa-track-song">${e(s, tracks[0].name)}</span><span class="pa-timeline-head-year">${txt(s, "年份", "Year")}</span><span class="pa-track-world">${e(s, tracks[1].name)}</span></div><div id="pa-timeline-rows">${years.map(row).join("")}</div></div><article class="pa-detail pa-timeline-detail" id="pa-timeline-detail"></article>`;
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
  if (updateSelection && shown.length && !shown.some((x) => x.id === s.event))
    paintTimeline(s, [...shown].sort((a, b) => a.year - b.year)[0].id);
}
function paintTimeline(s, id) {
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
  $(s, "#pa-timeline-year").value = x.year;
  $(s, "#pa-timeline-year-value").textContent = x.year;
  s.root
    .querySelectorAll(".pa-timeline-event")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.id === id)),
    );
  s.root
    .querySelectorAll(".pa-timeline-row")
    .forEach((r) => r.classList.toggle("selected", r === row));
  const detail = $(s, "#pa-timeline-detail");
  detail.innerHTML = `<p class="ex-overline">${x.year} · ${e(s, d.tracks.find((t) => t.id === x.track)?.name)}</p><h3>${e(s, x.title)}</h3><p class="pa-main-text">${e(s, x.description)}</p>${entryLinks(s, x.entries)}${sourceLink(s, d, x.source)}`;
  row.append(detail);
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
    if (a === "map-select") {
      s.mapPlace = id;
      return paintMap(s);
    }
    if (a === "person-select") {
      s.person = id;
      paintPeople(s);
      if (s.graphFocusMode) graphFocus(s);
      return;
    }
    if (a === "graph-depth") {
      s.graphDepth = id;
      paintPeople(s);
      if (s.graphFocusMode) graphFocus(s);
      return;
    }
    if (a === "graph-zoom") {
      s.network.view = zoomAt(
        s.network.view,
        s.network.view.scale * (id === "in" ? 1.3 : 1 / 1.3),
      );
      paintGraphCamera(s);
      return;
    }
    if (a === "graph-focus") {
      s.graphFocusMode = !s.graphFocusMode;
      if (!s.graphFocusMode) s.network.view = camera();
      paintPeople(s);
      if (s.graphFocusMode) graphFocus(s);
      return;
    }
    if (a === "graph-reset") return resetGraph(s);
    if (a === "timeline-jump") {
      $(s, '.pa-timeline-event[aria-pressed="true"]')?.scrollIntoView({
        block: "center",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
      });
      return;
    }
    if (a === "person-group") {
      s.personGroup = id;
      const x = s.data.people.people.find(
        (x) => id === "all" || x.group === id,
      );
      if (x && id !== "all") s.person = x.id;
      paintPeople(s);
      if (s.graphFocusMode) graphFocus(s);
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
      s.person = val;
      paintPeople(s);
      if (s.graphFocusMode) graphFocus(s);
    } else if (el.id === "pa-graph-zoom") {
      s.network.view = zoomAt(s.network.view, Number(val));
      paintGraphCamera(s);
    } else if (el.id === "pa-timeline-period") {
      applyTimelinePeriod(s, val);
    } else if (el.id === "pa-timeline-year") {
      const v = Number(val),
        x = s.data.timeline.events.reduce((a, b) =>
          Math.abs(a.year - v) <= Math.abs(b.year - v) ? a : b,
        );
      paintTimeline(s, x.id);
      $(s, "#pa-timeline-year").value = v;
      $(s, "#pa-timeline-year-value").textContent = v;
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
