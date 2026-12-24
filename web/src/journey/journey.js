import * as J from "./journey-core.mjs";
import { readingNote } from "./reading-note.js";
import { GOALS, defaults, labGoal } from "./campaign-labs.mjs";
import { renderViz } from "../labs/lab-engine.js";
import { renderExperience, unmountExperience } from "../panorama/experience.js";
import { enhanceLab } from "../labs/labs-v4.js";
import { exportSongCard } from "../share/share-card.mjs";
import { renderChronicles, renderChroniclesLatest, unmountChronicles } from "../chronicles/chronicles.js";

const $ = (s) => document.querySelector(s),
  key = J.STORAGE_KEY,
  labKey = J.LAB_STORAGE_KEY,
  langKey = "mengxi-language";
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const read = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k, v) => {
  try {
    localStorage.setItem(k, v);
    return true;
  } catch {
    return false;
  }
};
let language =
  (
    new URLSearchParams(location.search).get("lang") ||
    read(langKey) ||
    "zh"
  ).replaceAll('"', "") === "en"
    ? "en"
    : "zh";
const t = (zh, en) => (language === "en" ? en : zh),
  localized = (x) =>
    typeof x === "string" ? x : x?.[language] || x?.[0] || "";
const pair = (x) => t(x[0], x[1]),
  fmt = (n) =>
    Number(n || 0).toLocaleString(language === "en" ? "en-US" : "zh-CN");
