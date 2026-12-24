// One deterministic curriculum; no user-visible routing or browser state.
import { GOALS, labGoal } from "./campaign-labs.mjs";
import { RELEASE } from "./journey-release.mjs";
export const JOURNEY_VERSION = 3;
export const JOURNEY_RELEASE = RELEASE;
export const NEW_LABS = Object.freeze([
  "weiqi",
  "junliang",
  "twelve_qi_cal",
  "water_clock",
]);
export const QUESTION_TYPES = Object.freeze([
  "fact_recall",
  "courtroom_debunk",
  "policy_dilemma",
  "literati_wit",
  "workshop_mission",
]);
export const STORAGE_KEY = "mengxi-journey-" + RELEASE;
export const LAB_STORAGE_KEY = "mengxi-lab-values-" + RELEASE;
const copy = (s) => JSON.parse(JSON.stringify(s));
const pair = (zh, en) => ({ zh, en });
const LANG = ["zh", "en"];
const CHAPTERS = [
  [
    "strategy",
    "汴京问政",
    "The Bianjing Archive",
    "从礼制、官学与税赋进入大宋的生活秩序。",
    "Enter Song society through ceremonies, official institutions and its economy.",
  ],
  [
    "theater",
    "士人风骨",
    "The Scholars’ Hall",
    "认识宋人的日常、人物与文艺。",
    "Meet the people of the Song and their everyday life, writing and art.",
  ],
  [
    "atlas",
    "山河行记",
    "Across Rivers and Mountains",
    "沿山川物产、农事与医药笔记观察天下。",
    "Travel through notes on landscapes, natural resources, farming and medicine.",
  ],
  [
    "artifact",
    "百工万象",
    "The Artisan Quarter",
    "探究器物、书画与工匠技法。",
    "Explore objects, calligraphy, painting and craftsmanship.",
  ],
  [
    "audio",
    "律吕和鸣",
    "The Music Pavilion",
    "从声律、演奏与音高认知声音。",
    "Understand sound through tuning, performance and pitch.",
  ],
  [
    "court",
    "考据辨真",
    "The Hall of Evidence",
    "用史料、文字与推理解决疑案。",
    "Resolve questions through textual evidence and reasoning.",
  ],
  [
    "xfiles",
    "异闻寻解",
    "The Cabinet of Wonders",
    "走近奇闻、异常现象与古人的解释。",
    "Investigate curious accounts, unusual phenomena and historical explanations.",
  ],
  [
    "scilab",
    "格物致知",
    "The Observatory",
    "从几何、天文到自然观测，完成梦溪求知之旅。",
    "Complete the journey through geometry, astronomy and observation.",
  ],
];
const CATEGORIES = {
  故事: "Institutions and precedents",
  辨证: "Textual investigation",
  乐律: "Music and tuning",
  象数: "Astronomy and mathematics",
  人事: "People and conduct",
  官政: "Public administration",
  权智: "Judgment and ingenuity",
  艺文: "Literature and culture",
  书画: "Calligraphy and painting",
  技艺: "Craft and invention",
  器用: "Objects and instruments",
  神奇: "Extraordinary accounts",
  "异事（异疾附）": "Unusual accounts",
  "谬误（谲诈附）": "Errors and deception",
  "讥谑（谬误附）": "Humour and mistakes",
  杂志一: "Miscellaneous observations",
  杂志二: "Further observations",
  药议: "Materia medica",
  异事: "Unusual events",
  杂志: "Miscellany",
  续笔谈: "Supplementary notes",
};
const idNumber = (id) => Number(String(id).replace(/^MX/, "")) || 0;
const words = (s) =>
  String(s ?? "")
    .trim()
    .replace(/\s+/g, " ");
