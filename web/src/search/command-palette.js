import { loadChroniclesIndex } from "../chronicles/chronicles-data.mjs";
import { loadCatalog, loadLocale } from "../journey/corpus.mjs";

const groups = [
  ["chronicle", "梦溪别录", "Chronicles"],
  ["person", "宋人星图", "Song constellation"],
  ["entry", "梦溪笔谈", "Dream Pool Essays"],
  ["lab", "格物工坊", "Workshops"],
  ["artifact", "大宋珍藏", "Museum"],
  ["timeline", "时代坐标", "Timeline"],
];
const labels = {
  zh: {
    title: "跨馆检索",
    description: "按人物、篇名、原典编号或关键词查找。",
    placeholder: "例如：苏轼、活字、MX309",
    close: "关闭检索",
    loading: "正在载入索引……",
    empty: "没有相符的结果。试试其他关键词。",
    begin: "输入关键词，查找人物、文章、工坊与藏品。",
    partial: "部分馆藏暂不可用，已显示其余结果。",
    unavailable: "索引暂时不可用。请关闭后重试。",
    results: (n) => "找到 " + n + " 条显示结果",
    keys: "↑ ↓ 选择 · Enter 打开 · Esc 关闭",
  },
  en: {
    title: "Search across galleries",
    description: "Find a person, essay, source ID or workshop.",
    placeholder: "e.g. Su Shi, movable type, MX309",
    close: "Close search",
    loading: "Opening the index…",
    empty: "No matching results. Try another keyword.",
    begin: "Type a keyword to find people, stories, workshops and objects.",
    partial: "Some galleries are unavailable. Showing the remaining matches.",
    unavailable: "The index is unavailable. Close and try again.",
    results: (n) => n + " results shown",
    keys: "↑ ↓ select · Enter open · Esc close",
  },
};
const text = (value, lang) =>
  (typeof value === "object" && value ? value[lang] || value.zh : value) || "";
const cap = (str, limit = 96) =>
  typeof str === "string" && str.length > limit
    ? str.slice(0, limit - 1) + "…"
    : str || "";
const normalize = (s) =>
  String(s || "")
    .normalize("NFKC")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
const values = (...items) =>
  items
    .flat(Infinity)
    .filter((item) => typeof item === "string" && item.trim());

const records = new Map();
function getJSON(path) {
  if (!records.has(path))
    records.set(
      path,
      fetch(path)
        .then((r) => {
          if (!r.ok) throw Error(path);
          return r.json();
        })
        .catch((error) => {
          records.delete(path);
          throw error;
        }),
    );
  return records.get(path);
}

// Completely metadata-only: no essay bodies or learning state. Build once
// per locale from the same reader directory and lightweight corpus caches.
export function createSearchRows(
  {
    catalog = {},
    chronicles = {},
    people = {},
    museum = {},
    timeline = {},
    locale = {},
  },
  language = "zh",
) {
  const en = language === "en",
    lang = en ? "en" : "zh";
  const result = [];
  const add = (kind, id, title, summary, primary, aliases = []) => {
    if (typeof id !== "string" || !/^[A-Za-z0-9_-]+$/.test(id) || !title)
      return;
    const first = normalize(values(title, primary).join(" "));
    result.push({
      kind,
      id,
      title,
      summary: cap(summary),
      primary: first,
      haystack: normalize(values(id, title, primary, aliases).join(" ")),
    });
  };
  const entries = new Map((catalog.entries || []).map((e) => [e.id, e]));
  const persons = new Map((people.people || []).map((p) => [p.id, p]));
  const entities = new Map((catalog.entities || []).map((e) => [e.id, e]));
  const personWords = (p) =>
    p
      ? values(p.name?.zh, p.name?.en, p.role?.zh, p.role?.en, p.aliases || [])
      : [];
  const namedPeople = new Map();
  for (const p of persons.values())
    for (const id of p.entries || []) {
      if (!namedPeople.has(id)) namedPeople.set(id, []);
      namedPeople
        .get(id)
        .push(
          ...personWords(p),
          ...values(p.description?.zh, p.description?.en),
        );
    }
  const entryWords = (entry) =>
    entry
      ? values(
          entry.title,
          entry.title_en,
          entry.subtitle,
          entry.category,
          entry.id,
          namedPeople.get(entry.id) || [],
        )
      : [];
  for (const e of entries.values()) {
    const title = en ? e.title_en || e.title : e.title;
    const names = (e.entity_ids || []).flatMap((id) => {
      const entity = entities.get(id);
      return entity
        ? values(entity.name, entity.aliases || [], locale.entities?.[id])
        : [];
    });
    add(
      "entry",
      e.id,
      title,
      [e.id, en ? locale.categories?.[e.category] || "" : e.category]
        .filter(Boolean)
        .join(" · "),
      [e.title, e.title_en],
      [
        e.subtitle,
        e.category,
        e.section,
        e.volume,
        names,
        namedPeople.get(e.id) || [],
      ],
    );
  }
  for (const a of chronicles.articles || []) {
    const title = en ? a.title_en || a.title_zh : a.title_zh;
    const references = (a.related_entries || []).flatMap((id) =>
      entryWords(entries.get(id)),
    );
    const peopleWords = [a.figure_id, ...(a.related_people || [])].flatMap(
      (id) => personWords(persons.get(id)),
    );
    add(
      "chronicle",
      a.slug,
      title,
      [
        en ? a.figure_name_en || a.figure_name_zh : a.figure_name_zh,
        en ? a.series_en : a.series,
      ]
        .filter(Boolean)
        .join(" · "),
      [a.title_zh, a.title_en, a.figure_name_zh, a.figure_name_en],
      [
        a.series,
        a.series_en,
        a.subtitle_zh,
        a.subtitle_en,
        references,
        peopleWords,
      ],
    );
  }
  for (const p of persons.values()) {
    const name = text(p.name, lang);
    add(
      "person",
      p.id,
      name,
      [text(p.role, lang), [p.born, p.died].filter(Boolean).join("–")]
        .filter(Boolean)
        .join(" · "),
      [p.name?.zh, p.name?.en],
      [personWords(p), p.description?.zh, p.description?.en],
    );
  }
  for (const lab of catalog.labs || []) {
    const translation = locale.labs?.[lab.id] || {};
    const references = (lab.entries || []).flatMap((id) =>
      entryWords(entries.get(id)),
    );
    add(
      "lab",
      lab.id,
      en ? translation.title || lab.title : lab.title,
      en ? translation.description || "" : lab.description,
      [lab.title, translation.title],
      [lab.description, translation.description, lab.category, references],
    );
  }
  for (const object of museum.treasures || []) {
    add(
      "artifact",
      object.id,
      text(object.title, lang),
      [text(object.artist, lang), text(object.date, lang)]
        .filter(Boolean)
        .join(" · "),
      [object.title?.zh, object.title?.en],
      [
        object.artist?.zh,
        object.artist?.en,
        object.description?.zh,
        object.description?.en,
        object.category,
      ],
    );
  }
  for (const event of timeline.events || []) {
    add(
      "timeline",
      event.id,
      text(event.title, lang),
      String(event.year || ""),
      [event.title?.zh, event.title?.en],
      [event.description?.zh, event.description?.en, String(event.year || "")],
    );
  }
  return result;
}

