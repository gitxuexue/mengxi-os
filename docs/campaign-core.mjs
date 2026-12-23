// The campaign is fictional. Every case is attached to a real catalogue entry.
// Deterministic, dependency-free game rules; all UI strings are kept elsewhere.
import { GOALS, labGoal } from "./campaign-labs.mjs";
export const VERSION = 1;
export const REGIONS = [
  "strategy",
  "atlas",
  "artifact",
  "theater",
  "audio",
  "court",
  "xfiles",
  "scilab",
];
export const GUILDS = ["scribe", "maker", "traveler"];
export const ROUTES = ["field", "desk", "sponsor"];
export const PUBLISH = ["archive", "market", "workshop"];
export const regionGate = [0, 0, 0, 1, 3, 6, 9, 12];
export const sealSize = 3;
export const skillKeys = {
  strategy: "records",
  atlas: "fieldwork",
  artifact: "craft",
  theater: "records",
  audio: "craft",
  court: "records",
  xfiles: "fieldwork",
  scilab: "craft",
};
const LIMIT = 100000;
const num = (x, lo = 0, hi = LIMIT) =>
  Math.max(lo, Math.min(hi, Number.isFinite(x) ? Math.floor(x) : lo));
const clone = (s) => JSON.parse(JSON.stringify(s));
const uniq = (a) => [...new Set(a)];
export function fresh(guild = "scribe") {
  if (!GUILDS.includes(guild)) throw Error("Invalid guild");
  return {
    v: VERSION,
    guild,
    day: 1,
    coins: 12,
    ink: 7,
    energy: 8,
    renown: 0,
    xp: 0,
    skill: { records: 0, craft: 0, fieldwork: 0 },
    completed: {},
    ledger: [],
    patron: "commons",
    active: null,
    labSolved: {},
    expedition: null,
    expeditionsDone: {},
    region: "strategy",
    lastCommission: 0,
    choices: { archive: 0, market: 0, workshop: 0 },
    badge: [],
  };
}
export function restore(raw, entries) {
  if (!raw || raw.v !== VERSION || !GUILDS.includes(raw.guild)) return null;
  const valid = new Set(entries.map((e) => e.id)),
    s = fresh(raw.guild);
  for (const k of [
    "day",
    "coins",
    "ink",
    "energy",
    "renown",
    "xp",
    "lastCommission",
  ])
    s[k] = num(raw[k], k === "day" ? 1 : 0, k === "energy" ? 10 : LIMIT);
  s.region = REGIONS.includes(raw.region) ? raw.region : "strategy";
  s.patron = ["commons", "patrons", "artisans"].includes(raw.patron)
    ? raw.patron
    : "commons";
  for (const k of Object.keys(s.skill)) s.skill[k] = num(raw.skill?.[k]);
  for (const k of PUBLISH) s.choices[k] = num(raw.choices?.[k]);
  for (const [id, value] of Object.entries(raw.completed || {}))
    if (valid.has(id) && PUBLISH.includes(value?.publish))
      s.completed[id] = {
        route: ROUTES.includes(value.route) ? value.route : "desk",
        publish: value.publish,
        day: num(value.day, 1),
        attempts: num(value.attempts, 1),
        score: num(value.score),
        mode: ["link", "source", "method"].includes(value.mode)
          ? value.mode
          : "source",
      };
  s.badge = uniq(
    (Array.isArray(raw.badge) ? raw.badge : []).filter((x) =>
      ["first", "scholar", "guildmaster", "eight", "all"].includes(x),
    ),
  );
  s.ledger = (Array.isArray(raw.ledger) ? raw.ledger : [])
    .filter(
      (x) =>
        x &&
        typeof x.type === "string" &&
        [
          "rest",
          "commission",
          "complete",
          "mistake",
          "route",
          "retreat",
          "trade",
          "patron",
          "expedition",
          "expedition-finish",
          "expedition-abandon",
          "lab",
        ].includes(x.type),
    )
    .slice(-60)
    .map((x) => ({
      type: x.type,
      day: num(x.day, 1),
      id: valid.has(x.id) ? x.id : null,
      value: typeof x.value === "string" ? x.value.slice(0, 30) : null,
    }));
  if (
    raw.active &&
    valid.has(raw.active.id) &&
    ROUTES.includes(raw.active.route) &&
    ["evidence", "verdict", "review", "experiment"].includes(
      raw.active.stage,
    ) &&
    !s.completed[raw.active.id]
  ) {
    s.active = {
      id: raw.active.id,
      route: raw.active.route,
      stage: raw.active.stage,
      attempts: num(raw.active.attempts),
      score: num(raw.active.score),
    };
  }
  for (const [id, value] of Object.entries(raw.labSolved || {}))
    if (Object.hasOwn(GOALS, id) && value?.day >= 1)
      s.labSolved[id] = { day: num(value.day, 1) };
  for (const [id, value] of Object.entries(raw.expeditionsDone || {}))
    if (/^[a-z-]{1,30}$/.test(id) && PUBLISH.includes(value?.type))
      s.expeditionsDone[id] = { type: value.type, day: num(value.day, 1) };
  if (
    raw.expedition &&
    /^[a-z-]{1,30}$/.test(raw.expedition.id) &&
    Array.isArray(raw.expedition.targets) &&
    raw.expedition.targets.length >= 1 &&
    raw.expedition.targets.length <= 3 &&
    raw.expedition.targets.every((id) => valid.has(id)) &&
    !s.expeditionsDone[raw.expedition.id]
  ) {
    s.expedition = {
      id: raw.expedition.id,
      targets: uniq(raw.expedition.targets),
      deadline: num(raw.expedition.deadline, 1),
    };
  }
  return s;
}
export const total = (s) => Object.keys(s.completed).length;
export const rank = (s) => 1 + Math.floor(Math.sqrt(s.xp / 12));
export function progress(s, entries, region) {
  return entries.filter(
    (e) => e.engine === region && Object.hasOwn(s.completed, e.id),
  ).length;
}
export function seals(s, entries) {
  return REGIONS.filter((r) => progress(s, entries, r) >= sealSize);
}
export function isOpen(s, r) {
  return REGIONS.includes(r) && total(s) >= regionGate[REGIONS.indexOf(r)];
}
export const cost = (guild, route, skill = {}) =>
  route === "field"
    ? {
        energy: guild === "traveler" || skill.fieldwork >= 8 ? 1 : 2,
        ink: 0,
        coins: 0,
      }
    : route === "desk"
      ? {
          energy: 1,
          ink: guild === "scribe" || skill.records >= 8 ? 0 : 1,
          coins: 0,
        }
      : {
          energy: 1,
          ink: 0,
          coins: guild === "maker" || skill.craft >= 8 ? 1 : 2,
        };
