/** An independent, non-scored exhibition of the complete Dream Pool collection. */
import {
  panoramaNavigation,
  bindPanoramaNavigation,
  panoramaShell,
  mountPanorama,
  unmountPanorama,
  capturePanorama,
  finishPanoramaReturn,
  finishPanoramaTarget,
  songSectionName,
} from "./panorama.js";

import { readingNote } from "../journey/reading-note.js";
import { originalMarkup, bindOriginals, loadAllOriginals, peekOriginal } from "../journey/corpus.mjs";

const sessions = new WeakMap();
const PAGE_SIZE = 18;
const regions = [
  {
    id: "strategy",
    icon: "court",
    feature: "MX001",
    zh: ["庙堂与市井", "从宫门钟鼓到坊间茶税，制度如何塑造大宋人的日常？"],
    en: [
      "Court and City",
      "From palace rituals to tea duties, discover how Song institutions shaped everyday life.",
    ],
  },
  {
    id: "theater",
    icon: "scholar",
    feature: "MX152",
    zh: [
      "风骨与人情",
      "寇准的从容、考场的偏见、文人的轶事，在一则则故事里相遇。",
    ],
    en: [
      "Lives and Character",
      "Meet officials, scholars and exam candidates through the choices and episodes Shen Kuo recorded.",
    ],
  },
  {
    id: "artifact",
    icon: "vase",
    feature: "MX279",
    zh: [
      "丹青与百工",
      "牡丹画中的时辰、镜背的花纹、笔墨与器用，皆是细看大宋的窗口。",
    ],
    en: [
      "Ink, Art and Objects",
      "Find the time of day in a peony painting, the pattern on a mirror and the ingenuity of Song craftsmanship.",
    ],
  },
  {
    id: "audio",
    icon: "guqin",
    feature: "MX547",
    zh: [
      "钟磬与乐律",
      "从乐器形制到音高、节拍和共振，聆听沈括笔下的声音世界。",
    ],
    en: [
      "Music and Resonance",
      "Explore instruments, pitch, rhythm and resonance in the acoustic world of the essays.",
    ],
  },
  {
    id: "scilab",
    icon: "armillary",
    feature: "MX309",
    zh: [
      "星辰与格物",
      "毕昇的活字、北极星的位置、磁针的偏角，都来自对细节的追问。",
    ],
    en: [
      "Stars and Inquiry",
      "Movable type, the position of the pole star and a compass needle’s declination invite careful investigation.",
    ],
  },
  {
    id: "atlas",
    icon: "landscape",
    feature: "MX425",
    zh: ["山河与物产", "盐池、边地行旅和奇异的动植物，拼成沈括所见的山河。"],
    en: [
      "Landscapes and Nature",
      "Salt lakes, distant journeys, plants and animals form a portrait of the terrain Shen Kuo described.",
    ],
  },
  {
    id: "court",
    icon: "canon",
    feature: "MX045",
    zh: [
      "典籍与辨证",
      "比较古今尺度、解读典章、核验文字，在熟悉之物中发现疑问。",
    ],
    en: [
      "Books and Evidence",
      "Compare ancient measures, interpret old texts and discover questions hidden in familiar things.",
    ],
  },
  {
    id: "xfiles",
    icon: "lantern",
    feature: "MX360",
    zh: [
      "异象与奇闻",
      "坠落的星石、雷电、虹影与民间传闻，也有观察和思辨的价值。",
    ],
    en: [
      "Marvels and Mysteries",
      "Falling stones, lightning, rainbows and striking tales reveal the value of observation and inquiry.",
    ],
  },
];
const highlights = [
  [
    "01",
    "MX309",
    "workshop",
    "workshop",
    [
      "印刷之前",
      "文字可以变成一枚枚重复使用的零件。从毕昇的泥活字开始，书本的制作有了新办法。",
    ],
    [
      "Before the printed page",
      "Each character could become a reusable piece. Bi Sheng’s fired clay type offered a new way to make books.",
    ],
  ],
  [
    "02",
    "MX131",
    "lantern",
    "observatory",
    [
      "仰望夜空",
      "月亮随夜晚改变模样。沈括用光照解释盈亏，把每日所见化作可以理解的天象。",
    ],
    [
      "Looking at the night sky",
      "The Moon changes its appearance from night to night. Shen Kuo explained its phases through illumination.",
    ],
  ],
  [
    "03",
    "MX425",
    "map",
    "rivers",
    [
      "行至盐泽",
      "盐南风只影响解州盐泽附近数十里，还与盐的结晶相关。沈括由此追问：这些强风究竟从何而来？",
    ],
    [
      "Journey to a salt lake",
      "Strong winds affect only a few dozen li around Jiezhou’s salt lake and are linked to salt crystallization. Shen Kuo asks where such winds really come from.",
    ],
  ],
];

const artworks = highlights.map((x) => ({
  id: x[3],
  path: "./assets/experience-" + x[3] + ".webp",
  zh: x[4][0],
  en: x[5][0],
}));
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const text = (s, a, b) => (s.language === "en" ? b : a);
const art = (icon, cls = "ex-icon") =>
  '<img class="' +
  cls +
  '" src="./assets/illustrations/' +
  icon +
  '.webp" alt="" width="224" height="224" loading="lazy" decoding="async">';