// Prefer exact title/ID; cross-links and summaries are secondary. Group
// independently so one dense gallery cannot hide the few relevant stories.
export function searchAcross(rows, query, maxPerGroup = 5) {
  const phrase = normalize(query);
  if (!phrase) return [];
  const tokens = phrase.split(" ");
  const scored = rows.flatMap((row) => {
    if (!tokens.every((term) => row.haystack.includes(term))) return [];
    const title = normalize(row.title),
      id = normalize(row.id);
    let score =
      id === phrase
        ? 160
        : title === phrase
          ? 140
          : title.startsWith(phrase)
            ? 100
            : title.includes(phrase)
              ? 75
              : row.primary.includes(phrase)
                ? 55
                : row.haystack.includes(phrase)
                  ? 30
                  : 10;
    score += tokens.filter((term) => row.primary.includes(term)).length * 3;
    return [{ row, score }];
  });
  return groups
    .map(([kind, zh, en]) => ({
      kind,
      zh,
      en,
      rows: scored
        .filter(({ row }) => row.kind === kind)
        .sort((a, b) => b.score - a.score || a.row.id.localeCompare(b.row.id))
        .slice(0, maxPerGroup)
        .map(({ row }) => row),
    }))
    .filter((group) => group.rows.length);
}
async function loadSearch(language) {
  // allSettled lets available galleries stay useful on a partial connection.
  const specs = [
    ["catalog", loadCatalog()],
    ["chronicles", loadChroniclesIndex()],
    ["people", getJSON("./data/song-people.json")],
    ["museum", getJSON("./data/song-museum.json")],
    ["timeline", getJSON("./data/song-timeline.json")],
    ["locale", loadLocale(language)],
  ];
  const settled = await Promise.allSettled(specs.map(([, promise]) => promise));
  const data = Object.fromEntries(
    settled.flatMap((r, i) =>
      r.status === "fulfilled" ? [[specs[i][0], r.value]] : [],
    ),
  );
  return {
    rows: createSearchRows(data, language),
    partial: settled.some((r) => r.status === "rejected"),
  };
}

function element(tag, className, content) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (content != null) el.textContent = content;
  return el;
}
let activePalette;

