import { RELEASE } from "./journey-release.mjs";
import { ensureStyles } from "../styles/style-loader.mjs";

const $ = (s) => document.querySelector(s),
  key = "mengxi-journey-" + RELEASE,
  labKey = "mengxi-lab-values-" + RELEASE,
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
    artifact: url.searchParams.get("artifact") || null,
    lab: url.searchParams.get("lab") || null,
  };
}
let view = route(),
  legacyEntry = location.hash.match(/^#entry\/(MX\d{3})$/)?.[1] || null,
  chronicleSlug = chronicleRoute(),
  pendingGalleryTarget = ["experience","essays"].includes(view) ? galleryTarget() : {},
  restoredChronicle = null,
  latestObserver = null,
  renderGeneration = 0;
let learningModule, panoramaModule, panoramaMode, chroniclesModule;
const loadChronicles = async () => {
  const [module] = await Promise.all([
    import("../chronicles/chronicles.js"), ensureStyles("chronicles.css"),
  ]);
  chroniclesModule=module; return module;
};
const loadPanorama = async (mode) => {
  const [module] = await Promise.all([
    mode === "essays" ? import("../panorama/essays.js") : import("../panorama/song-china.js"),
    mode === "essays"
      ? ensureStyles("exhibit-common.css", "essays.css")
      : ensureStyles("exhibit-common.css", "song-china.css", "chronicles-graph.css"),
  ]);
  return module;
};
const loadLearning = async () => {
  const [module] = await Promise.all([
    import("./learning.js"),ensureStyles("journey.css"),
  ]);
  learningModule=module; return module;
};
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
    panoramaModule?.unmountExperience($("#experience"), { reset: true });
  const contextual = view === "experience" && ["essays","chronicles"].includes(next) && entry && songSource;
  const fromChronicles = view === "chronicles" && ["essays","experience"].includes(next);
  if (contextual)
    history.replaceState({ ...history.state, songSnapshot: songSource }, "");
  if (view === "chronicles" && (next !== "chronicles" || entry !== chronicleSlug))
    history.replaceState({ ...history.state, chronicleSnapshot: captureChroniclePosition() }, "");
  const url = new URL(location.href);
  for (const p of ["view","person","timeline","chronicle","lab","artifact"]) url.searchParams.delete(p);
  if (next !== "home" && next !== "chronicles") url.searchParams.set("view", next);
  if (next === "experience") {
    if (options.person) url.searchParams.set("person", options.person);
    if (options.timeline) url.searchParams.set("timeline", options.timeline);
    if (options.artifact) url.searchParams.set("artifact",options.artifact);
  }
  if (next === "essays" && options.lab) url.searchParams.set("lab", options.lab);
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
  pendingGalleryTarget = ["experience","essays"].includes(next) ? galleryTarget() : {};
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
  pendingGalleryTarget = ["experience","essays"].includes(view) && !pendingSongSnapshot ? galleryTarget() : {};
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

// The illustrations are local Song-style artwork; text remains the accessible label.
const img = (id, cls = "icon") =>
  '<img class="' +
  cls +
  '" src="./assets/illustrations/' +
  id +
  '.webp" alt="" width="224" height="224" decoding="async"' +
  (id === "brand"
    ? ' srcset="./assets/chapter-thumbs/brand-64.webp 64w, ./assets/chapter-thumbs/brand-96.webp 96w, ./assets/illustrations/brand.webp 256w" sizes="(max-width:760px) 39px, 48px"'
    : ' loading="lazy"') +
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
  openRoute();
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
    '<button class="search-trigger" data-action="global-search" aria-label="'+t("全站搜索","Search all galleries")+'" aria-keyshortcuts="Control+K Meta+K" title="'+t("搜索 · Ctrl/⌘+K","Search · Ctrl/⌘+K")+'"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg></button>' +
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
    chroniclesModule?.unmountChronicles(latest); latest.innerHTML=""; galleries.innerHTML="";
    return;
  }
  let priorRead = 0, started=false;
  {
    try {
      const old = JSON.parse(read(key) || "null");
      if (
        old?.started &&
        old.state?.release === RELEASE &&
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
  chroniclesModule?.unmountChronicles(latest);
  galleries.setAttribute("aria-label",t("四主馆","Four galleries"));
  latest.setAttribute("aria-label",t("梦溪别录最新刊载","Latest chronicles"));
  latest.innerHTML = '<div class="home-latest-placeholder"><span>'+t("梦溪别录 · 最新刊载","CHRONICLES · LATEST")+'</span> '+b("chronicles",t("浏览全部 →","Browse all →"),"secondary")+'</div>';
  const generation=renderGeneration;
  const showLatest = async () => {
    latestObserver?.disconnect(); latestObserver = null;
    if (view !== "home") return;
    try {
      const {renderChroniclesLatest}=await loadChronicles();
      if (view === "home" && generation===renderGeneration)
        renderChroniclesLatest({root:latest,language,onNavigate:(slug)=>go("chronicles",slug)});
    } catch {}

  };
  if ("IntersectionObserver" in window) {
    latestObserver = new IntersectionObserver(entries => { if(entries.some(e=>e.isIntersecting)) showLatest(); });
    latestObserver.observe(latest);
  } else showLatest();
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
      learningModule?.resetLearning();
      go("learn");
      notice(t("学习进度已重置。", "Your journey has been reset."));
    },
    { once: true },
  );
  dialog.showModal();
}