const CHRONICLE_HASH = /^#\/chronicles(?:\/([a-z0-9-]+))?\/?$/;
const route = () => {
  const url = new URL(location.href), v = url.searchParams.get("view");
  return /^#\/chronicles(?:\/|$)/.test(url.hash)
    ? "chronicles"
    : /^#(?:entry\/|explore)/.test(url.hash)
      ? "essays"
      : ["learn", "experience", "essays", "chronicles"].includes(v)
        ? v : "home";
};
function chronicleRoute() {
  const url = new URL(location.href);
  const match = url.hash.match(CHRONICLE_HASH);
  if (match) return match[1] || null;
  const slug = url.searchParams.get("chronicle");
  return slug && /^[a-z0-9-]+$/.test(slug) ? slug : null;
}
function galleryTarget() {
  const url = new URL(location.href);
  return {
    person: url.searchParams.get("person") || null,
    timeline: url.searchParams.get("timeline") || null,
  };
}
let view = route(),
  legacyEntry = location.hash.match(/^#entry\/(MX\d{3})$/)?.[1] || null,
  chronicleSlug = chronicleRoute(),
  pendingGalleryTarget = view === "experience" ? galleryTarget() : {},
  restoredChronicle = null,
  latestObserver = null,
  renderGeneration = 0;
let catalog,
  course,
  state,
  locale,
  readings,
  started = false,
  labValues = {},
  feedback = null,
  journalOpen = false,
  selectedChoice = null,
  labCleanup = null,
  achievementOpen = false,
  courseLoading = null,
  questionLoader = null;
// An article opened from Song China has its own history entry; the immediately
// preceding entry carries the source view (not a generic global "last page").
let pendingSongSnapshot = view === "experience" ? history.state?.songSnapshot : null,
  returningToSong = false;
history.scrollRestoration = "manual";
function captureChroniclePosition() {
  const mast = $("#masthead")?.getBoundingClientRect().bottom || 0;
  const line = Math.min(window.innerHeight * 0.55, mast + 36);
  const blocks = Array.from(document.querySelectorAll("#chronicles [data-chr-block]"));
  const block = blocks.find(n=>n.getBoundingClientRect().top >= mast + 8 && n.getBoundingClientRect().top < Math.min(window.innerHeight, line+180))
    || blocks.find(n=>n.getBoundingClientRect().bottom > line && n.getBoundingClientRect().top < window.innerHeight);
  const disclosure = $("#chronicles .chr-all-notes");
  const active = document.activeElement;
  const noteLink = active?.closest?.("#chronicles .chr-all-notes [data-chr-destination]");
  return {slug:chronicleSlug,scrollY:window.scrollY,
    block: block?.dataset.chrBlock ?? null,
    offset:block ? block.getBoundingClientRect().top : 0,
    notesOpen: !!disclosure?.open,
    noteFocus:noteLink ? {kind:noteLink.dataset.chrDestination,target:noteLink.dataset.chrTarget} : null};
}
function restoreChroniclePosition(snapshot) {
  if (!snapshot || snapshot.slug !== chronicleSlug) return;
  requestAnimationFrame(() => {
    const disclosure = $("#chronicles .chr-all-notes");
    if (disclosure && snapshot.notesOpen) disclosure.open = true;
    const block = snapshot.block !== null && /^\d+$/.test(String(snapshot.block))
      ? $("#chronicles [data-chr-block='"+snapshot.block+"']") : null;
    window.scrollTo({top:block ? window.scrollY + block.getBoundingClientRect().top - snapshot.offset : snapshot.scrollY || 0,behavior:"instant"});
    if (snapshot.noteFocus && disclosure?.open) {
      const link = Array.from(disclosure.querySelectorAll("[data-chr-destination]")).find(el =>
        el.dataset.chrDestination === snapshot.noteFocus.kind && el.dataset.chrTarget === snapshot.noteFocus.target);
      if (link) link.focus({preventScroll:true});
    }
  });
}
function go(next, entry = null, songSource = null, options = {}) {
  if (!["home", "learn", "experience", "essays", "chronicles"].includes(next)) return;
  if (next === "essays" && view === "essays" && !entry)
    unmountExperience($("#experience"), { reset: true });
  const contextual = view === "experience" && ["essays","chronicles"].includes(next) && entry && songSource;
  const fromChronicles = view === "chronicles" && ["essays","experience"].includes(next);
  if (contextual)
    history.replaceState({ ...history.state, songSnapshot: songSource }, "");
  if (view === "chronicles" && (next !== "chronicles" || entry !== chronicleSlug))
    history.replaceState({ ...history.state, chronicleSnapshot: captureChroniclePosition() }, "");
  const url = new URL(location.href);
  for (const p of ["view","person","timeline","chronicle"]) url.searchParams.delete(p);
  if (next !== "home" && next !== "chronicles") url.searchParams.set("view", next);
  if (next === "experience") {
    if (options.person) url.searchParams.set("person", options.person);
    if (options.timeline) url.searchParams.set("timeline", options.timeline);
  }
  url.hash = next === "chronicles"
    ? "/chronicles" + (entry ? "/" + entry : "")
    : next === "essays" && entry ? "entry/" + entry : "";
  const nextState = contextual
    ? { songReturn: { entry, section: songSource.section } }
    : fromChronicles ? { chronicleReturn: { slug: chronicleSlug } } : {};
  if (url.href !== location.href) history.pushState(nextState, "", url);
  else history.replaceState(nextState, "", url);
  pendingSongSnapshot = null;
  restoredChronicle = null;
  pendingGalleryTarget = next === "experience" ? galleryTarget() : {};
  view = next;
  legacyEntry = next === "essays" ? entry : null;
  chronicleSlug = next === "chronicles" ? entry : null;
  window.scrollTo({ top: 0, behavior: "instant" });
  openRoute();
}
function returnToSong() {
  if (!["essays","chronicles"].includes(view) || !history.state?.songReturn || returningToSong) return;
  returningToSong = true;
  history.back();
}
function returnToChronicle() {
  if (!["essays","experience"].includes(view) || !history.state?.chronicleReturn || returningToSong) return;
  returningToSong = true;
  history.back();
}
window.addEventListener("popstate", () => {
  returningToSong = false;
  view = route();
  legacyEntry = location.hash.match(/^#entry\/(MX\d{3})$/)?.[1] || null;
  chronicleSlug = view === "chronicles" ? chronicleRoute() : null;
  pendingSongSnapshot = view === "experience" ? history.state?.songSnapshot : null;
  pendingGalleryTarget = view === "experience" && !pendingSongSnapshot ? galleryTarget() : {};
  restoredChronicle = view === "chronicles" ? history.state?.chronicleSnapshot : null;
  if (pendingSongSnapshot || restoredChronicle || history.state?.songReturn || history.state?.chronicleReturn) {
    const url = new URL(location.href);
    if (url.searchParams.get("lang") !== language) {
      url.searchParams.set("lang", language);
      history.replaceState(history.state, "", url);
    }
  }
  window.scrollTo({ top: 0, behavior: "instant" });
  openRoute();
});

const icons = {
  strategy: "court",
  atlas: "landscape",
  artifact: "workshop",
  theater: "scholar",
  audio: "guqin",
  scilab: "armillary",
  court: "canon",
  xfiles: "lantern",
};
// The illustrations are local Song-style artwork; text remains the accessible label.
const img = (id, cls = "icon") =>
  '<img class="' +
  cls +
  '" src="./assets/illustrations/' +
  id +
  '.webp" alt="" width="224" height="224" decoding="async"' +
  (id === "brand" ? '' : ' loading="lazy"') +
  ">";
const b = (a, label, cls = "primary", attributes = "") =>
  '<button class="button ' +
  cls +
  '" data-action="' +
  esc(a) +
  '" ' +
  attributes +
  ">" +
  esc(label) +
  "</button>";
const join = (a, ...rest) => [a, ...rest].filter(Boolean).join(" · ");
const scenes = {
  strategy: [
    "录事梁简将一卷旧档交到你手中。汴京的天街、税册与礼仪正等着你找出其中的秩序。",
    "Liang the clerk hands you a bundle of records. The offices and streets of Bianjing await your investigation.",
  ],
  theater: [
    "茶楼里，清言邀你听完一段士人旧闻，再将它写进见闻簿。",
    "In a teahouse, Qingyan invites you to hear the scholars’ stories and record what you discover.",
  ],
  atlas: [
    "行脚客阿岚沿江而行，带你辨认山川物产，记录各地风土。",
    "Lan, a travelling scholar, guides you along the rivers to document landscapes, local products and customs.",
  ],
  artifact: [
    "匠师闻墨在长桌摆出众多器物。请看它们如何制成，又如何进入宋人的生活。",
    "Artisan Wen displays objects on a long table. Discover how they were made and used.",
  ],
  audio: [
    "乐师拨动弦音，请你从音律笔记寻找和鸣的规律。",
    "A musician plucks a string and asks you to discover the patterns of tuning.",
  ],
  court: [
    "书院藏着互相矛盾的文书。请分辨记载与推论，从细节中找出证据。",
    "The archive holds conflicting records. Separate observation from inference and trace the evidence.",
  ],
  xfiles: [
    "灯下的异闻簿将奇异传说与观察并列。逐条追问，重建所见与所闻。",
    "By lantern light, a collection of wonders awaits. Trace the observations and stories one by one.",
  ],
  scilab: [
    "司天台的星图已展开。你将结合计算与实验，收好长卷最后一批线索。",
    "The observatory unfurls its star chart. Use calculations and experiments to complete your scroll.",
  ],
};
const ranks = [
  ["游学初入", "New traveller"],
  ["汴京学徒", "Bianjing apprentice"],
  ["见闻录事", "Keeper of accounts"],
  ["山河访客", "Landscape traveller"],
  ["百工传人", "Artisan scholar"],
  ["明律知音", "Music scholar"],
  ["考据学士", "Scholar of evidence"],
  ["博物通士", "Natural historian"],
  ["梦溪学士", "DreamPool scholar"],
];
const rank = (p) => pair(ranks[Math.min(8, p.chaptersCompleted)]);
const progress = () => J.getProgress(state, course);
const step = () => J.nextStep(state, course);
const persist = () => {
  if (!write(key, JSON.stringify({ started, state })))
    notice(
      t(
        "无法保存进度，请导出存档。",
        "Progress could not be saved. Export your journal.",
      ),
    );
};
let timer;
function notice(msg) {
  $("#notice").textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#notice").textContent = ""), 4000);
}
function setLang(l) {
  if (view === "chronicles") restoredChronicle = captureChroniclePosition();
  language = l;
  write(langKey, l);
  const url = new URL(location.href);
  url.searchParams.set("lang", l);
  history.replaceState(history.state, "", url);
  render();
}
function focusLesson() {
  const el = $("#lesson");
  el?.focus({ preventScroll: true });
  $(".chapter-heading")?.scrollIntoView({
    block: "start",
    behavior: "instant",
  });
}
function update(next, focus = true) {
  state = next;
  feedback = null;
  selectedChoice = null;
  persist();
  render();
  if (focus) focusLesson();
}
function header() {
  document.documentElement.lang = t("zh-Hans", "en");
  $("#skip").textContent = t("跳到正文", "Skip to content");
  document.title = t(
    "梦溪万象 · 大宋长卷",
    "DreamPool OS · Song Dynasty Scroll",
  );
  const nav = (role, label) =>
    b(
      role,
      label,
      "nav-tool" +
        ((role === "start" && view === "learn") ||
        (role === "experience" && view === "experience") ||
        (role === "essays" && view === "essays") ||
        (role === "chronicles" && view === "chronicles") ||
        (role === "home" && view === "home")
          ? " active"
          : ""),
      'aria-current="' +
        ((role === "start" && view === "learn") ||
        (role === "experience" && view === "experience") ||
        (role === "essays" && view === "essays") ||
        (role === "chronicles" && view === "chronicles") ||
        (role === "home" && view === "home")
          ? "page"
          : "false") +
        '"',
    );
  $("#masthead").innerHTML =
    '<button class="brand" data-action="home" aria-label="' +
    t("返回主页", "Return Home") +
    '">' +
    img("brand", "brand-mark") +
    "<span><strong>" +
    t("梦溪万象", "DreamPool OS") +
    "</strong><small>" +
    t("大宋长卷", "The Song dynasty scroll") +
    '</small></span></button><div class="header-actions"><nav class="global-nav" aria-label="' +
    t("主导航", "Main navigation") +
    '">' +
    nav("home", t("主页", "Home")) +
    nav("start", t("学习", "Learn")) +
    nav("experience", t("大宋风华", "Song China")) +
    nav("essays", t("梦溪笔谈", "Essays")) +
    nav("chronicles", t("梦溪别录", "Chronicles")) +
    "</nav>" +
    b(
      "language",
      t("English", "简体中文"),
      "secondary",
      'aria-label="' + t("Switch to English", "切换中文") + '"',
    ) +
    "</div>";
  $("#footer").innerHTML =
    "<span>" +
    t(
      "梦溪万象 · 沈括《梦溪笔谈》",
      "DreamPool OS · Shen Kuo’s Dream Pool Essays",
    ) +
    '</span><a href="https://github.com/gitxuexue/mengxi-os" target="_blank" rel="noopener noreferrer">GitHub</a>';
}
function hero() {
  $("#hero").hidden = view !== "home";
  const galleries = $("#home-galleries"), latest = $("#home-latest");
  galleries.hidden = latest.hidden = view !== "home";
  latestObserver?.disconnect(); latestObserver = null;
  if (view !== "home") {
    unmountChronicles(latest); latest.innerHTML=""; galleries.innerHTML="";
    return;
  }
  let priorRead = 0;
  if (course && state) priorRead = progress().read;
  else {
    try {
      const old = JSON.parse(read(key) || "null");
      if (
        old?.started &&
        old.state?.release === J.JOURNEY_RELEASE &&
        old?.state?.read
      ) {
        started = true;
        priorRead = Math.min(
          619,
          Object.keys(old.state.read).filter(
            (id) => /^MX\d{3}$/.test(id) && old.state.read[id] === true,
          ).length,
        );
      }
    } catch {}
  }
  const progressLabel = started
    ? t(
        "续学 · 已阅 " + priorRead + " / 619",
        "Resume · " + priorRead + " / 619 read",
      )
    : t("学习 · 开启长卷", "Learn · Begin the journey");
  $("#hero").innerHTML =
    '<div class="hero-copy"><p class="eyebrow">' +
    t("北宋 · 梦溪纪行 · 1088", "NORTHERN SONG · 1088") +
    "</p><h1>" +
    t("梦溪万象", "DreamPool") +
    "</h1><h2>" +
    t("一部奇书，万象大宋。", "One extraordinary book. A whole world.") +
    '</h2><p class="lead">' +
    t(
      "从汴京市井到星辰山河，走进沈括生活的大宋。读原典、观风华、动手求知，也在那些真性情的人生里，读懂一个时代。",
      "Enter Shen Kuo’s world: the streets of Bianjing, rivers and stars. Read the classics, explore a living civilisation, learn by doing, and discover the lives behind the age.",
    ) +
    '</p><div class="hero-actions">' +
    b("start", progressLabel + " →", "primary", 'id="home-learn"') +
    b(
      "reset-learning",
      t("重置学习进度", "Start over"),
      "secondary progress-reset",
    ) +
    '</div><div class="hero-meta"><span>' +
    img("book") +
    t("619 条原典", "619 essays") +
    "</span><span>" +
    img("map") +
    t("八卷旅程", "8 chapters") +
    "</span><span>" +
    img("workshop") +
    t("28 个工坊", "28 workshops") +
    "</span></div></div>";
  const cards = [
    ["start","home-learn-gallery","workshop",t("学习","Learning"),t("学方法","Learn by doing"),t("八卷求知 · 66课 · 28工坊","8 chapters · 66 lessons · 28 workshops")],
    ["experience","home-explore","map",t("大宋风华","Song China"),t("观器物","Explore the world"),t("器物、山河、群星与编年","Treasures, maps, people and timelines")],
    ["essays","home-essays","book",t("梦溪笔谈","Essays"),t("查原典","Read the source"),t("619则 · 双语精读","619 entries · bilingual readings")],
    ["chronicles","home-chronicles","scholar",t("梦溪别录","Chronicles"),t("读人心","Discover the lives"),t("原创长文 · 人物与文明","Original longform · lives and culture")],
  ];
  galleries.innerHTML = '<div class="home-gallery-heading"><p class="eyebrow">'+t("四主馆 · 自由选择","FOUR GALLERIES")+'</p><h2>'+t("从你感兴趣的一馆开始","Choose a gallery")+'</h2></div><div class="home-gallery-grid">'+cards.map(([action,id,art,title,verb,desc])=>
    '<button class="home-gallery-card" id="'+id+'" data-action="'+action+'">'+img(art,"home-gallery-art")+'<span><small>'+esc(verb)+'</small><strong>'+esc(title)+'</strong><span class="home-gallery-desc">'+esc(desc)+'</span></span><span class="home-gallery-arrow" aria-hidden="true">→</span></button>'
  ).join("")+'</div>';
  unmountChronicles(latest);
  galleries.setAttribute("aria-label",t("四主馆","Four galleries"));
  latest.setAttribute("aria-label",t("梦溪别录最新刊载","Latest chronicles"));
  latest.innerHTML = '<div class="home-latest-placeholder"><span>'+t("梦溪别录 · 最新刊载","CHRONICLES · LATEST")+'</span> '+b("chronicles",t("浏览全部 →","Browse all →"),"secondary")+'</div>';
  const showLatest = () => {
    latestObserver?.disconnect(); latestObserver = null;
    if (view === "home") renderChroniclesLatest({root:latest,language,onNavigate:(slug)=>go("chronicles",slug)});
  };
  if ("IntersectionObserver" in window) {
    latestObserver = new IntersectionObserver(entries => { if(entries.some(e=>e.isIntersecting)) showLatest(); });
    latestObserver.observe(latest);
  } else showLatest();
}
function getCh(s) {
  return (
    course.chapters.find((x) => x.id === s.chapterId) || course.chapters.at(-1)
  );
}
function achievements(p) {
  const earned = p.achievements.filter((a) => a.earned).length;
  return (
    '<details class="achievement-board" ' +
    (achievementOpen ? "open" : "") +
    "><summary>" +
    img("seal") +
    t("宋韵十二印", "Twelve Song seals") +
    " · " +
    earned +
    '/12</summary><div class="achievement-grid">' +
    p.achievements
      .map(
        (a) =>
          '<div class="achievement-card ' +
          (a.earned ? "earned" : "") +
          '">' +
          img("badge-" + a.id) +
          "<div><strong>" +
          esc(localized(a.title)) +
          "</strong><small>" +
          esc(localized(a.description)) +
          '</small></div><span aria-label="' +
          t(
            a.earned ? "已获得" : "待获得",
            a.earned ? "Earned" : "Not yet earned",
          ) +
          '">' +
          (a.earned ? "✓" : "○") +
          "</span></div>",
      )
      .join("") +
    "</div></details>"
  );
}
function shareButton() {
  return b(
    "share",
    t("导出宋韵成就长图", "Export achievement poster"),
    "secondary share-action",
  );
}
async function shareProgress() {
  const p = progress(),
    s = step(),
    title = t("梦溪万象 · 宋韵长卷", "DreamPool · Song Scroll"),
    quote = s.entryId
      ? readings[language][s.entryId].title
      : t("一部奇书，万象大宋。", "One extraordinary book. A whole world.");
  const stats = [
    { label: t("检索掌握", "Retrieval mastery"), value: p.mastered + "/619" },
    {
      label: t("知识印章", "Chapter seals"),
      value: p.chaptersCompleted + "/8",
    },
    { label: t("百工印", "Workshop seals"), value: p.labsCompleted + "/28" },
    {
      label: t("宋韵成就", "Achievements"),
      value: p.achievements.filter((x) => x.earned).length + "/12",
    },
    {
      label: t("首次答对率", "First-pass accuracy"),
      value: percent(p.firstPassRate),
    },
  ];
  try {
    await exportSongCard({
      language,
      title,
      subtitle: rank(p),
      stats,
      quote,
      kind: "learning",
    });
    notice(t("宋韵长图已生成。", "Achievement poster created."));
  } catch {
    notice(
      t("长图生成失败，请重试。", "Could not create the poster. Try again."),
    );
  }
}
function aside(s, p) {
  const ch = getCh(s);
  return (
    '<aside class="journey-aside"><div class="chapter-strip"><div class="eyebrow">' +
    t("大宋长卷", "THE SONG SCROLL") +
    "</div><h2>" +
    t("我的旅程", "My journey") +
    '</h2><div class="player-rank">' +
    img("seal") +
    "<div><strong>" +
    rank(p) +
    "</strong><small>" +
    t("知识印章", "Knowledge seals") +
    " " +
    p.chaptersCompleted +
    "/8 · " +
    t("声望", "Renown") +
    " " +
    fmt(p.correct + 5 * p.labsCompleted) +
    '</small></div></div><ol class="chapter-list">' +
    course.chapters
      .map((x, i) => {
        let completed = i < p.chaptersCompleted,
          active = x.id === ch.id && s.kind !== "complete" && !completed;
        return (
          '<li class="chapter-item ' +
          (completed ? "completed" : active ? "active" : "") +
          '" ' +
          (active ? 'aria-current="step"' : "") +
          ">" +
          img(icons[x.id] || "map") +
          "<div><small>" +
          t("第", "CHAPTER ") +
          (i + 1) +
          t("卷", "") +
          "</small><strong>" +
          esc(localized(x.title)) +
          '</strong></div><span aria-hidden="true">' +
          (completed ? "✓" : active ? "●" : "○") +
          "</span></li>"
        );
      })
      .join("") +
    '</ol></div><div class="journal"><details ' +
    (journalOpen ? "open" : "") +
    ' id="journal"><summary>' +
    img("quill") +
    t("行囊与存档", "Journal & save") +
    '</summary><div class="review-grid"><span>' +
    t("已阅", "Read") +
    " <b>" +
    p.read +
    "/619</b></span><span>" +
    t("已掌握", "Mastered") +
    " <b>" +
    p.mastered +
    "/619</b></span><span>" +
    t("工坊印", "Workshop seals") +
    " <b>" +
    p.labsCompleted +
    "/28</b></span><span>" +
    t("首次答对率", "First-pass accuracy") +
    " <b>" +
    percent(p.firstPassRate) +
    '</b></span></div><div class="lesson-actions">' +
    b("export", t("导出存档", "Export save"), "secondary") +
    b("import", t("载入存档", "Import save"), "secondary") +
    b(
      "reset-learning",
      t("重置学习进度", "Start over"),
      "secondary progress-reset",
    ) +
    shareButton() +
    '<input type="file" accept=".json,application/json" id="import-file" hidden></div></details>' +
    achievements(p) +
    "</div></aside>"
  );
}
function percent(n) {
  return Math.round((Number(n) || 0) * 100) + "%";
}
function original(e) {
  return (
    '<details class="original"><summary>' +
    t("古文原典 · " + e.id, "Original Chinese · " + e.id) +
    "</summary><blockquote>" +
    esc(e.text) +
    '</blockquote><a target="_blank" rel="noopener noreferrer" href="' +
    esc(e.source_url) +
    '">' +
    t("原典出处", "Source edition") +
    " ↗</a></details>"
  );
}
function reading(s) {
  const e = course.entries[s.entryId],
    r = readings[language][s.entryId];
  const label =
    s.kind === "correction"
      ? t("温故 · 纠错", "REVISIT · CORRECTION")
      : t("寻访 · " + e.id, "DISCOVERY · " + e.id);
  const category = t(
      e.category,
      locale.categories?.[e.category] || e.section_en,
    ),
    ch = getCh(s);
  let tip = "";
  if (s.kind === "correction") {
    const q = J.getQuestion(s, course, language),
      correct = q.options.find((x) => x.id === q.answerId);
    tip =
      '<div class="feedback incorrect"><strong>' +
      t("温故 · 关键线索", "Review · key clue") +
      "</strong><p>" +
      esc(q.stem) +
      "</p><p>" +
      esc(correct?.text) +
      "</p><small>" +
      t("稍后将重新考查。", "You will be tested on it again shortly.") +
      "</small></div>";
  }
  return (
    '<div class="lesson-meta"><span>' +
    esc(label) +
    "</span><span>" +
    esc(category) +
    "</span></div><h2>" +
    esc(r.title) +
    "</h2>" +
    tip +
    '<div class="reading reading-story"><p>' +
    esc(r.text) +
    "</p></div>" +
    original(e) +
    readingNote(r, language) +
    '<div class="lesson-actions">' +
    b(
      "read",
      s.kind === "correction"
        ? t("记住线索，继续 →", "Remember the clue →")
        : t("我已读懂，开始调查 →", "I understand. Investigate →"),
    ) +
    "</div>"
  );
}
// Four narrative challenge presentations; only the chosen answer is graded.
const challengeStyles = {
  fact_recall: {
    icon: "workshop",
    label: ["格物观察", "Observation"],
    prefix: ["解释", "Explanation"],
    commit: null,
  },
  courtroom_debunk: {
    icon: "book",
    label: ["辨证公堂", "Evidence hearing"],
    prefix: ["证词", "Testimony"],
    commit: ["宣判 · 采信此证", "Deliver judgment"],
  },
  policy_dilemma: {
    icon: "quill",
    label: ["奏议案牍", "Civic archive"],
    prefix: ["奏议", "Memorial"],
    commit: ["呈交 · 确认记载", "Submit the memorial"],
  },
  literati_wit: {
    icon: "lantern",
    label: ["茶楼问答", "Scholar exchange"],
    prefix: ["回应", "Reply"],
    commit: null,
  },
};
function question(s) {
  const q = J.getQuestion(s, course, language),
    style = challengeStyles[q.type];
  const labels = {
    recall: t("调查 · 回忆线索", "INVESTIGATION · RECALL"),
    review: t("温故 · 巩固记忆", "REVIEW · RETRIEVAL"),
    exam: t("考据 · 章节验收", "EXAM · MASTERY"),
    final: t("梦溪会试 · 跨卷回忆", "FINAL EXAM · CROSS-CHAPTER RECALL"),
  };
  const options = q.options
    .map(
      (x, i) =>
        '<button data-action="' +
        (style.commit ? "pick-answer" : "answer") +
        '" data-choice="' +
        esc(x.id) +
        '" aria-pressed="' +
        (selectedChoice === x.id) +
        '"><span class="option-letter">' +
        String.fromCharCode(65 + i) +
        '</span><span><small class="choice-kind">' +
        esc(pair(style.prefix)) +
        "</small>" +
        esc(x.text) +
        "</span></button>",
    )
    .join("");
  const context = q.clue
    ? '<blockquote class="challenge-clue"><small>' +
      t("案中已有线索", "Recorded clue") +
      "</small><p>" +
      esc(q.clue) +
      "</p></blockquote>"
    : "";
  const role =
    q.type === "literati_wit"
      ? '<div class="challenge-speaker">' +
        t("学友发问", "A fellow traveller asks") +
        "</div>"
      : "";
  const actions = style.commit
    ? '<div class="lesson-actions challenge-decision">' +
      b(
        "commit-answer",
        pair(style.commit),
        "primary",
        selectedChoice ? "" : "disabled",
      ) +
      "</div>"
    : "";
  return (
    '<div class="lesson-meta"><span>' +
    esc(labels[s.mode] || labels.recall) +
    "</span><span>" +
    esc(s.entryId || "") +
    '</span></div><div class="challenge" data-challenge="' +
    q.type +
    '"><div class="challenge-heading">' +
    img(style.icon) +
    "<span>" +
    esc(pair(style.label)) +
    "</span></div><h2>" +
    esc(q.prompt) +
    '</h2><div class="question">' +
    role +
    '<p class="reading">' +
    esc(q.stem) +
    "</p>" +
    context +
    '<div class="options">' +
    options +
    "</div></div>" +
    actions +
    "</div>"
  );
}
function decisionResult() {
  if (!feedback) return "";
  const q = J.getQuestion(feedback.step, course, language),
    choice = q.options.find((x) => x.id === q.answerId),
    style = challengeStyles[q.type];
  const label =
    q.type === "policy_dilemma"
      ? t("史料回批", "Recorded outcome")
      : q.type === "courtroom_debunk"
        ? t("证据采信", "Evidence accepted")
        : q.type === "literati_wit"
          ? t("学友赞许", "A scholar’s approval")
          : t("观察核实", "Observation verified");
  return (
    '<div class="feedback correct challenge-result" role="status"><strong>' +
    img(style.icon) +
    esc(label) +
    "</strong><p>" +
    esc(choice?.text) +
    "</p><small>" +
    t("线索归档 · 声望 +1", "Clue recorded · Renown +1") +
    "</small></div>"
  );
}
function answerChoice(s, id) {
  const q = J.getQuestion(s, course, language),
    correct = id === q.answerId;
  state = J.answerStep(state, course, id);
  feedback = correct ? { step: s } : null;
  selectedChoice = null;
  persist();
  render();
  focusLesson();
}
function workshop(s) {
  const l = course.labs[s.labId],
    g = GOALS[s.labId],
    values = labValues[l.id] ?? (labValues[l.id] = defaults(l)),
    loc = locale.labs?.[l.id];
  return (
    '<div class="lesson-meta"><span>' +
    t("百工 · 实作订单", "WORKSHOP · COMMISSION") +
    "</span><span>" +
    esc(s.labId) +
    "</span></div><h2>" +
    esc(pair(g.title)) +
    '</h2><p class="reading">' +
    esc(pair(g.brief)) +
    "</p><details><summary>" +
    t("提示与公式", "Hint & equation") +
    "</summary><p>" +
    esc(pair(g.hint)) +
    "</p><code>" +
    esc(
      t(
        l.formula,
        l.id === "declination"
          ? "Magnetic heading = (true heading − D) mod 360°"
          : l.formula,
      ),
    ) +
    '</code></details><div class="workshop-grid"><div class="workshop-controls">' +
    l.params
      .map((p) => {
        const label = t(p.label, loc?.params?.[p.key] || p.label_en || p.key);
        return (
          '<label class="workshop-range"><span>' +
          esc(label) +
          " · " +
          esc(unit(p.unit)) +
          '</span><div><input type="range" aria-label="' +
          esc(label) +
          '" min="' +
          p.min +
          '" max="' +
          p.max +
          '" step="' +
          p.step +
          '" value="' +
          values[p.key] +
          '" data-param="' +
          p.key +
          '"><input type="number" aria-label="' +
          esc(label) +
          " " +
          t("精确值", "exact value") +
          '" min="' +
          p.min +
          '" max="' +
          p.max +
          '" step="' +
          p.step +
          '" value="' +
          values[p.key] +
          '" data-param="' +
          p.key +
          '"></div></label>'
        );
      })
      .join("") +
    '</div><div><div id="workshop-viz"></div><div id="workshop-results" class="review-grid"></div></div></div><div id="lab-feedback" class="feedback" role="status"></div><div class="lesson-actions">' +
    b(
      "lab-submit",
      t("交付订单，继续旅程 →", "Deliver commission →"),
      "primary",
      'id="lab-submit" disabled',
    ) +
    b("lab-reset", t("重置参数", "Reset"), "secondary") +
    "</div>"
  );
}
function unit(u) {
  return t(
    u,
    {
      人: "people",
      份: "copies",
      枚: "pieces",
      日: "days",
      件: "items",
      克: "g",
      毫米: "mm",
      米: "m",
      厘米: "cm",
      度: "°",
      秒: "s",
      分钟: "min",
      小时: "h",
      年: "years",
      层: "levels",
      单位: "units",
      次: "steps",
      倍: "×",
      步: "steps",
      赫兹: "Hz",
      勒克斯: "lux",
    }[u] || u,
  );
}
function stopLab() {
  if (labCleanup) {
    labCleanup();
    labCleanup = null;
  }
}
function refreshLab(s) {
  stopLab();
  const l = course.labs[s.labId],
    loc = locale.labs?.[l.id],
    p = labValues[l.id];
  try {
    const r = labGoal(l, p),
      viz = $("#workshop-viz");
    viz.innerHTML = renderViz(
      { ...l, title: t(l.title, loc?.title || l.id) },
      r.params,
      r.output,
      language,
    );
    $("#workshop-results").innerHTML = l.outputs
      .map(
        (o) =>
          "<span>" +
          esc(t(o.label, loc?.outputs?.[o.key] || o.label_en || o.key)) +
          "<b>" +
          (typeof r.output[o.key] === "string"
            ? esc(r.output[o.key])
            : Number(r.output[o.key]).toLocaleString(
                language === "en" ? "en-US" : "zh-CN",
                { maximumFractionDigits: 3 },
              )) +
          " " +
          esc(unit(o.unit)) +
          "</b></span>",
      )
      .join("");
    $("#lab-feedback").className = "feedback " + (r.pass ? "correct" : "");
    $("#lab-feedback").textContent = r.pass
      ? t(
          "目标达成，获得工坊印。",
          "Commission fulfilled. Earn your workshop seal.",
        )
      : t("调整参数使结果符合订单。", "Adjust the controls to meet the order.");
    $("#lab-submit").disabled = !r.pass;
    labCleanup = enhanceLab(viz, l, r.params, r.output, language);
  } catch {
    $("#lab-feedback").textContent = t(
      "请输入范围内的数值。",
      "Enter a value within the allowed range.",
    );
    $("#lab-submit").disabled = true;
  }
}
function chapter(s, p) {
  const ch = getCh(s),
    l = ch.lessons.find((x) => x.id === s.lessonId);
  const whole = s.boundary === "chapter";
  if (s.boundary === "final")
    return (
      '<div class="lesson-meta">' +
      t("梦溪会试 · 结卷", "FINAL EXAM · COMPLETE") +
      "</div>" +
      img("badge-final-exam", "reward-icon") +
      "<h2>" +
      t("八卷融会，梦溪万象", "Eight chapters. One completed scroll.") +
      '</h2><div class="review-grid"><span>' +
      t("会试首次答对率", "Final exam first-pass accuracy") +
      " <b>" +
      percent(p.finalFirstPassRate) +
      "</b></span><span>" +
      t("会试通关", "Final exam passed") +
      " <b>" +
      p.finalPassed +
      "/" +
      p.finalTotal +
      '</b></span></div><div class="lesson-actions">' +
      b("advance", t("完成长卷 →", "Complete the scroll →")) +
      shareButton() +
      "</div>"
    );
  return (
    '<div class="lesson-meta">' +
    t("卷尾 · 里程碑", "MILESTONE") +
    "</div>" +
    img(whole ? icons[ch.id] || "seal" : "book", "reward-icon") +
    "<h2>" +
    esc(localized(whole ? ch.title : l?.title || ch.title)) +
    " · " +
    t("通关", "Complete") +
    '</h2><p class="reading">' +
    (whole
      ? t(
          "这一卷的线索已全部归档。你获得了新的知识印章，下一卷的世界正在展开。",
          "Every clue in this chapter is filed. You have earned a knowledge seal; the next chapter awaits.",
        )
      : t(
          "一段旅途已完成。把刚刚学到的事记进行囊，继续求知。",
          "Another part of the journey is complete. Keep what you have learned and continue.",
        )) +
    '</p><div class="review-grid"><span>' +
    t("已掌握", "Mastered") +
    " <b>" +
    p.mastered +
    "/619</b></span><span>" +
    t("工坊印", "Workshop seals") +
    " <b>" +
    p.labsCompleted +
    "/28</b></span><span>" +
    t("已通关小节", "Lessons complete") +
    " <b>" +
    p.lessonsCompleted +
    '</b></span></div><div class="lesson-actions">' +
    b("advance", t("继续长卷 →", "Continue the scroll →")) +
    (whole ? shareButton() : "") +
    "</div>"
  );
}
function complete(p) {
  return (
    '<div class="lesson-meta">' +
    t("长卷 · 圆满", "THE SCROLL · COMPLETE") +
    "</div>" +
    img("seal", "reward-icon") +
    "<h2>" +
    t("梦溪万象 · 万卷归心", "DreamPool · The completed scroll") +
    '</h2><p class="reading">' +
    t(
      "你已经走过全部619则笔谈，完成八卷考据和二十八工坊。将这部属于你的梦溪长卷保存下来。",
      "You have journeyed through all 619 essays, completed eight chapters of scholarship and all 28 workshops. Preserve your own DreamPool scroll.",
    ) +
    '</p><div class="review-grid"><span>' +
    t("检索掌握", "Retrieval mastery") +
    " <b>" +
    p.mastered +
    "/619</b></span><span>" +
    t("首次答对率", "First-pass accuracy") +
    " <b>" +
    percent(p.firstPassRate) +
    "</b></span><span>" +
    t("完成工坊", "Workshops") +
    " <b>" +
    p.labsCompleted +
    "/28</b></span><span>" +
    t("会试首次答对率", "Final exam first-pass accuracy") +
    " <b>" +
    percent(p.finalFirstPassRate) +
    '</b></span></div><div class="lesson-actions">' +
    b("export", t("保存长卷", "Save the scroll")) +
    shareButton() +
    "</div>"
  );
}
// Fetch only the volume of the active entry. Keep errors local to learning,
// and never repaint another route when a delayed request settles.
function requestQuestions(entryId) {
  const volume = J.questionVolume(course, entryId);
  const settle = () => {
    if (view !== "learn" || !started) return;
    const current = step();
    if (
      ["quiz", "correction"].includes(current.kind) &&
      J.questionVolume(course, current.entryId) === volume
    ) {
      const heldFocus = $("#lesson")?.contains(document.activeElement);
      render();
      if (heldFocus) $("#lesson")?.focus({ preventScroll: true });
    }
  };
  questionLoader.load(entryId).then(settle, settle);
}
function questionGate(s) {
  if (!["learn", "quiz", "correction"].includes(s.kind)) return null;
  const status = questionLoader.status(s.entryId);
  if (status === "idle") requestQuestions(s.entryId);
  // Read immediately while the current volume downloads; only answer or
  // correction stages need to wait. A completed fetch must not collapse
  // an original text or optional note that the reader already expanded.
  if (s.kind === "learn" || status === "ready") return null;
  if (status === "error")
    return (
      '<div class="question-load-error" role="alert"><h2>' +
      t("这一卷的题目暂未载入", "This volume could not load") +
      "</h2><p>" +
      t(
        "学习进度没有变化，重试即可。",
        "Your current progress is unchanged. Try again.",
      ) +
      '</p><div class="lesson-actions">' +
      b("retry-questions", t("重试", "Retry")) +
      "</div></div>"
    );
  return (
    '<div class="journey-loading" aria-busy="true" role="status"><p>' +
    t("正在准备这一卷的题目…", "Preparing this volume’s questions…") +
    "</p></div>"
  );
}
function render() {
  const generation = ++renderGeneration;
  stopLab();
  header();
  hero();
  delete document.documentElement.dataset.routeBoot;
  const root = $("#journey"),
    experience = $("#experience"),
    chronicles = $("#chronicles"),
    contextReturn = $("#context-return");
  root.hidden = view !== "learn";
  experience.hidden = !["experience", "essays"].includes(view);
  experience.setAttribute(
    "aria-label",
    view === "essays"
      ? t("梦溪笔谈", "Dream Pool Essays")
      : t("大宋风华", "Song China"),
  );
  if (experience.hidden) unmountExperience(experience);
  chronicles.hidden = view !== "chronicles";
  chronicles.setAttribute("aria-label",t("梦溪别录","Chronicles"));
  if (chronicles.hidden) { unmountChronicles(chronicles); chronicles.innerHTML=""; }
  const returnToArticle = ["experience","essays"].includes(view) && history.state?.chronicleReturn;
  contextReturn.hidden = !returnToArticle;
  contextReturn.innerHTML = returnToArticle ? b("chronicle-return",t("← 返回梦溪别录原文","← Return to the chronicle"),"secondary") : "";
  if (view === "home") return;
  if (view === "chronicles") {
    const snapshot = restoredChronicle;
    restoredChronicle = null;
    Promise.resolve(renderChronicles({
      root:chronicles,language,slug:chronicleSlug,
      onNavigate:(slug)=>go("chronicles",slug),
      onEntry:(target)=>go("essays",target),
      onPerson:(target)=>go("experience",null,null,{person:target}),
      onTimeline:(target)=>go("experience",null,null,{timeline:typeof target==="object"?(target.eventId||target.id||target.year):target}),
      onHome:()=>go("home"),
      onReturn:history.state?.songReturn ? returnToSong : null,
      returnLabel:t("← 返回大宋风华原处","← Return to Song China")
    })).then(()=>{
      if (generation !== renderGeneration || view !== "chronicles") return;
      const articleTitle = chronicles.querySelector(".chr-reader-head h1")?.textContent;
      document.title = articleTitle ? articleTitle + " · " + t("梦溪别录","Chronicles") : t("梦溪别录 · 梦溪万象","Chronicles · DreamPool OS");
      restoreChroniclePosition(snapshot);
    });
    return;
  }
  if (!course) {
    const target = view === "learn" ? root : experience;
    target.innerHTML =
      '<div class="journey-loading" aria-busy="true"><p>' +
      t("正在展开大宋长卷…", "Opening the Song scroll…") +
      "</p></div>";
    return;
  }
  if (view === "experience" || view === "essays") {
    renderExperience({
      mode: view === "essays" ? "essays" : "song",
      onEntry: (id, songSource) => go("essays", id, songSource),
      onMode: (next) => go(next),
      songReturn: view === "essays" ? history.state?.songReturn : null,
      returnSnapshot: view === "experience" ? pendingSongSnapshot : null,
      onReturnSong: returnToSong,
      onChronicle: (slug,snapshot)=>go("chronicles",slug,snapshot),
      initialPerson: view === "experience" ? pendingGalleryTarget.person : null,
      initialTimeline: view === "experience" ? pendingGalleryTarget.timeline : null,
      root: experience,
      language,
      catalog,
      readings,
      locale,
      onHome: () => go("home"),
      initialEntry: legacyEntry,
    });
    pendingSongSnapshot = null;
    pendingGalleryTarget = {};
    legacyEntry = null;
    return;
  }
  const s = step(),
    p = progress(),
    ch = getCh(s),
    l = ch.lessons.find((x) => x.id === s.lessonId);
  const gate = questionGate(s);
  const body =
    gate ??
    (s.kind === "learn" || s.kind === "correction"
      ? reading(s)
      : s.kind === "quiz"
        ? question(s)
        : s.kind === "lab"
          ? workshop(s)
          : s.kind === "chapter"
            ? chapter(s, p)
            : complete(p));
  root.innerHTML =
    '<div class="journey-shell">' +
    aside(s, p) +
    '<section class="journey-content"><div class="chapter-heading"><p class="eyebrow">' +
    esc(
      s.mode === "final" || s.boundary === "final"
        ? t("梦溪会试", "The final examination")
        : localized(ch.title),
    ) +
    '</p><div class="progress-caption"><span>' +
    esc(localized(l?.title || ch.description)) +
    "</span><b>" +
    p.read +
    "/619 " +
    t("已阅", "read") +
    " · " +
    p.mastered +
    "/619 " +
    t("已掌握", "mastered") +
    "</b></div>" +
    b(
      "reset-learning",
      t("重置学习进度", "Start over"),
      "secondary progress-reset",
    ) +
    '</div><article class="lesson-card" id="lesson" tabindex="-1">' +
    (s.kind === "learn" && ch.lessons[0].entryIds[0] === s.entryId
      ? '<div class="story-intro">' +
        img(icons[ch.id] || "map") +
        "<p>" +
        esc(pair(scenes[ch.id])) +
        "</p></div>"
      : "") +
    decisionResult() +
    body +
    "</article></section></div>";
  if (s.kind === "lab") refreshLab(s);
  $("#journal")?.addEventListener(
    "toggle",
    (e) => (journalOpen = e.target.open),
  );
  $(".achievement-board")?.addEventListener(
    "toggle",
    (e) => (achievementOpen = e.target.open),
  );
  $("#import-file")?.addEventListener("change", importSave);
}
function exportSave() {
  const a = document.createElement("a");
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ format: key, state }, null, 2)], {
      type: "application/json",
    }),
  );
  a.href = url;
  a.download = "dream-pool-journal-" + J.JOURNEY_RELEASE + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function importSave(e) {
  const f = e.target.files?.[0];
  if (!f) return;
  try {
    if (f.size > 5e6) throw Error();
    const raw = JSON.parse(await f.text());
    if (raw.format !== key) throw Error();
    const next = J.restoreJourney(raw.state, course);
    if (!next) throw Error();
    update(next);
    notice(t("存档载入成功。", "Journal restored."));
  } catch {
    notice(
      t(
        "无法载入，请使用本版本导出的存档。",
        "Use a journal exported from this version.",
      ),
    );
  }
}
function requestLearningReset(trigger) {
  const existing = document.querySelector("#progress-reset-dialog");
  if (existing?.open) return;
  existing?.remove();
  const dialog = document.createElement("dialog");
  dialog.id = "progress-reset-dialog";
  dialog.className = "progress-reset-dialog";
  dialog.setAttribute("aria-labelledby", "progress-reset-title");
  dialog.innerHTML =
    '<form method="dialog"><h2 id="progress-reset-title">' +
    t("从头学习？", "Start the journey again?") +
    "</h2><p>" +
    t(
      "清除本版本在此浏览器中的阅读、答题、印章与工坊进度。语言偏好不变。",
      "Clear this edition’s reading, answers, seals and workshop progress in this browser. Your language preference stays the same.",
    ) +
    '</p><div class="progress-reset-actions"><button class="button secondary" value="cancel" autofocus>' +
    t("取消", "Cancel") +
    '</button><button class="button primary progress-reset-confirm" value="reset">' +
    t("确认重置，从头学习", "Reset and start again") +
    "</button></div></form>";
  document.body.append(dialog);
  dialog.addEventListener(
    "close",
    () => {
      const confirmed = dialog.returnValue === "reset";
      dialog.remove();
      if (!confirmed) {
        trigger?.focus({ preventScroll: true });
        return;
      }
      try {
        localStorage.removeItem(key);
        localStorage.removeItem(labKey);
      } catch {
        notice(
          t(
            "浏览器无法清除进度，请检查存储权限。",
            "Could not clear progress. Check browser storage permissions.",
          ),
        );
        return;
      }
      state = J.createJourney();
      started = false;
      labValues = {};
      feedback = null;
      selectedChoice = null;
      journalOpen = false;
      achievementOpen = false;
      go("learn");
      notice(t("学习进度已重置。", "Your journey has been reset."));
    },
    { once: true },
  );
  dialog.showModal();
}
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const a = el.dataset.action;
  if (a === "language") return setLang(language === "zh" ? "en" : "zh");
  if (a === "home") return go("home");
  if (a === "start") return go("learn");
  if (a === "experience" || a === "essays" || a === "chronicles") return go(a);
  if (a === "chronicle-return") return returnToChronicle();
  if (a === "reset-learning") return requestLearningReset(el);
  if (!course || !started || view !== "learn") return;
  const s = step();
  try {
    if (a === "retry-questions" && s.entryId) {
      requestQuestions(s.entryId);
      render();
      $("#lesson")?.focus({ preventScroll: true });
    } else if (a === "read") update(J.markRead(state, course));
    else if (a === "pick-answer") {
      if (
        !J.getQuestion(s, course, language).options.some(
          (o) => o.id === el.dataset.choice,
        )
      )
        return;
      selectedChoice = el.dataset.choice;
      for (const option of document.querySelectorAll(
        "[data-action=pick-answer]",
      ))
        option.setAttribute(
          "aria-pressed",
          String(option.dataset.choice === selectedChoice),
        );
      const btn = $("[data-action=commit-answer]");
      if (btn) btn.disabled = false;
    } else if (a === "commit-answer" && selectedChoice)
      answerChoice(s, selectedChoice);
    else if (a === "answer") answerChoice(s, el.dataset.choice);
    else if (a === "advance") update(J.advanceChapter(state, course));
    else if (a === "lab-submit") {
      if (labGoal(course.labs[s.labId], labValues[s.labId]).pass)
        update(J.completeLab(state, course, labValues[s.labId]));
    } else if (a === "lab-reset") {
      labValues[s.labId] = defaults(course.labs[s.labId]);
      write(labKey, JSON.stringify(labValues));
      render();
    } else if (a === "export") exportSave();
    else if (a === "import") $("#import-file").click();
    else if (a === "share") shareProgress();
  } catch {
    notice(t("操作未生效，请重试。", "Action did not take effect. Try again."));
  }
});
document.addEventListener("input", (e) => {
  const el = e.target;
  if (!course || !el.dataset.param || view !== "learn") return;
  const s = step();
  if (s.kind !== "lab") return;
  labValues[s.labId][el.dataset.param] =
    el.value === "" ? NaN : Number(el.value);
  for (const other of document.querySelectorAll(
    '[data-param="' + el.dataset.param + '"]',
  ))
    if (other !== el) other.value = el.value;
  write(labKey, JSON.stringify(labValues));
  refreshLab(s);
});
async function loadCourse() {
  if (course) return;
  if (courseLoading) return courseLoading;
  courseLoading = (async () => {
    const data = await Promise.all(
      ["catalog", "vernacular", "english", "locale-en"].map((f) =>
        fetch("./data/" + f + ".json").then((r) => {
          if (!r.ok) throw Error();
          return r.json();
        }),
      ),
    );
    catalog = data[0];
    readings = { zh: data[1], en: data[2] };
    locale = data[3];
    course = J.buildJourneyStructure(catalog, readings.zh, readings.en);
    questionLoader = J.createQuestionLoader(course, async (volume) => {
      const response = await fetch(
        "./data/journey-questions-v" +
          volume +
          ".json?v=" +
          encodeURIComponent(J.JOURNEY_RELEASE),
      );
      if (!response.ok) throw Error("Question volume request failed");
      return response.json();
    });
    started = false;
    try {
      const raw = JSON.parse(read(key) || "null");
      if (raw?.state) {
        state = J.restoreJourney(raw.state, course);
        started = !!raw.started && !!state;
      }
    } catch {}
    state ??= J.createJourney();
    try {
      const raw = JSON.parse(read(labKey) || "{}");
      for (const [id, vals] of Object.entries(raw)) {
        const lab = course.labs[id];
        if (lab && vals && typeof vals === "object") {
          const clean = defaults(lab);
          for (const p of lab.params) {
            const v = vals[p.key];
            if (
              typeof v === "number" &&
              Number.isFinite(v) &&
              v >= p.min &&
              v <= p.max
            )
              clean[p.key] = v;
          }
          labValues[id] = clean;
        }
      }
    } catch {}
  })();
  try {
    await courseLoading;
  } catch (error) {
    courseLoading = null;
    throw error;
  }
}
async function openRoute() {
  if (view === "home" || view === "chronicles") { render(); return; }
  if (course) {
    if (view === "learn" && !started) {
      started = true;
      persist();
    }
    render();
    return;
  }
  render();
  if (view === "home") return;
  try {
    await loadCourse();
    if (view === "home" || view === "chronicles") return;
    if (view === "learn" && !started) {
      started = true;
      persist();
    }
    render();
  } catch (error) {
    if (view === "home" || view === "chronicles") return;
    console.error(error);
    const target = view === "learn" ? $("#journey") : $("#experience");
    target.innerHTML =
      '<div class="lesson-card"><h2>' +
      t("长卷暂未展开", "The scroll could not open") +
      '</h2><button class="button primary" onclick="location.reload()">' +
      t("重新加载", "Reload") +
      "</button></div>";
  }
}
$("#skip").addEventListener("click", e => { e.preventDefault(); $("#main").focus(); $("#main").scrollIntoView({block:"start"}); });
write(langKey, language);
openRoute();