const topicArt = Object.freeze({
  capital: "court",
  exam: "scholar",
  government: "seal",
  law: "quill",
  trade: "balance",
  print: "lab-printing",
  light: "lab-pinhole",
  sky: "armillary",
  calendar: "hours",
  math: "lab-segment",
  river: "lab-waterlock",
  mountains: "landscape",
  compass: "lab-compass",
  craft: "workshop",
  sound: "guqin",
  paint: "scroll",
  poetry: "book",
  scholar: "scholar",
  humor: "lantern",
  mystery: "lab-moon",
  nature: "lab-erosion",
  medicine: "balance",
  table: "vase",
  continuation: "canon",
});
// Exhibition-only editorial selections. These explicit IDs are independent
// of the learning catalog's broad keyword-derived trails. Ranges refer to
// contiguous chapters verified against the reading titles and source sections.
const essayIds = (ranges) =>
  ranges.flatMap((range) => {
    const [start, end = start] = String(range).split("-").map(Number);
    return Array.from(
      { length: end - start + 1 },
      (_, i) => "MX" + String(start + i).padStart(3, "0"),
    );
  });
const exhibitionThemes = [
  [
    "capital",
    "宫廷礼仪与官员衣冠",
    "Courts, ceremony and official dress",
    "朝会、仪仗、服饰、官署生活与宫廷宴席。",
    "Court audiences, processions, ceremonial clothing, office life and palace banquets.",
    ["1-24", "27-42", 464, 472, "518-527"],
    [2, 10, 472],
  ],
  [
    "exam",
    "科举考场与士人应试",
    "Civil service examinations",
    "考生待遇、匿名阅卷、殿试与馆阁考试。",
    "Candidate treatment, anonymous marking, palace examinations and examinations for library posts.",
    [25, 26, 156, 166, 177, 416, 525],
    [25, 26, 166],
  ],
  [
    "government",
    "大宋官署与政务",
    "Song offices and administration",
    "官职升降、公文往来、财政、水利、救荒与地方治理。",
    "Appointments, government documents, public finance, waterways, famine relief and local administration.",
    ["3-4", "12-20", "29-42", 167, "190-224", 427, 475, 477, "562-571"],
    [12, 204, 477],
  ],
  [
    "law",
    "案牍断狱与法理",
    "Legal cases and reasoning",
    "判案、证词、公私罪、判词和冤情，读宋人如何议法。",
    "Judgments, testimony, official offences, legal writings and grievances.",
    [
      188, 197, 199, 200, 202, 203, 210, 215, 219, 226, 274, 368, 398, 401, 413,
      442, 470, 475, 564, 566,
    ],
    [197, 210, 398],
  ],
  [
    "trade",
    "钱币、茶盐与赋税",
    "Money, tea, salt and taxation",
    "钱币折算、盐钞、茶税、商税、粮价与朝廷账目。",
    "Coin values, salt certificates, tea duties, commercial taxes, grain prices and public accounts.",
    [
      79,
      80,
      167,
      "190-191",
      193,
      195,
      196,
      206,
      209,
      212,
      213,
      216,
      218,
      "220-224",
      331,
      358,
      399,
      444,
      460,
      532,
      563,
    ],
    [79, 212, 220],
  ],
  [
    "print",
    "活字印刷与藏书",
    "Movable type and book collections",
    "毕昇活字、官家藏书、书籍流传与校勘。",
    "Bi Sheng's movable type, imperial libraries, book circulation and textual correction.",
    [22, 54, 194, 250, 255, 265, 276, 309, 437, 471, 489],
    [309, 22, 489],
  ],
  [
    "light",
    "镜像、虹影与奇光",
    "Images, rainbows and curious lights",
    "小孔倒像、铜镜、山间彩虹、蜃景与异常光亮。",
    "Pinhole images, bronze mirrors, mountain rainbows, mirages and unusual lights.",
    [45, 131, 132, 329, 350, 360, 363, 367, 372, 375],
    [45, 329, 360],
  ],
  [
    "sky",
    "日月星辰与观天仪器",
    "Sun, Moon, stars and instruments",
    "日月食、月相、星宿位置、浑仪及观测中的争议。",
    "Eclipses, lunar phases, stellar positions, armillary instruments and debates about observations.",
    [117, 118, 119, "125-132", 134, 140, "147-151", 310],
    [128, 131, 151],
  ],
  [
    "calendar",
    "历法、节气与计时",
    "Calendars, seasons and timekeeping",
    "闰月、日影、水钟、历算和四季时序。",
    "Intercalary months, shadows, water clocks, calculations and seasonal cycles.",
    [
      46,
      99,
      117,
      118,
      121,
      124,
      125,
      127,
      129,
      135,
      136,
      140,
      149,
      150,
      310,
      "552-556",
    ],
    [129, 555, 556],
  ],
  [
    "math",
    "筹算、几何与度量",
    "Calculation, geometry and measurement",
    "古今度量衡、堆积术、圆田面积、棋局计数及天文历算。",
    "Historical measures, stacked objects, circular field areas, counting board-game positions and calendar calculations.",
    [
      43,
      69,
      79,
      80,
      125,
      129,
      140,
      149,
      "301-303",
      306,
      308,
      310,
      463,
      559,
      560,
      561,
    ],
    [302, 303, 306],
  ],
  [
    "river",
    "河渠、水利与舟行",
    "Rivers, waterways and boats",
    "河流旧道、治水、船闸、汴河淤积和行船见闻。",
    "Old waterways, flood control, canal locks, silting of the Bian Canal and journeys by boat.",
    [
      51, 72, 164, 206, 208, 211, 214, 241, 244, 432, 434, 438, 450, 463, 467,
      476, 477, 554, 594,
    ],
    [214, 434, 463],
  ],
  [
    "mountains",
    "山川地貌与矿物",
    "Landforms and minerals",
    "山谷奇峰、古海岸遗迹、地下石竹、盐泽与矿物。",
    "Valleys and peaks, traces of ancient coasts, fossil bamboo, salt lakes and minerals.",
    [
      50, 53, 72, 82, 342, 369, 373, 376, 377, 378, 424, 425, 426, 433, 435,
      436, 451, 461, 506, 595,
    ],
    [433, 436, 461],
  ],
  [
    "compass",
    "磁针、方位与地图",
    "Magnetic needles, directions and maps",
    "指南针的偏向、古地图、地形模型和方位测量。",
    "Compass declination, historical maps, terrain models and orientation.",
    [147, 235, 440, 463, 478, 585, 598],
    [440, 478, 598],
  ],
  [
    "craft",
    "百工技艺与古代器物",
    "Crafts and historical objects",
    "木构、印刷、铜器、古镜、车舆及造物中的巧思。",
    "Wooden structures, printing, bronze objects, mirrors, carriages and skilled workmanship.",
    [
      31,
      57,
      165,
      299,
      300,
      309,
      314,
      "321-339",
      363,
      424,
      428,
      438,
      462,
      478,
      "577-579",
    ],
    [300, 314, 329],
  ],
  [
    "sound",
    "乐律、曲调与乐器",
    "Musical modes, melodies and instruments",
    "古乐、鼓笛、琴、编钟、谱字、音高与共振。",
    "Ancient music, drums and flutes, zithers, bells, notation, pitch and resonance.",
    ["83-116", 142, 144, 280, 283, "540-551", 559],
    [93, 109, 547],
  ],
  [
    "paint",
    "书法、丹青与赏画",
    "Calligraphy, painting and connoisseurship",
    "花鸟山水、人物壁画、书法笔墨与鉴赏。",
    "Bird-and-flower painting, landscapes, figure murals, calligraphy and artistic judgment.",
    [60, 78, "278-292", "294-298", 318, 319, "572-576", 583],
    [279, 294, 298],
  ],
  [
    "poetry",
    "诗文、字词与典籍",
    "Poetry, language and texts",
    "诗句推敲、用典、声韵、文字考证与文章品评。",
    "Poetic revision, allusions, rhyme, textual scholarship and literary criticism.",
    [44, 48, 58, 66, 76, 81, "246-277", 405, 466, 469, "529-539", "610-619"],
    [249, 252, 269],
  ],
  [
    "scholar",
    "名臣士人的轶事与品行",
    "Officials, scholars and character",
    "名臣的取舍、读书交友、士人仕途与日常小事。",
    "Officials' choices, scholarly friendships, careers and episodes of ordinary life.",
    [
      "152-189",
      396,
      416,
      418,
      466,
      471,
      487,
      488,
      580,
      609,
      612,
      615,
      616,
      618,
      619,
    ],
    [152, 169, 177],
  ],
  [
    "humor",
    "妙答、误会与官场笑谈",
    "Wit, misunderstandings and official satire",
    "错认器物、望文生义、巧妙答话与官场讽刺。",
    "Misidentified objects, misunderstood words, witty replies and satire of official life.",
    [106, 238, "404-422", 449, 473, 475, 582, 584, 565],
    [407, 421, 449],
  ],
  [
    "mystery",
    "异象、奇闻与传说",
    "Unusual phenomena, tales and legends",
    "雷石、怪光、蜃景、民间传言与作者的疑问。",
    "Falling stones, strange lights, mirages, popular legends and skeptical observations.",
    [116, "340-390", 473, 580, 581, 583, 592, 595],
    [342, 350, 375],
  ],
  [
    "nature",
    "草木虫鱼与四时物候",
    "Plants, animals and seasonal nature",
    "草木辨名、鸟兽鱼虫、物候及生长习性。",
    "Plant names, birds, mammals, fish, insects, seasonal changes and animal behavior.",
    [
      52,
      58,
      59,
      68,
      74,
      111,
      141,
      227,
      232,
      237,
      293,
      384,
      394,
      400,
      "429-431",
      "444-448",
      453,
      468,
      473,
      495,
      "497-505",
      "507-517",
      593,
      594,
      596,
      597,
      "599-608",
    ],
    [431, 445, 446],
  ],
  [
    "medicine",
    "古代医药与本草辨识",
    "Historical medicine and materia medica",
    "旧医书、病案、药材名称、采收与古代医学观点。",
    "Historical medical books, cases, medicinal plant names, harvesting and period medical ideas.",
    [63, 155, 163, 169, 311, "315-317", 371, 454, "490-517", "593-608"],
    [490, 491, 495],
  ],
  [
    "table",
    "饮食、茶酒与地方物产",
    "Food, tea, wine and regional produce",
    "宴饮、茶叶品评、酒量、盐、鲜果与南北口味。",
    "Banquets, tea, wine measures, salt, fruit and regional tastes.",
    [
      62, 160, 163, 170, 179, 209, 237, 225, 399, 444, 445, 449, 460, 465, 469,
      472, 532, 565, 594, 599, 619,
    ],
    [444, 449, 460],
  ],
  [
    "continuation",
    "补笔谈与续笔谈全文",
    "Complete supplement and continuation",
    "正编之外的两部笔谈：补笔谈91则、续笔谈11则，按原书次序读。",
    "All 91 supplementary and 11 continuation essays, in their original order.",
    ["518-619"],
    [518, 547, 609],
  ],
].map(([id, zh, en, descriptionZh, descriptionEn, ranges, featured]) => ({
  id,
  zh,
  en,
  descriptionZh,
  descriptionEn,
  entries: [...new Set(essayIds(ranges))],
  featured: essayIds(featured),
}));

