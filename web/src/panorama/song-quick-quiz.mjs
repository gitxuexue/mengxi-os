// An independent, non-scored cultural sampler. No learning storage, cookies,
// network submission or external analytics. Only its tiny question bank is
// fetched, on demand; the score and poster never leave the browser.
export const QUIZ_SECONDS = 180;
export const QUIZ_DOMAINS = Object.freeze(["sky", "craft", "city", "books"]);
export const QUIZ_IDENTITIES = Object.freeze({
  sky: {
    zh: "司天台观象客",
    en: "The sky watcher",
    description: {
      zh: "看日影、追星辰，凡事总想多观测一次。",
      en: "You look to the skies and like to check an observation twice.",
    },
    domain: { zh: "天文格物", en: "Sky & inquiry" },
  },
  craft: {
    zh: "百工坊鉴物人",
    en: "The workshop connoisseur",
    description: {
      zh: "一件器物、一门手艺，你都愿意细看它的机关与纹理。",
      en: "You are drawn to ingenious objects, materials and the hands that made them.",
    },
    domain: { zh: "器物百工", en: "Art & craft" },
  },
  city: {
    zh: "汴京市井行家",
    en: "The city wanderer",
    description: {
      zh: "爱茶香，也爱街巷里的故事，懂得留心日常的细节。",
      en: "You enjoy teahouses, market stories and the small details of everyday life.",
    },
    domain: { zh: "市井风物", en: "City life" },
  },
  books: {
    zh: "书院寻章人",
    en: "The bookroom explorer",
    description: {
      zh: "书页里的一字一句，背后总有值得追索的来历。",
      en: "You find stories and clues behind the words on a page.",
    },
    domain: { zh: "文墨典籍", en: "Books & letters" },
  },
  mixed: {
    zh: "梦溪园座上宾",
    en: "A guest at Dream Pool Garden",
    description: {
      zh: "星辰、百工、书画、市井，各有一番可逛的趣味。且慢慢走来。",
      en: "The sky, crafts, books and streets all have something to discover. Take your time.",
    },
  },
});
const sessions = new WeakMap();
let bankPromise;

const txt = (language, zh, en) => (language === "en" ? en : zh);
const local = (language, item) => item?.[language] ?? item?.zh ?? "";
const safe = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );
const t = (s, zh, en) => txt(s.language, zh, en);
const e = (s, item) => safe(local(s.language, item));

function shuffle(values, random) {
  const out = [...values];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.max(0, Math.floor(random() * (i + 1))));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function createQuizRound(bank, random = Math.random) {
  return shuffle(
    QUIZ_DOMAINS.flatMap((group) => {
      const rows = bank.filter((q) => q.group === group);
      if (rows.length < 2) throw new Error("Incomplete quiz domain");
      return shuffle(rows, random)
        .slice(0, 2)
        .map((q) => ({
          ...q,
          order: shuffle(
            q.choices.map((_, i) => i),
            random,
          ),
        }));
    }),
    random,
  );
}
export function scoreQuiz(questions, answers) {
  const domains = Object.fromEntries(
    QUIZ_DOMAINS.map((group) => [group, { correct: 0, total: 0 }]),
  );
  let correct = 0,
    answered = 0;
  questions.forEach((q, i) => {
    const choice = answers[i];
    domains[q.group].total++;
    if (Number.isInteger(choice) && choice >= 0 && choice < q.choices.length) {
      answered++;
      if (choice === q.answer) {
        correct++;
        domains[q.group].correct++;
      }
    }
  });
  const max = Math.max(...Object.values(domains).map((x) => x.correct));
  const leaders = QUIZ_DOMAINS.filter(
    (group) => domains[group].correct === max,
  );
  return {
    correct,
    answered,
    total: questions.length,
    domains,
    identity: max > 0 && leaders.length === 1 ? leaders[0] : "mixed",
  };
}

