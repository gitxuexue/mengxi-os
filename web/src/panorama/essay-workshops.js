/** Independent free workshops belonging to the Essays gallery. */
import { txt, esc, $, heading, loadingPanel, panel, button, entryLinks, workshopIntents } from "./shared-exhibit.js";
import { computeLab, renderViz } from "../labs/lab-engine.js";
import { defaults } from "../journey/campaign-labs.mjs";
const mounts = new WeakMap();
export function panoramaShell(language) {
  const s = {language};
  return '<section class="ex-section pa-realm" id="ex-labs">' +
      heading(s, 6, "自由选择实验，调整变量、观察结果，无须通关。",
        "Select and explore practical experiments without unlocking or scoring anything.", "essays") +
      loadingPanel(s, "ex-labs") + "</section>";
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
function events(s) {
  const onClick = ev => {
    const b = ev.target.closest("[data-pa-action]");
    if (!b) return;
    const a = b.dataset.paAction;
    if (a === "lab-reset") {
      s.labActive=true;
      s.labParams[s.labId] = defaults(
        s.catalog.labs.find((x) => x.id === s.labId),
      );
      return paintLab(s);
    }
  };
  const onInput = ev => {
    const el = ev.target, val = el.value;
    if (el.id === "pa-lab-select") {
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
  s.root.addEventListener("click", onClick);
  s.root.addEventListener("input", onInput);
  s.remove = () => {
    s.root.removeEventListener("click", onClick);
    s.root.removeEventListener("input", onInput);
  };
}
export async function mountPanorama({root,language,catalog,readings,locale,initialLab}) {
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
}
export function unmountPanorama(root, { reset = false } = {}) {
  const s = mounts.get(root);
  if (!s) return;
  s.epoch++;
  s.labVersion++;
  s.labObserver?.disconnect(); s.labObserver=null;
  s.labActive=false;
  s.labCleanup?.();
  s.labCleanup = null;
  if (reset) {
    s.remove?.();
    mounts.delete(root);
  }
}