export const canPay = (s, c) => Object.entries(c).every(([k, v]) => s[k] >= v);
const add = (s, k, d) => (s[k] = num(s[k] + d, 0, k === "energy" ? 10 : LIMIT));
function pay(s, c) {
  if (!canPay(s, c)) throw Error("Resources");
  for (const [k, v] of Object.entries(c)) add(s, k, -v);
}
function log(s, type, id = null, value = null) {
  s.ledger.push({ type, day: s.day, id, value });
  s.ledger = s.ledger.slice(-60);
}
function badges(s, entries) {
  const n = total(s),
    a = s.badge;
  if (n >= 1) a.push("first");
  if (n >= 10) a.push("scholar");
  if (rank(s) >= 5) a.push("guildmaster");
  if (seals(s, entries).length === 8) a.push("eight");
  if (n === entries.length) a.push("all");
  s.badge = uniq(a);
}
export function start(s, entry, route) {
  if (
    !entry ||
    s.active ||
    s.completed[entry.id] ||
    !isOpen(s, entry.engine) ||
    !ROUTES.includes(route)
  )
    throw Error("Cannot start");
  const n = clone(s);
  pay(n, cost(n.guild, route, n.skill));
  n.region = entry.engine;
  n.active = { id: entry.id, route, stage: "evidence", attempts: 0, score: 0 };
  log(n, "route", entry.id, route);
  return n;
}
export function rest(s) {
  const n = clone(s);
  n.day++;
  n.energy = Math.max(n.energy, 8);
  n.ink = Math.max(n.ink, 2);
  log(n, "rest");
  return n;
}
export function commission(s) {
  if (s.lastCommission === s.day || s.energy < 1)
    throw Error("Commission unavailable");
  const n = clone(s);
  n.lastCommission = n.day;
  add(n, "coins", 3 + (n.guild === "traveler" ? 1 : 0));
  add(n, "ink", 2);
  add(n, "energy", -1);
  log(n, "commission");
  return n;
}
export function trade(s, item) {
  const n = clone(s);
  if (item === "ink") {
    pay(n, { coins: 2 });
    add(n, "ink", 3);
  } else if (item === "energy") {
    pay(n, { coins: 2 });
    add(n, "energy", 4);
  } else throw Error("Invalid item");
  log(n, "trade", null, item);
  return n;
}
export function retreat(s) {
  if (!s.active) throw Error("No case");
  const n = clone(s);
  log(n, "retreat", s.active.id);
  n.active = null;
  return n;
}
export function patron(s, p) {
  if (!["commons", "patrons", "artisans"].includes(p))
    throw Error("Invalid patron");
  const n = clone(s);
  n.patron = p;
  log(n, "patron", null, p);
  return n;
}
function rotate(a, n) {
  const k = n % a.length;
  return a.slice(k).concat(a.slice(0, k));
}
const serial = (e) => Number(e.id.replace("MX", "")) || 0;
export function challenge(entry, entries) {
  const byId = new Map(entries.map((e) => [e.id, e])),
    idx = serial(entry);
  // Real shared lexical index. Distractors are drawn only from entries that
  // do NOT contain the target indexed concept, preventing ambiguous answers.
  const related = entry.related
    .map((r) => ({ entry: byId.get(r.id), shared: r.shared }))
    .find(
      (r) =>
        r.entry &&
        r.shared?.some(
          (id) =>
            entry.entities.some((z) => z.id === id && z.terms?.length) &&
            r.entry.entities.some((z) => z.id === id && z.terms?.length),
        ),
    );
  if (related && idx % 3 !== 1) {
    const concept = related.shared.find(
      (id) =>
        entry.entities.some((z) => z.id === id && z.terms?.length) &&
        related.entry.entities.some((z) => z.id === id && z.terms?.length),
    );
    const same = entry.entities.find((z) => z.id === concept),
      other = related.entry.entities.find((z) => z.id === concept);
    const pool = entries.filter(
      (e) =>
        e.id !== entry.id &&
        e.id !== related.entry.id &&
        !e.entities.some((z) => z.id === concept),
    );
    if (pool.length >= 3) {
      const wrong = rotate(pool, idx)
        .slice(0, 3)
        .map((e) => ({
          id: e.id,
          terms: e.entities.flatMap((z) => z.terms || []).slice(0, 4),
        }));
      const options = rotate(
        [{ id: related.entry.id, terms: other.terms }, ...wrong],
        idx,
      );
      return {
        mode: "link",
        target: concept,
        terms: same.terms,
        options,
        answer: options.findIndex((o) => o.id === related.entry.id),
      };
    }
  }
  // The existing source-quote questions are real textual provenance, not
  // fabricated claims about historical figures. At least one option exists.
  const options = entry.quiz?.choices?.filter((o) => byId.has(o.entry)) || [];
  if (
    options.length === 4 &&
    entry.quiz.answer >= 0 &&
    entry.quiz.answer < 4 &&
    options[entry.quiz.answer].entry === entry.id
  ) {
    const rotated = rotate(
      options.map((o) => ({ id: o.entry, quote: o.quote })),
      idx,
    );
    return {
      mode: "source",
      options: rotated,
      answer: rotated.findIndex((o) => o.id === entry.id),
    };
  }
  // Every entry has a region assignment; fallback uses factual archive labels.
  const opts = rotate(
    [
      entry.engine,
      ...REGIONS.filter((r) => r !== entry.engine).slice(0, 3),
    ].map((id) => ({ id })),
    idx,
  );
  return {
    mode: "method",
    options: opts,
    answer: opts.findIndex((o) => o.id === entry.engine),
  };
}
export function answer(s, entry, entries, which) {
  if (!s.active || s.active.id !== entry.id || s.active.stage !== "evidence")
    throw Error("No evidence stage");
  const q = challenge(entry, entries);
  if (!Number.isInteger(which) || !q.options[which])
    throw Error("Invalid answer");
  const n = clone(s);
  n.active.attempts++;
  if (which === q.answer) {
    n.active.score = n.active.attempts === 1 ? 3 : 1;
    n.active.stage =
      entry.lab && Object.hasOwn(GOALS, entry.lab) && !n.labSolved[entry.lab]
        ? "experiment"
        : "verdict";
  } else {
    n.active.stage = "review";
    add(n, "renown", -1);
    log(n, "mistake", entry.id);
  }
  return n;
}
export function retry(s) {
  if (s.active?.stage !== "review") throw Error("No review");
  const n = clone(s);
  n.active.stage = "evidence";
  return n;
}
export function reward(s, entry, pub) {
  const a = s.active;
  if (
    !a ||
    a.id !== entry.id ||
    a.stage !== "verdict" ||
    !PUBLISH.includes(pub)
  )
    throw Error("No verdict");
  const good = a.score >= 3,
    common = s.patron === "commons",
    patrons = s.patron === "patrons",
    artisans = s.patron === "artisans";
  return {
    coins:
      1 +
      (pub === "market" ? 3 : 0) +
      (pub === "market" && patrons ? 2 : 0) +
      (a.route === "sponsor" ? 2 : 0),
    ink: 1 + (pub === "archive" ? 1 : 0) + (a.route === "desk" ? 1 : 0),
    renown:
      (good ? 2 : 1) +
      (pub === "archive" ? 2 : 0) +
      (pub === "archive" && common ? 1 : 0),
    xp:
      2 +
      a.score +
      (pub === "workshop" ? 2 : 0) +
      (pub === "workshop" && artisans ? 1 : 0),
    skill: 1 + (a.route === "field" ? 1 : 0) + (pub === "workshop" ? 1 : 0),
  };
}
export function publish(s, entry, entries, pub) {
  if (s.completed[entry.id]) throw Error("Already complete");
  const r = reward(s, entry, pub),
    n = clone(s),
    a = n.active,
    mode = challenge(entry, entries).mode;
  for (const k of ["coins", "ink", "renown", "xp"]) add(n, k, r[k]);
  n.skill[skillKeys[entry.engine]] = num(
    n.skill[skillKeys[entry.engine]] + r.skill,
  );
  n.choices[pub]++;
  n.completed[entry.id] = {
    route: a.route,
    publish: pub,
    day: n.day,
    attempts: a.attempts,
    score: a.score,
    mode,
  };
  n.active = null;
  log(n, "complete", entry.id, pub);
  badges(n, entries);
  return n;
}
export function ending(s, entries) {
  if (seals(s, entries).length !== 8) return null;
  const n = Object.entries(s.choices).sort((a, b) => b[1] - a[1])[0][0];
  return {
    path: n,
    all: total(s) === entries.length,
    renown: s.renown,
    rank: rank(s),
  };
}

