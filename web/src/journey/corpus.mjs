// One browser-lifetime cache shared by learning, exhibitions and command search.
// Neither a second language nor a classical text volume is requested until used.
async function fetchJSON(name) {
  const response = await fetch("./data/" + name + ".json");
  if (!response.ok) throw Error("Unable to load " + name);
  return response.json();
}

export function createCorpusLoader(readJSON = fetchJSON) {
  const requests = new Map();
  const readings = { zh: {}, en: {} };
  const originals = Object.create(null);
  const locales = {};
  const readingVolumes = new Map();
  const memo = (key, read) => {
    if (!requests.has(key)) {
      const work = Promise.resolve().then(read).catch((error) => {
        requests.delete(key);
        throw error;
      });
      requests.set(key, work);
    }
    return requests.get(key);
  };

  const ids = (rows) => new Set(rows.map(({ id }) => id));
  function loadCatalog() {
    return memo("catalog-meta", async () => {
      const model = await readJSON("catalog-meta");
      if (
        !Array.isArray(model?.entries) || model.entries.length !== 619 ||
        ids(model.entries).size !== 619 ||
        !Array.isArray(model.sources) ||
        !Array.isArray(model.labs) || model.labs.length !== 28 ||
        model.entries.some((e) => !/^MX\d{3}$/.test(e.id) ||
          !e.title || !e.title_en || !e.engine ||
          !Number.isInteger(e.originalVolume) || e.originalVolume < 1 || e.originalVolume > 8 ||
          typeof model.sources[e.source] !== "string")
      ) throw Error("Incomplete catalog metadata");
      return {
        ...model,
        entries: model.entries.map((e) => ({ ...e, source_url: model.sources[e.source] })),
      };
    });
  }
  function loadLearningCatalog() {
    // Reuse a full catalog if the reader already visited a gallery.
    return requests.get("catalog-meta") || memo("catalog-learn", async () => {
      const model=await readJSON("catalog-learn");
      if (!Array.isArray(model?.rows) || model.rows.length!==619 ||
          !Array.isArray(model.categories) || !Array.isArray(model.engines) || !Array.isArray(model.sections) ||
          !Array.isArray(model.sources) || !Array.isArray(model.labs) || model.labs.length!==28 ||
          model.engines.length!==8 || new Set(model.engines).size!==8 ||
          model.rows.some(row=>!Array.isArray(row)||row.length!==4||
            row.some(x=>!Number.isInteger(x)||x<0)||
            typeof model.categories[row[0]]!=="string"||typeof model.engines[row[1]]!=="string"||
            typeof model.sections[row[2]]!=="string"||typeof model.sources[row[3]]!=="string"))
        throw Error("Incomplete learning catalog");
      return {
        version:model.version, labs:model.labs,
        entries:model.rows.map(([category,engine,section,source],i)=>({
          id:"MX"+String(i+1).padStart(3,"0"),
          category:model.categories[category], engine:model.engines[engine],
          section_en:model.sections[section], originalVolume:engine+1,
          source, source_url:model.sources[source],
        })),
      };
    });
  }
  // Classical source expansion already has either the gallery or learning
  // catalog in memory. No reason to fetch a second metadata representation.
  function loadEntryCatalog() {
    return requests.get("catalog-meta") || requests.get("catalog-learn") || loadCatalog();
  }
  function loadLocale(language) {
    return language === "en"
      ? memo("locale-en", async () => {
          const value = await readJSON("locale-en");
          if (!value || typeof value !== "object" || !value.categories || !value.labs)
            throw Error("Incomplete English interface labels");
          return value;
        })
      : Promise.resolve(locales);
  }
  function loadReadings(language) {
    const lang = language === "en" ? "en" : "zh";
    const name = lang === "en" ? "english" : "vernacular";
    return memo(name, async () => {
      const rows = await readJSON(name);
      const catalog = await loadCatalog();
      if (!rows || Object.keys(rows).length !== catalog.entries.length ||
        catalog.entries.some(({ id }) => typeof rows[id]?.title !== "string" ||
          !rows[id].title || typeof rows[id]?.text !== "string" || !rows[id].text))
        throw Error("Incomplete reading language");
      Object.assign(readings[lang], rows);
      return readings[lang];
    });
  }
  function loadReadingVolume(language, volume) {
    const lang = language === "en" ? "en" : "zh";
    if (!Number.isInteger(volume) || volume < 1 || volume > 8)
      return Promise.reject(Error("Unknown reading volume"));
    const name = (lang === "en" ? "english" : "vernacular") + "-v" + volume;
    const prior = readingVolumes.get(name);
    if (prior?.status === "ready" || prior?.status === "loading") return prior.promise;
    const state = {status:"loading", promise:null};
    state.promise = Promise.resolve().then(async () => {
      const full = Object.keys(readings[lang]).length === 619;
      const [catalog, rows] = await Promise.all([loadLearningCatalog(), full ? Promise.resolve(null) : readJSON(name)]);
      const expected = catalog.entries.filter(e => e.originalVolume === volume);
      if (!full) {
        if (!rows || Object.keys(rows).length !== expected.length || expected.some(({id}) =>
          typeof rows[id]?.title !== "string" || !rows[id].title ||
          typeof rows[id]?.text !== "string" || !rows[id].text))
          throw Error("Incomplete reading volume");
        Object.assign(readings[lang], rows);
      }
      state.status = "ready";
      return readings[lang];
    }).catch(error => { state.status = "error"; throw error; });
    readingVolumes.set(name, state);
    return state.promise;
  }
  function readingVolumeStatus(language, volume) {
    const lang = language === "en" ? "en" : "zh";
    return readingVolumes.get((lang === "en" ? "english" : "vernacular") + "-v" + volume)?.status ?? "idle";
  }
  async function loadCorpusSkeleton(language) {
    const [catalog, locale] = await Promise.all([loadCatalog(), loadLocale(language)]);
    return {catalog, readings, locale};
  }
  async function loadLearningCorpus(language) {
    const [catalog, locale] = await Promise.all([loadLearningCatalog(), loadLocale(language)]);
    return {catalog, readings, locale};
  }
  async function loadCorpus(language) {
    const [catalog, , locale] = await Promise.all([
      loadCatalog(),
      loadReadings(language),
      loadLocale(language),
    ]);
    return { catalog, readings, locale };
  }
  function loadVolume(volume) {
    return memo("original-v" + volume, async () => {
      const catalog = await loadEntryCatalog();
      const expected = catalog.entries.filter((e) => e.originalVolume === volume);
      if (!expected.length) throw Error("Unknown original-text volume");
      const shard = await readJSON("original-v" + volume);
      if (!shard || Object.keys(shard).length !== expected.length ||
        expected.some(({ id }) => !Object.hasOwn(shard, id) || typeof shard[id] !== "string" || !shard[id]))
        throw Error("Incomplete original-text volume");
      Object.assign(originals, shard);
      return shard;
    });
  }
  async function loadOriginal(entryId) {
    if (Object.hasOwn(originals, entryId)) return originals[entryId];
    const catalog = await loadEntryCatalog();
    const entry = catalog.entries.find((x) => x.id === entryId);
    if (!entry) throw Error("Unknown original-text entry");
    await loadVolume(entry.originalVolume);
    return originals[entryId];
  }
  async function loadAllOriginals() {
    await Promise.all(Array.from({ length: 8 }, (_, i) => loadVolume(i + 1)));
    return originals;
  }

  return {
    loadCatalog, loadLocale, loadReadings, loadCorpus, loadCorpusSkeleton, loadLearningCorpus, loadReadingVolume, readingVolumeStatus, loadVolume,
    loadOriginal, loadAllOriginals,
    peekOriginal: (entryId) => originals[entryId],
  };
}