function validateBank(data) {
  if (
    data?.schemaVersion !== 1 ||
    !Array.isArray(data.questions) ||
    data.questions.length < 8
  )
    throw Error("Quiz bank schema");
  const rows = data.questions,
    ids = new Set();
  for (const q of rows) {
    if (
      typeof q.id !== "string" ||
      ids.has(q.id) ||
      !QUIZ_DOMAINS.includes(q.group) ||
      !Array.isArray(q.choices) ||
      q.choices.length !== 4 ||
      !Number.isInteger(q.answer) ||
      q.answer < 0 ||
      q.answer > 3 ||
      typeof q.source !== "string" ||
      !q.source.startsWith("https://") ||
      (q.entryId && !/^MX\d{3}$/.test(q.entryId)) ||
      ![q.prompt, q.sourceTitle, ...q.choices].every((x) =>
        ["zh", "en"].every(
          (lang) => typeof x?.[lang] === "string" && x[lang].trim(),
        ),
      )
    )
      throw Error("Invalid quiz question");
    ids.add(q.id);
  }
  return rows;
}
function loadBank() {
  return (bankPromise ??= fetch("./data/song-quick-quiz.json")
    .then((r) => {
      if (!r.ok) throw Error("Quiz bank unavailable");
      return r.json();
    })
    .then(validateBank)
    .catch((error) => {
      bankPromise = undefined;
      throw error;
    }));
}

export function quickQuizShell(language = "zh") {
  return `<section id="ex-quick-quiz" class="ex-section sq-section" aria-labelledby="sq-title">
    <div class="sq-mast">
      <div><span class="sq-kicker">${txt(language, "入宋小试 · 三分钟", "A THREE-MINUTE VISIT")}</span>
      <h2 id="sq-title">${txt(language, "大宋通才快测", "Song polymath quick quiz")}</h2>
      <p>${txt(language, "从星辰、百工到汴京烟火，八道小题，看看你更喜欢大宋的哪一面。", "Eight questions on the sky, craftsmanship, city life and books: discover a corner of Song culture to explore.")}</p></div>
      <span class="sq-seal" aria-hidden="true">${txt(language, "宋趣", "SONG")}</span>
    </div>
    <div class="sq-panel" data-sq-panel></div>
  </section>`;
}