function hash(value) {
  let h = 2166136261;
  for (const c of String(value)) {
    h ^= c.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function shuffled(list, seed) {
  const a = list.slice();
  let x = hash(seed) || 1;
  for (let i = a.length - 1; i > 0; i--) {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    const j = (x >>> 0) % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function splitLessons(ids, max = 10) {
  const n = Math.ceil(ids.length / max);
  return Array.from({ length: n }, (_, i) =>
    ids.slice(
      Math.floor((i * ids.length) / n),
      Math.floor(((i + 1) * ids.length) / n),
    ),
  );
}
function topCategories(ids, entries) {
  const counts = {};
  for (const id of ids) {
    const c = entries[id].category;
    counts[c] = (counts[c] ?? 0) + 1;
  }
  return Object.keys(counts)
    .sort((a, b) => counts[b] - counts[a])
    .slice(0, 2);
}
function chapterLessonTitle(number, ids, entries) {
  const cats = topCategories(ids, entries);
  return pair(
    `${cats.join(" · ")} ${String(number).padStart(2, "0")}`,
    `${cats.map((c) => CATEGORIES[c] || "Song life").join(" · ")} ${String(number).padStart(2, "0")}`,
  );
}
// A curriculum and saved progress are independent of the authored answer bank.
// The browser builds this skeleton first; offline clients can still load all questions.
export function buildJourneyStructure(catalog, zh, en, { partial = false } = {}) {
  const entries = Object.fromEntries(catalog.entries.map((e) => [e.id, e])),
    readings = { zh, en };
  const validReading = (rows) =>
    rows && Object.keys(rows).length === 619 &&
    Object.keys(entries).every((id) => rows[id]?.title && rows[id]?.text);
  // Browser callers load one language at a time. Empty counterpart maps can
  // be hydrated in place later; offline callers still validate both languages.
  const loaded = [zh, en].filter((rows) => rows && Object.keys(rows).length);
  if (
    Object.keys(entries).length !== 619 ||
    catalog.entries.length !== 619 ||
    (!partial && (!loaded.length || !loaded.every(validReading))) ||
    (partial && loaded.some(rows => Object.keys(rows).some(id => !entries[id] || !rows[id]?.title || !rows[id]?.text)))
  )
    throw Error("Incomplete journey corpus");
  const chapters = CHAPTERS.map(([id, z, e, dz, de], index) => ({
    id,
    index,
    title: pair(z, e),
    description: pair(dz, de),
    lessons: splitLessons(
      catalog.entries
        .filter((e) => e.engine === id)
        .map((e) => e.id)
        .sort((a, b) => idNumber(a) - idNumber(b)),
    ).map((entryIds, i) => ({
      id: `${id}-${i + 1}`,
      index: i,
      title: chapterLessonTitle(i + 1, entryIds, entries),
      entryIds,
      labIds: [],
    })),
  }));
  const order = chapters.flatMap((c) => c.lessons.flatMap((l) => l.entryIds));
  if (order.length !== 619 || new Set(order).size !== 619)
    throw Error("Journey does not cover the corpus exactly once");
  const labs = Object.fromEntries(
      catalog.labs
        .filter((l) => Object.hasOwn(GOALS, l.id))
        .map((l) => [l.id, l]),
    ),
    labsByEntry = {};
  for (const lab of Object.values(labs)) {
    const first = order.find((id) => lab.entries.includes(id));
    if (!first) throw Error("Workshop has no journey entry");
    (labsByEntry[first] ??= []).push(lab.id);
  }
  if (![24, 28].includes(Object.keys(labs).length))
    throw Error("Incomplete workshop set");
  if (Object.keys(labs).length === 28 && NEW_LABS.some((id) => !labs[id]))
    throw Error("Incomplete V4 workshops");
  const steps = [];
  const add = (kind, c, l, extra = {}) =>
    steps.push({ kind, chapterId: c.id, lessonId: l.id, ...extra });
  for (const c of chapters) {
    for (const l of c.lessons) {
      for (let i = 0; i < l.entryIds.length; i++) {
        const entryId = l.entryIds[i];
        add("learn", c, l, { entryId });
        add("quiz", c, l, { entryId, mode: "recall" });
        for (const labId of labsByEntry[entryId] || []) {
          l.labIds.push(labId);
          add("lab", c, l, { entryId, labId, type: "workshop_mission" });
        }
        if (i >= 3)
          add("quiz", c, l, { entryId: l.entryIds[i - 3], mode: "review" });
      }
      // The last three entries are recalled in a different order, never immediately
      // following their own learning step.
      for (const entryId of l.entryIds.slice(-3))
        add("quiz", c, l, { entryId, mode: "review" });
      add("chapter", c, l, { boundary: "lesson" });
    }
    // Delayed chapter-wide evaluation. Each entry is checked again on a different
    // task, in an interleaved order across the short lessons.
    const longest = Math.max(...c.lessons.map((l) => l.entryIds.length));
    const last = c.lessons.at(-1);
    for (let row = 0; row < longest; row++)
      for (const l of c.lessons) {
        if (l.entryIds[row])
          add("quiz", c, last, {
            entryId: l.entryIds[row],
            mode: "exam",
            originLessonId: l.id,
          });
      }
    add("chapter", c, last, { boundary: "chapter" });
  }
  // A final interleaved examination revisits ten observations per chapter
  // after the entire chronology, not just the most recent lesson.
  const finalSamples = chapters.map((c) => {
    const ids = c.lessons.flatMap((l) => l.entryIds);
    return Array.from(
      { length: 10 },
      (_, i) => ids[Math.floor(((i + 0.5) * ids.length) / 10)],
    );
  });
  const finalEntries = Array.from({ length: 10 }, (_, i) =>
    finalSamples.map((a) => a[i]),
  ).flat();
  const last = chapters.at(-1),
    lastLesson = last.lessons.at(-1);
  for (const entryId of finalEntries)
    add("quiz", last, lastLesson, { entryId, mode: "final" });
  add("chapter", last, lastLesson, { boundary: "final" });
  return {
    chapters,
    entries,
    readings,
    labs,
    steps,
    order,
    questionBank: Object.create(null),
    finalEntries,
    version: JOURNEY_VERSION,
  };
}
// Preserve the complete-bank contract for offline consumers and data validators.
export function buildJourney(catalog, zh, en, questionBank = {}) {
  const course = buildJourneyStructure(catalog, zh, en);
  if (
    Object.keys(zh || {}).length !== 619 || Object.keys(en || {}).length !== 619 ||
    Object.keys(questionBank).length !== 619 ||
    Object.keys(course.entries).some((id) => !validRecord(questionBank[id], id))
  )
    throw Error("Incomplete bilingual question bank");
  course.questionBank = questionBank;
  return course;
}

// The final exam interleaves all eight volumes. The entry, not the visible
// chapter label, determines which volume contains its questions.
export function questionVolume(course, entryId) {
  const chapter = course.chapters.findIndex(
    (c) => c.id === course.entries[entryId]?.engine,
  );
  if (chapter === -1) throw Error("Unknown question entry");
  return chapter + 1;
}

export function questionEntries(course, volume) {
  const chapter = course.chapters[volume - 1];
  if (!Number.isInteger(volume) || !chapter)
    throw Error("Unknown question volume");
  return chapter.lessons.flatMap((lesson) => lesson.entryIds);
}

// Install atomically only when the volume exactly matches the curriculum.
export function installQuestionShard(course, volume, records, language = null) {
  if (language !== null && !LANG.includes(language)) throw Error("Unknown question language");
  const ids = questionEntries(course, volume);
  if (
    !records ||
    typeof records !== "object" ||
    Array.isArray(records) ||
    Object.keys(records).length !== ids.length ||
    ids.some(
      (id) =>
        !Object.hasOwn(records, id) ||
        !validRecord(records[id], id, language ? [language] : LANG) ||
        records[id].source !== course.entries[id].source_url,
    )
  )
    throw Error(language ? "Incomplete question language volume" : "Incomplete bilingual question volume");
  for (const id of ids) {
    const record = records[id];
    const prior = course.questionBank[id];
    if (!language || !prior) {
      course.questionBank[id] = record;
      continue;
    }
    course.questionBank[id] = {
      ...prior, ...record,
      variants: Object.fromEntries(KNOWLEDGE_MODES.map(mode => [
        mode, { ...prior.variants[mode], ...record.variants[mode] },
      ])),
    };
  }
}

// Deduplicate concurrent loads (including language changes and repeated
// routing); failed loads can be retried without installing a partial bank.
export function createQuestionLoader(course, fetchVolume) {
  const volumes = new Map();
  const key = (volume, language) => volume + ":" + (language || "all");
  const volumeState = (entryId, language) => volumes.get(key(questionVolume(course, entryId), language));
  return {
    status(entryId, language = null) {
      return volumeState(entryId, language)?.status ?? "idle";
    },
    load(entryId, language = null) {
      const volume = questionVolume(course, entryId);
      const cacheKey = key(volume, language);
      const prior = volumes.get(cacheKey);
      if (prior?.status === "ready" || prior?.status === "loading")
        return prior.promise;
      const request = { status: "loading", promise: null };
      request.promise = Promise.resolve()
        .then(() => fetchVolume(volume, language))
        .then((records) => {
          installQuestionShard(course, volume, records, language);
          request.status = "ready";
        })
        .catch((err) => {
          request.status = "error";
          throw err;
        });
      volumes.set(cacheKey, request);
      return request.promise;
    },
  };
}
export function createJourney() {
  return {
    v: JOURNEY_VERSION,
    release: RELEASE,
    cursor: 0,
    pending: [],
    correction: null,
    result: {},
    attempts: 0,
    correct: 0,
    firstAttempts: 0,
    firstCorrect: 0,
    read: {},
    labs: {},
    lessons: {},
    chapters: {},
  };
}
const stepKey = (s) => `${s.entryId}:${s.mode}`;
function rawStep(s, course) {
  return course.steps[s.cursor];
}
export function nextStep(s, course) {
  const base = rawStep(s, course);
  if (s.correction !== null) {
    const p = course.steps[s.correction];
    return {
      ...p,
      kind: "correction",
      retry: s.pending.includes(s.correction),
      attempt: (s.result[stepKey(p)]?.attempts ?? 1) - 1,
      stepIndex: s.correction,
    };
  }
  if (!base) return { kind: "complete" };
  if (base.kind === "chapter" && s.pending.length) {
    const i = s.pending[0];
    return {
      ...course.steps[i],
      retry: true,
      attempt: s.result[stepKey(course.steps[i])]?.attempts ?? 1,
      stepIndex: i,
    };
  }
  return { ...base, attempt: 0, stepIndex: s.cursor };
}
export function markRead(s, course) {
  const step = nextStep(s, course),
    n = copy(s);
  if (step.kind === "learn") {
    n.read[step.entryId] = true;
    n.cursor++;
  } else if (step.kind === "correction") {
    n.correction = null;
    if (step.retry) {
      n.pending.push(n.pending.shift());
    } else {
      n.pending.push(step.stepIndex);
      n.cursor++;
    }
  } else throw Error("No reading stage");
  return n;
}
const KNOWLEDGE_MODES = ["recall", "review", "exam", "final"];
function validBank(b, lang) {
  const q = b?.[lang];
  return (
    q &&
    typeof q.prompt === "string" &&
    q.prompt.trim() &&
    typeof q.scene === "string" &&
    Array.isArray(q.choices) &&
    q.choices.length === 4 &&
    q.choices.every((x) => typeof x === "string" && x.trim()) &&
    new Set(q.choices.map(words)).size === 4
  );
}
function validRecord(r, id, languages = LANG) {
  return (
    r?.entryId === id &&
    QUESTION_TYPES.slice(0, 4).includes(r.type) &&
    KNOWLEDGE_MODES.every((m) =>
      languages.every((l) => validBank(r.variants?.[m], l)),
    )
  );
}
export function getQuestion(step, course, lang = "zh") {
  if (!LANG.includes(lang)) lang = "zh";
  if (step.kind !== "quiz" && step.kind !== "correction")
    throw Error("No knowledge question");
  const { entryId, mode } = step,
    entry = course.readings[lang]?.[entryId],
    retry = step.attempt ?? (step.retry ? 1 : 0);
  if (!entry) throw Error("Reading language not loaded");
  const record = course.questionBank[entryId];
  if (!record?.variants?.[mode]?.[lang]) throw Error("Question language volume not loaded");
  const variant = record.variants[mode],
    q = variant[lang];
  const choices = q.choices.map((text, i) => ({ id: entryId + ":" + i, text }));
  return {
    type: record.type,
    prompt: q.scene,
    stem: q.prompt,
    clue: q.clue || "",
    options: shuffled(choices, entryId + "-" + mode + "-" + retry),
    answerId: entryId + ":0",
    explanation: entry.text,
    evidenceEntry: entryId,
    source: record.source,
  };
}
export function answerStep(s, course, choiceId, lang = null) {
  const step = nextStep(s, course);
  if (step.kind !== "quiz") throw Error("No knowledge question");
  const q = getQuestion(step, course, lang || LANG.find(l => Object.hasOwn(course.readings[l] ?? {}, step.entryId) && course.questionBank[step.entryId]?.variants?.[step.mode]?.[l]) || "zh");
  if (!q.options.some((o) => o.id === choiceId)) throw Error("Invalid choice");
  const n = copy(s),
    key = stepKey(step),
    row = n.result[key] ?? { attempts: 0, correct: false, firstCorrect: false };
  const correct = choiceId === q.answerId;
  if (row.attempts === 0) {
    row.firstCorrect = correct;
    n.firstAttempts++;
    if (correct) n.firstCorrect++;
  }
  row.attempts++;
  n.attempts++;
  n.result[key] = row;
  if (correct) {
    row.correct = true;
    n.correct++;
    if (step.retry) n.pending.shift();
    else n.cursor++;
  } else n.correction = step.stepIndex;
  return n;
}
export function getRequiredLab(s, course) {
  const step = nextStep(s, course);
  return step.kind === "lab" ? course.labs[step.labId] : null;
}
export function completeLab(s, course, params) {
  const step = nextStep(s, course),
    lab = getRequiredLab(s, course);
  if (!lab) throw Error("No workshop");
  if (!labGoal(lab, params).pass) throw Error("Workshop objective not met");
  const n = copy(s);
  n.labs[step.labId] = true;
  n.cursor++;
  return n;
}
export function advanceChapter(s, course) {
  const step = nextStep(s, course);
  if (step.kind !== "chapter") throw Error("Checkpoint not reached");
  const n = copy(s);
  n[step.boundary === "lesson" ? "lessons" : "chapters"][
    step.boundary === "lesson" ? step.lessonId : step.chapterId
  ] = true;
  n.cursor++;
  return n;
}
const passed = (s, id, mode) => s.result[`${id}:${mode}`]?.correct === true;
const BADGES = Object.freeze([
  [
    "first-leaf",
    "初展长卷",
    "First leaf",
    "完成第一条回忆",
    "Complete your first retrieval",
    (p) => p.recalled >= 1,
  ],
  [
    "ink-trail",
    "墨迹渐成",
    "Trail of ink",
    "完成10条回忆",
    "Recall 10 entries",
    (p) => p.recalled >= 10,
  ],
  [
    "fifty",
    "五十见闻",
    "Fifty discoveries",
    "掌握50条",
    "Master 50 entries",
    (p) => p.mastered >= 50,
  ],
  [
    "hundred",
    "百卷求知",
    "A hundred discoveries",
    "掌握100条",
    "Master 100 entries",
    (p) => p.mastered >= 100,
  ],
  [
    "three-hundred",
    "博览三百",
    "Three hundred discoveries",
    "掌握300条",
    "Master 300 entries",
    (p) => p.mastered >= 300,
  ],
  [
    "all-entries",
    "万象归卷",
    "All the scroll’s wonders",
    "掌握全部619条",
    "Master all 619 entries",
    (p) => p.mastered === 619,
  ],
  [
    "first-workshop",
    "初锻巧思",
    "First craft",
    "完成首个工坊",
    "Complete a workshop",
    (p) => p.labsCompleted >= 1,
  ],
  [
    "fourteen-workshops",
    "百工学徒",
    "Craft apprentice",
    "完成14个工坊",
    "Complete 14 workshops",
    (p) => p.labsCompleted >= 14,
  ],
  [
    "all-workshops",
    "百工大成",
    "Master of craft",
    "完成28个工坊",
    "Complete 28 workshops",
    (p) => p.labsCompleted === 28,
  ],
  [
    "first-seal",
    "汴京初印",
    "First chapter seal",
    "完成第一卷",
    "Complete a chapter",
    (p) => p.chaptersCompleted >= 1,
  ],
  [
    "eight-seals",
    "八卷俱成",
    "Eight chapter seals",
    "完成八卷",
    "Complete every chapter",
    (p) => p.chaptersCompleted === 8,
  ],
  [
    "final-exam",
    "梦溪学士",
    "DreamPool scholar",
    "完成80道跨卷会试",
    "Pass all 80 final questions",
    (p) => p.finalPassed === 80,
  ],
]);
export function getAchievements(progress) {
  return BADGES.map(([id, zh, en, dz, de, meets]) => ({
    id,
    title: pair(zh, en),
    description: pair(dz, de),
    earned: meets(progress),
  }));
}
export function getProgress(s, course) {
  const total = course.order.length,
    read = course.order.filter((id) => s.read[id]).length,
    recalled = course.order.filter((id) => passed(s, id, "recall")).length,
    reviewed = course.order.filter(
      (id) => passed(s, id, "recall") && passed(s, id, "review"),
    ).length,
    mastered = course.order.filter((id) =>
      ["recall", "review", "exam"].every((m) => passed(s, id, m)),
    ).length;
  const finalRows = course.finalEntries
    .map((id) => s.result[id + ":final"])
    .filter(Boolean);
  const next = nextStep(s, course),
    currentChapter = course.chapters.find((c) => c.id === next.chapterId),
    currentLesson = currentChapter?.lessons.find((l) => l.id === next.lessonId);
  const chapterStats = course.chapters.map((c) => {
    const ids = c.lessons.flatMap((l) => l.entryIds),
      records = ids.flatMap((id) =>
        ["recall", "review", "exam"]
          .map((m) => s.result[`${id}:${m}`])
          .filter(Boolean),
      );
    return {
      id: c.id,
      total: ids.length,
      read: ids.filter((id) => s.read[id]).length,
      reviewed: ids.filter(
        (id) => passed(s, id, "recall") && passed(s, id, "review"),
      ).length,
      mastered: ids.filter((id) =>
        ["recall", "review", "exam"].every((m) => passed(s, id, m)),
      ).length,
      firstPassRate: records.length
        ? records.filter((r) => r.firstCorrect).length / records.length
        : 0,
      complete: !!s.chapters[c.id],
    };
  });
  const progress = {
    total,
    read,
    recalled,
    reviewed,
    mastered,
    finalTotal: course.finalEntries.length,
    finalPassed: finalRows.filter((r) => r.correct).length,
    finalFirstPassRate: finalRows.length
      ? finalRows.filter((r) => r.firstCorrect).length / finalRows.length
      : 0,
    masteryRate: mastered / total,
    chaptersCompleted: Object.keys(s.chapters).length,
    lessonsCompleted: Object.keys(s.lessons).length,
    totalLessons: course.chapters.reduce((n, c) => n + c.lessons.length, 0),
    labsCompleted: Object.keys(s.labs).length,
    correct: s.correct,
    attempts: s.attempts,
    firstPassRate: s.firstAttempts ? s.firstCorrect / s.firstAttempts : 0,
    currentChapter,
    currentLesson,
    chapterStats,
    complete: next.kind === "complete",
    step: s.cursor,
    stepTotal: course.steps.length,
  };
  progress.achievements = getAchievements(progress);
  return progress;
}
// Development builds are independent. Restore only this exact release.
export function restoreJourney(raw, course) {
  return restoreCurrent(raw, course);
}
function restoreCurrent(raw, course) {
  if (
    !raw ||
    raw.v !== JOURNEY_VERSION ||
    raw.release !== RELEASE ||
    !Number.isInteger(raw.cursor) ||
    raw.cursor < 0 ||
    raw.cursor > course.steps.length
  )
    return null;
  // Restore only structurally valid progress. Completed stages must form the
  // same sequential prefix; incorrect answers may only be queued for remediation.
  const s = createJourney();
  s.cursor = raw.cursor;
  const pending = Array.isArray(raw.pending) ? raw.pending : [];
  if (
    new Set(pending).size !== pending.length ||
    pending.some(
      (i) =>
        !Number.isInteger(i) ||
        i < 0 ||
        i >= s.cursor ||
        course.steps[i]?.kind !== "quiz",
    )
  )
    return null;
  s.pending = pending.slice();
  s.correction = raw.correction ?? null;
  if (
    s.correction !== null &&
    (!Number.isInteger(s.correction) ||
      course.steps[s.correction]?.kind !== "quiz" ||
      !(s.correction === s.cursor || s.pending[0] === s.correction))
  )
    return null;
  for (let i = 0; i < s.cursor; i++) {
    const st = course.steps[i];
    if (st.kind === "learn" && raw.read?.[st.entryId] !== true) return null;
    if (st.kind === "learn") s.read[st.entryId] = true;
    if (st.kind === "lab") {
      if (raw.labs?.[st.labId] !== true) return null;
      s.labs[st.labId] = true;
    }
    if (st.kind === "chapter" && s.pending.some((j) => j < i)) return null;
    if (st.kind === "chapter") {
      const m = st.boundary === "lesson" ? "lessons" : "chapters",
        key = st.boundary === "lesson" ? st.lessonId : st.chapterId;
      if (raw[m]?.[key] !== true) return null;
      s[m][key] = true;
    }
    if (st.kind === "quiz") {
      const q = raw.result?.[stepKey(st)],
        queued = s.pending.includes(i);
      if (
        !q ||
        !Number.isInteger(q.attempts) ||
        q.attempts < 1 ||
        typeof q.firstCorrect !== "boolean" ||
        q.correct !== !queued ||
        (q.firstCorrect && !q.correct) ||
        (q.firstCorrect && q.attempts !== 1)
      )
        return null;
      s.result[stepKey(st)] = {
        attempts: q.attempts,
        correct: q.correct,
        firstCorrect: q.firstCorrect,
      };
    }
  }
  if (s.correction === s.cursor) {
    const st = course.steps[s.cursor],
      q = raw.result?.[stepKey(st)];
    if (
      !q ||
      q.correct !== false ||
      q.firstCorrect !== false ||
      !Number.isInteger(q.attempts) ||
      q.attempts < 1
    )
      return null;
    s.result[stepKey(st)] = {
      attempts: q.attempts,
      correct: false,
      firstCorrect: false,
    };
  }
  for (const row of Object.values(s.result)) {
    s.attempts += row.attempts;
    s.correct += Number(row.correct);
    s.firstAttempts++;
    s.firstCorrect += Number(row.firstCorrect);
  }
  return s;
}