const entryTitle = (s, id) => s.readings[s.language]?.[id]?.title ?? id;
const sectionName = (s, e) =>
  text(
    s,
    e.section,
    s.locale.sections?.[e.section] || e.section_en || "Collection",
  );
const categoryName = (s, e) =>
  text(s, e.category, s.locale.categories?.[e.category] || "Essay");
const regionName = (s, id) => {
  const r = regions.find((x) => x.id === id);
  return r?.[s.language]?.[0] ?? id;
};
const trailName = (s, trail) => text(s, trail.zh, trail.en);
const trailDescription = (s, trail) =>
  text(s, trail.descriptionZh, trail.descriptionEn);
const normalize = (x) =>
  String(x ?? "")
    .toLocaleLowerCase()
    .normalize("NFKC");
function excerpt(text, max = 130) {
  const chars = Array.from(text ?? "");
  return chars.length > max
    ? chars
        .slice(0, max)
        .join("")
        .replace(/[\s、，。;；,.]+$/, "") + "…"
    : chars.join("");
}

function contextReturnMarkup(s) {
  if (!s.songReturn) return "";
  const t = (a, b) => text(s, a, b);
  const section = songSectionName(s.songReturn.section, s.language);
  return '<div class="ex-context-return" role="navigation" aria-label="' +
    esc(t("返回来源展览", "Return to source gallery")) +
    '"><button type="button" class="button secondary ex-context-return-button" data-ex-action="return-song">← ' +
    t("返回大宋风华", "Back to Song China") +
    '</button>' + (section ? '<span>' + esc(section) + '</span>' : '') + '</div>';
}
function mountLayout(s) {
  const t = (a, b) => text(s, a, b);
  s.root.classList.add("experience");
  s.root.dataset.mode = s.mode;
  const openLayout =
    '<div class="ex-scroll-layout">' +
    panoramaNavigation(s.language, s.mode) +
    '<div class="ex-scroll-content">';
  if (s.mode === "song") {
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
      panoramaShell(s.language, s.mode) +
      "</div></div>";
    return;
  }
  const exhibitHighlights = highlights
    .map(([no, id, icon, image, zh, en]) => {
      const copy = s.language === "en" ? en : zh;
      return (
        '<article class="ex-highlight"><figure class="ex-highlight-figure"><button type="button" class="ex-art-button" data-ex-action="art" data-id="' +
        image +
        '" aria-label="' +
        esc(t("赏画：", "Enlarge illustration: ") + copy[0]) +
        '"><img src="./assets/experience-' +
        image +
        '.webp" alt="" width="1672" height="941" loading="lazy" decoding="async"><span class="ex-art-expand" aria-hidden="true">⤢</span></button><figcaption>' +
        t("宋韵插画", "Song-inspired illustration") +
        '</figcaption></figure><div class="ex-highlight-copy"><span class="ex-overline">' +
        no +
        " · " +
        esc(copy[0]) +
        "</span><h3>" +
        esc(entryTitle(s, id)) +
        "</h3><p>" +
        esc(copy[1]) +
        '</p><button class="ex-text-link" data-ex-action="show-entry" data-id="' +
        id +
        '">' +
        t("观赏此件", "View this exhibit") +
        ' <span aria-hidden="true">↗</span></button></div></article>'
      );
    })
    .join("");
  const themeCards = regions
    .map((r, i) => {
      const entries = s.catalog.entries.filter((e) => e.engine === r.id),
        copy = r[s.language];
      return (
        '<article class="ex-theme" data-region="' +
        r.id +
        '"><div class="ex-theme-top"><span>' +
        String(i + 1).padStart(2, "0") +
        "</span>" +
        art(r.icon) +
        "</div><h3>" +
        esc(copy[0]) +
        "</h3><p>" +
        esc(copy[1]) +
        '</p><div class="ex-theme-feature"><small>' +
        t("一件展品", "Featured exhibit") +
        "</small><strong>" +
        esc(entryTitle(s, r.feature)) +
        '</strong></div><button type="button" class="ex-text-link" data-ex-action="region" data-id="' +
        r.id +
        '">' +
        entries.length +
        " " +
        t("件展品", "exhibits") +
        ' <span aria-hidden="true">→</span></button></article>'
      );
    })
    .join("");
  const trails = exhibitionThemes
    .map(
      (tr, i) =>
        '<button class="ex-topic-card" data-ex-action="topic" data-id="' +
        esc(tr.id) +
        '"><span class="ex-topic-index">' +
        art(topicArt[tr.id] || "book", "ex-topic-icon") +
        "<small>" +
        String(i + 1).padStart(2, "0") +
        '</small></span><span class="ex-topic-body"><strong>' +
        esc(trailName(s, tr)) +
        "</strong><small>" +
        esc(trailDescription(s, tr)) +
        '</small></span><span class="ex-topic-count">' +
        tr.entries.length +
        t(" 篇笔谈", " essays") +
        ' <span aria-hidden="true">→</span></span></button>',
    )
    .join("");
  const options = (values, label) =>
    values
      .map(
        (v) =>
          '<option value="' + esc(v.id) + '">' + esc(label(v)) + "</option>",
      )
      .join("");
  s.root.innerHTML =
    openLayout +
    '<section class="ex-hero" id="ex-top"><div class="ex-hero-content"><button class="ex-home" data-ex-action="home">← ' +
    t("返回梦溪万象", "Return to DreamPool") +
    '</button><p class="ex-overline">' +
    t("沈括 · 北宋 · 1088", "SHEN KUO · NORTHERN SONG · 1088") +
    "</p><h1>" +
    t("梦溪笔谈", "Dream Pool Essays") +
    '</h1><p class="ex-lead">' +
    t(
      "沈括把身边的人情世故、百工造物、星辰山河一一写入这部奇书。全书619则故事，按主题翻阅，循兴趣探寻，或亲手试试笔谈里的格物实验。",
      "Shen Kuo set down everyday encounters, ingenious inventions, the skies and landscapes in this remarkable book. Browse all 619 essays by subject, follow your curiosity, or try the experiments inspired by his observations.",
    ) +
    '</p><div class="ex-hero-actions"><button class="button primary" data-ex-action="scroll" data-id="ex-highlights">' +
    t("徐徐展卷 ↓", "Unroll the scroll ↓") +
    '</button><button class="button secondary" data-ex-action="scroll" data-id="ex-archive">' +
    t("浏览全书619则", "Browse all 619 essays") +
    '</button></div><p class="ex-hero-count"><b>619</b> ' +
    t("则笔谈", "essays") +
    " · <b>8</b> " +
    t("主题展厅", "galleries") +
    " · <b>24</b> " +
    t("专题", "themes") +
    '</p></div><span class="ex-hero-caption">' +
    t("宋韵插画", "Song-inspired illustration") +
    "</span></section>" +
    '<section class="ex-section ex-intro" id="ex-highlights"><div class="ex-section-heading"><span class="ex-overline">' +
    t("序章 · 吉光片羽", "PROLOGUE · GLIMPSES") +
    "</span><h2>" +
    t("从三件展品，走进一个时代", "Three exhibits, one remarkable era") +
    '</h2></div><div class="ex-highlights">' +
    exhibitHighlights +
    "</div></section>" +
    panoramaShell(s.language, s.mode) +
    '<section class="ex-section" id="ex-themes"><div class="ex-section-heading"><span class="ex-overline">' +
    t("八大展厅", "EIGHT GALLERIES") +
    "</span><h2>" +
    t("一卷藏万象", "A world within the scroll") +
    "</h2><p>" +
    t(
      "从朝堂、街巷到器物和山川，选择感兴趣的展厅，便可直接欣赏相关笔谈。",
      "Choose a gallery to discover related essays, from court and city to everyday objects and distant landscapes.",
    ) +
    '</p></div><div class="ex-themes">' +
    themeCards +
    "</div></section>" +
    '<section class="ex-section" id="ex-topics"><div class="ex-section-heading"><span class="ex-overline">' +
    t("二十四题 · 另眼看宋", "TWENTY-FOUR THEMATIC TRAILS") +
    "</span><h2>" +
    t("沿着兴趣，自由漫游", "Follow your curiosity") +
    "</h2><p>" +
    t(
      "每个专题包含若干独立笔谈。下面列出内容范围与篇数，点击即可查看相关笔谈，不必依次阅读。",
      "Each theme brings together independent essays. Choose a subject to see its scope and essays; read them in any order.",
    ) +
    '</p></div><div class="ex-topics">' +
    trails +
    "</div></section>" +
    '<section class="ex-section ex-archive" id="ex-archive"><div class="ex-section-heading"><span class="ex-overline">' +
    t("全本展馆", "THE COMPLETE COLLECTION") +
    "</span><h2>" +
    t("纵览619则笔谈", "Browse all 619 essays") +
    "</h2></div>" +
    '<div class="ex-filters"><label class="ex-search"><span>' +
    t("搜索展品", "Search exhibits") +
    '</span><input type="search" id="ex-search" autocomplete="off" placeholder="' +
    t("人物、器物、事件或编号…", "People, objects, events or essay ID…") +
    '" value="' +
    esc(s.query) +
    '"></label><label><span>' +
    t("主题展厅", "Gallery") +
    '</span><select id="ex-region"><option value="">' +
    t("全部主题", "All galleries") +
    "</option>" +
    options(regions, (r) => r[s.language][0]) +
    "</select></label><label><span>" +
    t("专题", "Theme") +
    '</span><select id="ex-topic"><option value="">' +
    t("全部专题", "All themes") +
    "</option>" +
    options(exhibitionThemes, (tr) => trailName(s, tr)) +
    "</select></label></div>" +
    '<div class="ex-result-row"><p id="ex-count" role="status" aria-live="polite"></p><button class="ex-text-link" data-ex-action="clear">' +
    t("重置筛选与展开", "Reset filters and open essays") +
    '</button></div><aside id="ex-theme-guide" class="ex-theme-guide" hidden></aside>' + contextReturnMarkup(s) + '<div class="ex-collection" id="ex-results"></div><div class="ex-pagination" id="ex-pagination"></div></section></div></div><dialog class="ex-lightbox" id="ex-art-dialog" aria-labelledby="ex-art-title"><div class="ex-lightbox-heading"><div><span class="ex-overline" id="ex-art-kind"></span><h2 id="ex-art-title"></h2></div><button type="button" data-ex-action="art-close" class="ex-lightbox-close" autofocus aria-label="' +
    t("关闭赏画", "Close illustration") +
    '">×</button></div><img id="ex-art-image" alt=""><div class="ex-lightbox-controls"><button class="button secondary" data-ex-action="art-prev">' +
    t("← 上一幅", "← Previous") +
    '</button><span id="ex-art-count" role="status" aria-live="polite"></span><button class="button secondary" data-ex-action="art-next">' +
    t("下一幅 →", "Next →") +
    "</button></div></dialog>";
  s.root.querySelector("#ex-region").value = s.region;
  s.root.querySelector("#ex-topic").value = s.topic;
  renderResults(s);
  s.root.querySelector("#ex-art-dialog")?.addEventListener("close", () => {
    s.artTrigger?.focus({ preventScroll: true });
    s.artTrigger = null;
  });
}
function paintArt(s, index, trigger) {
  s.artIndex = (index + artworks.length) % artworks.length;
  const item = artworks[s.artIndex],
    name = item[s.language],
    dialog = s.root.querySelector("#ex-art-dialog");
  s.root.querySelector("#ex-art-title").textContent = name;
  s.root.querySelector("#ex-art-kind").textContent = item.source
    ? text(s, "大都会艺术博物馆藏", "The Metropolitan Museum of Art")
    : text(s, "宋韵插画", "Song-inspired illustration");
  const image = s.root.querySelector("#ex-art-image");
  image.src = item.path;
  image.alt = name;
  s.root.querySelector("#ex-art-count").textContent =
    s.artIndex + 1 + " / " + artworks.length;
  if (!dialog.open) {
    s.artTrigger = trigger;
    dialog.showModal();
  }
}
function searchIndex(catalog, readings, locale) {
  const entities = new Map((catalog.entities || []).map((e) => [e.id, e]));
  return new Map(catalog.entries.map((e) => [
    e.id,
    normalize([
      e.id, e.title, e.title_en, e.category, e.section, e.engine,
      e.text || peekOriginal(e.id),
      e.entities?.flatMap((x) => x.terms || []).join(" "),
      readings.zh?.[e.id]?.title, readings.zh?.[e.id]?.text,
      readings.en?.[e.id]?.title, readings.en?.[e.id]?.text,
      locale.categories?.[e.category], locale.sections?.[e.section], locale.engines?.[e.engine]?.name,
      ...(e.entity_ids || e.entities?.map((x) => x.id) || []).flatMap((id) => [
        // A canonical person/place name is useful across historical aliases;
        // do not add every generic concept synonym unless it is actually in the text.
        ["person","place"].includes(entities.get(id)?.type) ? entities.get(id)?.name : null,
        locale.entities?.[id],
      ]),
    ].filter(Boolean).join(" ")),
  ]));
}
function searchClassicalTexts(s) {
  // The initial view and direct MX lookup need no original-text download.
  const query = s.query.trim();
  clearTimeout(s.searchTimer);
  if (!query || /^mx\d{3}$/i.test(query) || s.originalSearchReady) return;
  s.searchTimer = setTimeout(() => {
    loadAllOriginals().then(() => {
      if (sessions.get(s.root) !== s || s.root.hidden) return;
      s.originalSearchReady = true;
      s.search = searchIndex(s.catalog, s.readings, s.locale);
      // Render the current query, never a stale query captured before fetching.
      if (s.query.trim() && !/^mx\d{3}$/i.test(s.query.trim()) &&
          s.root.querySelector("#ex-results")) renderResults(s);
    }).catch(() => {
      // Metadata and the selected-language narrative remain searchable.
      // The next search may retry failed volumes.
    });
  }, 180);
}
function list(s) {
  const tr = s.trailMap.get(s.topic),
    terms = normalize(s.query.trim()).split(/\s+/u).filter(Boolean),
    idMatch = /^mx\d{3}$/i.test(s.query.trim())
      ? s.query.trim().toUpperCase()
      : null;
  return s.catalog.entries.filter((e) => {
    if (idMatch && e.id !== idMatch) return false;
    if (s.region && s.region !== e.engine) return false;
    if (tr && !tr.has(e.id)) return false;
    return (
      !terms.length || terms.every((term) => s.search.get(e.id).includes(term))
    );
  });
}
function renderResults(s) {
  const t = (a, b) => text(s, a, b),
    matching = list(s),
    pages = Math.max(1, Math.ceil(matching.length / PAGE_SIZE));
  s.page = Math.max(1, Math.min(s.page, pages));
  const entries = matching.slice((s.page - 1) * PAGE_SIZE, s.page * PAGE_SIZE);
  const theme = exhibitionThemes.find((tr) => tr.id === s.topic);
  const guide = s.root.querySelector("#ex-theme-guide");
  guide.hidden = !theme;
  guide.innerHTML = theme
    ? '<span class="ex-overline">' +
      t("当前专题", "CURRENT THEME") +
      "</span><h3>" +
      esc(trailName(s, theme)) +
      "</h3><p>" +
      esc(trailDescription(s, theme)) +
      '</p><p class="ex-theme-examples">' +
      t("其中包括：", "Includes: ") +
      theme.featured.map((id) => esc(entryTitle(s, id))).join(t("；", "; ")) +
      "</p>"
    : "";
  s.root.querySelector("#ex-count").textContent = t(
    `${matching.length} / 619 件展品 · 第 ${s.page} / ${pages} 页`,
    `${matching.length} of 619 exhibits · Page ${s.page} of ${pages}`,
  );
  s.root.querySelector("#ex-results").innerHTML = entries.length
    ? entries
        .map((e) => {
          const reading = s.readings[s.language][e.id],
            region = regions.find((r) => r.id === e.engine),
            isOpen = s.open.has(e.id);
          return (
            '<details class="ex-object" data-entry="' +
            esc(e.id) +
            '" ' +
            (isOpen ? "open" : "") +
            '><summary><div class="ex-object-meta">' +
            art(region?.icon || "book") +
            "<span>" +
            esc(e.id) +
            " · " +
            esc(categoryName(s, e)) +
            "</span></div><h3>" +
            esc(reading.title) +
            '</h3><p class="ex-object-preview">' +
            esc(excerpt(reading.text, s.language === "en" ? 178 : 78)) +
            '</p><span class="ex-object-action">' +
            '<span class="ex-expand-label">' +
            t("展开阅读 ↓", "Read essay ↓") +
            '</span><span class="ex-collapse-label">' +
            t("收起正文 ↑", "Collapse essay ↑") +
            '</span></span></summary><div class="ex-object-body"><p class="ex-story">' +
            esc(reading.text) +
            '</p><p class="ex-provenance">' +
            esc(sectionName(s, e)) +
            " · " +
            esc(e.id) +
            '</p><details class="ex-original"><summary>' +
            t("古文原典", "Original Chinese") +
            "</summary>" +
            originalMarkup(e, s.language) +
            '<a href="' +
            esc(e.source_url) +
            '" target="_blank" rel="noopener noreferrer">' +
            t("原典出处", "Source edition") +
            " ↗</a></details>" +
            readingNote(reading, s.language) +
            '<button type="button" class="ex-collapse-bottom" data-ex-action="collapse-entry" data-id="' +
            esc(e.id) +
            '">' +
            t("收起正文 ↑", "Collapse essay ↑") +
            "</button></div></details>"
          );
        })
        .join("")
    : '<p class="ex-empty">' +
      t(
        "未找到符合条件的展品。试试其他关键词，或者清除筛选。",
        "No exhibits match. Try another keyword or clear the filters.",
      ) +
      "</p>";
  bindOriginals(s.root, s.language);
  s.root.querySelector("#ex-pagination").innerHTML =
    '<button class="button secondary" data-ex-action="prev" ' +
    (s.page <= 1 ? "disabled" : "") +
    ">" +
    t("← 上一页", "← Previous") +
    '</button><label class="ex-page-jump"><span>' +
    t("页码", "Page") +
    '</span><input id="ex-page" type="number" min="1" max="' +
    pages +
    '" value="' +
    s.page +
    '" inputmode="numeric" aria-label="' +
    t("跳转页码", "Jump to page") +
    '"><span>/ ' +
    pages +
    '</span><button class="ex-text-link" data-ex-action="jump">' +
    t("前往", "Go") +
    '</button></label><button class="button secondary" data-ex-action="next" ' +
    (s.page >= pages ? "disabled" : "") +
    ">" +
    t("下一页 →", "Next →") +
    "</button>";
}
function jump(s, id) {
  if (id === "ex-top") {
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
    return;
  }
  s.root.querySelector("#" + id)?.scrollIntoView({
    block: "start",
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
  });
}
function clearFilter(s) {
  clearTimeout(s.searchTimer);
  s.query = s.region = s.topic = "";
  s.page = 1;
  s.open.clear();
}
function syncFilters(s) {
  s.root.querySelector("#ex-search").value = s.query;
  s.root.querySelector("#ex-region").value = s.region;
  s.root.querySelector("#ex-topic").value = s.topic;
  renderResults(s);
}
function filter(s, type, id) {
  clearFilter(s);
  s[type] = id;
  syncFilters(s);
  jump(s, "ex-archive");
}
function showEntry(s, id) {
  clearFilter(s);
  s.query = id;
  s.open.add(id);
  syncFilters(s);
  jump(s, "ex-archive");
}
function events(s) {
  const click = (e) => {
    const b = e.target.closest("[data-ex-action]");
    if (!b || !s.root.contains(b)) return;
    const action = b.dataset.exAction,
      id = b.dataset.id;
    if (action === "home") return s.onHome?.();
    if (action === "mode") return s.onMode?.(id);
    if (action === "return-song") return s.onReturnSong?.();
    if (action === "scroll") {
      if (id === "ex-archive") {
        clearFilter(s);
        syncFilters(s);
      }
      return jump(s, id);
    }
    if (action === "collapse-entry") {
      const card = b.closest(".ex-object");
      if (!card) return;
      card.open = false;
      s.open.delete(id);
      const summary = card.querySelector("summary");
      summary.focus({ preventScroll: true });
      summary.scrollIntoView({ block: "nearest", behavior: "instant" });
      return;
    }
    if (action === "art")
      return paintArt(
        s,
        artworks.findIndex((x) => x.id === id),
        b,
      );
    if (action === "art-close")
      return s.root.querySelector("#ex-art-dialog").close();
    if (action === "art-prev") return paintArt(s, s.artIndex - 1);
    if (action === "art-next") return paintArt(s, s.artIndex + 1);
    if (action === "region" || action === "topic") return filter(s, action, id);
    if (action === "show-chronicle") return s.onChronicle?.(id, captureSongSource(s.root, b));
    if (action === "show-entry") {
      // Capture before closing a modal: it is itself part of the source view.
      return s.mode === "song"
        ? s.onEntry?.(id, captureSongSource(s.root, b))
        : showEntry(s, id);
    }
    if (action === "clear") {
      clearFilter(s);
      syncFilters(s);
      return;
    }
    if (action === "prev") s.page--;
    else if (action === "next") s.page++;
    else if (action === "jump") {
      const page = Number(s.root.querySelector("#ex-page").value);
      if (Number.isInteger(page) && page > 0) s.page = page;
    } else return;
    s.open.clear();
    renderResults(s);
    jump(s, "ex-archive");
  };
  const input = (e) => {
    if (e.target.id === "ex-search") {
      s.query = e.target.value;
      s.page = 1;
      s.open.clear();
      renderResults(s);
      searchClassicalTexts(s);
    } else if (e.target.id === "ex-region") {
      s.region = e.target.value;
      s.page = 1;
      s.open.clear();
      renderResults(s);
    } else if (e.target.id === "ex-topic") {
      s.topic = e.target.value;
      s.page = 1;
      s.open.clear();
      renderResults(s);
    }
  };
  const toggled = (e) => {
    if (e.target.matches(".ex-object")) {
      if (e.target.open) s.open.add(e.target.dataset.entry);
      else s.open.delete(e.target.dataset.entry);
    }
  };
  const key = (e) => {
    if (
      s.root.querySelector("#ex-art-dialog")?.open &&
      (e.key === "ArrowLeft" || e.key === "ArrowRight")
    ) {
      e.preventDefault();
      paintArt(s, s.artIndex + (e.key === "ArrowRight" ? 1 : -1));
      return;
    }
    if (e.key === "Enter" && e.target.id === "ex-page") {
      e.preventDefault();
      s.root.querySelector('[data-ex-action="jump"]').click();
    }
  };
  s.root.addEventListener("click", click);
  s.root.addEventListener("input", input);
  s.root.addEventListener("toggle", toggled, true);
  s.root.addEventListener("keydown", key);
  s.remove = () => {
    clearTimeout(s.searchTimer);
    s.root.removeEventListener("click", click);
    s.root.removeEventListener("input", input);
    s.root.removeEventListener("toggle", toggled, true);
    s.root.removeEventListener("keydown", key);
  };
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

/**
 * Mount in an existing container. Re-render for a language change, without
 * affecting the learning journey or its save. A separate container lets the
 * caller hide/unmount this view when returning home.
 */
export function renderExperience({
  root,
  language = "zh",
  catalog,
  readings,
  locale,
  onHome,
  mode = "song",
  onEntry,
  onMode,
  initialEntry,
  songReturn,
  returnSnapshot,
  onReturnSong,
  onChronicle,
  initialPerson,
  initialTimeline,
  initialLab,
  initialArtifact,
}) {
  if (typeof root === "string") root = document.querySelector(root);
  if (!root) throw Error("Missing exhibition container");
  language = language === "en" ? "en" : "zh";
  let s = sessions.get(root);
  if (s && s.mode !== mode) {
    unmountExperience(root, { reset: true });
    s = null;
  }
  // Switching language is not leaving the archive. Keep the current reading
  // anchored while the asynchronous panorama panels regain their height.
  const restoreArchive = Boolean(
    s &&
    s.language !== language &&
    (s.query || s.region || s.topic || s.open.size || s.page > 1),
  );
  if (!s || s.catalog !== catalog) {
    s?.remove();
    const search = searchIndex(catalog, readings, locale);
    s = {
      root,
      catalog,
      readings,
      locale,
      language,
      onHome,
      onEntry,
      onMode,
      songReturn,
      onReturnSong,
      onChronicle,
      mode,
      search,
      trailMap: new Map(
        exhibitionThemes.map((tr) => [tr.id, new Set(tr.entries)]),
      ),
      query: "",
      region: "",
      topic: "",
      page: 1,
      open: new Set(),
    };
    sessions.set(root, s);
    events(s);
  } else {
    Object.assign(s, { language, readings, locale, onHome, onEntry, onMode, songReturn, onReturnSong, onChronicle });
    s.search = searchIndex(catalog, readings, locale);
  }
  if (mode === "essays" && initialEntry && s.search.has(initialEntry)) {
    clearFilter(s);
    s.query = initialEntry;
    s.open.add(initialEntry);
  }
  unmountPanorama(root);
  s.archiveScrollCleanup?.();
  mountLayout(s);
  const navCleanup = bindPanoramaNavigation(
    root,
    (id) => {
      if (id === "ex-archive") {
        clearFilter(s);
        syncFilters(s);
      }
      jump(s, id);
    },
    mode,
  );
  // Reset on leaving the archive upward, including ordinary scrolling.
  // Explicit theme/person jumps always establish a fresh intent themselves.
  const archive = root.querySelector("#ex-archive");
  let wasVisible = false;
  const checkArchive = () => {
    if (root.hidden || !archive) return;
    const bounds = archive.getBoundingClientRect();
    const visible = bounds.top < window.innerHeight && bounds.bottom > 0;
    if (wasVisible && bounds.top >= window.innerHeight) {
      clearFilter(s);
      syncFilters(s);
    }
    wasVisible = visible;
  };
  let cancelled = false;
  s.archiveScrollCleanup = () => {
    cancelled = true;
    navCleanup();
    window.removeEventListener("scroll", checkArchive);
  };
  const ready = mountPanorama({
    root,
    language,
    catalog,
    readings,
    locale,
    mode,
    returnSnapshot: returnSnapshot?.panorama,
    initialPerson,
    initialTimeline,
    initialLab: mode === "essays" ? initialLab : null,
    initialArtifact: mode === "song" ? initialArtifact : null,
  }).catch(console.error);
  ready.then(() => {
    if (cancelled || root.hidden) return;
    if (mode === "song") {
      if (returnSnapshot) restoreSongSource(root, returnSnapshot);
      else if (initialTimeline || initialPerson || initialArtifact)
        finishPanoramaTarget(root, initialPerson, initialTimeline, initialArtifact);
      return;
    }
    if (!archive?.isConnected) return;
    if (initialLab) return; // mountPanorama handles the workshop target.
    searchClassicalTexts(s);
    if ((initialEntry && s.query === initialEntry) || restoreArchive) {
      const context = root.querySelector(".ex-context-return");
      if (context && initialEntry) {
        context.scrollIntoView({ block: "start", behavior: "instant" });
        context.querySelector("button")?.focus({ preventScroll: true });
      } else {
        const reading = [...root.querySelectorAll(".ex-object[open]")][0];
        (reading || archive).scrollIntoView({
          block: "start",
          behavior: "instant",
        });
      }
    }
    checkArchive();
    window.addEventListener("scroll", checkArchive, { passive: true });
  });
}
export function unmountExperience(root, { reset = false } = {}) {
  if (typeof root === "string") root = document.querySelector(root);
  if (!root) return;
  unmountPanorama(root, { reset });
  const session = sessions.get(root);
  session?.archiveScrollCleanup?.();
  if (session) clearFilter(session);
  if (reset) {
    sessions.get(root)?.remove();
    sessions.delete(root);
    root.replaceChildren();
    root.classList.remove("experience");
  }
}