function initial(s, error = false) {
  s.phase = "intro";
  s.result = null;
  s.panel.innerHTML = `<div class="sq-intro">
    <div class="sq-intro-main"><h3>${t(s, "若漫游大宋，你会走向何处？", "Where will a visit to Song China take you?")}</h3>
      <p>${t(s, "每次随机八题，答完即可回看史料，也能保存自己的宋韵身份卡。这是趣味探索，不影响学习进度。", "Eight randomly selected questions, with sources to explore afterwards and a keepsake poster to save. This is just for fun; it does not affect your learning progress.")}</p>
      <label class="sq-option"><input type="checkbox" data-sq-timed checked><span>${t(s, "三分钟倒计时（取消勾选可不限时）", "Three-minute countdown (uncheck for no time limit)")}</span></label>
      ${error ? `<p class="sq-feedback" role="alert">${t(s, "题库暂时无法加载，请重试。", "Questions could not be loaded. Please try again.")}</p>` : ""}
      <button type="button" class="sq-primary" data-sq-action="start">${t(s, "开始快测", "Start quiz")} <span aria-hidden="true">→</span></button>
    </div>
    <div class="sq-orbit" aria-hidden="true">
      ${QUIZ_DOMAINS.map((domain, i) => `<span><small>0${i + 1}</small>${e(s, QUIZ_IDENTITIES[domain].domain)}</span>`).join("")}
    </div></div>`;
}
function focus(s, selector, alignSelector) {
  const target = s.panel.querySelector(selector);
  if (!target) return;
  target.focus({ preventScroll: true });
  const anchor = alignSelector
    ? s.panel.querySelector(alignSelector) || target
    : target;
  const rect = anchor.getBoundingClientRect(),
    top =
      (document.querySelector("#masthead")?.getBoundingClientRect().bottom ||
        0) + 12;
  // Do not leave the next prompt hidden above a mobile reader's viewport
  // after they press a button at the bottom of a long question.
  if (alignSelector || rect.top < top || rect.bottom > innerHeight - 90)
    window.scrollBy({ top: rect.top - top, behavior: "instant" });
}
function fmtTime(seconds) {
  const n = Math.max(0, seconds);
  return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
}
function timeLeft(s) {
  return Math.max(0, Math.ceil((s.deadline - Date.now()) / 1000));
}
function renderQuestion(s) {
  const q = s.questions[s.index],
    n = s.index + 1,
    selected = s.answers[s.index];
  s.panel.innerHTML = `<div class="sq-round-info"><span class="sq-counter">${t(s, "第", "QUESTION ")} ${String(n).padStart(2, "0")} / 08</span><span data-sq-clock role="timer" aria-label="${t(s, "剩余时间", "Time remaining")}">${s.timed ? fmtTime(timeLeft(s)) : t(s, "不限时", "Untimed")}</span></div>
    <div class="sq-progress" role="progressbar" aria-label="${t(s, "答题进度", "Quiz progress")}" aria-valuemin="0" aria-valuemax="8" aria-valuenow="${s.index}"><span style="width:${(100 * s.index) / 8}%"></span></div>
    <fieldset class="sq-question"><legend tabindex="-1" data-sq-heading>${e(s, q.prompt)}</legend>
      <div class="sq-choices" aria-label="${t(s, "选择一个答案", "Pick one answer")}">
      ${q.order.map((i, pos) => `<label class="sq-choice"><input type="radio" name="sq-answer" data-sq-answer value="${i}" ${selected === i ? "checked" : ""}><span class="sq-letter" aria-hidden="true">${"ABCD"[pos]}</span><span>${e(s, q.choices[i])}</span></label>`).join("")}
      </div></fieldset>
    <div class="sq-controls"><button class="sq-secondary" type="button" data-sq-action="quit">${t(s, "退出本次快测", "Quit this quiz")}</button>
    <button class="sq-primary" type="button" data-sq-action="next" ${Number.isInteger(selected) ? "" : "disabled"}>${n === 8 ? t(s, "查看身份卡", "See your result") : t(s, "下一题", "Next question")} <span aria-hidden="true">→</span></button></div>`;
  focus(s, "[data-sq-heading]", ".sq-round-info");
}
function tick(s) {
  if (s.phase !== "round") return;
  const left = timeLeft(s);
  const clock = s.panel.querySelector("[data-sq-clock]");
  if (clock) clock.textContent = fmtTime(left);
  if (left === 0) finish(s, true);
}
function stopTimer(s) {
  clearInterval(s.timer);
  s.timer = undefined;
}
function finish(s, expired = false) {
  if (s.phase !== "round") return;
  stopTimer(s);
  s.phase = "result";
  s.expired = expired;
  s.result = scoreQuiz(s.questions, s.answers);
  renderResult(s);
}
function renderResult(s) {
  const result = s.result,
    identity = QUIZ_IDENTITIES[result.identity];
  s.panel.innerHTML = `<div class="sq-result" role="region" aria-labelledby="sq-result-title">
    <span class="sq-kicker">${s.expired ? t(s, "时间到 · 本次结果", "TIME IS UP · YOUR RESULT") : t(s, "宋趣签 · 本次结果", "YOUR SONG KEEPSAKE")}</span>
    <div class="sq-result-main"><div><h3 id="sq-result-title" tabindex="-1">${e(s, identity)}</h3><p>${e(s, identity.description)}</p>
       <p class="sq-disclaimer">${t(s, "这只是一枚趣味签，不是历史身份或能力测评。", "A playful keepsake, not a historical identity or a measure of ability.")}</p></div>
      <div class="sq-score"><strong>${result.correct}<small> / ${result.total}</small></strong><span>${t(s, "答对 · 已答", "Correct · answered")} ${result.answered}/${result.total}</span></div></div>
    <div class="sq-breakdown">${QUIZ_DOMAINS.map((domain) => {
      const score = result.domains[domain];
      return `<div class="sq-metric"><span>${e(s, QUIZ_IDENTITIES[domain].domain)}</span><div aria-hidden="true" class="sq-metric-track"><span style="width:${(score.correct / score.total) * 100}%"></span></div><b>${score.correct}/${score.total}</b></div>`;
    }).join("")}</div>
    <div class="sq-controls sq-results-actions"><button type="button" class="sq-primary" data-sq-action="poster">${t(s, "下载宋韵身份卡 · PNG", "Download keepsake · PNG")} ↓</button>
    <button type="button" class="sq-secondary" data-sq-action="retry">${t(s, "换一组题", "Try another round")}</button></div>
    <p data-sq-status role="status" aria-live="polite" class="sq-status"></p></div>
    <details class="sq-review"><summary>${t(s, "逐题回看 · 原典与史料", "Review all answers and sources")}</summary>
       <ol>${s.questions
         .map((q, i) => {
           const answered = Number.isInteger(s.answers[i]);
           const correct = answered && s.answers[i] === q.answer;
           return `<li><div class="sq-review-marker ${correct ? "sq-mark-correct" : "sq-mark-missed"}">${correct ? t(s, "答对", "Correct") : answered ? t(s, "再看原典", "Review") : t(s, "未作答", "Unanswered")}</div>
            <h4>${e(s, q.prompt)}</h4><p>${t(s, "你的选择：", "Your answer: ")}${answered ? e(s, q.choices[s.answers[i]]) : t(s, "未选择", "None")}</p>
            <p><strong>${t(s, "正确答案：", "Answer: ")}${e(s, q.choices[q.answer])}</strong></p>
            ${q.evidence ? `<p>${e(s, q.evidence)}</p>` : ""}
            <div class="sq-source"><a href="${safe(q.source)}" target="_blank" rel="noopener noreferrer">${e(s, q.sourceTitle)} ↗</a>
            ${q.entryId ? `<button type="button" class="ex-text-link" data-ex-action="show-entry" data-id="${safe(q.entryId)}">${t(s, "阅读这一则", "Read this essay")} →</button>` : ""}</div></li>`;
         })
         .join("")}</ol></details>`;
  focus(s, "#sq-result-title", ".sq-result");
}
async function start(s) {
  if (s.phase !== "intro") return;
  s.timed = Boolean(s.panel.querySelector("[data-sq-timed]")?.checked);
  s.phase = "loading";
  s.panel.innerHTML = `<p class="sq-status" role="status">${t(s, "正在取题…", "Preparing your questions…")}</p>`;
  try {
    const bank = await loadBank();
    if (s.disposed || s.phase !== "loading") return;
    s.questions = createQuizRound(bank);
    s.answers = new Array(s.questions.length).fill(null);
    s.index = 0;
    s.deadline = Date.now() + QUIZ_SECONDS * 1000;
    s.phase = "round";
    renderQuestion(s);
    if (s.timed) s.timer = setInterval(() => tick(s), 250);
  } catch {
    if (!s.disposed) initial(s, true);
  }
}
async function download(s, button) {
  if (s.busy || s.phase !== "result") return;
  s.busy = true;
  const result = s.result;
  const status = s.panel.querySelector("[data-sq-status]");
  button.disabled = true;
  status.textContent = t(s, "正在制作图片…", "Preparing your image…");
  try {
    const blob = await createQuizPoster(result, s.language);
    if (s.disposed || s.phase !== "result" || s.result !== result) return;
    const url = URL.createObjectURL(blob),
      link = document.createElement("a");
    link.href = url;
    link.download = "dream-pool-song-quiz.png";
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    status.textContent = t(
      s,
      "已生成图片，可在下载目录查看。",
      "Your image is ready in the downloads folder.",
    );
  } catch {
    if (!s.disposed && s.result === result)
      status.textContent = t(
        s,
        "未能生成图片，请重试。",
        "Could not create the image. Please try again.",
      );
  } finally {
    s.busy = false;
    button.disabled = false;
  }
}
export function mountQuickQuiz(root, language = "zh") {
  unmountQuickQuiz(root);
  const panel = root.querySelector("[data-sq-panel]");
  if (!panel) return;
  const s = { panel, language, phase: "intro", disposed: false };
  sessions.set(root, s);
  s.change = (ev) => {
    const element = ev.target.closest("[data-sq-answer]");
    if (!element || s.phase !== "round") return;
    if (s.timed && timeLeft(s) === 0) {
      finish(s, true);
      return;
    }
    s.answers[s.index] = Number(element.value);
    s.panel.querySelector('[data-sq-action="next"]').disabled = false;
  };
  s.click = (ev) => {
    const b = ev.target.closest("[data-sq-action]");
    if (!b || !s.panel.contains(b)) return;
    const action = b.dataset.sqAction;
    if (action === "start") {
      void start(s);
      return;
    }
    if (action === "poster") {
      void download(s, b);
      return;
    }
    if (action === "retry" || action === "quit") {
      stopTimer(s);
      initial(s);
      focus(s, '[data-sq-action="start"]');
      return;
    }
    if (action === "next" && s.phase === "round") {
      if (s.timed && timeLeft(s) === 0) {
        finish(s, true);
        return;
      }
      if (!Number.isInteger(s.answers[s.index])) return;
      if (s.index === 7) finish(s);
      else {
        s.index++;
        renderQuestion(s);
      }
    }
  };
  panel.addEventListener("change", s.change);
  panel.addEventListener("click", s.click);
  initial(s);
}
export function unmountQuickQuiz(root) {
  const s = sessions.get(root);
  if (!s) return;
  s.disposed = true;
  stopTimer(s);
  s.panel.removeEventListener("change", s.change);
  s.panel.removeEventListener("click", s.click);
  sessions.delete(root);
}

