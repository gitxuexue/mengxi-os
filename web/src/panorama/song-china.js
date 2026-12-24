/** Song China gallery: history, navigation and exhibit-specific interactions. */
import { panoramaNavigation, bindPanoramaNavigation, jump, txt } from "./shared-exhibit.js";
import { panoramaShell, mountPanorama, unmountPanorama, capturePanorama,
  finishPanoramaReturn, finishPanoramaTarget } from "./song-panorama.js";

const sessions = new WeakMap();
function mountLayout(s) {
  const t = (a, b) => txt(s, a, b);
  s.root.classList.add("experience");
  s.root.dataset.mode = "song";
  const openLayout = '<div class="ex-scroll-layout">' +
    panoramaNavigation(s.language, "song") +
    '<div class="ex-scroll-content">';
    s.root.innerHTML =
      openLayout +
      '<section class="ex-hero" id="ex-top"><div class="ex-hero-content"><button class="ex-home" data-ex-action="home">← ' +
      t("返回梦溪万象", "Return to DreamPool") +
      '</button><p class="ex-overline">' +
      t("大宋 · 960—1279", "SONG DYNASTY · 960–1279") +
      "</p><h1>" +
      t("大宋风华", "The Splendour of Song China") +
      '</h1><p class="ex-lead">' +
      t(
        "从宋瓷宋画到市井晨昏，循沈括的足迹走过山河州郡，认识彼此交织的人物，再把目光投向同时代的世界与传世典籍。",
        "From Song ceramics and paintings to the rhythms of daily life, follow Shen Kuo through cities and landscapes, meet the people of his age, and explore its great books and wider world.",
      ) +
      '</p><div class="ex-hero-actions"><button class="button primary" data-ex-action="scroll" data-id="ex-museum">' +
      t("徐徐展卷 ↓", "Unroll the scroll ↓") +
      '</button><button class="button secondary" data-ex-action="mode" data-id="essays">' +
      t("读《梦溪笔谈》 →", "Read Dream Pool Essays →") +
      '</button></div></div><span class="ex-hero-caption">' +
      t("宋韵插画", "Song-inspired illustration") +
      "</span></section>" +
      panoramaShell(s.language) +
      "</div></div>";
}
function events(s) {
  const click = (event) => {
    const b = event.target.closest("[data-ex-action]");
    if (!b || !s.root.contains(b)) return;
    const action = b.dataset.exAction, id = b.dataset.id;
    if (action === "home") return s.onHome?.();
    if (action === "mode") return s.onMode?.(id);
    if (action === "scroll") return jump(s, id);
    if (action === "show-chronicle") return s.onChronicle?.(id, captureSongSource(s.root, b));
    if (action === "show-entry") return s.onEntry?.(id, captureSongSource(s.root, b));
  };
  s.root.addEventListener("click", click);
  s.remove = () => s.root.removeEventListener("click", click);
}
// Describe links by their scoped ID and ordinal, not by translated text.
function sourceLink(root, scopeId, id, ordinal = 0, action = "show-entry") {
  const scope = scopeId ? root.querySelector("#" + CSS.escape(scopeId)) : root;
  return [...(scope?.querySelectorAll('[data-ex-action="' + CSS.escape(action) + '"]') || [])]
    .filter((n) => n.dataset.id === id)[ordinal];
}
function captureSongSource(root, trigger) {
  const panorama = capturePanorama(root);
  const modal = panorama.modal;
  const sourceScope = trigger.closest("[id]")?.id || "";
  const sourceId = trigger.dataset.id;
  const sourceAction = trigger.dataset.exAction;
  const sourceOrdinal = [...(sourceScope
    ? root.querySelector("#" + CSS.escape(sourceScope))
    : root).querySelectorAll('[data-ex-action="' + CSS.escape(sourceAction) + '"]')]
    .filter((n) => n.dataset.id === sourceId).indexOf(trigger);
  const background = modal?.trigger
    ? [...root.querySelectorAll("[data-pa-action]")].find(
        (n) => n.dataset.paAction === modal.trigger.action && n.dataset.id === modal.trigger.id,
      )
    : trigger;
  const anchor = (background || trigger).closest("[id]");
  const section = (background || trigger).closest("#pa-timeline, .ex-section[id]")?.id || "";
  const anchorId = anchor?.id || section;
  return {
    panorama, section, sourceScope, sourceId, sourceAction, sourceOrdinal: Math.max(0, sourceOrdinal),
    expandedLinks: Boolean(trigger.closest(".pa-more-links")?.open),
    scrollY: window.scrollY, anchorId,
    anchorTop: anchor?.getBoundingClientRect().top ?? null,
    linkTop: trigger.getBoundingClientRect().top,
    backgroundTop: background?.getBoundingClientRect().top ?? null,
  };
}
function restoreSongSource(root, snapshot) {
  let link = sourceLink(root, snapshot.sourceScope, snapshot.sourceId, snapshot.sourceOrdinal, snapshot.sourceAction);
  const more = link?.closest(".pa-more-links");
  if (more && snapshot.expandedLinks) more.open = true;
  const modalTrigger = snapshot.panorama?.modal?.trigger;
  const background = modalTrigger && [...root.querySelectorAll("[data-pa-action]")].find(
    (n) => n.dataset.paAction === modalTrigger.action && n.dataset.id === modalTrigger.id,
  );
  const anchor = snapshot.anchorId && root.querySelector("#" + CSS.escape(snapshot.anchorId));
  const useLink = !snapshot.panorama?.modal && link;
  const target = useLink || background || anchor;
  const offset = useLink ? snapshot.linkTop : background ? snapshot.backgroundTop : snapshot.anchorTop;
  // Anchor to the actual originating control if possible; preserve the exact
  // viewport offset, even if switching language changes the surrounding text.
  const top = target && Number.isFinite(offset)
    ? window.scrollY + target.getBoundingClientRect().top - offset
    : snapshot.scrollY || 0;
  window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
  finishPanoramaReturn(root, snapshot.panorama);
  link = sourceLink(root, snapshot.sourceScope, snapshot.sourceId, snapshot.sourceOrdinal, snapshot.sourceAction);
  if (link) {
    const more = link.closest(".pa-more-links");
    if (more && snapshot.expandedLinks) more.open = true;
    link.focus({ preventScroll: true });
  }
}


