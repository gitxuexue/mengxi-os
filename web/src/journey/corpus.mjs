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
      const catalog = await loadCatalog();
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
    const catalog = await loadCatalog();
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
    loadCatalog, loadLocale, loadReadings, loadCorpus, loadVolume,
    loadOriginal, loadAllOriginals,
    peekOriginal: (entryId) => originals[entryId],
  };
}

const loader = createCorpusLoader();
export const {
  loadCatalog, loadLocale, loadReadings, loadCorpus, loadVolume,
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