const loader = createCorpusLoader();
export const {
  loadCatalog, loadLocale, loadReadings, loadCorpus, loadCorpusSkeleton, loadLearningCorpus, loadReadingVolume, readingVolumeStatus, loadVolume,
  loadOriginal, loadAllOriginals, peekOriginal,
} = loader;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// No network request is made by markup generation. Cached originals can render
// immediately, including after a lesson is revisited or a language is switched.
export function originalMarkup(entry, language, element = "p") {
  const tag = element === "blockquote" ? element : "p";
  const cached = peekOriginal(entry.id) ?? entry.text;
  return `<${tag} lang="zh-Hans" data-original="${esc(entry.id)}"${cached ? ' data-loaded="true"' : ""}>${esc(cached)}</${tag}>`;
}
const bound = new WeakMap();
export function bindOriginals(root, language) {
  if (!root) return;
  let state = bound.get(root);
  if (!state) {
    state = { language, load: null };
    const update = (detail) => {
      if (!detail?.open || !root.contains(detail)) return;
      const target = detail.querySelector(":scope > [data-original]");
      if (!target || target.dataset.loaded === "true" || target.dataset.loading) return;
      const id = target.dataset.original;
      const en = state.language === "en";
      target.dataset.loading = "true";
      target.setAttribute("aria-busy", "true");
      target.textContent = en ? "Loading original text…" : "正在载入原典…";
      loadOriginal(id).then((text) => {
        if (!root.contains(target)) return;
        target.textContent = text;
        target.dataset.loaded = "true";
      }).catch(() => {
        if (root.contains(target)) target.textContent = state.language === "en"
          ? "Could not load the original. Close and open this passage again."
          : "原典暂未载入，请收起后重新展开。";
      }).finally(() => {
        delete target.dataset.loading;
        target.removeAttribute("aria-busy");
      });
    };
    root.addEventListener("toggle", (e) => update(e.target), true);
    state.load = update;
    bound.set(root, state);
  }
  state.language = language;
  for (const detail of root.querySelectorAll("details[open]")) state.load(detail);
}