// Native dialog provides modal focus containment, keyboard dismissal and
// touch-friendly dismissal. All dynamic strings are inserted as text nodes.
export function openCommandPalette({ language = "zh", onNavigate }) {
  if (activePalette?.dialog.open) {
    activePalette.input.focus();
    return;
  }
  const lang = language === "en" ? "en" : "zh",
    l = labels[lang];
  const restore = document.activeElement;
  const dialog = element("dialog", "command-palette");
  dialog.setAttribute("aria-labelledby", "command-title");
  dialog.setAttribute("aria-describedby", "command-description");
  const header = element("header", "command-header");
  const intro = element("div");
  const title = element("h2", "command-title", l.title);
  title.id = "command-title";
  const desc = element("p", "command-description", l.description);
  desc.id = "command-description";
  intro.append(title, desc);
  const close = element("button", "command-close", "×");
  close.type = "button";
  close.setAttribute("aria-label", l.close);
  header.append(intro, close);

  const input = element("input", "command-query");
  input.id = "command-query";
  input.type = "search";
  input.placeholder = l.placeholder;
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("aria-label", l.description);
  input.setAttribute("role", "combobox");
  input.setAttribute("aria-autocomplete", "list");
  input.setAttribute("aria-expanded", "true");
  input.setAttribute("aria-controls", "command-results");
  const status = element("p", "command-status", l.loading);
  status.setAttribute("role", "status");
  const list = element("div", "command-results");
  list.id = "command-results";
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", l.title);
  const footer = element("p", "command-hint", l.keys);
  dialog.append(header, input, status, list, footer);
  document.body.append(dialog);
  activePalette = { dialog, input };
  let available = [],
    visible = [],
    nodes = [],
    selected = -1,
    loaded = false,
    partial = false,
    navigating = false;
  function setSelected(index, scroll = false) {
    if (!nodes.length) {
      selected = -1;
      input.removeAttribute("aria-activedescendant");
      return;
    }
    selected = (index + nodes.length) % nodes.length;
    nodes.forEach((node, i) =>
      node.setAttribute("aria-selected", String(i === selected)),
    );
    input.setAttribute("aria-activedescendant", nodes[selected].id);
    if (scroll) nodes[selected].scrollIntoView({ block: "nearest" });
  }
  function render() {
    if (!dialog.open) return;
    const query = input.value.trim();
    visible = [];
    nodes = [];
    list.replaceChildren();
    if (!loaded) {
      status.textContent = l.loading;
      setSelected(-1);
      return;
    }
    if (!available.length && partial) {
      status.textContent = l.unavailable;
      setSelected(-1);
      return;
    }
    const sections = searchAcross(available, query);
    for (const group of sections) {
      const section = element("section", "command-group");
      const heading = element("h3", "command-group-name", group[lang]);
      heading.id = "command-group-" + group.kind;
      section.setAttribute("role", "group");
      section.setAttribute("aria-labelledby", heading.id);
      section.append(heading);
      for (const row of group.rows) {
        const index = visible.length;
        visible.push(row);
        const option = element("div", "command-option");
        option.id = "command-result-" + index;
        option.dataset.commandIndex = String(index);
        option.dataset.commandKind = row.kind;
        option.dataset.commandId = row.id;
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", "false");
        const copy = element("span", "command-result-copy");
        copy.append(element("strong", "command-result-title", row.title));
        if (row.summary)
          copy.append(element("small", "command-result-summary", row.summary));
        const arrow = element("span", "command-result-arrow", "→");
        arrow.setAttribute("aria-hidden", "true");
        option.append(copy, arrow);
        section.append(option);
        nodes.push(option);
      }
      list.append(section);
    }
    status.textContent =
      (query
        ? visible.length
          ? l.results(visible.length)
          : l.empty
        : l.begin) + (partial ? " " + l.partial : "");
    setSelected(0);
  }
  function open(index) {
    const row = visible[index];
    if (!row) return;
    navigating = true;
    dialog.close();
    onNavigate?.({ kind: row.kind, id: row.id });
  }
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) {
      const box = dialog.getBoundingClientRect();
      if (
        e.clientX < box.left ||
        e.clientX > box.right ||
        e.clientY < box.top ||
        e.clientY > box.bottom
      )
        dialog.close();
    }
  });
  dialog.addEventListener(
    "close",
    () => {
      dialog.remove();
      if (activePalette?.dialog === dialog) activePalette = null;
      if (!navigating && restore?.isConnected)
        restore.focus({ preventScroll: true });
    },
    { once: true },
  );
  input.addEventListener("input", render);
  input.addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    if (e.key === "Escape") {
      // Native search inputs consume Escape to clear their string once; the
      // modal must close immediately rather than require a second press.
      e.preventDefault();
      e.stopPropagation();
      dialog.close();
    } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && nodes.length) {
      e.preventDefault();
      setSelected(selected + (e.key === "ArrowDown" ? 1 : -1), true);
    } else if (e.key === "Enter" && selected >= 0) {
      e.preventDefault();
      open(selected);
    }
  });
  list.addEventListener("click", (e) => {
    const result = e.target.closest("[data-command-index]");
    if (result) open(Number(result.dataset.commandIndex));
  });
  dialog.showModal();
  input.focus();
  loadSearch(lang)
    .then((data) => {
      if (!dialog.open) return;
      available = data.rows;
      partial = data.partial;
      loaded = true;
      render();
    })
    .catch(() => {
      if (!dialog.open) return;
      loaded = true;
      partial = true;
      render();
    });
}