// A second, independent game loop: cross-region thematic expeditions. Their
// three case IDs (or the complete smaller trail) are actual catalogue links.
export function expeditionPlan(s, trail, entries) {
  if (!trail || s.expeditionsDone[trail.id]) return null;
  const byId = new Map(entries.map((e) => [e.id, e])),
    all = uniq(trail.entries)
      .map((id) => byId.get(id))
      .filter(Boolean);
  const accessible = all.filter((e) => isOpen(s, e.engine));
  const required = Math.min(3, all.length);
  if (!required || accessible.length < required) return null;
  const rotated = rotate(accessible, s.day);
  // Prefer new cases, while recognising work already done.
  const candidates = rotated.sort(
    (a, b) => Number(!!s.completed[a.id]) - Number(!!s.completed[b.id]),
  );
  return {
    id: trail.id,
    targets: candidates.slice(0, required).map((e) => e.id),
    deadline: s.day + 4,
  };
}
export function signExpedition(s, trail, entries) {
  if (s.expedition) throw Error("Expedition in progress");
  const plan = expeditionPlan(s, trail, entries);
  if (!plan) throw Error("Trail locked or done");
  const n = clone(s);
  n.expedition = plan;
  log(n, "expedition", null, trail.id);
  return n;
}
export function expeditionStatus(s) {
  if (!s.expedition) return null;
  const a = s.expedition,
    finished = a.targets.filter((id) => s.completed[id]?.day <= a.deadline);
  return {
    done: finished.length,
    required: a.targets.length,
    ready: finished.length === a.targets.length,
    expired: finished.length !== a.targets.length && s.day > a.deadline,
  };
}
export function resolveExpedition(s, kind) {
  if (!PUBLISH.includes(kind) || !expeditionStatus(s)?.ready)
    throw Error("Expedition incomplete");
  const n = clone(s),
    a = n.expedition;
  if (n.expeditionsDone[a.id]) throw Error("Expedition already done");
  const award =
    kind === "archive"
      ? { ink: 4, renown: 3, xp: 3 }
      : kind === "market"
        ? { coins: 7, ink: 1, xp: 3 }
        : { xp: 8, renown: 1 };
  for (const [k, v] of Object.entries(award)) add(n, k, v);
  if (kind === "workshop")
    for (const k of Object.keys(n.skill)) n.skill[k] = num(n.skill[k] + 1);
  n.expeditionsDone[a.id] = { type: kind, day: n.day };
  n.expedition = null;
  log(n, "expedition-finish", null, a.id);
  return n;
}
export function abandonExpedition(s) {
  if (!s.expedition) throw Error("No expedition");
  const n = clone(s);
  log(n, "expedition-abandon", null, s.expedition.id);
  n.expedition = null;
  return n;
}

// Workshop completion is validated against the actual numerical teaching kernel.
// The same lab may be practised again but earns its campaign reward only once.
export function completeLab(s, lab, params, entries) {
  if (!labGoal(lab, params).pass) throw Error("Workshop objective not met");
  const n = clone(s),
    first = !n.labSolved[lab.id];
  if (first) {
    n.labSolved[lab.id] = { day: n.day };
    add(n, "coins", 2);
    add(n, "xp", 3);
    n.skill.craft = num(n.skill.craft + 1);
    log(n, "lab", null, lab.id);
  }
  if (
    n.active?.stage === "experiment" &&
    entries.find((e) => e.id === n.active.id)?.lab === lab.id
  )
    n.active.stage = "verdict";
  badges(n, entries);
  return n;
}