async function globalSearch() {
  try {
    const [{openCommandPalette}]=await Promise.all([
      import("../search/command-palette.js"),ensureStyles("command-palette.css")
    ]);
    openCommandPalette({language,onNavigate:(result)=>{
      if (!result || typeof result.id!=="string") return;
      const {kind,id}=result;
      if (kind==="chronicle") go("chronicles",id);
      else if (kind==="person") go("experience",null,null,{person:id});
      else if (kind==="entry") go("essays",id);
      else if (kind==="lab") go("essays",null,null,{lab:id});
      else if (kind==="artifact") go("experience",null,null,{artifact:id});
      else if (kind==="timeline") go("experience",null,null,{timeline:id});
    }});
  } catch { notice(t("搜索暂未加载，请重试。","Search could not load. Try again.")); }
}
document.addEventListener("keydown", (e)=>{
  if (e.defaultPrevented || e.isComposing || e.repeat) return;
  const chord=(e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==="k";
  const slash=e.key==="/"&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest?.("input,textarea,select,[contenteditable=true]");
  if ((chord||slash) && !document.querySelector("#progress-reset-dialog[open]")) {
    e.preventDefault();globalSearch();
  }
});
document.addEventListener("click",(e)=>{
  const el=e.target.closest("[data-action]");if(!el)return;
  const a=el.dataset.action;
  if(a==="language") return setLang(language==="zh"?"en":"zh");
  if(a==="home")return go("home");
  if(a==="start")return go("learn");
  if(["experience","essays","chronicles"].includes(a))return go(a);
  if(a==="chronicle-return")return returnToChronicle();
  if(a==="reset-learning")return requestLearningReset(el);
  if(a==="global-search")return globalSearch();
});
async function openRoute() {
  const generation = ++renderGeneration;
  learningModule?.leaveLearning();
  header();
  hero();
  delete document.documentElement.dataset.routeBoot;
  const root = $("#journey"),
    experience = $("#experience"),
    chronicles = $("#chronicles"),
    contextReturn = $("#context-return");
  root.hidden = view !== "learn";
  if (root.hidden) root.innerHTML="";
  experience.hidden = !["experience", "essays"].includes(view);
  experience.setAttribute(
    "aria-label",
    view === "essays"
      ? t("梦溪笔谈", "Dream Pool Essays")
      : t("大宋风华", "Song China"),
  );
  const nextPanoramaMode = view === "essays" ? "essays" : "song";
  if (experience.hidden) {
    panoramaModule?.unmountExperience(experience);
    experience.innerHTML="";
  } else if (panoramaModule && panoramaMode !== nextPanoramaMode) {
    panoramaModule.unmountExperience(experience, {reset: true});
    panoramaModule=undefined;
    panoramaMode=undefined;
  }
  chronicles.hidden = view !== "chronicles";
  chronicles.setAttribute("aria-label",t("梦溪别录","Chronicles"));
  if (chronicles.hidden) { chroniclesModule?.unmountChronicles(chronicles); chronicles.innerHTML=""; }
  const returnToArticle = ["experience","essays"].includes(view) && history.state?.chronicleReturn;
  contextReturn.hidden = !returnToArticle;
  contextReturn.innerHTML = returnToArticle ? b("chronicle-return",t("← 返回梦溪别录原文","← Return to the chronicle"),"secondary") : "";

  if(view==="home")return;
  const target=view==="learn"?root:view==="chronicles"?chronicles:experience;
  const current=()=>generation===renderGeneration;
  if(!target.innerHTML) target.innerHTML='<div class="journey-loading" aria-busy="true" role="status"><p>'+t("正在展开大宋长卷…","Opening the Song scroll…")+'</p></div>';
  try {
    if(view==="chronicles") {
      const snapshot=restoredChronicle;
      restoredChronicle=null;
      const {renderChronicles}=await loadChronicles();
      if(!current())return;
      await renderChronicles({
        root:chronicles,language,slug:chronicleSlug,
        onNavigate:(slug)=>go("chronicles",slug),
        onEntry:(target)=>go("essays",target),
        onPerson:(target)=>go("experience",null,null,{person:target}),
        onTimeline:(target)=>go("experience",null,null,{timeline:typeof target==="object"?(target.eventId||target.id||target.year):target}),
        onHome:()=>go("home"),
        onReturn:history.state?.songReturn?returnToSong:null,
        returnLabel:t("← 返回大宋风华原处","← Return to Song China")
      });
      if(!current())return;
      const title=chronicles.querySelector(".chr-reader-head h1")?.textContent;
      document.title=title?title+" · "+t("梦溪别录","Chronicles"):t("梦溪别录 · 梦溪万象","Chronicles · DreamPool OS");
      restoreChroniclePosition(snapshot);
      return;
    }
    if(view==="learn") {
      const module=await loadLearning();
      if(current()) await module.enterLearning(language,notice,current);
      return;
    }
    const [module,corpus]=await Promise.all([loadPanorama(nextPanoramaMode),import("./corpus.mjs")]);
    const {catalog,readings,locale}=await (nextPanoramaMode==="song" ? corpus.loadCorpusSkeleton(language) : corpus.loadCorpus(language));
    if(!current())return;
    panoramaModule=module;
    panoramaMode=nextPanoramaMode;
    module.renderExperience({
      mode:view==="essays"?"essays":"song",
      onEntry:(id,songSource)=>go("essays",id,songSource),
      onMode:(next)=>go(next),
      songReturn:view==="essays"?history.state?.songReturn:null,
      returnSnapshot:view==="experience"?pendingSongSnapshot:null,
      onReturnSong:returnToSong,
      onChronicle:(slug,snapshot)=>go("chronicles",slug,snapshot),
      initialPerson:view==="experience"?pendingGalleryTarget.person:null,
      initialTimeline:view==="experience"?pendingGalleryTarget.timeline:null,
      initialArtifact:view==="experience"?pendingGalleryTarget.artifact:null,
      initialLab:view==="essays"?pendingGalleryTarget.lab:null,
      root:experience,language,catalog,readings,locale,
      onHome:()=>go("home"),initialEntry:legacyEntry,
    });
    pendingSongSnapshot=null;
    pendingGalleryTarget={};
    legacyEntry=null;
  } catch(error) {
    if(!current())return;
    console.error(error);
    target.innerHTML='<div class="journey-loading"><h2>'+t("长卷暂未展开","The scroll could not open")+'</h2><button class="button primary" onclick="location.reload()">'+t("重新加载","Reload")+'</button></div>';
  }
}
$("#skip").addEventListener("click", e => { e.preventDefault(); $("#main").focus(); $("#main").scrollIntoView({block:"start"}); });
write(langKey, language);
openRoute();