export function renderExperience({
  root, language = "zh", catalog, readings, locale, onHome, onEntry,
  onMode, returnSnapshot, onChronicle, initialPerson, initialTimeline,
  initialArtifact
}) {
  if (typeof root === "string") root = document.querySelector(root);
  if (!root) throw Error("Missing exhibition container");
  language = language === "en" ? "en" : "zh";
  let s = sessions.get(root);
  if (!s) {
    s = { root };
    sessions.set(root, s);
    events(s);
  }
  Object.assign(s, { language, catalog, readings, locale, onHome, onEntry, onMode, onChronicle });
  unmountPanorama(root);
  s.cleanup?.();
  mountLayout(s);
  const navCleanup = bindPanoramaNavigation(root, id => jump(s, id), "song");
  let cancelled = false;
  s.cleanup = () => {
    cancelled = true;
    navCleanup();
  };
  const ready = mountPanorama({root,language,catalog,readings,locale,
    returnSnapshot: returnSnapshot?.panorama, initialPerson, initialTimeline, initialArtifact
  }).catch(console.error);
  ready.then(() => {
    if (cancelled || root.hidden) return;
    if (returnSnapshot) restoreSongSource(root, returnSnapshot);
    else if (initialTimeline || initialPerson || initialArtifact)
      finishPanoramaTarget(root, initialPerson, initialTimeline, initialArtifact);
  });
}
export function unmountExperience(root, { reset = false } = {}) {
  if (typeof root === "string") root = document.querySelector(root);
  if (!root) return;
  unmountPanorama(root, { reset });
  const s = sessions.get(root);
  s?.cleanup?.();
  if (reset) {
    s?.remove();
    sessions.delete(root);
    root.replaceChildren();
    root.classList.remove("experience");
  }
}
