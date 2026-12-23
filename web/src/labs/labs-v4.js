import { exactWeiQi } from "./lab-engine.js";
import {
  diagnosticRows,
  tuningComparison,
  unitFmt,
} from "./labs-v4-physics.js";
import { drawLab } from "./labs-v4-canvas.js";
import { TeachingSound } from "./labs-v4-audio.js";

const mounted = new WeakMap(),
  preferences = new WeakMap();
const animated = new Set([
  "printing",
  "declination",
  "waterlock",
  "string",
  "beats",
  "tuning",
  "flow",
  "water_clock",
]);
const soundLabs = new Set(["string", "beats", "tuning", "water_clock"]);
const workshopArt = Object.freeze({
  printing: "lab-printing", declination: "lab-compass", pinhole: "lab-pinhole",
  moon: "lab-moon", layers: "lab-layers", segment: "lab-segment", density: "balance",
  erosion: "lab-erosion", waterlock: "lab-waterlock", stability: "lab-layers",
  string: "lab-string", inverseSquare: "lantern", solar: "hours", polar: "armillary",
  tides: "lab-waterlock", rainbow: "lab-rainbow", baseline: "quill",
  perspective: "lab-perspective", tuning: "lab-tuning", beats: "lab-beats",
  gnomon: "hours", frustum: "lab-frustum", lever: "balance", flow: "lab-waterlock",
  weiqi: "lab-weiqi", junliang: "scholar", twelve_qi_cal: "hours",
  water_clock: "lab-water-clock",
});
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const safeUnit = (unit, lang) =>
  lang === "en"
    ? ({ 份: "portions", 人: "people", 日: "days", 枚: "items", 件: "items" }[
        unit
      ] ?? unit)
    : unit;
