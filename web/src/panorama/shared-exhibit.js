/** Shared, route-neutral exhibition primitives. Neither hall imports the other. */
export const workshopIntents = new WeakMap();
const names = [
  ["ex-museum", "国宝长廊", "Museum treasures", "vase"],
  ["ex-hours", "十二时辰", "The twelve hours", "hours"],
  ["ex-map", "山河舆图", "Atlas of Song China", "map"],
  ["ex-constellation", "群星编年", "People & timeline", "armillary"],
  ["ex-books", "典籍馆", "Great works", "canon"],
  ["ex-labs", "格物工坊", "Hands-on workshops", "workshop"],
  ["ex-themes", "全本万象", "All 619 essays", "scroll"],
];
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
const entry = (s, id) => s.catalog.entries.find(row => row.id === id);
const name = (s, id) => {
  const row = entry(s, id);
  return s.readings?.[s.language]?.[id]?.title || (s.language === "en" ? row?.title_en : row?.title) || id;
};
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
  const safe = (ids || []).filter((id) => entry(s, id));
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

function jump(s, id) {
  if (id === "ex-top") {
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
    return;
  }
  s.root.querySelector("#" + id)?.scrollIntoView({
    block: "start",
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
}

// Every approved Met/CMA artifact and the three prologue scenes have a
// generated 560px derivative. Full-resolution viewers retain the originals.
export function thumbnailPath(path) {
  const match = String(path).match(/^(?:\.\/)?assets\/((?:met-song-|cma-song-|experience-)[^/]+\.webp)$/);
  return match ? "assets/thumbs/" + match[1] : path;
}
export { names, galleries, txt, loc, esc, e, icon, $, heading, loadingPanel, entryLinks, sourceLink, panel, button, jump };