// Explicit poster palette follows the same three-color museum design.
// The two-language keepsake is composed on a local canvas, at export time.
const C = {
  white: "#FFFFFF",
  paper: "#F7F5F0",
  ink: "#111214",
  body: "#232529",
  muted: "#5C6066",
  red: "#C8281E",
  blue: "#184E77",
  pale: "#EDF4FA",
  line: "#E6E3DC",
};
const serif = '"Songti SC","Noto Serif CJK SC","STSong",Georgia,serif';
const sans = 'system-ui,"Microsoft YaHei","PingFang SC",sans-serif';
function posterImage(path) {
  return new Promise((resolve) => {
    const asset = new Image();
    asset.onload = () => resolve(asset);
    asset.onerror = () => resolve(null);
    asset.src = new URL(path, document.baseURI).href;
  });
}
function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
function fillFit(
  ctx,
  text,
  x,
  y,
  maxWidth,
  size,
  color,
  font = sans,
  weight = "400",
) {
  ctx.fillStyle = color;
  do {
    ctx.font = weight + " " + size + "px " + font;
    size -= 2;
  } while (ctx.measureText(text).width > maxWidth && size > 18);
  ctx.fillText(text, x, y, maxWidth);
}
function cover(ctx, img, x, y, w, h) {
  const factor = Math.max(w / img.width, h / img.height);
  const sw = w / factor,
    sh = h / factor;
  ctx.drawImage(
    img,
    (img.width - sw) / 2,
    (img.height - sh) / 2,
    sw,
    sh,
    x,
    y,
    w,
    h,
  );
}
export async function createQuizPoster(result, language = "zh") {
  if (document.fonts?.ready) await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1440;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas unavailable");
  const identity = QUIZ_IDENTITIES[result.identity] ?? QUIZ_IDENTITIES.mixed;
  const [art, qr] = await Promise.all([
    posterImage("./assets/song-world-hero.webp"),
    posterImage("./assets/dreampool-qr.png"),
  ]);
  rect(ctx, 0, 0, 1080, 1440, C.white);
  rect(ctx, 0, 0, 1080, 16, C.red);
  if (art) cover(ctx, art, 46, 151, 988, 308);
  else rect(ctx, 46, 151, 988, 308, C.paper);
  fillFit(ctx, "梦溪万象", 68, 93, 520, 44, C.ink, serif, "700");
  fillFit(ctx, "DREAMPOOL OS · SONG CHINA", 68, 126, 780, 23, C.blue);
  rect(ctx, 916, 45, 92, 94, C.red);
  fillFit(ctx, "宋趣", 934, 109, 66, 30, C.white, serif, "700");
  rect(ctx, 68, 495, 7, 162, C.red);
  fillFit(
    ctx,
    "大宋通才 · SONG POLYMATH",
    94,
    520,
    870,
    28,
    C.red,
    sans,
    "700",
  );
  const first = local(language, identity),
    second = local(language === "en" ? "zh" : "en", identity);
  fillFit(ctx, first, 94, 597, 905, 65, C.ink, serif, "700");
  fillFit(ctx, second, 94, 651, 905, 37, C.blue, serif);
  rect(ctx, 68, 691, 944, 1, C.line);
  fillFit(
    ctx,
    String(result.correct).padStart(2, "0") + " / " + result.total,
    68,
    813,
    520,
    101,
    C.ink,
    serif,
    "700",
  );
  fillFit(ctx, "答对  ·  CORRECT", 600, 755, 440, 32, C.red, sans, "700");
  fillFit(
    ctx,
    `已答 ${result.answered}/${result.total}  ·  ANSWERED`,
    600,
    801,
    410,
    23,
    C.muted,
  );
  QUIZ_DOMAINS.forEach((group, i) => {
    const y = 880 + i * 60,
      domain = QUIZ_IDENTITIES[group].domain,
      score = result.domains[group];
    fillFit(ctx, domain.zh + " · " + domain.en, 70, y, 405, 25, C.body);
    rect(ctx, 485, y - 22, 410, 24, C.pale);
    rect(ctx, 485, y - 22, (score.correct / score.total) * 410, 24, C.blue);
    fillFit(
      ctx,
      score.correct + "/" + score.total,
      924,
      y,
      96,
      26,
      C.ink,
      sans,
      "600",
    );
  });
  fillFit(ctx, "趣味签 · 非历史身份或能力测评", 70, 1136, 930, 24, C.muted);
  fillFit(
    ctx,
    "A playful keepsake, not an assessment of ability.",
    70,
    1170,
    930,
    23,
    C.muted,
  );
  rect(ctx, 46, 1200, 988, 190, C.paper);
  rect(ctx, 46, 1200, 6, 190, C.blue);
  fillFit(
    ctx,
    "扫码入梦溪  ·  EXPLORE SONG CHINA",
    72,
    1260,
    770,
    27,
    C.blue,
    sans,
    "700",
  );
  fillFit(
    ctx,
    "https://gitxuexue.github.io/mengxi-os/",
    72,
    1311,
    744,
    27,
    C.ink,
  );
  fillFit(ctx, "619 则笔谈 · 619 essays", 72, 1353, 720, 25, C.muted);
  if (qr) {
    // Preserve exactly the existing local QR pattern, rendered in the current
    // lapis/white palette. This is not a generated or third-party QR service.
    const stamp = document.createElement("canvas");
    stamp.width = qr.width;
    stamp.height = qr.height;
    const sc = stamp.getContext("2d");
    if (sc) {
      sc.drawImage(qr, 0, 0);
      const pixels = sc.getImageData(0, 0, stamp.width, stamp.height);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const dark =
          (pixels.data[i] + pixels.data[i + 1] + pixels.data[i + 2]) / 3 < 128;
        pixels.data.set(dark ? [24, 78, 119, 255] : [255, 255, 255, 255], i);
      }
      sc.putImageData(pixels, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(stamp, 855, 1214, 158, 158);
      ctx.imageSmoothingEnabled = true;
    }
  }
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error("PNG export failed"))),
      "image/png",
    ),
  );
}