function style() {
  if (!document.querySelector("link[data-song-labs-v4]")) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = new URL("../styles/labs-v4.css", import.meta.url).href;
    link.dataset.songLabsV4 = "";
    document.head.append(link);
  }
}
function appendMetric(parent, r, language) {
  const el = document.createElement("article");
  el.className = "labx-metric";
  const label = document.createElement("span");
  label.textContent = r.label;
  const value = document.createElement("strong");
  value.textContent =
    unitFmt(r.value) + (r.unit ? " " + safeUnit(r.unit, language) : "");
  el.append(label, value);
  if (r.note) {
    const note = document.createElement("small");
    note.textContent = r.note;
    el.append(note);
  }
  parent.append(el);
}
const languageLabel = (pair, lang) => pair?.[lang] || pair?.zh || "";
export function enhanceLab(container, lab, params, output, language = "zh") {
  if (!(container instanceof Element) || !lab || !params || !output)
    return () => {};
  const existing = mounted.get(container);
  if (existing) existing();
  style();
  const L = (zh, en) => (language === "en" ? en : zh);
  const wrap = document.createElement("section");
  wrap.className = "labx";
  wrap.dataset.workshopId = lab.id;
  wrap.innerHTML = `<header class="labx-heading"><img class="labx-art" src="./assets/illustrations/${workshopArt[lab.id] || "workshop"}.webp" alt="" width="224" height="224" loading="lazy" decoding="async"><div><b>${L("格物工坊 · 高清观察", "WORKSHOP · LIVE DIAGRAM")}</b><p>${esc(languageLabel(lab.v4?.principle, language))}</p></div></header>
 <div class="labx-diagram"><canvas data-lab-canvas role="img" aria-label="${esc(languageLabel(lab.v4?.principle, language) || lab.title)}" style="display:block;width:100%;height:auto;aspect-ratio:960/450"></canvas></div>
 <div class="labx-controls" aria-label="${L("工坊演示控制", "Workshop demonstration controls")}"></div>
 <div class="labx-audio" hidden aria-live="polite"></div><div class="labx-metrics" aria-label="${L("计算与推理对照", "Computed comparisons")}"></div><div class="labx-extra"></div>
 <aside class="labx-source"><div><b>${L("原典线索", "Historical connection")}</b><p>${esc(languageLabel(lab.v4?.historical, language))}</p></div><div><b>${L("模型边界", "Model boundaries")}</b><p>${esc(languageLabel(lab.v4?.limitations, language))}</p></div></aside>`;
  container.replaceChildren(wrap);
  const canvas = wrap.querySelector("canvas"),
    ctx = canvas.getContext("2d"),
    controls = wrap.querySelector(".labx-controls"),
    status = wrap.querySelector(".labx-audio"),
    metrics = wrap.querySelector(".labx-metrics"),
    extra = wrap.querySelector(".labx-extra");
  const reduced =
    globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ===
    true;
  const previous = preferences.get(container),
    opts = {
      running: animated.has(lab.id) && !reduced,
      support: 0,
      mirror: false,
      gate: true,
      detuned: false,
      ...(previous?.id === lab.id ? previous.options : {}),
      playing: false,
    };
  preferences.set(container, { id: lab.id, options: opts });
  let dead = false,
    raf = 0,
    elapsed = 0,
    last = 0,
    audioEnabled = false,
    lastTick = Math.floor((params.elapsed ?? 0) / (output.period ?? 1)),
    audioTimeout = 0,
    resizeObserver;
  const audio = new TeachingSound();
  const rows = diagnosticRows(lab, params, output, language);
  for (const r of rows) appendMetric(metrics, r, language);
  if (lab.id === "weiqi") {
    const count = exactWeiQi(params.size);
    const label = document.createElement("strong");
    label.textContent = L(
      "任意精度计算 · 真实十进制整数",
      "Arbitrary precision · exact decimal integer",
    );
    const code = document.createElement("code");
    code.className = "labx-bigint";
    code.textContent = count;
    extra.append(label, code);
    const note = document.createElement("p");
    note.textContent = L(
      "10⁴⁴、10⁸⁰只是数量级标尺；围棋合法局面及对局树遵循额外规则。",
      "10⁴⁴ and 10⁸⁰ are scale markers only; legal Go positions and game trees impose additional rules.",
    );
    extra.append(note);
  }
  if (lab.id === "twelve_qi_cal") {
    const note = document.createElement("p");
    note.textContent = L(
      "模型输出不是精确节气。使用真实有效的公历日期，均值气月约30.437日。",
      "This output is not an exact solar term. Enter a valid Gregorian date; each mean segment is about 30.437 days.",
    );
    extra.append(note);
  }
  if (lab.id === "segment") {
    const note = document.createElement("p");
    note.textContent = L(
      "红弧按圆心角求精确长度，金色近似用于小弧；古文给出的另一算例单独列明。",
      "The red arc uses the central angle for exact length; the golden approximation applies to minor arcs. The historical numerical example is listed separately.",
    );
    extra.append(note);
  }
  function render() {
    if (dead || !ctx) return;
    const rect = canvas.getBoundingClientRect(),
      cssWidth = Math.max(1, rect.width || container.clientWidth || 640),
      cssHeight = (cssWidth * 450) / 960,
      dpr = Math.min(3, Math.max(1, globalThis.devicePixelRatio || 1)),
      width = Math.max(1, Math.round(cssWidth * dpr)),
      height = Math.max(1, Math.round(cssHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.setTransform(width / 960, 0, 0, height / 450, 0, 0);
    drawLab(ctx, lab, params, output, language, elapsed, opts);
  }
  function frame(now) {
    raf = 0;
    if (dead) return;
    if (!container.isConnected) {
      cleanup();
      return;
    }
    if (last && opts.running) elapsed += Math.min(0.1, (now - last) / 1000);
    last = now;
    if (lab.id === "water_clock" && audioEnabled && opts.running) {
      const tick = Math.floor(
        (params.elapsed + elapsed) / output.period + 1e-12,
      );
      if (tick > lastTick) {
        lastTick = tick;
        audio.tick().catch(() => {});
      }
    }
    render();
    if (opts.running) raf = requestAnimationFrame(frame);
  }
  function redraw() {
    if (dead) return;
    if (opts.running) {
      if (!raf) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    } else {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      render();
    }
  }
  function control(label, handler, pressed = null, key = "") {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "labx-button";
    b.textContent = label;
    if (key) b.dataset.labxControl = key;
    if (pressed !== null) b.setAttribute("aria-pressed", String(pressed));
    b.addEventListener("click", (ev) => {
      ev.stopPropagation();
      handler(b);
    });
    controls.append(b);
    return b;
  }
  function toggleMotion(b) {
    opts.running = !opts.running;
    b.textContent = opts.running
      ? L("暂停演示", "Pause animation")
      : L("播放演示", "Play animation");
    b.setAttribute("aria-pressed", String(opts.running));
    redraw();
  }
  if (animated.has(lab.id))
    control(
      opts.running
        ? L("暂停演示", "Pause animation")
        : L("播放演示", "Play animation"),
      toggleMotion,
      opts.running,
      "motion",
    );
  if (lab.id === "declination") {
    const choices = [
      L("水浮", "Floating"),
      L("指爪", "Fingernail"),
      L("碗唇", "Cup rim"),
      L("缕悬", "Silk suspension"),
    ];
    const select = document.createElement("select");
    select.className = "labx-select";
    select.setAttribute(
      "aria-label",
      L("理想支承方式", "Illustrative support method"),
    );
    choices.forEach((x, i) => {
      const o = document.createElement("option");
      o.value = String(i);
      o.textContent = x;
      select.append(o);
    });
    select.value = String(opts.support);
    select.addEventListener("change", (ev) => {
      opts.support = Number(ev.target.value);
      elapsed = 0;
      redraw();
    });
    controls.append(select);
  }
  if (lab.id === "pinhole")
    control(
      opts.mirror
        ? L("切换：小孔", "Switch: pinhole")
        : L("切换：凹面镜", "Switch: concave mirror"),
      (b) => {
        opts.mirror = !opts.mirror;
        b.textContent = opts.mirror
          ? L("切换：小孔", "Switch: pinhole")
          : L("切换：凹面镜", "Switch: concave mirror");
        b.setAttribute("aria-pressed", String(opts.mirror));
        render();
      },
      opts.mirror,
      "mirror",
    );
  if (lab.id === "waterlock")
    control(
      opts.gate ? L("关闭闸门", "Close gate") : L("打开闸门", "Open gate"),
      (b) => {
        opts.gate = !opts.gate;
        elapsed = 0;
        b.textContent = opts.gate
          ? L("关闭闸门", "Close gate")
          : L("打开闸门", "Open gate");
        b.setAttribute("aria-pressed", String(opts.gate));
        redraw();
      },
      opts.gate,
      "gate",
    );
  if (lab.id === "string")
    control(
      opts.detuned
        ? L("切换：同频纸人", "Switch: resonant response")
        : L("切换：偏频纸人", "Switch: detuned response"),
      (b) => {
        opts.detuned = !opts.detuned;
        b.textContent = opts.detuned
          ? L("切换：同频纸人", "Switch: resonant response")
          : L("切换：偏频纸人", "Switch: detuned response");
        b.setAttribute("aria-pressed", String(opts.detuned));
        redraw();
      },
      opts.detuned,
      "detune",
    );
  function showSound(text, state) {
    status.hidden = false;
    status.textContent = text;
    status.dataset.audioState = state;
  }
  function endSound() {
    audio.stop();
    opts.playing = false;
    audioEnabled = false;
    clearTimeout(audioTimeout);
    audioTimeout = 0;
    showSound(L("声音已停止。", "Audio stopped."), "stopped");
    redraw();
  }
  async function play(action, b) {
    if (dead) return;
    clearTimeout(audioTimeout);
    audio.stop();
    try {
      if (action === "clock") {
        if (audioEnabled) {
          endSound();
          b.setAttribute("aria-pressed", "false");
          return;
        }
        await audio.enable();
        if (dead) return;
        audioEnabled = true;
        opts.running = true;
        lastTick = Math.floor((params.elapsed + elapsed) / output.period);
        await audio.tick();
        b.setAttribute("aria-pressed", "true");
        showSound(
          L(
            "节拍声开启，按水斗模型完整周期触发。",
            "Tick sound enabled at the model’s complete bucket cycles.",
          ),
          "running",
        );
      } else {
        const f =
          lab.id === "string"
            ? output.frequency
            : lab.id === "beats"
              ? params.a
              : output.frequency;
        if (action === "pluck")
          await audio.pluck(f, lab.id === "tuning" ? "bell" : "string");
        else if (action === "compare") {
          const q = tuningComparison(params, output);
          await audio.compare(output.frequency, q.equal);
        } else if (action === "beats")
          await audio.tone([params.a, params.b], 3);
        if (dead) return;
        opts.playing = true;
        showSound(
          L(
            "现代合成声音正在播放（非古器原声）。",
            "Modern synthesized audio is playing (not a historic recording).",
          ),
          "running",
        );
        audioTimeout = setTimeout(
          () => {
            if (dead) return;
            opts.playing = false;
            showSound(
              L("合成示例播放完毕。", "Synthesized example finished."),
              "finished",
            );
            redraw();
          },
          action === "beats" ? 3100 : action === "compare" ? 2050 : 3000,
        );
      }
      redraw();
    } catch {
      showSound(
        L(
          "此浏览器或频率暂不适合声音示例。仍可查看真实模型数值。",
          "This browser or frequency is unavailable for the sound example. Computed values remain visible.",
        ),
        "unavailable",
      );
    }
  }
  if (soundLabs.has(lab.id)) {
    if (lab.id === "string")
      control(
        L("拨弦 · 合成古琴音色", "Pluck · synthesized qin timbre"),
        (b) => play("pluck", b),
        null,
        "audio-pluck",
      );
    if (lab.id === "tuning") {
      control(
        L("拨音 · 合成钟弦音色", "Pluck · synthesized bell-string timbre"),
        (b) => play("pluck", b),
        null,
        "audio-pluck",
      );
      control(
        L(
          "先三分损益音，再平均律音",
          "Hear fifth-stack pitch, then equal temperament",
        ),
        (b) => play("compare", b),
        null,
        "audio-compare",
      );
    }
    if (lab.id === "beats")
      control(
        L("合成两音并听拍频", "Play two tones and hear beats"),
        (b) => play("beats", b),
        null,
        "audio-beats",
      );
    if (lab.id === "water_clock")
      control(
        L("开启 / 停止节拍声", "Enable / stop tick sound"),
        (b) => play("clock", b),
        false,
        "audio-clock",
      );
    control(
      L("停止声音", "Stop sound"),
      () => {
        endSound();
        const b = controls.querySelector('[data-labx-control="audio-clock"]');
        if (b) b.setAttribute("aria-pressed", "false");
      },
      null,
      "audio-stop",
    );
    showSound(
      L(
        "点击声音按钮后才启用本地 Web Audio。",
        "Web Audio activates locally only when you press a sound control.",
      ),
      "ready",
    );
  }
  function cleanup() {
    if (dead) return;
    dead = true;
    if (raf) cancelAnimationFrame(raf);
    clearTimeout(audioTimeout);
    resizeObserver?.disconnect();
    audio.close();
    if (mounted.get(container) === cleanup) mounted.delete(container);
  }
  mounted.set(container, cleanup);
  // The diagram is a DPI-aware vector-like canvas; resize only writes its backing
  // buffer, never forces a wider CSS column. Animation auto-cleans on detach.
  if (globalThis.ResizeObserver) {
    resizeObserver = new ResizeObserver(() => {
      if (!dead) render();
    });
    resizeObserver.observe(canvas);
  }
  render();
  redraw();
  return cleanup;
}
